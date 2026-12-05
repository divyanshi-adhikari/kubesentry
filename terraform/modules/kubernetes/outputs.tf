output "cluster_name" {
  description = "EKS cluster name, or null when disabled."
  value       = var.enabled ? aws_eks_cluster.this[0].name : null
}

output "cluster_endpoint" {
  description = "EKS API server endpoint, or null when disabled."
  value       = var.enabled ? aws_eks_cluster.this[0].endpoint : null
}
