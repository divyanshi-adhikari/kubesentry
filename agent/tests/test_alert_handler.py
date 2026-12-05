"""Unit tests for Prometheus/Alertmanager alert parsing and health evaluation."""

from agent.alert_handler import (
    AlertItem,
    evaluate_cluster_health,
    parse_prometheus_alerts,
)
from agent.kubernetes_client import PodHealth


def test_parse_prometheus_alerts_filters_firing_only():
    payload = {
        "status": "success",
        "data": {
            "alerts": [
                {"state": "firing", "labels": {"alertname": "HighHttp5xxErrorRate"}},
                {"state": "pending", "labels": {"alertname": "HighP95Latency"}},
            ]
        },
    }
    parsed = parse_prometheus_alerts(payload)
    assert len(parsed) == 1
    assert parsed[0].labels["alertname"] == "HighHttp5xxErrorRate"


def test_evaluate_healthy_cluster_returns_none():
    pods = [
        PodHealth(name="kubesentry-api-1", phase="Running", ready=True, restarts=0),
        PodHealth(name="kubesentry-api-2", phase="Running", ready=True, restarts=0),
    ]
    assessment = evaluate_cluster_health(pods=pods, health_ok=True, firing_alerts=[])
    assert assessment.unhealthy is False
    assert assessment.action == "none"
    assert assessment.reasons == []


def test_evaluate_failed_health_or_unready_pod_triggers_restart():
    pods = [
        PodHealth(
            name="kubesentry-api-1",
            phase="Running",
            ready=False,
            restarts=2,
            reason="CrashLoopBackOff",
        )
    ]
    assessment = evaluate_cluster_health(pods=pods, health_ok=False, firing_alerts=[])
    assert assessment.unhealthy is True
    assert assessment.action == "restart"
    assert any("health probe failed" in r.lower() for r in assessment.reasons)
    assert any("CrashLoopBackOff" in r for r in assessment.reasons)


def test_evaluate_high_cpu_alert_triggers_scale_up():
    pods = [PodHealth(name="kubesentry-api-1", phase="Running", ready=True, restarts=0)]
    alerts = [AlertItem(status="firing", labels={"alertname": "HighContainerCpuUsage"})]
    assessment = evaluate_cluster_health(pods=pods, health_ok=True, firing_alerts=alerts)
    assert assessment.unhealthy is True
    assert assessment.action == "scale_up"
