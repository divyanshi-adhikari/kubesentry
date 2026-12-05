output "deployment_target" {
  value = module.kubesentry_dev.deployment_target
}

output "vpc_id" {
  value = module.kubesentry_dev.vpc_id
}

output "eks_cluster_name" {
  value = module.kubesentry_dev.eks_cluster_name
}

output "monitoring_namespace" {
  value = module.kubesentry_dev.monitoring_namespace
}
