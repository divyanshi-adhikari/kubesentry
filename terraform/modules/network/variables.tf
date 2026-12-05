variable "enabled" {
  type        = bool
  default     = false
  description = "Whether to provision AWS VPC and networking resources."
}

variable "project_name" {
  type        = string
  description = "Project prefix for resource naming."
}

variable "environment" {
  type        = string
  description = "Environment tag (e.g., dev)."
}

variable "vpc_cidr" {
  type        = string
  description = "VPC IPv4 CIDR block."
}

variable "public_subnet_cidrs" {
  type        = list(string)
  description = "List of public subnet CIDR blocks."
}

variable "private_subnet_cidrs" {
  type        = list(string)
  description = "List of private subnet CIDR blocks."
}

variable "availability_zones" {
  type        = list(string)
  description = "Availability zones aligned with subnet CIDRs."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Common resource tags."
}
