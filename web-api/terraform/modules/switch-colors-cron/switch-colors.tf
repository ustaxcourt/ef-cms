data "aws_caller_identity" "current" {}

resource "aws_iam_role" "switch_colors_lambda_role" {
  name = "switch_colors_cron_lambda_role_${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Effect = "Allow"
    }]
  })
}

resource "aws_iam_role_policy" "switch_colors_lambda_policy" {
  name = "lambda_policy_${var.environment}"
  role = aws_iam_role.switch_colors_lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents",
          "logs:DescribeLogStreams"
        ]
        Resource = "arn:aws:logs:*:*:*"
      },
      {
        Effect = "Allow"
        Action = [
          "xray:PutTraceSegments",
          "xray:PutTelemetryRecords"
        ]
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = "secretsmanager:GetSecretValue"
        Resource = "arn:aws:secretsmanager:${var.aws_region}:${data.aws_caller_identity.current.account_id}:secret:${var.gha_deployment_dispatch_secret_id}-*"
      },
      {
        Effect   = "Allow"
        Action   = "ssm:GetParameter"
        Resource = "arn:aws:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/DAWSON/${var.environment}/github-actions-deployment-candidate"
      }
    ]
  })
}

module "switch_colors_status_lambda" {
  source         = "../lambda"
  handler_file   = "./web-api/src/lambdas/switch-colors/switch-colors-cron.ts"
  handler_method = "handler"
  lambda_name    = "switch_colors_status_lambda_${var.environment}"
  role           = aws_iam_role.switch_colors_lambda_role.arn
  environment = {
    STAGE                             = var.environment
    NODE_ENV                          = "production"
    ACCOUNT_ID                        = data.aws_caller_identity.current.account_id
    CANDIDATE_PARAMETER_NAME          = "/DAWSON/${var.environment}/github-actions-deployment-candidate"
    CIRCLE_MACHINE_USER_TOKEN         = var.circle_machine_user_token
    CIRCLE_WORKFLOW_ID                = var.circle_workflow_id
    GHA_DEPLOYMENT_DISPATCH_SECRET_ID = var.gha_deployment_dispatch_secret_id
    GITHUB_REPOSITORY                 = var.github_repository
    SWITCH_WORKFLOW_FILE              = var.switch_workflow_file
  }
  timeout = "900"
}

resource "aws_iam_role" "switch_colors_scheduler_role" {
  name = "switch_colors_scheduler_role_${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Principal = {
        Service = "scheduler.amazonaws.com"
      }
      Effect = "Allow"
    }]
  })
}

resource "aws_iam_role_policy" "switch_colors_scheduler_invoke_policy" {
  name = "switch_colors_scheduler_invoke_policy_${var.environment}"
  role = aws_iam_role.switch_colors_scheduler_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = module.switch_colors_status_lambda.arn
    }]
  })
}

resource "aws_scheduler_schedule" "switch_colors_sunday_midnight" {
  name                         = "switch_colors_sunday_midnight_${var.environment}"
  description                  = "Dispatch a ready production color switch at Sunday midnight Eastern."
  schedule_expression          = "cron(0 0 ? * SUN *)"
  schedule_expression_timezone = "America/New_York"
  state                        = "ENABLED"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = module.switch_colors_status_lambda.arn
    role_arn = aws_iam_role.switch_colors_scheduler_role.arn
    input    = "{}"
  }

  depends_on = [
    aws_iam_role_policy.switch_colors_scheduler_invoke_policy
  ]
}
