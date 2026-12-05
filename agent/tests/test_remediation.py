"""Unit tests for the automated remediation engine using mocked Kubernetes APIs."""

from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from agent.kubernetes_client import KubeClientWrapper
from agent.remediation import AgentSettings, RemediationEngine, create_agent_app


def _make_pod(name: str, phase: str = "Running", ready: bool = True, restarts: int = 0):
    cs = SimpleNamespace(ready=ready, restart_count=restarts, state=None)
    return SimpleNamespace(
        metadata=SimpleNamespace(name=name),
        status=SimpleNamespace(phase=phase, container_statuses=[cs]),
    )


def _make_deployment(desired: int = 2, ready: int = 2):
    return SimpleNamespace(
        spec=SimpleNamespace(replicas=desired),
        status=SimpleNamespace(ready_replicas=ready),
    )


def test_dry_run_default_never_patches_deployment(tmp_path):
    core_v1 = MagicMock()
    apps_v1 = MagicMock()
    core_v1.list_namespaced_pod.return_value = SimpleNamespace(
        items=[_make_pod("kubesentry-api-abc", phase="Running", ready=False, restarts=1)]
    )
    core_v1.list_namespaced_event.return_value = SimpleNamespace(items=[])
    apps_v1.read_namespaced_deployment.return_value = _make_deployment(2, 1)

    kube = KubeClientWrapper(core_v1=core_v1, apps_v1=apps_v1)
    log_file = tmp_path / "incidents.jsonl"
    settings = AgentSettings(incident_log_path=str(log_file))
    engine = RemediationEngine(settings=settings, kube_client=kube)
    engine.check_service_health = MagicMock(return_value=False)
    engine.fetch_firing_alerts = MagicMock(return_value=[])

    result = engine.run_once()

    assert result["status"] == "remediation_triggered"
    assert result["dry_run"] is True
    assert result["incident"]["action_result"]["executed"] is False
    apps_v1.patch_namespaced_deployment.assert_not_called()
    assert log_file.exists()


def test_remediation_enabled_restarts_and_verifies_recovery():
    core_v1 = MagicMock()
    apps_v1 = MagicMock()

    # First call sees unhealthy pod; second call (during recovery verification) sees healthy pod.
    core_v1.list_namespaced_pod.side_effect = [
        SimpleNamespace(items=[_make_pod("kubesentry-api-bad", phase="Running", ready=False)]),
        SimpleNamespace(items=[_make_pod("kubesentry-api-good", phase="Running", ready=True)]),
    ]
    core_v1.list_namespaced_event.return_value = SimpleNamespace(items=[])
    apps_v1.read_namespaced_deployment.return_value = _make_deployment(1, 1)

    kube = KubeClientWrapper(core_v1=core_v1, apps_v1=apps_v1)
    settings = AgentSettings(remediation_enabled=True, dry_run=False)
    engine = RemediationEngine(settings=settings, kube_client=kube)
    engine.check_service_health = MagicMock(side_effect=[False, True])
    engine.fetch_firing_alerts = MagicMock(return_value=[])

    result = engine.run_once()

    assert result["status"] == "remediation_triggered"
    assert result["dry_run"] is False
    assert result["incident"]["action_result"]["executed"] is True
    assert result["incident"]["recovered"] is True
    apps_v1.patch_namespaced_deployment.assert_called_once()


def test_scale_up_on_high_cpu_alert_when_enabled():
    core_v1 = MagicMock()
    apps_v1 = MagicMock()
    core_v1.list_namespaced_pod.return_value = SimpleNamespace(
        items=[_make_pod("kubesentry-api-1", phase="Running", ready=True)]
    )
    core_v1.list_namespaced_event.return_value = SimpleNamespace(items=[])
    apps_v1.read_namespaced_deployment.return_value = _make_deployment(2, 2)

    kube = KubeClientWrapper(core_v1=core_v1, apps_v1=apps_v1)
    settings = AgentSettings(remediation_enabled=True, dry_run=False, max_replicas=4)
    engine = RemediationEngine(settings=settings, kube_client=kube)
    engine.check_service_health = MagicMock(return_value=True)

    api = create_agent_app(engine)
    client = TestClient(api)

    response = client.post(
        "/alerts",
        json={
            "status": "firing",
            "alerts": [
                {"status": "firing", "labels": {"alertname": "HighContainerCpuUsage"}}
            ],
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["incident"]["action_result"]["action"] == "scale_deployment"
    assert body["incident"]["action_result"]["target_replicas"] == 3
    apps_v1.patch_namespaced_deployment_scale.assert_called_once()


def test_agent_health_endpoint_reports_safety_flags():
    settings = AgentSettings()
    engine = RemediationEngine(settings=settings, kube_client=MagicMock())
    client = TestClient(create_agent_app(engine))

    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {
        "status": "healthy",
        "remediation_enabled": False,
        "dry_run": True,
    }
