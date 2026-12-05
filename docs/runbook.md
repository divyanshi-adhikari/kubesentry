# KubeSentry Incident Runbook

Use this runbook when alerts fire in Prometheus/Alertmanager or when pods in the `kubesentry` namespace degrade.

---

## 1. `HighHttp5xxErrorRate` (Critical)

- **Trigger:** HTTP `5xx` error rate > 5% over 2 minutes.
- **Diagnosis:**
  ```bash
  kubectl -n kubesentry get pods -o wide
  kubectl -n kubesentry logs -l app=kubesentry-api --tail=50
  kubectl -n kubesentry port-forward svc/kubesentry-api 8000:8000
  curl -i http://127.0.0.1:8000/health
  ```
- **Common Causes:**
  - Simulated failure mode active (`/debug/fail` was called).
  - Application exception or bad ConfigMap value.
- **Remediation:**
  1. If testing fault injection, reset via `curl http://127.0.0.1:8000/debug/reset`.
  2. Otherwise perform a rolling restart:
     ```bash
     kubectl -n kubesentry rollout restart deployment/kubesentry-api
     kubectl -n kubesentry rollout status deployment/kubesentry-api
     ```

---

## 2. `HighP95Latency` (Warning)

- **Trigger:** p95 request latency > 500 ms for 5 minutes.
- **Diagnosis:**
  ```bash
  curl -s http://127.0.0.1:8000/metrics | grep kubesentry_debug_slow_mode
  kubectl -n kubesentry top pods || true
  ```
- **Common Causes:**
  - Simulated slow mode enabled via `/debug/slow`.
  - CPU throttling under load.
- **Remediation:**
  1. Reset debug mode: `curl http://127.0.0.1:8000/debug/reset`.
  2. Verify HPA scaling or increase CPU limits/replicas if sustained load is legitimate.

---

## 3. `PodRestartsIncreasing` / `CrashLoopBackOff`

- **Trigger:** Container restart count increasing in `kubesentry`.
- **Diagnosis:**
  ```bash
  kubectl -n kubesentry describe pod -l app=kubesentry-api
  kubectl -n kubesentry logs -l app=kubesentry-api --previous --tail=50
  kubectl -n kubesentry get events --sort-by='.lastTimestamp'
  ```
- **Remediation:**
  - Inspect `Last State` exit code (`137` indicates OOMKilled; increase memory limits in `k8s/app/deployment.yaml`).
  - If liveness probes failed due to `/debug/fail`, Kubernetes automatically clears in-memory state on container restart.

---

## 4. `KubeSentryServiceUnavailable` (Critical)

- **Trigger:** Zero healthy `kubesentry-pods` scrape targets in Prometheus for 1 minute.
- **Diagnosis:**
  ```bash
  kubectl -n kubesentry get deploy,rs,pods,endpoints
  ```
- **Remediation:**
  - Check image pull errors (`ErrImagePull` / `ImagePullBackOff`) on local clusters and ensure `kubesentry-api:local` is loaded into kind/Minikube.
  - Verify `kubesentry-agent` logs for automated restart & recovery status:
    ```bash
    kubectl -n kubesentry logs -l app=kubesentry-agent --tail=30
    ```

---

## 5. `HighContainerCpuUsage` / `HighContainerMemoryUsage`

- **Trigger:** Container CPU > 400m or working set memory > ~205 MiB for 3 minutes.
- **Diagnosis:**
  ```bash
  kubectl -n kubesentry get hpa
  kubectl -n kubesentry top pods
  ```
- **Remediation:**
  - Confirm `kubesentry-api-hpa` is scaling replicas up (requires `metrics-server` in local clusters).
  - If `REMEDIATION_ENABLED=true` and `DRY_RUN=false`, the remediation agent scales the deployment by +1 replica up to `MAX_REPLICAS=5`.
