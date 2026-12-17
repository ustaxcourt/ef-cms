#!/usr/bin/env bash
# DAW-29: Compare the locally built CI Docker image against the published
# ECR image selected by the staging branch.
# Informational only: does not push, deploy, or update security findings.
set -euo pipefail

AWS_REGION="${AWS_REGION:-us-east-1}"
EXPECTED_AWS_ACCOUNT_ID="${EXPECTED_AWS_ACCOUNT_ID:?Set EXPECTED_AWS_ACCOUNT_ID}"
REPORT_DIR="${REPORT_DIR:-.trivy-reports/daw-29}"

usage() {
  cat <<'EOF'
Usage: scan-docker-vulnerabilities.sh [--report-dir PATH] [--skip-build]

Builds the CI Docker image locally, pulls the published ECR baseline
selected by the staging branch, and compares vulnerabilities using Trivy.

--report-dir PATH  Directory for generated reports.
--skip-build       Reuse an existing local CI candidate image.

Requires AWS credentials with access to the selected ECR repository.
Does not push images, deploy, or update security findings.
EOF
}

SKIP_BUILD=false

while (($#)); do
  case "$1" in
    --report-dir)
      [[ $# -ge 2 && -n "$2" ]] || {
        usage >&2
        exit 2
      }
      REPORT_DIR="$2"
      shift 2
      ;;
    --skip-build)
      SKIP_BUILD=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

for cmd in aws docker git trivy jq; do
  command -v "$cmd" >/dev/null || {
    echo "Missing prerequisite: $cmd" >&2
    exit 1
  }
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
cd "$REPO_ROOT"

[[ -f "$SCRIPT_DIR/build-docker-image.sh" ]] || {
  echo "Missing build-docker-image.sh" >&2
  exit 1
}

[[ -f "$SCRIPT_DIR/compare-docker-vulnerabilities.sh" ]] || {
  echo "Missing compare-docker-vulnerabilities.sh" >&2
  exit 1
}

# Verify the active AWS account.
AWS_ACCOUNT_ID="$(
  aws sts get-caller-identity \
    --query Account \
    --output text
)"

if [[ "$AWS_ACCOUNT_ID" != "$EXPECTED_AWS_ACCOUNT_ID" ]]; then
  echo "ERROR: Unexpected AWS account: $AWS_ACCOUNT_ID" >&2
  echo "Expected: $EXPECTED_AWS_ACCOUNT_ID" >&2
  exit 1
fi

ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
ECR_REPOSITORY="ef-cms-us-east-1"
CANDIDATE_IMAGE="ef-cms-us-east-1:local"

# Refresh the staging reference before reading its configured image tag.
git fetch origin staging

CI_IMAGE_TAG="$(
  git show origin/staging:.circleci/config.yml |
    sed -nE \
      's|^efcms-docker-image:.*ef-cms-us-east-1:([^[:space:]]+).*|\1|p'
)"

if [[ -z "$CI_IMAGE_TAG" ]]; then
  echo "ERROR: Could not determine CI image tag from staging." >&2
  exit 1
fi

echo "Staging CI image tag: $CI_IMAGE_TAG"

# Resolve the published image to its immutable ECR digest.
CI_IMAGE_DIGEST="$(
  aws ecr describe-images \
    --repository-name "$ECR_REPOSITORY" \
    --image-ids "imageTag=$CI_IMAGE_TAG" \
    --region "$AWS_REGION" \
    --query 'imageDetails[0].imageDigest' \
    --output text
)"

if [[ -z "$CI_IMAGE_DIGEST" || "$CI_IMAGE_DIGEST" == "None" ]]; then
  echo "ERROR: ECR image not found: $ECR_REPOSITORY:$CI_IMAGE_TAG" >&2
  exit 1
fi

CI_BASELINE="${ECR_REGISTRY}/${ECR_REPOSITORY}@${CI_IMAGE_DIGEST}"

echo "AWS account: $AWS_ACCOUNT_ID"
echo "ECR baseline: $CI_BASELINE"

# Authenticate to the selected ECR registry.
aws ecr get-login-password \
  --region "$AWS_REGION" |
  docker login \
    --username AWS \
    --password-stdin "$ECR_REGISTRY"

# Build the candidate image unless an existing local image is requested.
if [[ "$SKIP_BUILD" == false ]]; then
  echo "Building CI candidate image..."

  bash "$SCRIPT_DIR/build-docker-image.sh" \
    --image ci \
    --context "$REPO_ROOT" \
    --tag local
else
  echo "Reusing existing CI candidate image..."

  docker image inspect "$CANDIDATE_IMAGE" >/dev/null || {
    echo "ERROR: Candidate image not found: $CANDIDATE_IMAGE" >&2
    exit 1
  }
fi

# Prepare report directory.
mkdir -p "$REPORT_DIR"
REPORT_DIR="$(cd "$REPORT_DIR" && pwd)"

CI_REPORT_DIR="$REPORT_DIR/ci"
mkdir -p "$CI_REPORT_DIR"

# Prevent old comparison results from being mistaken for current results.
rm -f "$CI_REPORT_DIR/comparison.json"

echo
echo "Comparing CI candidate against published ECR baseline..."

if bash "$SCRIPT_DIR/compare-docker-vulnerabilities.sh" \
  --baseline "$CI_BASELINE" \
  --candidate "$CANDIDATE_IMAGE" \
  --pull-baseline \
  --output-dir "$CI_REPORT_DIR" \
  2>&1 | tee "$CI_REPORT_DIR/run.log"; then

  echo "CI vulnerability comparison completed successfully."
else
  echo "ERROR: CI vulnerability comparison failed." >&2
  echo "Check: $CI_REPORT_DIR/run.log" >&2
  exit 1
fi

REPORT="$CI_REPORT_DIR/comparison.json"

# Validate the generated report.
jq -e '
  (.counts |
    [.introduced, .resolved, .remaining] |
    all(.[]; type == "number" and . >= 0 and . == floor)
  )
  and
  (.introduced | type == "array")
  and
  (.resolved | type == "array")
  and
  (.remaining | type == "array")
' "$REPORT" >/dev/null || {
  echo "ERROR: Invalid comparison report." >&2
  exit 1
}

# Display comparison counts.
echo
echo "DAW-29 CI Docker Vulnerability Summary"
echo "Baseline:  $CI_BASELINE"
echo "Candidate: $CANDIDATE_IMAGE"
echo

jq -r '
  .counts |
  "Introduced: \(.introduced)
Resolved:   \(.resolved)
Remaining:  \(.remaining)"
' "$REPORT"

# Display individual findings.
for category in introduced resolved remaining; do
  echo
  echo "$category" | tr '[:lower:]' '[:upper:]'

  jq -r --arg category "$category" '
    if (.[$category] | length) == 0 then
      "  No vulnerabilities."
    else
      .[$category][] |
      "  \(.severity) \(.id) \(.package) \(.installed) [\(.target)]"
    end
  ' "$REPORT"
done

echo
echo "Detailed reports: $CI_REPORT_DIR"

INTRODUCED="$(
  jq -r '.counts.introduced' "$REPORT"
)"

if (( INTRODUCED > 0 )); then
  echo "RESULT: New vulnerabilities would be introduced compared with the selected ECR baseline."
else
  echo "RESULT: No new vulnerabilities would be introduced compared with the selected ECR baseline."
fi

# Informational only. New vulnerabilities do not cause a nonzero exit.
