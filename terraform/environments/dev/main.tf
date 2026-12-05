module "kubesentry_dev" {
  source = "../.."

  project_name                = "kubesentry"
  environment                 = "dev"
  deployment_target           = var.deployment_target
  aws_region                  = var.aws_region
  enable_monitoring_namespace = var.enable_monitoring_namespace
  kubeconfig_path             = var.kubeconfig_path
}
