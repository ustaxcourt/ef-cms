data "aws_caller_identity" "current" {}

resource "aws_iam_user" "ci_cd" {
  name = "CircleCI"
}

resource "aws_iam_user_policy_attachment" "ci_cd_policy_attachment" {
  user       = aws_iam_user.ci_cd.name
  policy_arn = aws_iam_policy.ci_cd_policy.arn
}

resource "aws_iam_policy" "ci_cd_policy" {
  name = "circle_ci_policy"

  policy = <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DynamoDb",
      "Effect": "Allow",
      "Action": [
        "dynamodb:ListTables",
        "dynamodb:ListTagsOfResource",
        "dynamodb:TagResource",
        "dynamodb:CreateBackup",
        "dynamodb:DeleteTable",
        "dynamodb:DeleteTableReplica",
        "dynamodb:DescribeTimeToLive",
        "dynamodb:UpdateContinuousBackups",
        "dynamodb:ListStreams"
      ],
      "Resource": "*"
    },
    {
      "Sid": "Batch",
      "Effect": "Allow",
      "Action": [
        "batch:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "SQS",
      "Effect": "Allow",
      "Action": [
        "sqs:GetQueueAttributes",
        "sqs:ListQueueTags",
        "sqs:CreateQueue",
        "sqs:SetQueueAttributes",
        "sqs:SendMessage",
        "sqs:DeleteQueue"
      ],
      "Resource": "*"
    },
    {
      "Sid": "Cognito",
      "Effect": "Allow",
      "Action": [
        "cognito-idp:AddCustomAttributes",
        "cognito-idp:AdminCreateUser",
        "cognito-idp:AdminDeleteUser",
        "cognito-idp:AdminDisableUser",
        "cognito-idp:AdminEnableUser",
        "cognito-idp:AdminGetUser",
        "cognito-idp:AdminInitiateAuth",
        "cognito-idp:AdminRespondToAuthChallenge",
        "cognito-idp:AdminSetUserPassword",
        "cognito-idp:AdminUpdateUserAttributes",
        "cognito-idp:CreateUserPool",
        "cognito-idp:CreateUserPoolClient",
        "cognito-idp:CreateUserPoolDomain",
        "cognito-idp:DeleteUserPoolDomain",
        "cognito-idp:DescribeUserPool",
        "cognito-idp:DescribeUserPoolClient",
        "cognito-idp:DescribeUserPoolDomain",
        "cognito-idp:GetUserPoolMfaConfig",
        "cognito-idp:ListUserPoolClients",
        "cognito-idp:ListUserPools",
        "cognito-idp:SetUICustomization",
        "cognito-idp:SetUserPoolMfaConfig",
        "cognito-idp:UpdateUserPool",
        "cognito-idp:UpdateUserPoolClient",
        "cognito-idp:ListUsers",
        "cognito-idp:CreateIdentityProvider",
        "cognito-idp:DeleteIdentityProvider",
        "cognito-idp:DescribeIdentityProvider",
        "cognito-idp:ListIdentityProviders",
        "cognito-idp:UpdateIdentityProvider",
        "cognito-idp:CreateManagedLoginBranding",
        "cognito-idp:DeleteManagedLoginBranding",
        "cognito-idp:DescribeManagedLoginBranding",
        "cognito-idp:DescribeManagedLoginBrandingByClient",
        "cognito-idp:UpdateManagedLoginBranding"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CognitoIdentityPool",
      "Effect": "Allow",
      "Action": [
        "cognito-identity:*"
      ],
      "Resource": "arn:aws:cognito-identity:us-east-1:${data.aws_caller_identity.current.account_id}:identitypool/*"
    },
    {
      "Sid": "CloudWatchRUM",
      "Effect": "Allow",
      "Action": [
        "rum:*"
      ],
      "Resource": "arn:aws:rum:us-east-1:${data.aws_caller_identity.current.account_id}:appmonitor/*"
    },
    {
      "Sid": "ApiGateway",
      "Effect": "Allow",
      "Action": [
        "apigateway:DELETE",
        "apigateway:UpdateRestApiPolicy",
        "apigateway:PATCH",
        "apigateway:GET",
        "apigateway:HEAD",
        "apigateway:PUT",
        "apigateway:POST",
        "apigateway:SetWebACL"
      ],
      "Resource": "*"
    },
    {
      "Sid": "Acm",
      "Effect": "Allow",
      "Action": [
        "acm:GetCertificate",
        "acm:RequestCertificate",
        "acm:ListCertificates",
        "acm:AddTagsToCertificate",
        "acm:ListTagsForCertificate",
        "acm:DescribeCertificate",
        "acm:DeleteCertificate"
      ],
      "Resource": "*"
    },
    {
      "Sid": "Ecr",
      "Effect": "Allow",
      "Action": [
        "ecr:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CloudFront",
      "Effect": "Allow",
      "Action": [
        "cloudfront:GetDistribution",
        "cloudfront:TagResource",
        "cloudfront:CreateDistribution",
        "cloudfront:ListTagsForResource",
        "cloudfront:UpdateDistribution",
        "cloudfront:CreateCloudFrontOriginAccessIdentity",
        "cloudfront:CreateInvalidation",
        "cloudfront:GetCloudFrontOriginAccessIdentity",
        "cloudfront:DeleteCloudFrontOriginAccessIdentity",
        "cloudfront:ListDistributions",
        "cloudfront:GetDistributionConfig",
        "cloudfront:DeleteDistribution",
        "cloudfront:GetPublicKey",
        "cloudfront:GetOriginAccessControl",
        "cloudfront:CreateOriginAccessControl",
        "cloudfront:UpdateOriginAccessControl",
        "cloudfront:GetKeyGroup",
        "cloudfront:DeleteOriginAccessControl",
        "cloudfront:DeleteKeyGroup",
        "cloudfront:DeletePublicKey"
      ],
      "Resource": "*"
    },
    {
      "Sid": "Other",
      "Effect": "Allow",
      "Action": [
        "logs:*",
        "events:*",
        "sns:*",
        "elasticloadbalancing:*",
        "es:*",
        "ec2:*",
        "ses:*",
        "s3:*",
        "cloudformation:*",
        "cloudwatch:*",
        "lambda:*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "DynamoDescribeLimits",
      "Effect": "Allow",
      "Action": [
        "dynamodb:DescribeLimits"
      ],
      "Resource": [
        "*"
      ]
    },
    {
      "Sid": "RdsConnect",
      "Effect": "Allow",
      "Action": [
        "rds-db:connect",
        "rds:DescribeDBEngineVersions",
        "rds:DescribeDBClusters",
        "rds:DescribeBlueGreenDeployments",
        "rds:DescribeDBInstances",
        "rds:DescribeGlobalClusters"
      ],
      "Resource": [
        "*"
      ]
    },
    {
      "Sid": "DynamoNoLongerGranular",
      "Effect": "Allow",
      "Action": [
        "dynamodb:*"
      ],
      "Resource": [
        "arn:aws:dynamodb::${data.aws_caller_identity.current.account_id}:global-table/efcms-*",
        "arn:aws:dynamodb:us-east-1:${data.aws_caller_identity.current.account_id}:table/efcms-*",
        "arn:aws:dynamodb:us-west-1:${data.aws_caller_identity.current.account_id}:table/efcms-*"
      ]
    },
    {
      "Sid": "WAFv2",
      "Effect": "Allow",
      "Action": [
        "wafv2:*"
      ],
      "Resource": [
        "*"
      ]
    },
    {
      "Sid": "SecretsManager",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:GetResourcePolicy",
        "secretsmanager:DescribeSecret",
        "secretsmanager:GetRandomPassword",
        "secretsmanager:ListSecretVersionIds"
      ],
      "Resource": [
        "arn:aws:secretsmanager:*:*:secret:*_deploy*",
        "arn:aws:secretsmanager:us-east-1:${data.aws_caller_identity.current.account_id}:secret:efcms-deployer-*"
      ]
    },
    {
      "Sid": "RDS",
      "Effect": "Allow",
      "Action": [
          "rds:*"
        ],
       "Resource": [
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:global-cluster:*",
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:cluster:*",
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:deployment:*",
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:cluster-pg:*",
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:pg:*",
          "arn:aws:rds:*:${data.aws_caller_identity.current.account_id}:subgrp:*",
          "arn:aws:rds:us-east-1:${data.aws_caller_identity.current.account_id}:db:*",
          "arn:aws:rds:us-west-1:${data.aws_caller_identity.current.account_id}:db:*"
       ]
    },
    {
      "Sid": "KMS",
      "Effect": "Allow",
      "Action": [
          "kms:*"
        ],
       "Resource": [
          "*"
       ]
    },
    {
      "Sid": "IAM",
      "Effect": "Allow",
      "Action": [
          "iam:GetRole",
          "iam:GetUser",
          "iam:CreateUser",
          "iam:CreatePolicy",
          "iam:AttachUserPolicy",
          "iam:ListAttachedUserPolicies"

        ],
       "Resource": [
          "arn:aws:iam::${data.aws_caller_identity.current.account_id}:user/*",
          "arn:aws:iam::${data.aws_caller_identity.current.account_id}:policy/*"
        ]
    },
    {
      "Sid": "CreateServiceLinkedRole",
      "Effect": "Allow",
      "Action": [
          "iam:CreateServiceLinkedRole"
        ],
       "Resource": [
          "*"
        ]
    },
    {
      "Action": [
        "ecs:CreateCluster",
        "ecs:DescribeClusters",
        "ecs:RegisterTaskDefinition",
        "ecs:DescribeTaskDefinition",
        "ecs:DeregisterTaskDefinition",
        "ecs:CreateService",
        "ecs:DeleteCluster"
      ],
      "Resource": [
        "*"
      ],
      "Effect": "Allow"
    },
    {
      "Action": [
        "ssm:PutParameter",
        "ssm:LabelParameterVersion",
        "ssm:DeleteParameter",
        "ssm:DeleteParameters",
        "ssm:UnlabelParameterVersion",
        "ssm:ListTagsForResource",
        "ssm:DescribeParameters",
        "ssm:DescribeDocumentParameters",
        "ssm:GetParameterHistory",
        "ssm:GetParametersByPath",
        "ssm:GetParameters",
        "ssm:GetParameter"
      ],
      "Resource": "*",
      "Effect": "Allow"
    },
    {
      "Action": "sts:AssumeRole",
      "Effect": "Allow",
      "Resource": ${jsonencode(var.lower_env_restore_roles)}
    }
  ]
}

EOF
}

