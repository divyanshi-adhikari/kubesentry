variable "enabled" {
  type        = bool
  default     = false
  description = "Whether to provision an AWS EKS cluster (incurs AWS charges)."
}

variable "project_name" {
  type        = string
  description = "Project prefix for cluster and IAM role names."
}

variable "environment" {
  type        = string
  description = "Target environment name."
}

variable "kubernetes_version" {
  type        = string
  default     = "1.30"
  description = "EKS Kubernetes version."
}

variable "subnet_ids" {
  type        = list(string)
  default     = []
  description = "Subnet IDs attached to the EKS control plane."
}

variable "node_subnet_ids" {
  type        = list(string)
  default     = []
  description = "Subnet IDs for the managed worker node group."
}

variable "node_instance_type" {
  type        = string
  default     = "t3.small"
  description = "EC2 instance type for dev worker nodes."
}

variable "desired_node_count" {
  type        = number
  default     = 2
  description = "Desired worker node count."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Common resource tags."
}
