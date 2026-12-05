"""Alert parsing and remediation decision logic for Prometheus & Alertmanager."""

from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel, Field

from agent.kubernetes_client import PodHealth


class AlertItem(BaseModel):
    """Single alert payload from Alertmanager webhook or Prometheus alerts API."""

    status: str = "firing"
    labels: dict[str, str] = Field(default_factory=dict)
    annotations: dict[str, str] = Field(default_factory=dict)


class AlertmanagerWebhookPayload(BaseModel):
    """Subset of Alertmanager v4 webhook JSON payload."""

    status: str = "firing"
    alerts: list[AlertItem] = Field(default_factory=list)


@dataclass(frozen=True)
class IncidentAssessment:
    """Decision output produced by evaluating pods, health probe, and active alerts."""

    unhealthy: bool
    action: str  # "none" | "restart" | "scale_up" | "notify"
    reasons: list[str] = field(default_factory=list)


RESTART_ALERT_NAMES = frozenset(
    {
        "HighHttp5xxErrorRate",
        "KubeSentryServiceUnavailable",
        "PodRestartsIncreasing",
    }
)
SCALE_ALERT_NAMES = frozenset({"HighContainerCpuUsage"})


def parse_prometheus_alerts(payload: dict[str, Any]) -> list[AlertItem]:
    """Convert Prometheus /api/v1/alerts JSON response into firing AlertItem objects."""
    alerts_data = payload.get("data", {}).get("alerts", [])
    items: list[AlertItem] = []
    for raw in alerts_data:
        state = str(raw.get("state", "")).lower()
        if state == "firing":
            items.append(
                AlertItem(
                    status="firing",
                    labels=raw.get("labels", {}),
                    annotations=raw.get("annotations", {}),
                )
            )
    return items


def evaluate_cluster_health(
    pods: list[PodHealth],
    health_ok: bool,
    firing_alerts: list[AlertItem],
    restart_threshold: int = 3,
) -> IncidentAssessment:
    """Determine whether an incident exists and which remediation action to take."""
    reasons: list[str] = []
    needs_restart = False
    needs_scale = False

    if not health_ok:
        reasons.append("Service /health probe failed")
        needs_restart = True

    if not pods:
        reasons.append("No pods found for target deployment")
        needs_restart = True
    else:
        for pod in pods:
            if pod.phase != "Running" or not pod.ready:
                detail = f" ({pod.reason})" if pod.reason else ""
                reasons.append(f"Pod {pod.name} is not ready (phase={pod.phase}){detail}")
                needs_restart = True
            elif pod.restarts >= restart_threshold:
                reasons.append(
                    f"Pod {pod.name} exceeded restart threshold ({pod.restarts} >= {restart_threshold})"
                )
                needs_restart = True

    for alert in firing_alerts:
        if alert.status.lower() != "firing":
            continue
        alert_name = alert.labels.get("alertname", "UnknownAlert")
        reasons.append(f"Alert firing: {alert_name}")
        if alert_name in RESTART_ALERT_NAMES:
            needs_restart = True
        elif alert_name in SCALE_ALERT_NAMES:
            needs_scale = True

    if not reasons:
        return IncidentAssessment(unhealthy=False, action="none", reasons=[])

    if needs_restart:
        return IncidentAssessment(unhealthy=True, action="restart", reasons=reasons)
    if needs_scale:
        return IncidentAssessment(unhealthy=True, action="scale_up", reasons=reasons)

    return IncidentAssessment(unhealthy=True, action="notify", reasons=reasons)
