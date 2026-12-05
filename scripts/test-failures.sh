#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="kubesentry"
LOCAL_PORT="18001"

echo "=== Starting port-forward to svc/kubesentry-api on localhost:${LOCAL_PORT} ==="
kubectl -n "$NAMESPACE" port-forward svc/kubesentry-api "${LOCAL_PORT}:8000" >/tmp/kubesentry-failtest-pf.log 2>&1 &
PF_PID=$!
trap 'kill "$PF_PID" >/dev/null 2>&1 || true' EXIT

for _ in {1..15}; do
  if curl -sf "http://127.0.0.1:${LOCAL_PORT}/health" >/dev/null; then
    break
  fi
  sleep 1
done

echo "1) Enabling slow mode (delay_ms=700) to test latency metrics & alerts..."
curl -s "http://127.0.0.1:${LOCAL_PORT}/debug/slow?delay_ms=700"
echo ""

for i in {1..5}; do
  echo "Slow request #$i:"
  curl -s -X POST "http://127.0.0.1:${LOCAL_PORT}/predict" \
    -H "Content-Type: application/json" \
    -d '{"text": "testing slow latency alert threshold"}'
  echo ""
done

echo "2) Resetting slow mode..."
curl -s "http://127.0.0.1:${LOCAL_PORT}/debug/reset"
echo ""

echo "3) Enabling fail mode (/debug/fail) on target pod..."
curl -s "http://127.0.0.1:${LOCAL_PORT}/debug/fail"
echo ""

echo "4) Sending requests to generate HTTP 5xx errors and probe failures..."
for i in {1..5}; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST "http://127.0.0.1:${LOCAL_PORT}/predict" \
    -H "Content-Type: application/json" \
    -d '{"text": "testing failure alert"}')
  echo "POST /predict #$i -> HTTP $code"
done

echo "Checking /health (expected 503 when hitting affected pod):"
curl -s -w "\nHTTP %{http_code}\n" "http://127.0.0.1:${LOCAL_PORT}/health" || true

echo ""
echo "Tip: Watch Kubernetes restart the failing pod with:"
echo "  kubectl -n $NAMESPACE get pods -w"
echo "Or reset immediately via:"
echo "  curl http://127.0.0.1:${LOCAL_PORT}/debug/reset"
