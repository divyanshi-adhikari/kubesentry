# KubeSentry Architecture

> **Scope Note:** KubeSentry is a local/dev-scale learning platform designed to run on Docker Desktop Kubernetes, kind, or Minikube while modeling real-world observability and incident-response workflows.

## System Overview

```mermaid
flowchart LR
    Client["Client / Load Test"] -->|"HTTP :8000"| API["FastAPI Service (2 Replicas)"]
    API -->|"/metrics (15s scrape)"| Prom["Prometheus"]
    Prom -->|"Evaluates rules.yml"| AM["Alertmanager"]
    Prom -->|"PromQL"| Graf["Grafana Dashboards"]
    AM -->|"POST /alerts"| Agent["Remediation Agent"]
    Agent -->|"GET /health"| API
    Agent -->|"Watch Pods & Events / Patch Rollout"| K8s["Kubernetes API Server"]
    Agent -->|"Structured JSON Incident"| Webhook["Webhook Placeholder / Logs"]
```

## Components

1. **Inference API (`app/`)**
   - Stateless FastAPI service exposing `/health`, `/ready`, `/predict`, `/metrics`, and fault-injection routes (`/debug/fail`, `/debug/slow`, `/debug/reset`).
   - Uses a deterministic rule-based classifier (`app/models.py`) so testing requires zero external paid AI APIs.
   - Emits single-line JSON logs via `JsonLogFormatter` for straightforward container log aggregation.
   - Exposes `kubesentry_http_requests_total`, `kubesentry_http_request_duration_seconds`, `kubesentry_http_errors_total`, `kubesentry_http_requests_in_progress`, and prediction/debug metrics via `prometheus-client`.

2. **Kubernetes Workload Layer (`k8s/app/`)**
   - Runs 2 non-root replicas (`UID 10001`) with CPU/memory requests and limits.
   - Uses `/health` for `livenessProbe` and `/ready` for `readinessProbe` so failing pods are removed from Service endpoints and restarted by kubelet.
   - Configures an `autoscaling/v2` `HorizontalPodAutoscaler` targeting 70% CPU utilization (`minReplicas: 2`, `maxReplicas: 5`).

3. **Observability Stack (`k8s/monitoring/`)**
   - **Prometheus** discovers pods via `kubernetes_sd_configs` (`prometheus.io/scrape: "true"`) and optionally scrapes node/cAdvisor metrics.
   - **Alertmanager** receives firing alerts (`HighHttp5xxErrorRate`, `HighP95Latency`, `PodRestartsIncreasing`, `KubeSentryServiceUnavailable`, `HighContainerCpuUsage`, `HighContainerMemoryUsage`) and routes them to the remediation agent webhook.
   - **Grafana** auto-provisions the Prometheus datasource and uses version-controlled dashboard JSONs in `docs/grafana/`.

4. **Automated Remediation Agent (`agent/`, `k8s/agent/`)**
   - Runs as a background watcher + FastAPI `/alerts` webhook receiver.
   - Defaults to **dry-run mode** (`REMEDIATION_ENABLED=false`, `DRY_RUN=true`) so no cluster mutation occurs unless explicitly enabled.
   - Uses a namespace-scoped `Role` (`pods`, `events` read-only; `deployments`, `deployments/scale` `get/list/watch/patch`) rather than `cluster-admin`.
   - After triggering a rolling restart or scale-up, verifies recovery by checking `ready_replicas`, pod readiness, and HTTP `200` from `/health`.

5. **Infrastructure as Code (`terraform/`)**
   - Defaults to `deployment_target = "local"` to prevent accidental cloud billing.
   - Provides modular `network`, `kubernetes` (EKS), and `monitoring` modules for optional AWS dev provisioning.
