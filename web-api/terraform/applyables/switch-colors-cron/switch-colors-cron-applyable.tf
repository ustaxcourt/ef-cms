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
  source                            = "../../modules/switch-colors-cron"
  aws_region                        = "us-east-1"
  environment                       = var.environment
  circle_machine_user_token         = var.circle_machine_user_token
  circle_workflow_id                = var.circle_workflow_id
  gha_deployment_dispatch_secret_id = var.gha_deployment_dispatch_secret_id
  github_repository                 = var.github_repository
  switch_workflow_file              = var.switch_workflow_file
}
