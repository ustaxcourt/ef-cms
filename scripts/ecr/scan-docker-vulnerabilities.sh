#!/usr/bin/env bash
# DAW-29: build all three candidate images and provisional staging baselines,
# compare them locally with Trivy, and display a combined summary.
# Does not push to ECR, deploy, or modify CI/CD or Security findings.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
cd "$REPO_ROOT"

STAGING_DIR="${STAGING_DIR:-/tmp/ef-cms-staging}"
REPORT_DIR="${REPORT_DIR:-.trivy-reports/daw-29}"

usage() {
  cat <<'EOF'
Usage: scan-docker-vulnerabilities.sh [--staging-dir PATH] [--report-dir PATH]

Builds all three images from the current checkout and a separate staging
worktree, compares vulnerabilities locally, and prints a combined summary.
The staging rebuild is provisional, not the exact deployed ECR artifact.
EOF
}
while (($#)); do
  case "$1" in
    --staging-dir|--report-dir)
      [[ $# -ge 2 && -n "$2" ]] || { usage >&2; exit 2; }
      if [[ "$1" == --staging-dir ]]; then STAGING_DIR="$2"; else REPORT_DIR="$2"; fi
      shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
for cmd in git docker trivy jq; do
  command -v "$cmd" >/dev/null || { echo "Missing tool: $cmd" >&2; exit 1; }
done
[[ -f "$SCRIPT_DIR/build-docker-image.sh" && -f "$SCRIPT_DIR/compare-docker-vulnerabilities.sh" ]] || {
  echo 'Missing build or comparison script in scripts/ecr/' >&2; exit 1;
}

CREATED_WORKTREE=false

cleanup() {
  if [[ "$CREATED_WORKTREE" == true ]]; then
    echo "Removing temporary staging worktree..."

    if ! git worktree remove "$STAGING_DIR"; then
      echo "WARNING: Could not remove staging worktree: $STAGING_DIR" >&2
    fi
  fi
}

trap cleanup EXIT

# Never silently compare against an arbitrary or stale staging checkout.
if [[ ! -d "$STAGING_DIR" ]]; then
  echo "Creating staging worktree at $STAGING_DIR"
  git fetch origin staging
  git worktree add --detach "$STAGING_DIR" origin/staging
  CREATED_WORKTREE=true
else
  [[ -f "$STAGING_DIR/Dockerfile" ]] || {
    echo "Invalid staging checkout: $STAGING_DIR" >&2
    exit 1
  }

  echo "Using existing staging checkout: $STAGING_DIR"
  echo 'Confirm it matches the intended staging commit before relying on results.'
fi
STAGING_DIR="$(cd "$STAGING_DIR" && pwd)"
if [[ -n "$(git -C "$STAGING_DIR" status --porcelain)" ]]; then
  echo "ERROR: Staging worktree contains uncommitted changes." >&2
  echo "Please clean the worktree before scanning." >&2
  exit 1
fi
if [[ "$CREATED_WORKTREE" == false ]]; then
  git fetch origin staging

  STAGING_COMMIT="$(git -C "$STAGING_DIR" rev-parse HEAD)"
  LATEST_STAGING_COMMIT="$(git rev-parse origin/staging)"

  if [[ "$STAGING_COMMIT" != "$LATEST_STAGING_COMMIT" ]]; then
    echo "ERROR: Existing staging worktree is outdated." >&2
    echo "Worktree commit: $STAGING_COMMIT" >&2
    echo "Latest staging:  $LATEST_STAGING_COMMIT" >&2
    echo "Please update the worktree before scanning." >&2
    exit 1
  fi
fi
echo "Provisional baseline commit: $(git -C "$STAGING_DIR" rev-parse HEAD)"
echo "Candidate commit: $(git rev-parse HEAD)"
echo 'WARNING: staging images are rebuilt locally, not downloaded deployed artifacts.'

# 1. Build staging baselines. Each image is tagged separately from candidates.
echo 'Building CI staging baseline...'
docker build --platform linux/amd64 --no-cache \
  -t ef-cms-us-east-1:staging-baseline \
  -f "$STAGING_DIR/Dockerfile" "$STAGING_DIR"

echo 'Building Puppeteer staging baseline...'
docker build --platform linux/amd64 --no-cache \
  -t dawson-puppeteer:staging-baseline \
  -f "$STAGING_DIR/web-api/runtimes/puppeteer/Dockerfile" \
  "$STAGING_DIR/web-api/runtimes/puppeteer"

echo 'Building Batch staging baseline...'
docker build --platform linux/amd64 --no-cache \
  --build-arg "AWS_REGION=${AWS_REGION:-us-east-1}" \
  --build-arg "WEBSOCKET_API_GATEWAY_ID=${WEBSOCKET_API_GATEWAY_ID:-}" \
  -t docket-entry-zipper:staging-baseline \
  -f "$STAGING_DIR/web-api/terraform/modules/batch/docker-image/Dockerfile" \
  "$STAGING_DIR/web-api/terraform/modules/batch/docker-image"

# 2. Reuse existing local build script for all three candidates.
echo 'Building all candidate images...'
bash "$SCRIPT_DIR/build-docker-image.sh" --image all

# 3. Compare all pairs and collect their JSON counts.
mkdir -p "$REPORT_DIR"
REPORT_DIR="$(cd "$REPORT_DIR" && pwd)"
SUMMARY="$REPORT_DIR/summary.tsv"
printf 'Image\tIntroduced\tResolved\tRemaining\tStatus\n' > "$SUMMARY"
FAILED=0
NEW_FINDINGS=0
compare_one() {
  local name="$1" baseline="$2" candidate="$3" dir="$REPORT_DIR/$1"
  mkdir -p "$dir"
  echo "Comparing $name..."
  if bash "$SCRIPT_DIR/compare-docker-vulnerabilities.sh" \
      --baseline "$baseline" --candidate "$candidate" --output-dir "$dir" \
      > "$dir/run.log" 2>&1; then
    local counts introduced resolved remaining
    if ! counts="$(jq -er '[.counts.introduced,.counts.resolved,.counts.remaining] | @tsv' "$dir/comparison.json")"; then
      printf '%s\t-\t-\t-\tERROR\n' "$name" >> "$SUMMARY"
      FAILED=1
      return
    fi
    IFS="$(printf '\t')" read -r introduced resolved remaining <<< "$counts"
    if (( introduced > 0 )); then
      NEW_FINDINGS=1
    fi
    printf '%s\t%s\t%s\t%s\tOK\n' "$name" "$introduced" "$resolved" "$remaining" >> "$SUMMARY"
  else
    printf '%s\t-\t-\t-\tERROR\n' "$name" >> "$SUMMARY"
    echo "Failed: $name. Check $dir/run.log" >&2
    FAILED=1
  fi
}
compare_one ci ef-cms-us-east-1:staging-baseline ef-cms-us-east-1:local
compare_one puppeteer dawson-puppeteer:staging-baseline dawson-puppeteer:local
compare_one batch docket-entry-zipper:staging-baseline docket-entry-zipper:local

# 4. Show one combined summary. Findings remain informational.
echo
echo 'DAW-29 Docker Vulnerability Summary (provisional staging rebuild)'
if command -v column >/dev/null; then
  column -s "$(printf '\t')" -t "$SUMMARY" || cat "$SUMMARY"
else
  cat "$SUMMARY"
fi
echo "Detailed reports: $REPORT_DIR"
if (( FAILED )); then
  echo 'RESULT: INCOMPLETE - one or more comparisons failed.' >&2
  exit 1
elif (( NEW_FINDINGS )); then
  echo 'RESULT: New vulnerabilities detected in one or more images.'
else
  echo 'RESULT: No new vulnerabilities detected against reconstructed staging baselines.'
fi
echo 'NOTE: This does not verify the exact images deployed to staging.'
