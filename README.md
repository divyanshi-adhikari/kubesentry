# KubeSentry

**Kubernetes-Native Service Monitoring and Automated Remediation Platform**

> [!NOTE]
> **Project Scope:** KubeSentry is a **local/dev-scale learning project** designed for Docker Desktop Kubernetes, kind, or Minikube. It models real-world observability, IaC, CI/CD, and incident-response workflows without requiring paid cloud infrastructure.

---

## Problem Statement

Running containerized APIs on Kubernetes is only half the story—when a service begins returning HTTP 5xx errors, experiencing high tail latency, or failing health probes, platform teams need fast metric visibility, actionable alerts, and safe automated remediation. KubeSentry demonstrates an end-to-end local observability and self-healing loop around a containerized FastAPI inference-style service.

---

## Architecture

```mermaid
flowchart LR
    User["Client / curl"] -->|"HTTP :8000"| API["FastAPI Service (2 Replicas)"]
    API -->|"/metrics"| Prom["Prometheus"]
    Prom -->|"Evaluates rules.yml"| AM["Alertmanager"]
    Prom -->|"PromQL"| Graf["Grafana Dashboards"]
    AM -->|"POST /alerts"| Agent["Remediation Agent"]
    Agent -->|"GET /health"| API
    Agent -->|"Watch Pods / Patch Rollout"| K8s["Kubernetes API"]
    Agent -->|"JSON Incident Log"| Hook["Webhook Placeholder"]
```

For a deeper component breakdown, see [docs/architecture.md](docs/architecture.md).

---

## Tech Stack

- **Application & Agent:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `pydantic-settings`, `prometheus-client`, `httpx`, `kubernetes` Python client
- **Containers:** Multi-stage Docker (`python:3.11-slim`), Docker Compose
- **Orchestration:** Kubernetes (Deployments, Services, ConfigMaps, HPA, Ingress, least-privilege RBAC)
- **Observability:** Prometheus, Alertmanager, Grafana (auto-provisioned datasource + JSON dashboards)
- **Infrastructure as Code:** Terraform (modular `network`, `kubernetes`, and `monitoring` modules + dev environment)
- **CI/CD & Quality:** GitHub Actions, Ruff, Pytest + Coverage, Trivy

---

## Features

- **FastAPI Inference-Style API:** Deterministic local rule-based sentiment classifier (`POST /predict`), liveness/readiness probes (`/health`, `/ready`), Prometheus metrics (`/metrics`), structured JSON logs, and fault-injection endpoints (`/debug/fail`, `/debug/slow`, `/debug/reset`).
- **Observability Stack:** Prometheus scrape configs + 6 alert rules (`HighHttp5xxErrorRate`, `HighP95Latency`, `PodRestartsIncreasing`, `KubeSentryServiceUnavailable`, `HighContainerCpuUsage`, `HighContainerMemoryUsage`), Alertmanager webhook routing, and Grafana service/cluster dashboards.
- **Automated Remediation Agent:** Watches pods, warning events, `/health`, and Prometheus/Alertmanager alerts; defaults to **safe dry-run mode** (`REMEDIATION_ENABLED=false`, `DRY_RUN=true`) and requires `REMEDIATION_ENABLED=true` + `DRY_RUN=false` before restarting or scaling deployments using namespace-scoped RBAC.
- **Cloud-Ready Dev Terraform:** Local-first by default (`deployment_target = "local"`), with optional AWS VPC + EKS modules and commented S3/DynamoDB remote state.
- **CI/CD Pipelines:** Automated Ruff linting, pytest coverage, Docker builds, Trivy vulnerability scanning, and GHCR/Kubernetes CD gated by manual environment approval.

---

## Repository File Guide

