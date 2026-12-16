variable "aws_region" {
  type = string
}

variable "environment" {
  type = string
}

variable "github_actions_dispatch_secret_id" {
  description = "Secrets Manager secret containing a GitHub token with Actions write access."
  type        = string
}

variable "github_repository" {
  type    = string
  default = "ustaxcourt/ef-cms"
}

variable "switch_workflow_file" {
  type    = string
  default = "switch-colors-and-cleanup.yml"
}
