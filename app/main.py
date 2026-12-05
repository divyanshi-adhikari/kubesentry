"""FastAPI application entrypoint, structured logging, middleware, and routes."""

import asyncio
import json
import logging
import sys
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import FastAPI, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.metrics import (
    DEBUG_FAIL_MODE,
    DEBUG_SLOW_MODE,
    ERROR_COUNT,
    IN_PROGRESS_REQUESTS,
    PREDICTIONS_TOTAL,
    REQUEST_COUNT,
    REQUEST_LATENCY,
    render_metrics,
)
from app.models import (
    DebugStateResponse,
    HealthResponse,
    PredictRequest,
    PredictResponse,
    ReadyResponse,
    classify_text,
)


class JsonLogFormatter(logging.Formatter):
    """Format log records as single-line JSON for container and Kubernetes log collection."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for key in ("method", "endpoint", "status_code", "latency_ms", "client_ip"):
            value = getattr(record, key, None)
            if value is not None:
                payload[key] = value
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload)


def configure_logging(log_level: str) -> logging.Logger:
    """Configure root and application loggers to emit structured JSON to stdout."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonLogFormatter())

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(log_level.upper())

    app_logger = logging.getLogger("kubesentry.api")
    app_logger.setLevel(log_level.upper())
    return app_logger


@dataclass
class RuntimeState:
    """In-memory fault-injection state used for local failure simulation."""

    fail_mode: bool = False
    slow_mode: bool = False
    slow_delay_ms: int = 1000


settings: Settings = get_settings()
logger = configure_logging(settings.log_level)
runtime_state = RuntimeState(slow_delay_ms=settings.slow_mode_delay_ms)


def reset_runtime_state() -> None:
    """Reset fault-injection flags and Prometheus debug gauges to defaults."""
    runtime_state.fail_mode = False
    runtime_state.slow_mode = False
    runtime_state.slow_delay_ms = settings.slow_mode_delay_ms
    DEBUG_FAIL_MODE.set(0)
    DEBUG_SLOW_MODE.set(0)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Emit lifecycle logs and initialize gauge state on startup/shutdown."""
    DEBUG_FAIL_MODE.set(1 if runtime_state.fail_mode else 0)
    DEBUG_SLOW_MODE.set(1 if runtime_state.slow_mode else 0)
    logger.info(
        "Starting KubeSentry service (env=%s, model=%s)",
        settings.environment,
        settings.model_name,
    )
    yield
    logger.info("Shutting down KubeSentry service")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Local/dev-scale containerized FastAPI inference service monitored by KubeSentry.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def prometheus_and_logging_middleware(request: Request, call_next):
    """Track request count, latency, errors, in-progress gauge, and JSON access logs."""
    method = request.method
    path = request.url.path

    # Skip Prometheus scrapes so periodic scraping does not dilute application error rates.
    if path == "/metrics":
        return await call_next(request)

    route = request.scope.get("route")
    endpoint = getattr(route, "path", path)
    IN_PROGRESS_REQUESTS.labels(method=method, endpoint=endpoint).inc()
    start = time.perf_counter()
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR

    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    except Exception:
        logger.exception("Unhandled exception while processing request")
        raise
    finally:
        elapsed_seconds = time.perf_counter() - start
        resolved_route = request.scope.get("route")
        resolved_endpoint = getattr(resolved_route, "path", endpoint)

        IN_PROGRESS_REQUESTS.labels(method=method, endpoint=endpoint).dec()
        REQUEST_COUNT.labels(
            method=method,
            endpoint=resolved_endpoint,
            status_code=str(status_code),
        ).inc()
        REQUEST_LATENCY.labels(method=method, endpoint=resolved_endpoint).observe(elapsed_seconds)
        if status_code >= 500:
            ERROR_COUNT.labels(
                method=method,
                endpoint=resolved_endpoint,
                status_code=str(status_code),
            ).inc()

        logger.info(
            "Request completed",
            extra={
                "method": method,
                "endpoint": resolved_endpoint,
                "status_code": status_code,
                "latency_ms": round(elapsed_seconds * 1000, 2),
                "client_ip": request.client.host if request.client else "unknown",
            },
        )


@app.get("/health", response_model=HealthResponse, tags=["probes"])
async def health() -> HealthResponse | JSONResponse:
    """Kubernetes liveness/readiness probe endpoint."""
    if runtime_state.fail_mode:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unhealthy"},
        )
    return HealthResponse(status="healthy")


@app.get("/ready", response_model=ReadyResponse, tags=["probes"])
async def ready() -> ReadyResponse | JSONResponse:
    """Simulated dependency readiness check."""
    if runtime_state.fail_mode or not settings.model_name:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready"},
        )
    return ReadyResponse(status="ready")


@app.post("/predict", response_model=PredictResponse, tags=["inference"])
async def predict(payload: PredictRequest) -> PredictResponse:
    """Run deterministic local rule-based classification on input text."""
    start = time.perf_counter()

    if runtime_state.slow_mode:
        await asyncio.sleep(runtime_state.slow_delay_ms / 1000.0)

    if runtime_state.fail_mode:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Simulated failure mode is enabled",
        )

    prediction, confidence = classify_text(payload.text)
    PREDICTIONS_TOTAL.labels(prediction=prediction).inc()
    latency_ms = round((time.perf_counter() - start) * 1000, 2)

    return PredictResponse(
        prediction=prediction,
        confidence=confidence,
        latency_ms=latency_ms,
    )


@app.get("/metrics", tags=["observability"])
async def metrics() -> Response:
    """Expose Prometheus-formatted application metrics."""
    payload, content_type = render_metrics()
    return Response(content=payload, media_type=content_type)


@app.get("/debug/fail", response_model=DebugStateResponse, tags=["debug"])
async def enable_fail_mode() -> DebugStateResponse:
    """Enable artificial failure mode for testing alerts and remediation."""
    runtime_state.fail_mode = True
    DEBUG_FAIL_MODE.set(1)
    logger.warning("Artificial failure mode enabled via /debug/fail")
    return DebugStateResponse(
        status="fail_mode_enabled",
        fail_mode=runtime_state.fail_mode,
        slow_mode=runtime_state.slow_mode,
        slow_delay_ms=runtime_state.slow_delay_ms,
    )


@app.get("/debug/slow", response_model=DebugStateResponse, tags=["debug"])
async def enable_slow_mode(
    delay_ms: int | None = Query(default=None, ge=50, le=10000),
) -> DebugStateResponse:
    """Enable artificial latency on /predict for testing latency alerts."""
    if delay_ms is not None:
        runtime_state.slow_delay_ms = delay_ms
    runtime_state.slow_mode = True
    DEBUG_SLOW_MODE.set(1)
    logger.warning(
        "Artificial slow mode enabled via /debug/slow (delay_ms=%s)",
        runtime_state.slow_delay_ms,
    )
    return DebugStateResponse(
        status="slow_mode_enabled",
        fail_mode=runtime_state.fail_mode,
        slow_mode=runtime_state.slow_mode,
        slow_delay_ms=runtime_state.slow_delay_ms,
    )


@app.get("/debug/reset", response_model=DebugStateResponse, tags=["debug"])
async def reset_debug_modes() -> DebugStateResponse:
    """Reset all artificial failure and latency modes."""
    reset_runtime_state()
    logger.info("Artificial debug modes reset via /debug/reset")
    return DebugStateResponse(
        status="reset",
        fail_mode=runtime_state.fail_mode,
        slow_mode=runtime_state.slow_mode,
        slow_delay_ms=runtime_state.slow_delay_ms,
    )
