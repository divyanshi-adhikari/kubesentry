# Screenshots Guide

Capture and save the following screenshots in `docs/screenshots/` after running KubeSentry locally:

1. `01-k8s-pods-ready.png`
   - Terminal output of `kubectl -n kubesentry get all` showing `kubesentry-api` (2/2 Ready), `prometheus`, `grafana`, `alertmanager`, and `kubesentry-agent` running.
2. `02-prometheus-targets.png`
   - Prometheus UI (`http://127.0.0.1:9090/targets`) showing `kubesentry-pods` targets with state `UP`.
3. `03-grafana-service-overview.png`
   - Grafana (`http://127.0.0.1:3000`) showing `KubeSentry Service Overview` dashboard with request rate, error rate, and p95/p99 latency panels populated.
4. `04-alertmanager-firing.png`
   - Prometheus Alerts / Alertmanager UI (`http://127.0.0.1:9093`) showing `HighHttp5xxErrorRate` or `HighP95Latency` firing after running `scripts/test-failures.sh`.
5. `05-remediation-agent-logs.png`
   - Terminal output of `kubectl -n kubesentry logs -l app=kubesentry-agent` or `python -m agent.remediation --once` showing incident detection, dry-run or live restart action, and recovery verification.
6. `06-github-actions-ci.png`
   - GitHub Actions `CI` workflow run showing Ruff, pytest coverage, Docker build, and Trivy scan passing.
