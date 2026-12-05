output "namespace" {
  description = "Managed monitoring namespace, or null when disabled."
  value       = var.enabled ? kubernetes_namespace_v1.kubesentry[0].metadata[0].name : null
}
