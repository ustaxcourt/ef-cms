variable "aws_region" {
  type = string
}

variable "environment" {
  type = string
}

variable "circle_machine_user_token" {
  description = "CircleCI API token used while the production deployment is owned by CircleCI."
  type        = string
  default     = ""
}

variable "circle_workflow_id" {
  description = "CircleCI workflow ID to approve while the production deployment is owned by CircleCI."
  type        = string
  default     = ""
}

variable "gha_deployment_dispatch_secret_id" {
  description = "Secrets Manager secret containing the GitHub App client ID and private key used to mint installation tokens."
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