resource "aws_iam_user_policy_attachment" "ci_cd_route53_policy_attachment" {
  user       = aws_iam_user.ci_cd.name
  policy_arn = aws_iam_policy.ci_cd_route53_policy.arn
}

resource "aws_iam_policy" "ci_cd_route53_policy" {
  #checkov:skip=CKV_AWS_290: Route53 actions on Resource:* — hosted zone IDs are environment-specific; accepted as-is, resolved when CI/CD migrates to OIDC (we have a ticket for this)
  #checkov:skip=CKV_AWS_355: same reason as CKV_AWS_290 — wildcard resource on Route53 policy is known tech debt tracked in a github issue
  name = "circle_ci_route53_policy"

  policy = <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "Route53",
      "Effect": "Allow",
      "Action": [
        "route53:GetChange",
        "route53:GetHostedZone",
        "route53:ListResourceRecordSets",
        "route53:ListHostedZones",
        "route53:ChangeResourceRecordSets",
        "route53:ListTagsForResource",
        "route53:ListHostedZonesByName",
        "route53:CreateHealthCheck",
        "route53:DeleteHealthCheck",
        "route53:GetHealthCheck",
        "route53:ListHealthChecks",
        "route53:UpdateHealthCheck"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EventBridgeScheduler",
      "Effect": "Allow",
      "Action": [
        "scheduler:CreateSchedule",
        "scheduler:DeleteSchedule",
        "scheduler:GetSchedule",
        "scheduler:ListSchedules",
        "scheduler:UpdateSchedule"
      ],
      "Resource": "*"
    }
  ]
}

