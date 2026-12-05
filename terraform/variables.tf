variable "project_name" {
  type        = string
  default     = "kubesentry"
  description = "Project prefix applied to cloud and Kubernetes resources."

  validation {
    condition     = can(regex("^[a-z0-9-]+$", var.project_name))
    error_message = "project_name must contain only lowercase letters, digits, and hyphens."
  }
}

variable "environment" {
  type        = string
  default     = "dev"
  description = "Target environment name (dev or staging)."

  validation {
    condition     = contains(["dev", "staging"], var.environment)
    error_message = "environment must be either 'dev' or 'staging'."
  }
}

variable "deployment_target" {
  type        = string
  default     = "local"
  description = "Deployment mode: 'local' (free kind/Minikube/Docker Desktop) or 'aws' (creates paid EKS resources)."

  validation {
    condition     = contains(["local", "aws"], var.deployment_target)
    error_message = "deployment_target must be 'local' or 'aws'."
  }
}

variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "AWS region used when deployment_target is 'aws'."
}

variable "vpc_cidr" {
  type        = string
  default     = "10.20.0.0/16"
  description = "CIDR block for the dev VPC."

  validation {
    condition     = can(cidrhost(var.vpc_cidr, 0))
    error_message = "vpc_cidr must be a valid IPv4 CIDR block."
  }
}

variable "public_subnet_cidrs" {
  type        = list(string)
  default     = ["10.20.1.0/24", "10.20.2.0/24"]
  description = "Public subnet CIDRs across two availability zones."

  validation {
    condition     = length(var.public_subnet_cidrs) >= 2
    error_message = "Provide at least two public subnet CIDRs for multi-AZ readiness."
  }
}

variable "private_subnet_cidrs" {
  type        = list(string)
  default     = ["10.20.11.0/24", "10.20.12.0/24"]
  description = "Private subnet CIDRs across two availability zones."

  validation {
    condition     = length(var.private_subnet_cidrs) >= 2
    error_message = "Provide at least two private subnet CIDRs."
  }
}

variable "availability_zones" {
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b"]
  description = "Availability zones used for subnets."
}

variable "kubernetes_version" {
  type        = string
  default     = "1.30"
  description = "Kubernetes control plane version when provisioning EKS."
}

variable "node_instance_type" {
  type        = string
  default     = "t3.small"
  description = "EC2 instance type for dev EKS worker nodes."

  validation {
    condition     = contains(["t3.micro", "t3.small", "t3.medium"], var.node_instance_type)
    error_message = "node_instance_type must be a small dev-scale type (t3.micro, t3.small, t3.medium)."
  }
}

variable "desired_node_count" {
  type        = number
  default     = 2
  description = "Desired number of worker nodes in the dev node group."

  validation {
    condition     = var.desired_node_count >= 1 && var.desired_node_count <= 5
    error_message = "desired_node_count must be between 1 and 5 for dev-scale safety."
  }
}

variable "enable_monitoring_namespace" {
  type        = bool
  default     = false
  description = "Set true to let Terraform manage the kubesentry monitoring namespace on an active cluster."
}

variable "kubeconfig_path" {
  type        = string
  default     = "~/.kube/config"
  description = "Path to kubeconfig used by the Kubernetes provider."
}
