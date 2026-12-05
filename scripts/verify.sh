#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="kubesentry"
LOCAL_PORT="18000"

echo "=== Pods in namespace '$NAMESPACE' ==="
kubectl -n "$NAMESPACE" get pods -o wide

echo ""
echo "=== Services & Endpoints ==="
kubectl -n "$NAMESPACE" get svc,endpoints

echo ""
echo "=== HPA Status ==="
kubectl -n "$NAMESPACE" get hpa || true

echo ""
echo "=== Recent logs from kubesentry-api ==="
kubectl -n "$NAMESPACE" logs -l app=kubesentry-api --tail=15 || true

echo ""
echo "=== Verifying /health and /predict via temporary port-forward ==="
kubectl -n "$NAMESPACE" port-forward svc/kubesentry-api "${LOCAL_PORT}:8000" >/tmp/kubesentry-pf.log 2>&1 &
PF_PID=$!
trap 'kill "$PF_PID" >/dev/null 2>&1 || true' EXIT

for _ in {1..15}; do
  if curl -sf "http://127.0.0.1:${LOCAL_PORT}/health" >/dev/null; then
    break
  fi
  sleep 1
done

echo "GET /health:"
curl -s -w "\nHTTP %{http_code}\n" "http://127.0.0.1:${LOCAL_PORT}/health"

echo ""
echo "POST /predict:"
curl -s -w "\nHTTP %{http_code}\n" -X POST "http://127.0.0.1:${LOCAL_PORT}/predict" \
  -H "Content-Type: application/json" \
  -d '{"text": "KubeSentry Kubernetes deployment is healthy and fast"}'
