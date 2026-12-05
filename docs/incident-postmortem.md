# Simulated Incident Postmortem: High Error Rate Caused by an Unhealthy Pod

> **Note:** This is a realistic simulated postmortem generated from local failure-injection testing (`GET /debug/fail`) to document KubeSentry's observability and automated remediation workflow.

## Incident Summary

- **Incident ID:** `KS-SIM-001`
- **Severity:** SEV-2 (Partial Service Degradation)
- **Service:** `kubesentry-api` (`namespace: kubesentry`)
- **Duration:** ~3 minutes (detection + rollout + verification)
- **Root Cause:** Simulated in-memory failure state (`fail_mode=True`) triggered on an API pod via `/debug/fail`, causing HTTP `500` responses on `/predict` and `503` responses on `/health` and `/ready`.

## Timeline (Simulated Exercise)

| Time (Offset) | Event |
| --- | --- |
| `T+00:00` | Fault injected on a `kubesentry-api` pod via `GET /debug/fail`. |
| `T+00:15` | Readiness probe (`/ready`) fails 3 consecutive checks (`periodSeconds: 5`); Kubernetes removes the unhealthy pod from `Service/kubesentry-api` endpoints. |
| `T+00:30` | Liveness probe (`/health`) fails 3 consecutive checks (`periodSeconds: 10`); kubelet restarts the failing container. |
| `T+02:00` | Prometheus evaluates `HighHttp5xxErrorRate` (> 5% 5xx for 2m) and fires an alert to Alertmanager. |
| `T+02:15` | Alertmanager delivers webhook payload to `kubesentry-agent` (`POST /alerts`). |
| `T+02:20` | Remediation agent logs the structured incident and (when `REMEDIATION_ENABLED=true` and `DRY_RUN=false`) patches `deployment/kubesentry-api` with `kubectl.kubernetes.io/restartedAt`. |
| `T+03:00` | New pods pass `/ready` and `/health` checks (`200 OK`); agent verifies recovery and Alertmanager resolves the alert. |

## What Went Well

- Structured JSON logs made it straightforward to correlate `500`/`503` responses with the `/debug/fail` warning log.
- Readiness probes isolated traffic away from the degraded pod before full service outage occurred.
- Prometheus + Alertmanager + remediation agent operated cleanly with least-privilege RBAC and safe dry-run defaults.

## Action Items

1. Keep `REMEDIATION_ENABLED=false` and `DRY_RUN=true` as safe defaults in version control; enable active remediation explicitly per environment.
2. Add a cooldown window or flap guard in future versions of the remediation agent to avoid repeated restarts during persistent bad deployments.
3. Capture Grafana and Alertmanager screenshots during each failure drill for portfolio verification (`docs/screenshots/`).
