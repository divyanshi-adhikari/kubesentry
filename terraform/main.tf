locals {
  aws_enabled = var.deployment_target == "aws"
  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

provider "aws" {
  region                      = var.aws_region
  skip_credentials_validation = !local.aws_enabled
  skip_metadata_api_check     = !local.aws_enabled
  skip_requesting_account_id  = !local.aws_enabled
}

provider "kubernetes" {
  config_path = var.kubeconfig_path
}

module "network" {
  source = "./modules/network"

  enabled              = local.aws_enabled
  project_name         = var.project_name
  environment          = var.environment
  vpc_cidr             = var.vpc_cidr
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  availability_zones   = var.availability_zones
  tags                 = local.common_tags
}

module "kubernetes" {
  source = "./modules/kubernetes"

  enabled            = local.aws_enabled
  project_name       = var.project_name
  environment        = var.environment
  kubernetes_version = var.kubernetes_version
  subnet_ids         = concat(module.network.public_subnet_ids, module.network.private_subnet_ids)
  node_subnet_ids    = module.network.public_subnet_ids
  node_instance_type = var.node_instance_type
  desired_node_count = var.desired_node_count
  tags               = local.common_tags
}

module "monitoring" {
  source = "./modules/monitoring"

  enabled     = var.enable_monitoring_namespace
  namespace   = var.project_name
  environment = var.environment
}
