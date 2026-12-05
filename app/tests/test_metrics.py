"""Tests for Prometheus /metrics output and debug gauge updates."""

import pytest
from fastapi.testclient import TestClient

from app.main import app, reset_runtime_state

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_runtime_state():
    """Ensure fault-injection flags are reset before and after every test."""
    reset_runtime_state()
    yield
    reset_runtime_state()


def test_metrics_endpoint_exposes_expected_series():
    client.get("/health")
    client.post("/predict", json={"text": "great reliable platform"})
    client.get("/debug/fail")
    client.post("/predict", json={"text": "trigger error counter"})
    client.get("/debug/reset")

    response = client.get("/metrics")
    assert response.status_code == 200
    assert "text/plain" in response.headers["content-type"]

    body = response.text
    expected_metrics = [
        "kubesentry_http_requests_total",
        "kubesentry_http_request_duration_seconds_bucket",
        "kubesentry_http_errors_total",
        "kubesentry_http_requests_in_progress",
        "kubesentry_predictions_total",
        "kubesentry_debug_fail_mode",
        "kubesentry_debug_slow_mode",
    ]
    for metric_name in expected_metrics:
        assert metric_name in body


def test_debug_gauges_track_active_modes():
    client.get("/debug/fail")
    client.get("/debug/slow", params={"delay_ms": 60})
    metrics_on = client.get("/metrics").text
    assert "kubesentry_debug_fail_mode 1.0" in metrics_on
    assert "kubesentry_debug_slow_mode 1.0" in metrics_on

    client.get("/debug/reset")
    metrics_off = client.get("/metrics").text
    assert "kubesentry_debug_fail_mode 0.0" in metrics_off
    assert "kubesentry_debug_slow_mode 0.0" in metrics_off