EOF
}

resource "aws_iam_user_policy_attachment" "ci_cd_iam_policy_attachment" {
  user       = aws_iam_user.ci_cd.name
  policy_arn = aws_iam_policy.ci_cd_iam_policy.arn
}

resource "aws_iam_policy" "ci_cd_iam_policy" {
  name = "circle_ci_iam_policy"

  policy = <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IamGranular",
      "Effect": "Allow",
      "Action": [
        "iam:GetUser",
        "iam:GetRole",
        "iam:PassRole",
        "iam:GetRolePolicy",
        "iam:GetInstanceProfile",
        "iam:DetachRolePolicy",
        "iam:RemoveRoleFromInstanceProfile",
        "iam:GetPolicy",
        "iam:AttachRolePolicy",
        "iam:GetPolicyVersion",
        "iam:DeleteInstanceProfile",
        "iam:ListPolicyVersions",
        "iam:ListInstanceProfilesForRole",
        "iam:AddRoleToInstanceProfile",
        "iam:CreateServiceLinkedRole",
        "iam:ListAttachedRolePolicies",
        "iam:DeleteRolePolicy",
        "iam:DeleteRole",
        "iam:ListRolePolicies",
        "iam:PutRolePolicy",
        "iam:CreateInstanceProfile",
        "iam:CreateRole",
        "iam:ListEntitiesForPolicy",
        "iam:UpdateAssumeRolePolicy"
      ],
      "Resource": [
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:instance-profile/batch_instance_profile_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:policy/*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/api_gateway_cloudwatch_global",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/api_gateway_invocation_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/authorizer_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/aws-service-role/rum.amazonaws.com/AWSServiceRoleForCloudWatchRUM",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/batch_instance_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/batch_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/batch_service_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/batch_job_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/clamav_s3_download_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/dawson_dev",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/efcms_remote_user_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/es_s3_snapshot_access_role",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/es_kibana_role",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/header_security_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/job_definition_iam_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/lambda_elasticsearch_execution_role",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/log_viewers_auth_role",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/pdf_generator_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/pre_signup_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/inbound_federation_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/reindex_status_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/restore_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/rum_unauthenticated_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/s3_bucket_replication_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/stale_cases_email_cron_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/strip_basepath_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/switch_colors_cron_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/switch_colors_scheduler_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/wait_for_workflow_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/rds_expired_records_cleanup_lambda_role_*",
        "arn:aws:iam::${data.aws_caller_identity.current.account_id}:user/*"
      ]
    }
  ]
}

EOF
}
