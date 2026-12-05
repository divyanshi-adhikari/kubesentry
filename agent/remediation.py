"""Automated Kubernetes remediation agent entrypoint, watcher loop, and webhook API."""

import argparse
import json
import logging
import sys
import threading
import time
from typing import Any

import httpx
import uvicorn
from fastapi import FastAPI
from kubernetes.config.config_exception import ConfigException
from pydantic_settings import BaseSettings, SettingsConfigDict

from agent.alert_handler import (
    AlertItem,
    AlertmanagerWebhookPayload,
    evaluate_cluster_health,
    parse_prometheus_alerts,
)
from agent.kubernetes_client import KubeClientWrapper, PodHealth
from agent.notifier import WebhookNotifier


class AgentSettings(BaseSettings):
    """Configuration for the KubeSentry remediation agent."""

    remediation_enabled: bool = False
    dry_run: bool = True
    target_namespace: str = "kubesentry"
    target_deployment: str = "kubesentry-api"
    target_label_selector: str = "app=kubesentry-api"
    prometheus_url: str = "http://prometheus:9090"
    alertmanager_url: str = "http://alertmanager:9093"
    healthcheck_url: str = "http://kubesentry-api:8000/health"
    webhook_url: str = "https://example.com/webhook/placeholder"
    check_interval_seconds: int = 15
    max_replicas: int = 5
    restart_threshold: int = 3
    incident_log_path: str = ""
    agent_port: int = 8080
    log_level: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_dry_run(self) -> bool:
        """Require both REMEDIATION_ENABLED=true and DRY_RUN=false before mutating cluster state."""
        return self.dry_run or (not self.remediation_enabled)


def configure_agent_logging(level: str) -> logging.Logger:
    """Configure structured agent logging to stdout."""
    logging.basicConfig(
        level=level.upper(),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
        stream=sys.stdout,
        force=True,
    )
    return logging.getLogger("kubesentry.agent")


