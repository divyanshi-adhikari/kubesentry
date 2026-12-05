# KubeSentry Terraform Infrastructure

This directory provides modular, dev-scale Terraform configuration that defaults to **free local development** (`deployment_target = "local"`) while keeping cloud-ready AWS EKS modules available for optional learning or cloud deployment.

> [!WARNING]
> **Cost Warning**: Setting `deployment_target = "aws"` provisions an Amazon EKS control plane (~$0.10/hour) and EC2 worker nodes (`t3.small` x 2 by default), which **incur AWS charges**. Never run `terraform apply` with `deployment_target = "aws"` unless you intentionally want paid cloud resources and plan to run `terraform destroy` afterward.

## Module Overview

| Module / Path | What It Provisions |
| --- | --- |
| `modules/network/` | AWS VPC (`10.20.0.0/16`), Internet Gateway, 2 public subnets, 2 private subnets, public route table, and security group (when `enabled = true`). |
| `modules/kubernetes/` | EKS cluster IAM role, worker node IAM role, `aws_eks_cluster`, and dev-scale `aws_eks_node_group` (`t3.small`). |
| `modules/monitoring/` | Kubernetes `kubesentry` namespace and `kubesentry-monitoring-metadata` ConfigMap via the `kubernetes` provider. |
| `environments/dev/` | Dev environment wrapper with `terraform.tfvars.example` and optional S3 + DynamoDB remote state backend. |

## Usage

### 1. Format & Validate (No Cloud Credentials Required)

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
```

### 2. Local Kubernetes Namespace Mode (Free, Requires kind / Minikube / Docker Desktop)

```bash
cd terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
# Optionally set enable_monitoring_namespace = true in terraform.tfvars
terraform init
terraform plan
terraform apply
```

### 3. Optional AWS EKS Dev Deployment (Paid)

1. Export AWS credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, or `aws sso login`).
2. Set `deployment_target = "aws"` in `terraform/environments/dev/terraform.tfvars`.
3. Run:
   ```bash
   cd terraform/environments/dev
   terraform init
   terraform plan
   terraform apply
   ```

### 4. Optional Remote State (S3 + DynamoDB)

1. Create an S3 bucket (with versioning and encryption enabled) and a DynamoDB table with partition key `LockID` (String).
2. Uncomment the `backend "s3"` block in `versions.tf` or `environments/dev/versions.tf` and replace `REPLACE_WITH_YOUR_TF_STATE_BUCKET`.
3. Run `terraform init -migrate-state`.

### 5. Cleanup (Destroy Provisioned Resources)

```bash
cd terraform/environments/dev
terraform destroy
```
