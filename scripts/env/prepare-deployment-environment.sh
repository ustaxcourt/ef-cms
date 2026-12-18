#!/usr/bin/env bash
set -e

if [[ -z "${ENV:-}" ]]; then
  echo "ERROR - ENV must be set to a DAWSON environment code" >&2
  exit 1
fi

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENVIRONMENT_ROLE_CODES="$(node -e '
const environments = require(process.argv[1]);
const production = environments.find(({ isProduction }) => isProduction);
const test = environments.find(({ isTest }) => isTest);
if (!production) throw new Error("No production environment is configured");
if (!test) throw new Error("No test environment is configured");
process.stdout.write([production.code, test.code].join("\t"));
' "${SCRIPT_DIR}/deployment-environments.json")"
IFS=$'\t' read -r PRODUCTION_ENVIRONMENT_CODE TEST_ENVIRONMENT_CODE <<< "$ENVIRONMENT_ROLE_CODES"

if [[ "${GITHUB_ACTIONS:-}" == "true" && -n "${AWS_SESSION_TOKEN:-}" ]]; then
  GITHUB_AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
  GITHUB_AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
  GITHUB_AWS_SESSION_TOKEN="${AWS_SESSION_TOKEN}"
fi

./scripts/load-environment-from-secrets.sh
if [[ "${GITHUB_ACTIONS:-}" == "true" && -n "${GITHUB_AWS_SESSION_TOKEN:-}" ]]; then
  export AWS_ACCESS_KEY_ID="${GITHUB_AWS_ACCESS_KEY_ID}"
  export AWS_SECRET_ACCESS_KEY="${GITHUB_AWS_SECRET_ACCESS_KEY}"
  export AWS_SESSION_TOKEN="${GITHUB_AWS_SESSION_TOKEN}"
fi

cp .env .env.sh
sed -i.bak 's/^/export /g' .env.sh
rm -f .env.sh.bak
cat .env.sh >> "${BASH_ENV}"

REGION=us-east-1
USER_POOL_ID=$(aws cognito-idp list-user-pools \
  --query "UserPools[?Name == 'efcms-${ENV}'].Id | [0]" \
  --max-results 30 \
  --region "$REGION" \
  --output text)
COGNITO_CLIENT_ID=$(aws cognito-idp list-user-pool-clients \
  --user-pool-id "$USER_POOL_ID" \
  --query "UserPoolClients[?ClientName == 'client'].ClientId | [0]" \
  --max-results 30 \
  --region "$REGION" \
  --output text)
USER_POOL_IRS_ID=$(aws cognito-idp list-user-pools \
  --query "UserPools[?Name == 'efcms-irs-${ENV}'].Id | [0]" \
  --max-results 30 \
  --region "$REGION" \
  --output text)
SOURCE_TABLE=$(./scripts/ssm/get-source-table.sh "$ENV")

{
  echo "export AWS_REGION=${REGION}"
  echo "export COGNITO_CLIENT_ID=${COGNITO_CLIENT_ID}"
  echo "export CURRENT_COLOR=$(./scripts/ssm/get-current-color.sh "$ENV")"
  echo "export DEPLOYING_COLOR=$(./scripts/ssm/get-deploying-color.sh "$ENV")"
  echo "export DESTINATION_TABLE=$(./scripts/ssm/get-destination-table.sh "$ENV")"
  echo "export ENV=${ENV}"
  echo "export MIGRATE_FLAG=$(./scripts/migration/get-migrate-flag.sh "$ENV")"
  echo "export POSTGRES_HOST=$(./scripts/postgres/get-host.sh -w -h)"
  echo "export REGION=${REGION}"
  echo "export SOURCE_ELASTICSEARCH=$(./scripts/elasticsearch/get-source-elasticsearch.sh "$ENV")"
  echo "export SOURCE_TABLE=${SOURCE_TABLE}"
  echo "export STAGE=${ENV}"
  echo "export USER_POOL_ID=${USER_POOL_ID}"
  echo "export USER_POOL_IRS_ID=${USER_POOL_IRS_ID}"
  echo "export PRODUCTION_ENVIRONMENT_CODE=${PRODUCTION_ENVIRONMENT_CODE}"
  echo "export TEST_ENVIRONMENT_CODE=${TEST_ENVIRONMENT_CODE}"
} >> "${BASH_ENV}"
