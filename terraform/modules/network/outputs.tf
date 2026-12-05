output "vpc_id" {
  description = "Provisioned VPC ID, or null when disabled."
  value       = var.enabled ? aws_vpc.this[0].id : null
}

output "public_subnet_ids" {
  description = "Provisioned public subnet IDs."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "Provisioned private subnet IDs."
  value       = aws_subnet.private[*].id
}

output "app_security_group_id" {
  description = "Security group ID for application workloads."
  value       = var.enabled ? aws_security_group.app[0].id : null
}
