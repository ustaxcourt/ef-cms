#!/usr/bin/env bash
set -e

./check-env-variables.sh \
  "ENV" \
  "AWS_ACCOUNT_ID" \
  "AWS_ACCESS_KEY_ID" \
  "AWS_SECRET_ACCESS_KEY"

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PRODUCTION_ENVIRONMENT_CODE="$(node -e '
const environments = require(process.argv[1]);
const environment = environments.find(({ isProduction }) => isProduction);
if (!environment) throw new Error("No production environment is configured");
process.stdout.write(environment.code);
' "${SCRIPT_DIR}/../env/deployment-environments.json")"

[[ "$ENV" == "$PRODUCTION_ENVIRONMENT_CODE" ]] && echo "This script is for lower environments only" && exit 1

# shellcheck disable=SC1091
source ./scripts/helpers/opensearch-domain-exists.sh

VERSIONS="alpha beta"

for ver in $VERSIONS; do
  OPENSEARCH_DOMAIN="efcms-search-${ENV}-${ver}"

  EXISTS=$(check_opensearch_domain_exists "$OPENSEARCH_DOMAIN")
  if [[ "$EXISTS" == "1" ]]; then
    aws es delete-elasticsearch-domain --domain-name "$OPENSEARCH_DOMAIN" --region us-east-1
    while [[ "$EXISTS" == "1" ]]; do
      echo "${OPENSEARCH_DOMAIN} is still being deleted. Waiting 30 seconds then checking again."
      sleep 30
      EXISTS=$(check_opensearch_domain_exists "$OPENSEARCH_DOMAIN")
    done
  fi
  echo "${OPENSEARCH_DOMAIN} in region us-east-1 is deleted."
done
