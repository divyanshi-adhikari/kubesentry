"""Tests for /predict inference behavior, failure mode, and slow mode."""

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


def test_predict_positive_sentiment():
    response = client.post("/predict", json={"text": "The service is fast, healthy, and reliable"})
    assert response.status_code == 200
    body = response.json()
    assert body["prediction"] == "positive"
    assert 0.80 <= body["confidence"] <= 0.98
    assert body["latency_ms"] >= 0


def test_predict_negative_sentiment():
    response = client.post("/predict", json={"text": "Critical error and service outage"})
    assert response.status_code == 200
    body = response.json()
    assert body["prediction"] == "negative"
    assert 0.80 <= body["confidence"] <= 0.98
    assert body["latency_ms"] >= 0


def test_predict_neutral_sentiment():
    response = client.post("/predict", json={"text": "Kubernetes pod scheduled on node"})
    assert response.status_code == 200
    body = response.json()
    assert body["prediction"] == "neutral"
    assert body["confidence"] == 0.60


def test_predict_rejects_blank_text():
    response = client.post("/predict", json={"text": "   "})
    assert response.status_code == 422


def test_predict_returns_500_when_fail_mode_enabled():
    assert client.get("/debug/fail").status_code == 200

    failed = client.post("/predict", json={"text": "healthy service"})
    assert failed.status_code == 500

    assert client.get("/debug/reset").status_code == 200
    recovered = client.post("/predict", json={"text": "healthy service"})
    assert recovered.status_code == 200
    assert recovered.json()["prediction"] == "positive"


def test_predict_adds_latency_when_slow_mode_enabled():
    slow_resp = client.get("/debug/slow", params={"delay_ms": 120})
    assert slow_resp.status_code == 200
    assert slow_resp.json()["slow_mode"] is True
    assert slow_resp.json()["slow_delay_ms"] == 120

    response = client.post("/predict", json={"text": "example input"})
    assert response.status_code == 200
    assert response.json()["latency_ms"] >= 100
