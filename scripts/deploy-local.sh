#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NAMESPACE="kubesentry"
API_IMAGE="kubesentry-api:local"
AGENT_IMAGE="kubesentry-agent:local"

cd "$ROOT_DIR"

echo "=== Building local Docker images ==="
docker build -f docker/Dockerfile -t "$API_IMAGE" .

if [[ -f "agent/remediation.py" ]]; then
  docker build -f docker/Dockerfile --target agent -t "$AGENT_IMAGE" .
fi

CURRENT_CTX="$(kubectl config current-context 2>/dev/null || echo "")"
if [[ "$CURRENT_CTX" == kind-* ]] && command -v kind >/dev/null 2>&1; then
  CLUSTER_NAME="${CURRENT_CTX#kind-}"
  echo "=== Loading local images into kind cluster '$CLUSTER_NAME' ==="
  kind load docker-image "$API_IMAGE" --name "$CLUSTER_NAME"
  if [[ -f "agent/remediation.py" ]]; then
    kind load docker-image "$AGENT_IMAGE" --name "$CLUSTER_NAME"
  fi
elif [[ "$CURRENT_CTX" == "minikube" ]] && command -v minikube >/dev/null 2>&1; then
  echo "=== Loading local images into minikube ==="
  minikube image load "$API_IMAGE"
  if [[ -f "agent/remediation.py" ]]; then
    minikube image load "$AGENT_IMAGE"
  fi
fi

echo "=== Applying Kubernetes namespace and app manifests ==="
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/app/

if compgen -G "k8s/monitoring/*.yaml" >/dev/null; then
  echo "=== Applying monitoring stack manifests ==="
  kubectl apply -f k8s/monitoring/
fi

if compgen -G "k8s/agent/*.yaml" >/dev/null; then
  echo "=== Applying remediation agent manifests ==="
  kubectl apply -f k8s/agent/
fi

echo "=== Waiting for kubesentry-api rollout ==="
kubectl -n "$NAMESPACE" rollout status deployment/kubesentry-api --timeout=120s

echo "=== Deployment complete ==="
kubectl -n "$NAMESPACE" get all
