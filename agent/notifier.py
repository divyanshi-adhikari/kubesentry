"""Structured incident logging and configurable webhook notifications."""

import json
import logging
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

logger = logging.getLogger("kubesentry.agent.notifier")

PLACEHOLDER_HOSTS = ("example.com", "placeholder")


class WebhookNotifier:
    """Dispatches incident summaries to a webhook URL and records structured logs."""

    def __init__(
        self,
        webhook_url: str,
        incident_log_path: str = "",
        http_client: httpx.Client | None = None,
    ) -> None:
        self.webhook_url = webhook_url.strip()
        self.incident_log_path = incident_log_path.strip()
        self._http_client = http_client

    def _is_placeholder_webhook(self) -> bool:
        if not self.webhook_url:
            return True
        lowered = self.webhook_url.lower()
        return any(host in lowered for host in PLACEHOLDER_HOSTS)

    def write_incident_log(self, incident: dict[str, Any]) -> dict[str, Any]:
        """Emit a structured JSON incident entry to logger and optional log file."""
        entry = {
            "timestamp": datetime.now(UTC).isoformat(),
            **incident,
        }
        serialized = json.dumps(entry)
        logger.info("INCIDENT_LOG %s", serialized)

        if self.incident_log_path:
            path = Path(self.incident_log_path)
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("a", encoding="utf-8") as handle:
                handle.write(serialized + "\n")
        return entry

    def send(self, incident: dict[str, Any], dry_run: bool = True) -> dict[str, Any]:
        """Send an incident notification to the configured webhook (or log in dry-run/placeholder)."""
        logged_entry = self.write_incident_log(incident)

        if dry_run or self._is_placeholder_webhook():
            reason = "dry_run" if dry_run else "placeholder_webhook_url"
            return {"sent": False, "skipped_reason": reason, "incident": logged_entry}

        try:
            if self._http_client is not None:
                response = self._http_client.post(self.webhook_url, json=logged_entry, timeout=5.0)
            else:
                response = httpx.post(self.webhook_url, json=logged_entry, timeout=5.0)
            response.raise_for_status()
            return {"sent": True, "status_code": response.status_code, "incident": logged_entry}
        except httpx.HTTPError as exc:
            logger.warning("Webhook delivery failed: %s", exc)
            return {"sent": False, "error": str(exc), "incident": logged_entry}
