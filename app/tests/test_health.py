"""Tests for /health, /ready, CORS, and debug fail/reset endpoints."""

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


def test_health_returns_healthy():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_ready_returns_ready():
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_fail_mode_affects_probes_and_reset_recovers():
    fail_resp = client.get("/debug/fail")
    assert fail_resp.status_code == 200
    assert fail_resp.json()["fail_mode"] is True

    assert client.get("/health").status_code == 503
    assert client.get("/health").json() == {"status": "unhealthy"}
    assert client.get("/ready").status_code == 503
    assert client.get("/ready").json() == {"status": "not_ready"}

    reset_resp = client.get("/debug/reset")
    assert reset_resp.status_code == 200
    assert reset_resp.json()["fail_mode"] is False
    assert reset_resp.json()["slow_mode"] is False

    assert client.get("/health").status_code == 200
    assert client.get("/health").json() == {"status": "healthy"}
    assert client.get("/ready").status_code == 200


def test_cors_headers_present():
    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert "access-control-allow-origin" in response.headers
