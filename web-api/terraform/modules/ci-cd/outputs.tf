output "github_actions_deployment_role_arn" {
  value = try(aws_iam_role.github_actions_deployment[0].arn, null)
}
