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

# EventBridge rules evaluate cron expressions in UTC. The variable only sets the
# schedule when the rule is created; after that, change it in the AWS console
# (EventBridge > Rules) on both the blue and green rules. Deploys keep the
# console value.
resource "aws_cloudwatch_event_rule" "update_pending_petition_payments_rule" {
  name                = "update_pending_petition_payments_${var.environment}_${var.current_color}"
  description         = "Updates pending pay.gov petition payment statuses"
  schedule_expression = var.update_pending_petition_payments_schedule

  lifecycle {
    ignore_changes = [schedule_expression]
  }
}

resource "aws_cloudwatch_event_target" "update_pending_petition_payments_target" {
  rule      = aws_cloudwatch_event_rule.update_pending_petition_payments_rule.name
  target_id = module.update_pending_petition_payments_lambda.function_name
  arn       = module.update_pending_petition_payments_lambda.arn
}

resource "terraform_data" "update_pending_petition_payments_lambda_last_modified" {
  input = module.update_pending_petition_payments_lambda.last_modified
}

resource "aws_lambda_permission" "allow_cloudwatch_to_call_update_pending_petition_payments" {
  statement_id  = "AllowExecutionFromCloudWatch_${var.environment}_${var.current_color}"
  action        = "lambda:InvokeFunction"
  function_name = module.update_pending_petition_payments_lambda.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.update_pending_petition_payments_rule.arn

  lifecycle {
    replace_triggered_by = [
      terraform_data.update_pending_petition_payments_lambda_last_modified
    ]
  }
}
