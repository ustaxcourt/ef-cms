#!/usr/bin/env bash
# DAW-29 regression tests for the actual comparison script, without Docker or AWS.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SCRIPT="${COMPARE_SCRIPT:-$ROOT/scripts/ecr/compare-docker-vulnerabilities.sh}"

[[ -f "$SCRIPT" ]] || {
  echo "Missing comparison script: $SCRIPT" >&2
  exit 1
}

command -v jq >/dev/null || {
  echo 'jq is required' >&2
  exit 1
}

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir -p "$TMP/bin"

# Mock Docker so no actual images are required.
cat > "$TMP/bin/docker" <<'EOF'
#!/usr/bin/env bash

[[ "$1" == image && "$2" == inspect ]] && exit 0

echo "Unexpected docker invocation: $*" >&2
exit 1
EOF

# Mock Trivy to return controlled vulnerability reports.
cat > "$TMP/bin/trivy" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

output=''

while (($#)); do
  case "$1" in
    --output)
      output="$2"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

[[ -n "$output" ]] || exit 1

case "$output" in
  */baseline.json)
    cp "$FIXTURE_BASELINE" "$output"
    ;;
  */candidate.json)
    cp "$FIXTURE_CANDIDATE" "$output"
    ;;
  *)
    exit 1
    ;;
esac
EOF

chmod +x "$TMP/bin/docker" "$TMP/bin/trivy"
export PATH="$TMP/bin:$PATH"

# Generate minimal Trivy JSON fixtures.
fixture() {
  local file="$1"
  shift

  if (($# == 0)); then
    printf '{"Results":[{"Target":"Debian 13","Type":"debian","Class":"os-pkgs","Vulnerabilities":[]}]}' > "$file"
  else
    printf '%s\n' "$@" | jq -Rn '
      [inputs | split("|") |
        {
          VulnerabilityID: .[0],
          PkgName: .[1],
          InstalledVersion: .[2],
          Severity: "HIGH"
        }
      ]
      | {
          Results: [{
            Target: "Debian 13",
            Type: "debian",
            Class: "os-pkgs",
            Vulnerabilities: .
          }]
        }
    ' > "$file"
  fi
}

assert_counts() {
  local label="$1"
  local expected="$2"
  local base="$3"
  local candidate="$4"

  export FIXTURE_BASELINE="$base"
  export FIXTURE_CANDIDATE="$candidate"

  bash "$SCRIPT" \
    --baseline baseline:test \
    --candidate candidate:test \
    --output-dir "$TMP/out" \
    > "$TMP/stdout" 2> "$TMP/stderr" || {
      echo "FAIL $label: script exited with error"
      cat "$TMP/stderr"
      exit 1
    }

  local actual

  actual="$(jq -c '
    [
      .counts.introduced,
      .counts.resolved,
      .counts.remaining
    ]
  ' "$TMP/out/comparison.json")"

  [[ "$actual" == "$expected" ]] || {
    echo "FAIL $label: expected $expected, got $actual"
    exit 1
  }

  echo "PASS $label ($actual)"
}

# Test 1: Introduced, resolved, remaining, and version changes.
fixture "$TMP/base.json" \
  'CVE-A|openssl|1.0' \
  'CVE-B|curl|2.0'

fixture "$TMP/candidate.json" \
  'CVE-A|openssl|1.1' \
  'CVE-C|git|3.0'

assert_counts \
  'introduced, resolved, remaining and version change' \
  '[1,1,1]' \
  "$TMP/base.json" \
  "$TMP/candidate.json"

# Test 2: Identical findings.
fixture "$TMP/same.json" \
  'CVE-A|openssl|1.0' \
  'CVE-B|curl|2.0'

assert_counts \
  'identical findings' \
  '[0,0,2]' \
  "$TMP/same.json" \
  "$TMP/same.json"

# Test 3: Empty reports.
fixture "$TMP/empty.json"

assert_counts \
  'empty reports' \
  '[0,0,0]' \
  "$TMP/empty.json" \
  "$TMP/empty.json"

# Test 4: One CVE affecting multiple packages.
fixture "$TMP/two-packages.json" \
  'CVE-A|openssl|1.0' \
  'CVE-A|curl|2.0'

assert_counts \
  'one CVE in distinct packages' \
  '[2,0,0]' \
  "$TMP/empty.json" \
  "$TMP/two-packages.json"

# Test 5: Invalid JSON must fail.
printf '{invalid json' > "$TMP/bad.json"

export FIXTURE_BASELINE="$TMP/bad.json"
export FIXTURE_CANDIDATE="$TMP/empty.json"

if bash "$SCRIPT" \
  --baseline baseline:test \
  --candidate candidate:test \
  --output-dir "$TMP/out" \
  > "$TMP/stdout" 2> "$TMP/stderr"; then

  echo 'FAIL invalid JSON should exit nonzero'
  exit 1
fi

echo 'PASS invalid JSON fails'
echo 'All comparison tests passed.'