class RemediationEngine:
    """Coordinates health checks, Kubernetes inspection, remediation, and recovery verification."""

    def __init__(
        self,
        settings: AgentSettings,
        kube_client: KubeClientWrapper | None = None,
        notifier: WebhookNotifier | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.settings = settings
        self.kube_client = kube_client
        self.notifier = notifier or WebhookNotifier(
            webhook_url=settings.webhook_url,
            incident_log_path=settings.incident_log_path,
            http_client=http_client,
        )
        self._http_client = http_client
        self.logger = logging.getLogger("kubesentry.agent.engine")

    def _get_kube_client(self) -> KubeClientWrapper | None:
        if self.kube_client is not None:
            return self.kube_client
        try:
            self.kube_client = KubeClientWrapper()
            return self.kube_client
        except (ConfigException, OSError) as exc:
            self.logger.warning("Kubernetes client unavailable: %s", exc)
            return None

    def check_service_health(self) -> bool:
        """Probe the target service /health endpoint."""
        try:
            if self._http_client is not None:
                resp = self._http_client.get(self.settings.healthcheck_url, timeout=3.0)
            else:
                resp = httpx.get(self.settings.healthcheck_url, timeout=3.0)
            return resp.status_code == 200
        except httpx.HTTPError as exc:
            self.logger.warning("Health probe failed (%s): %s", self.settings.healthcheck_url, exc)
            return False

    def fetch_firing_alerts(self) -> list[AlertItem]:
        """Query Prometheus /api/v1/alerts for currently firing alerts."""
        url = f"{self.settings.prometheus_url.rstrip('/')}/api/v1/alerts"
        try:
            if self._http_client is not None:
                resp = self._http_client.get(url, timeout=3.0)
            else:
                resp = httpx.get(url, timeout=3.0)
            resp.raise_for_status()
            return parse_prometheus_alerts(resp.json())
        except httpx.HTTPError:
            return []

    def verify_recovery(
        self,
        kube: KubeClientWrapper,
        attempts: int = 3,
        wait_seconds: float = 2.0,
    ) -> bool:
        """Confirm pods are Ready and /health responds 200 after remediation."""
        for idx in range(attempts):
            pods_ready = kube.is_deployment_recovered(
                namespace=self.settings.target_namespace,
                deployment_name=self.settings.target_deployment,
                label_selector=self.settings.target_label_selector,
            )
            health_ok = self.check_service_health()
            if pods_ready and health_ok:
                return True
            if idx < attempts - 1 and wait_seconds > 0:
                time.sleep(wait_seconds)
        return False

    def _execute_remediation(
        self,
        action: str,
        reasons: list[str],
        warnings: list[dict[str, str]],
        kube: KubeClientWrapper | None,
    ) -> dict[str, Any]:
        dry_run = self.settings.effective_dry_run
        action_result: dict[str, Any] = {"action": action, "dry_run": dry_run, "executed": False}
        recovered: bool | None = None

        if kube is not None:
            if action == "restart":
                action_result = kube.restart_deployment(
                    namespace=self.settings.target_namespace,
                    deployment_name=self.settings.target_deployment,
                    dry_run=dry_run,
                )
            elif action == "scale_up":
                action_result = kube.scale_deployment(
                    namespace=self.settings.target_namespace,
                    deployment_name=self.settings.target_deployment,
                    max_replicas=self.settings.max_replicas,
                    dry_run=dry_run,
                )

            if action_result.get("executed"):
                recovered = self.verify_recovery(kube)
            elif dry_run:
                recovered = None
        else:
            action_result["note"] = "kubernetes_client_unavailable"

        incident = {
            "namespace": self.settings.target_namespace,
            "deployment": self.settings.target_deployment,
            "reasons": reasons,
            "warning_events": warnings,
            "action_result": action_result,
            "recovered": recovered,
        }
        notification = self.notifier.send(incident, dry_run=dry_run)
        return {
            "status": "remediation_triggered",
            "dry_run": dry_run,
            "incident": incident,
            "notification": notification,
        }

    def run_once(self, injected_alerts: list[AlertItem] | None = None) -> dict[str, Any]:
        """Run one detection and remediation evaluation cycle."""
        kube = self._get_kube_client()
        pods: list[PodHealth] = []
        warnings: list[dict[str, str]] = []

        if kube is not None:
            pods = kube.get_deployment_pods(
                namespace=self.settings.target_namespace,
                label_selector=self.settings.target_label_selector,
            )
            warnings = kube.get_recent_warning_events(namespace=self.settings.target_namespace)

        health_ok = self.check_service_health()
        firing_alerts = injected_alerts if injected_alerts is not None else self.fetch_firing_alerts()
        assessment = evaluate_cluster_health(
            pods=pods,
            health_ok=health_ok,
            firing_alerts=firing_alerts,
            restart_threshold=self.settings.restart_threshold,
        )

        if not assessment.unhealthy:
            return {
                "status": "healthy",
                "dry_run": self.settings.effective_dry_run,
                "health_ok": health_ok,
                "pod_count": len(pods),
            }

        return self._execute_remediation(
            action=assessment.action,
            reasons=assessment.reasons,
            warnings=warnings,
            kube=kube,
        )


def create_agent_app(engine: RemediationEngine) -> FastAPI:
    """Create the FastAPI webhook receiver for Alertmanager alerts."""
    api = FastAPI(title="KubeSentry Remediation Agent", version="0.1.0")

    @api.get("/health")
    async def agent_health() -> dict[str, Any]:
        return {
            "status": "healthy",
            "remediation_enabled": engine.settings.remediation_enabled,
            "dry_run": engine.settings.effective_dry_run,
        }

    @api.post("/alerts")
    async def receive_alerts(payload: AlertmanagerWebhookPayload) -> dict[str, Any]:
        firing = [a for a in payload.alerts if a.status.lower() == "firing"]
        if not firing:
            return {"status": "ignored", "reason": "no_firing_alerts"}
        return engine.run_once(injected_alerts=firing)

    return api


def main() -> None:
    """CLI entrypoint supporting single-cycle checks (--once) or continuous service mode."""
    parser = argparse.ArgumentParser(description="KubeSentry Automated Remediation Agent")
    parser.add_argument(
        "--once",
        action="store_true",
        help="Run a single inspection/remediation cycle and print JSON output",
    )
    args = parser.parse_args()

    settings = AgentSettings()
    configure_agent_logging(settings.log_level)
    engine = RemediationEngine(settings=settings)

    if args.once:
        result = engine.run_once()
        print(json.dumps(result, indent=2))
        return

    stop_event = threading.Event()

    def watch_loop() -> None:
        while not stop_event.is_set():
            try:
                engine.run_once()
            except Exception:  # pragma: no cover - defensive loop guard
                logging.getLogger("kubesentry.agent").exception("Watcher cycle error")
            stop_event.wait(settings.check_interval_seconds)

    watcher = threading.Thread(target=watch_loop, daemon=True)
    watcher.start()

    try:
        uvicorn.run(
            create_agent_app(engine),
            host="0.0.0.0",
            port=settings.agent_port,
        )
    finally:
        stop_event.set()


if __name__ == "__main__":
    main()
