terraform {
  required_version = ">= 1.6.0"

  # Optional remote state backend using S3 + DynamoDB locking.
  # Uncomment after creating the S3 bucket and DynamoDB table in AWS.
  #
  # backend "s3" {
  #   bucket         = "REPLACE_WITH_YOUR_TF_STATE_BUCKET"
  #   key            = "kubesentry/dev/terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "kubesentry-terraform-locks"
  #   encrypt        = true
  # }
}
