"""Kubernetes API client wrapper for pod inspection, events, restarts, and scaling."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from kubernetes import client, config
from kubernetes.config.config_exception import ConfigException


@dataclass(frozen=True)
class PodHealth:
    """Normalized health summary for a Kubernetes pod."""

    name: str
    phase: str
    ready: bool
    restarts: int
    reason: str | None = None


class KubeClientWrapper:
    """Thin, testable wrapper over the Kubernetes Python client."""

    def __init__(
        self,
        core_v1: client.CoreV1Api | None = None,
        apps_v1: client.AppsV1Api | None = None,
    ) -> None:
        if core_v1 is not None and apps_v1 is not None:
            self.core_v1 = core_v1
            self.apps_v1 = apps_v1
        else:
            self._load_kube_config()
            self.core_v1 = core_v1 or client.CoreV1Api()
            self.apps_v1 = apps_v1 or client.AppsV1Api()

    @staticmethod
    def _load_kube_config() -> None:
        """Load in-cluster config when running inside Kubernetes, else local kubeconfig."""
        try:
            config.load_incluster_config()
        except ConfigException:
            config.load_kube_config()

    def get_deployment_pods(self, namespace: str, label_selector: str) -> list[PodHealth]:
        """Return health summaries for pods matching label_selector."""
        pod_list = self.core_v1.list_namespaced_pod(
            namespace=namespace,
            label_selector=label_selector,
        )
        results: list[PodHealth] = []
        for pod in pod_list.items:
            statuses = pod.status.container_statuses or []
            ready = bool(statuses) and all(bool(cs.ready) for cs in statuses)
            restarts = sum(int(cs.restart_count or 0) for cs in statuses)

            waiting_reason = None
            for cs in statuses:
                if cs.state and cs.state.waiting and cs.state.waiting.reason:
                    waiting_reason = cs.state.waiting.reason
                    break

            results.append(
                PodHealth(
                    name=pod.metadata.name,
                    phase=pod.status.phase or "Unknown",
                    ready=ready,
                    restarts=restarts,
                    reason=waiting_reason,
                )
            )
        return results

    def get_recent_warning_events(self, namespace: str, limit: int = 10) -> list[dict[str, str]]:
        """Fetch recent Warning events in the target namespace."""
        event_list = self.core_v1.list_namespaced_event(
            namespace=namespace,
            field_selector="type=Warning",
        )
        events = []
        for ev in event_list.items[:limit]:
            involved = ev.involved_object.name if ev.involved_object else "unknown"
            events.append(
                {
                    "object": involved,
                    "reason": ev.reason or "Unknown",
                    "message": ev.message or "",
                }
            )
        return events

    def restart_deployment(
        self,
        namespace: str,
        deployment_name: str,
        dry_run: bool = True,
    ) -> dict[str, Any]:
        """Trigger a rolling restart of a Deployment via restartedAt annotation."""
        restarted_at = datetime.now(UTC).isoformat()
        if dry_run:
            return {
                "action": "restart_deployment",
                "deployment": deployment_name,
                "namespace": namespace,
                "dry_run": True,
                "executed": False,
                "restarted_at": restarted_at,
            }

        patch_body = {
            "spec": {
                "template": {
                    "metadata": {
                        "annotations": {
                            "kubectl.kubernetes.io/restartedAt": restarted_at,
                        }
                    }
                }
            }
        }
        self.apps_v1.patch_namespaced_deployment(
            name=deployment_name,
            namespace=namespace,
            body=patch_body,
        )
        return {
            "action": "restart_deployment",
            "deployment": deployment_name,
            "namespace": namespace,
            "dry_run": False,
            "executed": True,
            "restarted_at": restarted_at,
        }

    def scale_deployment(
        self,
        namespace: str,
        deployment_name: str,
        max_replicas: int = 5,
        dry_run: bool = True,
    ) -> dict[str, Any]:
        """Increment deployment replicas by 1 up to max_replicas."""
        deployment = self.apps_v1.read_namespaced_deployment(
            name=deployment_name,
            namespace=namespace,
        )
        current_replicas = int(deployment.spec.replicas or 1)
        target_replicas = min(current_replicas + 1, max_replicas)

        if target_replicas == current_replicas:
            return {
                "action": "scale_deployment",
                "deployment": deployment_name,
                "namespace": namespace,
                "dry_run": dry_run,
                "executed": False,
                "current_replicas": current_replicas,
                "target_replicas": target_replicas,
                "note": "already_at_max_replicas",
            }

        if dry_run:
            return {
                "action": "scale_deployment",
                "deployment": deployment_name,
                "namespace": namespace,
                "dry_run": True,
                "executed": False,
                "current_replicas": current_replicas,
                "target_replicas": target_replicas,
            }

        self.apps_v1.patch_namespaced_deployment_scale(
            name=deployment_name,
            namespace=namespace,
            body={"spec": {"replicas": target_replicas}},
        )
        return {
            "action": "scale_deployment",
            "deployment": deployment_name,
            "namespace": namespace,
            "dry_run": False,
            "executed": True,
            "current_replicas": current_replicas,
            "target_replicas": target_replicas,
        }

    def is_deployment_recovered(
        self,
        namespace: str,
        deployment_name: str,
        label_selector: str,
    ) -> bool:
        """Return True when desired replicas are ready and all matching pods are healthy."""
        deployment = self.apps_v1.read_namespaced_deployment(
            name=deployment_name,
            namespace=namespace,
        )
        desired = int(deployment.spec.replicas or 1)
        ready_replicas = int(deployment.status.ready_replicas or 0)
        if ready_replicas < desired:
            return False

        pods = self.get_deployment_pods(namespace=namespace, label_selector=label_selector)
        return bool(pods) and all(pod.phase == "Running" and pod.ready for pod in pods)
