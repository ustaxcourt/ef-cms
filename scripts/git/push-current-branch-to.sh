#!/usr/bin/env bash
set -e

[[ -z "$1" ]] && echo "Pass the target branch as the first parameter" && exit 1
SOURCE=$(git branch --show-current)
TARGET="$1"
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENVIRONMENTS_FILE="${SCRIPT_DIR}/../env/deployment-environments.json"
TARGET_CONFIG=$(node -e '
const environments = require(process.argv[1]);
const target = process.argv[2];
const environment = environments.find(
  ({ branch, code }) => code === target || branch === target,
);
if (environment) {
  process.stdout.write(
    [
      environment.branch,
      environment.forcePushProtected,
      environment.isProduction,
    ].join("\t"),
  );
}
' "$ENVIRONMENTS_FILE" "$TARGET")
if [[ -n "$TARGET_CONFIG" ]]; then
  IFS=$'\t' read -r TARGET TARGET_PROTECTED TARGET_IS_PRODUCTION <<< "$TARGET_CONFIG"
  TARGET_CONFIGURED=true
else
  TARGET_PROTECTED=false
  TARGET_IS_PRODUCTION=false
  TARGET_CONFIGURED=false
fi

[[ "$TARGET" == "$SOURCE" ]] && echo "Source and target branches are the same" && exit 1
[[ "$TARGET_PROTECTED" == "true" ]] && echo "Unable to force push to ${TARGET}" && exit 1
[[ -n $(git diff) ]] && echo "Stash or commit local changes first" && exit 1
[[ -n $(git diff --cached) ]] && echo "Stash or commit staged local changes first" && exit 1

if [[ -z $(git ls-remote --heads origin "$TARGET") ]]; then
  git checkout -b "$TARGET"
  git push --set-upstream origin "$TARGET"
else
  HEAD_REV=$(git rev-parse HEAD)
  git checkout "$TARGET"
  git reset --hard "$HEAD_REV"
  git push --force
fi

git checkout "$SOURCE"
git pull

if [[ -n "$2" ]] && [[ "$2" == "--trigger" ]]; then
    if [[ "$TARGET_CONFIGURED" != true || "$TARGET_IS_PRODUCTION" == true ]]; then
      echo "Branch ${TARGET} is not a supported lower deployment target"
      exit 1
    fi

    gh workflow run build-and-deploy.yml --repo ustaxcourt/ef-cms --ref "$TARGET"
fi
