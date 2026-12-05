variable "deployment_target" {
  type        = string
  default     = "local"
  description = "Set to 'local' for free local clusters or 'aws' to provision EKS (paid)."
}

variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "AWS region when deployment_target = 'aws'."
}

variable "enable_monitoring_namespace" {
  type        = bool
  default     = false
  description = "Set true when applying monitoring namespace scaffolding to an active Kubernetes cluster."
}

variable "kubeconfig_path" {
  type        = string
  default     = "~/.kube/config"
  description = "Path to local kubeconfig."
}
