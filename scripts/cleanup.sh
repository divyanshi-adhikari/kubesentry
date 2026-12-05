#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="kubesentry"

if [[ "${1:-}" != "-y" && "${1:-}" != "--yes" ]]; then
  read -r -p "Delete all KubeSentry Kubernetes resources in namespace '$NAMESPACE'? [y/N] " reply
  if [[ ! "$reply" =~ ^[Yy]$ ]]; then
    echo "Cleanup cancelled."
    exit 0
  fi
fi

echo "=== Deleting KubeSentry resources ==="
kubectl delete -f k8s/agent/ --ignore-not-found=true 2>/dev/null || true
kubectl delete -f k8s/monitoring/ --ignore-not-found=true 2>/dev/null || true
kubectl delete -f k8s/app/ --ignore-not-found=true 2>/dev/null || true
kubectl delete -f k8s/namespace.yaml --ignore-not-found=true 2>/dev/null || true

echo "[OK] Cleanup complete."
