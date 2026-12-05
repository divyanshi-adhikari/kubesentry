"""Prometheus metrics definitions for the KubeSentry FastAPI service."""

from prometheus_client import (
    CONTENT_TYPE_LATEST,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)

REQUEST_COUNT = Counter(
    "kubesentry_http_requests_total",
    "Total number of HTTP requests processed",
    ["method", "endpoint", "status_code"],
)

REQUEST_LATENCY = Histogram(
    "kubesentry_http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "endpoint"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
)

ERROR_COUNT = Counter(
    "kubesentry_http_errors_total",
    "Total number of HTTP 5xx responses",
    ["method", "endpoint", "status_code"],
)

IN_PROGRESS_REQUESTS = Gauge(
    "kubesentry_http_requests_in_progress",
    "Number of HTTP requests currently in progress",
    ["method", "endpoint"],
)

PREDICTIONS_TOTAL = Counter(
    "kubesentry_predictions_total",
    "Total number of predictions served by label",
    ["prediction"],
)

DEBUG_FAIL_MODE = Gauge(
    "kubesentry_debug_fail_mode",
    "Indicator for artificial failure mode (1=enabled, 0=disabled)",
)

DEBUG_SLOW_MODE = Gauge(
    "kubesentry_debug_slow_mode",
    "Indicator for artificial slow mode (1=enabled, 0=disabled)",
)


def render_metrics() -> tuple[bytes, str]:
    """Serialize registered Prometheus metrics and return payload with content type."""
    return generate_latest(), CONTENT_TYPE_LATEST
