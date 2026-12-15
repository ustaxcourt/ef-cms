variable "aws_region" {
  type = string
}

variable "environment" {
  type = string
}

variable "github_deployment_review_secret_id" {
  description = "Secrets Manager secret containing the GitHub environment reviewer token."
  type        = string
}

variable "github_environment" {
  type    = string
}

variable "github_repository" {
  type    = string
  default = "ustaxcourt/ef-cms"
}

variable "github_workflow_file" {
  type    = string
  default = "build-and-deploy.yml"
}
