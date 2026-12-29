#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENVIRONMENTS_FILE="${SCRIPT_DIR}/deployment-environments.json"
ENV="$(node -e '
const environments = require(process.argv[1]);
const environment = environments.find(({ branch }) => branch === process.argv[2]);
process.stdout.write(environment?.code ?? "");
' "$ENVIRONMENTS_FILE" "${CIRCLE_BRANCH:-}")"

if [[ -z "$ENV" ]]; then
  echo "ERROR - Unknown Circle Branch: '${CIRCLE_BRANCH:-}'" >&2
  exit 1
fi

export ENV
exec ./scripts/env/prepare-deployment-environment.sh
