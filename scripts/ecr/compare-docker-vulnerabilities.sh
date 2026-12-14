#!/usr/bin/env bash
# DAW-29: Compare local candidate and staging baseline image vulnerabilities.
# Requires bash, docker, trivy, jq. Read-only: no pushes or CI changes.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: compare-docker-vulnerabilities.sh --baseline IMAGE --candidate IMAGE [--pull-baseline] [--output-dir DIR]

Both images are scanned locally by Trivy. The baseline may be a local image
or a registry reference accessible with your existing Docker credentials.
--pull-baseline explicitly pulls the baseline image before scanning.
No ECR uploads, CI/CD changes, or Security inventory updates occur.
EOF
}
BASELINE='' CANDIDATE='' PULL=false OUTPUT_DIR='.trivy-reports'
while (($#)); do
  case "$1" in
    --baseline|--candidate|--output-dir)
      (($# >= 2)) || { usage >&2; exit 2; }
      case "$1" in
        --baseline) BASELINE="$2" ;;
        --candidate) CANDIDATE="$2" ;;
        --output-dir) OUTPUT_DIR="$2" ;;
      esac
      shift 2 ;;
    --pull-baseline) PULL=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done
[[ -n "$BASELINE" && -n "$CANDIDATE" ]] || { usage >&2; exit 2; }
for cmd in docker trivy jq; do
  command -v "$cmd" >/dev/null || { echo "Missing prerequisite: $cmd" >&2; exit 1; }
done
mkdir -p "$OUTPUT_DIR"
if [[ "$PULL" == true ]]; then
  echo 'Pulling staging baseline...'
  docker pull "$BASELINE"
fi
# Explicitly require local availability so Trivy cannot silently retrieve an
# unintended candidate or baseline when --pull-baseline is not specified.
for img in "$BASELINE" "$CANDIDATE"; do
  docker image inspect "$img" >/dev/null || {
    echo "Image not found locally: $img (use docker pull or --pull-baseline)" >&2
    exit 1
  }
done
BASELINE_JSON="$OUTPUT_DIR/baseline.json"
CANDIDATE_JSON="$OUTPUT_DIR/candidate.json"
echo "Scanning baseline: $BASELINE"
trivy image --image-src docker --scanners vuln --format json --output "$BASELINE_JSON" "$BASELINE"
echo "Scanning candidate: $CANDIDATE"
trivy image --image-src docker --scanners vuln --skip-db-update --skip-java-db-update --format json --output "$CANDIDATE_JSON" "$CANDIDATE"

# Normalize by vulnerability + package identity and ecosystem, not installed
# version. Distinguish package locations using Trivy target. Report the
# original installed versions for review. Deduplicate identical findings.
NORMALIZE='def findings:
  if (.Results | type) != "array" then error("Missing Trivy Results array") else
    [.Results[] as $result
      | ($result.Vulnerabilities // [])[]
      | {
          id: (.VulnerabilityID // ""),
          package: (.PkgName // ""),
          installed: (.InstalledVersion // ""),
          fixed: (.FixedVersion // ""),
          severity: (.Severity // "UNKNOWN"),
          target: ($result.Target // ""),
          ecosystem: ($result.Type // ""),
          class: ($result.Class // ""),
          purl: (.PkgIdentifier.PURL // "")
        }
      | . + {
        key: ([
          .id,
          .package,
          .ecosystem,
          .class
        ] | tojson)
      }
    ] | unique_by(.key)
  end;'

# jq -e fails on malformed JSON and any missing Results field.
jq -e "$NORMALIZE findings" "$BASELINE_JSON" > "$OUTPUT_DIR/baseline-normalized.json"
jq -e "$NORMALIZE findings" "$CANDIDATE_JSON" > "$OUTPUT_DIR/candidate-normalized.json"

jq -n --arg baseline "$BASELINE" --arg candidate "$CANDIDATE" \
  --slurpfile old "$OUTPUT_DIR/baseline-normalized.json" \
  --slurpfile new "$OUTPUT_DIR/candidate-normalized.json" '
  ($old[0] | map({key, value: .}) | from_entries) as $before |
  ($new[0] | map({key, value: .}) | from_entries) as $after |
  {
    baseline: $baseline,
    candidate: $candidate,
    introduced: [$new[0][] | select(.key as $k | $before | has($k) | not)],
    resolved: [$old[0][] | select(.key as $k | $after | has($k) | not)],
    remaining: [$new[0][] | . as $item | select($before | has($item.key)) |
      {baseline: $before[$item.key], candidate: $item}]
  } | . + {counts: {
    introduced: (.introduced | length),
    resolved: (.resolved | length),
    remaining: (.remaining | length)
  }}' > "$OUTPUT_DIR/comparison.json"

echo
echo 'DAW-29 Docker vulnerability comparison'
echo "Baseline:  $BASELINE"
echo "Candidate: $CANDIDATE"
jq -r '.counts | "Introduced: \(.introduced)\nResolved:   \(.resolved)\nRemaining:  \(.remaining)"' "$OUTPUT_DIR/comparison.json"
if [[ "$(jq -r '.counts.introduced' "$OUTPUT_DIR/comparison.json")" == 0 ]]; then
  echo "RESULT: No new vulnerabilities would be introduced compared with the selected baseline."
else
  echo "RESULT: New vulnerabilities would be introduced compared with the selected baseline."
fi
for category in introduced resolved remaining; do
  echo
  echo "$category" | tr '[:lower:]' '[:upper:]'

  if [[ "$category" == "remaining" ]]; then
    echo "Remaining vulnerabilities: $(jq -r '.counts.remaining' "$OUTPUT_DIR/comparison.json")"
    echo "See $OUTPUT_DIR/comparison.json for the complete list."
    continue
  fi

  jq -r --arg category "$category" '
    .[$category][] |
    "  \(.severity) \(.id) \(.package) \(.installed) [\(.target)]"
  ' "$OUTPUT_DIR/comparison.json"
done
echo
echo "Full JSON report: $OUTPUT_DIR/comparison.json"
# Informational only; nonzero exits are reserved for operational failures.
