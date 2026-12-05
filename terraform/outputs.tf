output "deployment_target" {
  description = "Configured deployment mode (local or aws)."
  value       = var.deployment_target
}

output "vpc_id" {
  description = "ID of the provisioned VPC (null in local mode)."
  value       = module.network.vpc_id
}

output "public_subnet_ids" {
  description = "IDs of the provisioned public subnets."
  value       = module.network.public_subnet_ids
}

output "private_subnet_ids" {
  description = "IDs of the provisioned private subnets."
  value       = module.network.private_subnet_ids
}

output "eks_cluster_name" {
  description = "EKS cluster name (null in local mode)."
  value       = module.kubernetes.cluster_name
}

output "eks_cluster_endpoint" {
  description = "EKS Kubernetes API endpoint (null in local mode)."
  value       = module.kubernetes.cluster_endpoint
}

output "monitoring_namespace" {
  description = "Kubernetes namespace managed by the monitoring module (null if disabled)."
  value       = module.monitoring.namespace
}
