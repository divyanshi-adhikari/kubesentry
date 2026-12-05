"""Pydantic request/response schemas and deterministic rule-based classifier."""

import re

from pydantic import BaseModel, Field, field_validator

POSITIVE_WORDS = frozenset(
    {
        "awesome",
        "excellent",
        "fast",
        "good",
        "great",
        "happy",
        "healthy",
        "love",
        "optimal",
        "pass",
        "passing",
        "ready",
        "reliable",
        "resolved",
        "stable",
        "success",
        "successful",
        "working",
    }
)

NEGATIVE_WORDS = frozenset(
    {
        "bad",
        "broken",
        "crash",
        "crashed",
        "critical",
        "degraded",
        "down",
        "error",
        "errors",
        "fail",
        "failed",
        "failing",
        "failure",
        "issue",
        "outage",
        "poor",
        "slow",
        "timeout",
        "unhealthy",
    }
)

TOKEN_PATTERN = re.compile(r"[a-zA-Z]+")


class HealthResponse(BaseModel):
    """Response schema for the /health endpoint."""

    status: str


class ReadyResponse(BaseModel):
    """Response schema for the /ready endpoint."""

    status: str


class PredictRequest(BaseModel):
    """Request payload for the /predict inference endpoint."""

    text: str = Field(
        ...,
        min_length=1,
        max_length=5000,
        description="Input text to classify using the local rule-based model.",
    )

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        """Reject whitespace-only inputs."""
        stripped = value.strip()
        if not stripped:
            raise ValueError("text must contain at least one non-whitespace character")
        return stripped


class PredictResponse(BaseModel):
    """Response payload returned by the /predict endpoint."""

    prediction: str
    confidence: float
    latency_ms: float


class DebugStateResponse(BaseModel):
    """Response payload describing active fault-injection toggles."""

    status: str
    fail_mode: bool
    slow_mode: bool
    slow_delay_ms: int


def classify_text(text: str) -> tuple[str, float]:
    """Classify input text deterministically using keyword matching."""
    tokens = TOKEN_PATTERN.findall(text.lower())
    positive_hits = sum(1 for token in tokens if token in POSITIVE_WORDS)
    negative_hits = sum(1 for token in tokens if token in NEGATIVE_WORDS)

    if positive_hits > negative_hits:
        margin = positive_hits - negative_hits
        confidence = min(0.98, round(0.84 + 0.04 * margin, 2))
        return "positive", confidence

    if negative_hits > positive_hits:
        margin = negative_hits - positive_hits
        confidence = min(0.98, round(0.84 + 0.04 * margin, 2))
        return "negative", confidence

    return "neutral", 0.60
