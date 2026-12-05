#!/usr/bin/env bash
set -euo pipefail

echo "=== KubeSentry Local Environment Check ==="

missing=0
for tool in docker kubectl python3 curl; do
  if command -v "$tool" >/dev/null 2>&1; then
    echo "[OK] $tool found: $(command -v "$tool")"
  else
    echo "[MISSING] $tool is not installed or not in PATH"
    missing=1
  fi
done

if command -v kind >/dev/null 2>&1; then
  echo "[INFO] kind detected: $(kind version)"
fi

if command -v minikube >/dev/null 2>&1; then
  echo "[INFO] minikube detected: $(minikube version --short 2>/dev/null || true)"
fi

if [[ "$missing" -ne 0 ]]; then
  echo ""
  echo "Please install the missing tools above before deploying locally."
  exit 1
fi

echo ""
echo "Checking Docker daemon..."
if ! docker info >/dev/null 2>&1; then
  echo "[ERROR] Docker daemon is not running. Start Docker Desktop or dockerd."
  exit 1
fi
echo "[OK] Docker daemon is reachable"

echo ""
echo "Checking Kubernetes cluster connectivity..."
if ! kubectl cluster-info >/dev/null 2>&1; then
  echo "[ERROR] No active Kubernetes cluster found."
  echo "Enable Kubernetes in Docker Desktop, or run 'minikube start' or 'kind create cluster'."
  exit 1
fi

echo "[OK] Current kubectl context: $(kubectl config current-context)"
kubectl get nodes -o wide
