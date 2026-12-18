#!/usr/bin/env bash

# Returns the elasticsearch instance count defined in each environment

# Usage
#   ./get-es-instance-type.sh <deployment branch>

# Arguments
#   - $1 - the branch to check

[ -z "$1" ] && echo "The branch name to check must be provided as the \$1 argument." && exit 1

BRANCH=$1

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENVIRONMENTS_FILE="${SCRIPT_DIR}/../env/deployment-environments.json"
INSTANCE_TYPE="$(node -e '
const environments = require(process.argv[1]);
const environment = environments.find(({ branch }) => branch === process.argv[2]);
if (environment?.elasticsearchInstanceType) {
  process.stdout.write(environment.elasticsearchInstanceType);
}
' "$ENVIRONMENTS_FILE" "$BRANCH")"

if [[ -n "$INSTANCE_TYPE" ]]; then
  echo "$INSTANCE_TYPE"
elif [[ "$BRANCH" == "master" ]]; then
  echo "m5.large.elasticsearch"
elif [[ "$BRANCH" == "dawson" ]]; then
  echo "t2.small.elasticsearch"
else
  exit 1
fi
