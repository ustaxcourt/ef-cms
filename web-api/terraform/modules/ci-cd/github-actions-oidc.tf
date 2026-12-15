locals {
  github_actions_oidc_enabled = var.github_actions_environment != ""
}

resource "aws_iam_openid_connect_provider" "github_actions" {
  count = local.github_actions_oidc_enabled ? 1 : 0

  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
}

resource "aws_iam_role" "github_actions_deployment" {
  count = local.github_actions_oidc_enabled ? 1 : 0

  name = "GitHubActionsDeployment"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = "sts:AssumeRoleWithWebIdentity"
      Principal = {
        Federated = aws_iam_openid_connect_provider.github_actions[0].arn
      }
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "repo:ustaxcourt/ef-cms:environment:${var.github_actions_environment}"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "github_actions_deployment_policy" {
  count = local.github_actions_oidc_enabled ? 1 : 0

  role       = aws_iam_role.github_actions_deployment[0].name
  policy_arn = aws_iam_policy.ci_cd_policy.arn
}

resource "aws_iam_role_policy_attachment" "github_actions_route53_policy" {
  count = local.github_actions_oidc_enabled ? 1 : 0

  role       = aws_iam_role.github_actions_deployment[0].name
  policy_arn = aws_iam_policy.ci_cd_route53_policy.arn
}

resource "aws_iam_role_policy_attachment" "github_actions_iam_policy" {
  count = local.github_actions_oidc_enabled ? 1 : 0

  role       = aws_iam_role.github_actions_deployment[0].name
  policy_arn = aws_iam_policy.ci_cd_iam_policy.arn
}
