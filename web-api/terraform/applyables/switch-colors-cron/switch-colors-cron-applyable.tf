provider "aws" {
  region = "us-east-1"
}

terraform {
  backend "s3" {
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.74.0"
    }
  }
}

module "switch-colors-cron" {
  source                             = "../../modules/switch-colors-cron"
  aws_region                         = "us-east-1"
  environment                        = var.environment
  github_deployment_review_secret_id = var.github_deployment_review_secret_id
  github_environment                 = var.github_environment
  github_repository                  = var.github_repository
  github_workflow_file               = var.github_workflow_file
}