| Path | Purpose |
| --- | --- |
| `app/main.py` | FastAPI app entrypoint, JSON logging, CORS, Prometheus middleware, and API routes. |
| `app/config.py` | Environment-based configuration via `pydantic-settings`. |
| `app/models.py` | Pydantic request/response schemas and deterministic rule-based classifier. |
| `app/metrics.py` | Prometheus counters, latency histogram, in-progress gauge, and debug mode gauges. |
| `app/requirements.txt` | Major-version-pinned dependencies for the API and tests. |
| `app/tests/` | Pytest tests for `/health`, `/ready`, `/predict`, `/metrics`, and debug modes. |
| `agent/remediation.py` | Automated remediation engine, watcher loop, `--once` CLI, and `/alerts` webhook receiver. |
| `agent/kubernetes_client.py` | Thin wrapper around Kubernetes `CoreV1Api` and `AppsV1Api` for pod inspection, rollout restarts, and scaling. |
| `agent/alert_handler.py` | Alertmanager/Prometheus alert parser and incident evaluation logic. |
| `agent/notifier.py` | Structured JSON incident logger and configurable webhook dispatcher. |
| `agent/tests/` | Unit tests using mocked Kubernetes API responses (`unittest.mock`). |
| `docker/Dockerfile` | Multi-stage `python:3.11-slim` image with non-root user (`UID 10001`), `HEALTHCHECK`, and `--target agent`. |
| `docker/docker-compose.yml` | Local Compose file to run `kubesentry-api` on port `8000`. |
| `docker/.dockerignore` | Build exclusion patterns matching the repository structure. |
| `k8s/namespace.yaml` | Defines the `kubesentry` Kubernetes namespace. |
| `k8s/app/` | FastAPI Deployment (2 replicas, probes, limits), Service, ConfigMap, HPA, and Ingress. |
| `k8s/monitoring/` | Prometheus, Grafana, and Alertmanager deployments, services, and configs/rules. |
| `k8s/agent/` | Least-privilege namespace `Role`/`RoleBinding` and Deployment/Service for the remediation agent. |
| `terraform/` | Root Terraform configuration, `network`/`kubernetes`/`monitoring` modules, `environments/dev/`, and `terraform/README.md`. |
| `scripts/` | Bash automation scripts for local checks, deployment, failure testing, verification, and cleanup. |
| `.github/workflows/ci.yaml` | CI pipeline: Ruff, pytest with coverage, Docker build, Trivy scan, and artifact uploads. |
| `.github/workflows/cd.yaml` | CD pipeline: GHCR push, manual `dev-approval` environment gate, `kubectl` deploy, and `/health` smoke test. |
| `docs/` | Architecture notes, incident runbook, simulated postmortem, Grafana JSON dashboards, and screenshot checklist. |
| `.env.example` | Safe local/dev environment variable template with placeholder webhook URLs. |
| `Makefile` | Common developer shortcuts (`install`, `test`, `lint`, `run`, `docker-build`, `k8s-deploy`, `verify`). |

---

## Local Setup (Python)

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r app/requirements.txt -r agent/requirements.txt
cp .env.example .env             # Optional: customize local env vars

# Lint & test both app and agent
ruff check app agent
pytest app/tests agent/tests -v --cov=app --cov=agent --cov-report=term-missing

# Start the FastAPI service
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Test endpoints locally:
```bash
curl -s http://127.0.0.1:8000/health
curl -s http://127.0.0.1:8000/ready
curl -s -X POST http://127.0.0.1:8000/predict -H "Content-Type: application/json" -d '{"text": "KubeSentry is fast and reliable"}'
curl -s http://127.0.0.1:8000/metrics | head -n 20
```

---

## Docker Setup

```bash
# Build and run the FastAPI container
docker build -f docker/Dockerfile -t kubesentry-api:local .
docker run -d --name kubesentry-api -p 8000:8000 kubesentry-api:local

# Or run with Docker Compose
docker compose -f docker/docker-compose.yml up --build -d

# Inspect container user, health, and JSON logs
docker exec kubesentry-api id
docker ps
docker logs kubesentry-api
```

---

## Kubernetes Deployment (Local Cluster)

Works with **Docker Desktop Kubernetes**, **Minikube**, or **kind**:

```bash
# 1. Verify Docker, kubectl, and cluster connectivity
./scripts/setup-local.sh

# 2. Build local images and deploy app + monitoring + remediation agent
./scripts/deploy-local.sh

# 3. Verify pods, services, logs, and /health + /predict
./scripts/verify.sh
```

> [!NOTE]
> `k8s/app/ingress.yaml` targets an `nginx` Ingress controller at `kubesentry.local`. On local clusters without an Ingress controller, access services using `kubectl -n kubesentry port-forward`.

To remove all cluster resources:
```bash
./scripts/cleanup.sh
```

---

## Monitoring (Prometheus, Grafana, Alertmanager)

Port-forward each UI from the `kubesentry` namespace:

```bash
# Prometheus (http://127.0.0.1:9090)
kubectl -n kubesentry port-forward svc/prometheus 9090:9090

# Alertmanager (http://127.0.0.1:9093)
kubectl -n kubesentry port-forward svc/alertmanager 9093:9093

# Grafana (http://127.0.0.1:3000)
kubectl -n kubesentry port-forward svc/grafana 3000:3000
```

Import the dashboards in Grafana (**Dashboards → Import → Upload dashboard JSON file**):
- [docs/grafana/service-overview-dashboard.json](docs/grafana/service-overview-dashboard.json)
- [docs/grafana/kubernetes-cluster-overview-dashboard.json](docs/grafana/kubernetes-cluster-overview-dashboard.json)

---

## Failure Testing & Automated Remediation

