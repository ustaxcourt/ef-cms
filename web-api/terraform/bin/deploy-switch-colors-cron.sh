#!/usr/bin/env bash
set -e

# shellcheck disable=SC1091
ENVIRONMENT=$1
export ENVIRONMENT="${ENVIRONMENT}"
GITHUB_ACTIONS_DISPATCH_SECRET_ID="${GITHUB_ACTIONS_DISPATCH_SECRET_ID:-${TF_VAR_github_actions_dispatch_secret_id:-prod-github-actions-deployment-dispatch}}"

[ -z "${ENVIRONMENT}" ] && echo "You must pass in ENVIRONMENT as command line argument 1" && exit 1
[ -z "${EFCMS_DOMAIN}" ] && echo "You must set EFCMS_DOMAIN as an environment variable" && exit 1
[ -z "${GITHUB_ACTIONS_DISPATCH_SECRET_ID:-}" ] && echo "You must set GITHUB_ACTIONS_DISPATCH_SECRET_ID as an environment variable" && exit 1

echo "Running terraform with the following environment configs:"
echo "  - ENVIRONMENT=${ENVIRONMENT}"
echo "  - EFCMS_DOMAIN=${EFCMS_DOMAIN}"

../../../../scripts/verify-terraform-version.sh

BUCKET="${EFCMS_DOMAIN}.terraform.deploys"
[ -n "$ZONE_NAME" ] && BUCKET="${ZONE_NAME}.terraform.deploys"
KEY="switch-colors-cron-${ENVIRONMENT}.tfstate"
LOCK_TABLE=efcms-terraform-lock
REGION=us-east-1

rm -rf .terraform
rm -f .terraform.lock.hcl

export TF_VAR_environment=$ENVIRONMENT
export TF_VAR_github_actions_dispatch_secret_id="${GITHUB_ACTIONS_DISPATCH_SECRET_ID}"
export TF_VAR_circle_machine_user_token="${CIRCLE_MACHINE_USER_TOKEN}"
export TF_VAR_circle_workflow_id="${CIRCLE_WORKFLOW_ID}"

npm run build:assets

terraform init -upgrade -backend=true \
 -backend-config=bucket="$BUCKET" \
 -backend-config=key="$KEY" \
 -backend-config=dynamodb_table="$LOCK_TABLE" \
 -backend-config=region="$REGION"
terraform plan
terraform apply -auto-approve
