variable "enabled" {
  type        = bool
  default     = false
  description = "Whether Terraform should manage the monitoring namespace and metadata ConfigMap."
}

variable "namespace" {
  type        = string
  default     = "kubesentry"
  description = "Kubernetes namespace for KubeSentry workloads and monitoring."
}

variable "environment" {
  type        = string
  default     = "dev"
  description = "Environment label attached to monitoring resources."
}
