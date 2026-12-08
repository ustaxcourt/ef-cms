module "update_pending_petition_payments_lambda" {
  source         = "../lambda"
  handler_file   = "./web-api/src/lambdas/paymentPortal/updatePendingPetitionPaymentsLambda.ts"
  handler_method = "handler"
  lambda_name    = "update_pending_petition_payments_${var.environment}_${var.current_color}"
  role           = var.lambda_role_arn
  environment    = var.lambda_environment
  timeout        = "900"
  memory_size    = "3008"
}

# EventBridge Scheduler (unlike an EventBridge rule) evaluates the expression in
# a named time zone, so a daily run stays at the same local time across
# daylight saving changes and both colors run at the same moment.
resource "aws_scheduler_schedule" "update_pending_petition_payments" {
  name                         = "update_pending_petition_payments_${var.environment}_${var.current_color}"
  description                  = "Updates pending pay.gov petition payment statuses"
  schedule_expression          = var.update_pending_petition_payments_schedule
  schedule_expression_timezone = var.update_pending_petition_payments_schedule_timezone

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = module.update_pending_petition_payments_lambda.arn
    role_arn = aws_iam_role.update_pending_petition_payments_scheduler.arn
  }
}

resource "aws_iam_role" "update_pending_petition_payments_scheduler" {
  name = "update_pending_petition_payments_scheduler_${var.environment}_${var.current_color}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "scheduler.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "update_pending_petition_payments_scheduler" {
  name = "invoke_update_pending_petition_payments"
  role = aws_iam_role.update_pending_petition_payments_scheduler.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = module.update_pending_petition_payments_lambda.arn
    }]
  })
}
