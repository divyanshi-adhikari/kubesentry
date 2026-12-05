terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.30"
    }
  }

  # Optional remote state backend (uncomment and replace placeholders when using AWS).
  # Create the S3 bucket and DynamoDB lock table before running `terraform init -migrate-state`.
  #
  # backend "s3" {
  #   bucket         = "REPLACE_WITH_YOUR_TF_STATE_BUCKET"
  #   key            = "kubesentry/dev/terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "kubesentry-terraform-locks"
  #   encrypt        = true
  # }
}
