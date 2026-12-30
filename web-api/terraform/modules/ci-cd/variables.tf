variable "lower_env_restore_roles" {
  type = set(string)
}

variable "github_actions_environment" {
  description = "The GitHub Environment name allowed to assume this account's deployment role."
  type        = string

  validation {
    condition = contains([
      "develop",
      "experimental1",
      "experimental2",
      "experimental3",
      "experimental4",
      "experimental5",
      "experimental6",
      "experimental7",
      "experimental8",
      "experimental9",
      "irs",
      "migration",
      "prod",
      "staging",
      "test",
    ], var.github_actions_environment)
    error_message = "The GitHub deployment environment must match an allowlisted DAWSON deployment branch."
  }
}
