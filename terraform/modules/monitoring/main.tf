resource "kubernetes_namespace_v1" "kubesentry" {
  count = var.enabled ? 1 : 0

  metadata {
    name = var.namespace
    labels = {
      "app.kubernetes.io/name"    = var.namespace
      "app.kubernetes.io/part-of" = var.namespace
      environment                 = var.environment
      managed-by                  = "terraform"
    }
  }
}

resource "kubernetes_config_map_v1" "monitoring_metadata" {
  count = var.enabled ? 1 : 0

  metadata {
    name      = "kubesentry-monitoring-metadata"
    namespace = kubernetes_namespace_v1.kubesentry[0].metadata[0].name
    labels = {
      "app.kubernetes.io/part-of" = var.namespace
    }
  }

  data = {
    PROMETHEUS_RETENTION = "24h"
    GRAFANA_DATASOURCE   = "http://prometheus.kubesentry.svc.cluster.local:9090"
    ALERTMANAGER_URL     = "http://alertmanager.kubesentry.svc.cluster.local:9093"
  }
}