### 1. Trigger Faults
```bash
./scripts/test-failures.sh
```
Or manually via port-forward (`kubectl -n kubesentry port-forward svc/kubesentry-api 8000:8000`):
```bash
curl -s "http://127.0.0.1:8000/debug/slow?delay_ms=700"
curl -s http://127.0.0.1:8000/debug/fail
curl -s http://127.0.0.1:8000/debug/reset
```

### 2. Run Remediation Agent (Dry-Run by Default)
```bash
# Single inspection cycle against local FastAPI + kubeconfig (safe dry-run)
HEALTHCHECK_URL=http://127.0.0.1:8000/health python -m agent.remediation --once
```
To allow live restarts inside Kubernetes, explicitly set both `REMEDIATION_ENABLED=true` and `DRY_RUN=false` in `k8s/agent/remediation-agent-deployment.yaml` (or environment variables).

---

## Terraform Infrastructure as Code

Terraform defaults to `deployment_target = "local"` so no paid cloud resources are provisioned automatically. See [terraform/README.md](terraform/README.md) for full details and AWS cost warnings.

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
```

---

## CI/CD Workflows

- **CI ([.github/workflows/ci.yaml](.github/workflows/ci.yaml)):** Triggers on `push` and `pull_request` to `main`. Runs Ruff, Pytest with XML coverage artifact, builds API & Agent Docker images, runs Trivy `CRITICAL,HIGH` scan, and uploads scan artifacts.
- **CD ([.github/workflows/cd.yaml](.github/workflows/cd.yaml)):** Triggers after `CI` succeeds on `main` (or via `workflow_dispatch`). Pushes images to `ghcr.io` using `GITHUB_TOKEN`, pauses for manual approval on the `dev-approval` GitHub Environment, and deploys to Kubernetes if `KUBECONFIG_B64` secret is configured.

**Required GitHub Secrets / Settings for CD:**
- `GITHUB_TOKEN` (built-in) with `packages: write` permission for GHCR.
- `KUBECONFIG_B64` (optional base64-encoded kubeconfig for cluster deployment).
- GitHub Environment named `dev-approval` with required reviewers enabled.

---

## Screenshots

Save your local verification screenshots under `docs/screenshots/` using the checklist in [docs/screenshots/README.md](docs/screenshots/README.md):

| Screenshot | File Placeholder |
| --- | --- |
| Kubernetes Pods Ready | `docs/screenshots/01-k8s-pods-ready.png` |
| Prometheus Targets Up | `docs/screenshots/02-prometheus-targets.png` |
| Grafana Service Overview | `docs/screenshots/03-grafana-service-overview.png` |
| Alertmanager Firing Alert | `docs/screenshots/04-alertmanager-firing.png` |
| Remediation Agent Incident Logs | `docs/screenshots/05-remediation-agent-logs.png` |
| GitHub Actions CI Run | `docs/screenshots/06-github-actions-ci.png` |

---

## Limitations

- Built for **local/dev-scale** clusters (`emptyDir` storage for Prometheus/Grafana, single-replica monitoring pods, anonymous local Grafana viewer/admin access).
- `/predict` uses a lightweight deterministic rule-based classifier rather than a real ML model to keep dependencies small and free of paid APIs.
- Container CPU/memory and `kube_pod_container_status_restarts_total` panels require kubelet cAdvisor access and `kube-state-metrics` in the cluster.
- Fault-injection flags (`/debug/fail`, `/debug/slow`) are stored in-memory per pod, so a container restart naturally clears them.

## Future Improvements

- Add `kube-state-metrics` and Prometheus Operator (`ServiceMonitor` / `PrometheusRule`) manifests.
- Persist Prometheus/Grafana data with `PersistentVolumeClaim`s and move Grafana credentials to Kubernetes `Secret`s.
- Add remediation cooldown windows, backoff limits, and Slack/PagerDuty secret templates.
- Add integration tests against an ephemeral `kind` cluster inside GitHub Actions.

---

## Resume-Ready Project Description

**KubeSentry — Kubernetes Service Monitoring & Automated Remediation Platform** *(Local/Dev-Scale Project)*
- Built a containerized Python 3.11 / FastAPI inference-style API with structured JSON logging, health/readiness probes, fault-injection endpoints, and custom Prometheus metrics (`prometheus-client`).
- Deployed a 2-replica Kubernetes workload with HPA, least-privilege RBAC, Prometheus alerting rules, Alertmanager webhook routing, and Grafana dashboards.
- Implemented an automated Python remediation agent (`kubernetes` client) with dry-run safety defaults, deployment rollout restarts, recovery verification, and mocked unit tests (`pytest`).
- Authored modular Terraform configurations (`network`, `kubernetes`, `monitoring`) and GitHub Actions CI/CD pipelines (Ruff, Pytest coverage, Docker build, Trivy scan, GHCR push).
