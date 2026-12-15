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
  */baseline.sarif)
    cp "$FIXTURE_BASELINE" "$output"
    ;;
  */candidate.sarif)
    cp "$FIXTURE_CANDIDATE" "$output"
    ;;
  *)
    exit 1
    ;;
esac
EOF

chmod +x "$TMP/bin/docker" "$TMP/bin/trivy"
export PATH="$TMP/bin:$PATH"

# Generate minimal Trivy SARIF fixtures.
fixture() {
  local file="$1"
  shift

  if (($# == 0)); then
    printf '{"version":"2.1.0","runs":[{"results":[]}]}\n' > "$file"
  else
    printf '%s\n' "$@" | jq -Rn '
      [
        inputs
        | split("|")
        | {
            ruleId: .[0],
            message: {
              text: (
                "Package: " + .[1] + "\n" +
                "Installed Version: " + .[2] + "\n" +
                "Severity: HIGH"
              )
            },
            locations: [{
              physicalLocation: {
                artifactLocation: {
                  uri: "Debian 13"
                }
              }
            }]
          }
      ]
      | {
          version: "2.1.0",
          runs: [{
            results: .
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
  local expected_result="$5"

  export FIXTURE_BASELINE="$base"
  export FIXTURE_CANDIDATE="$candidate"

  if ! bash "$SCRIPT" \
    --baseline baseline:test \
    --candidate candidate:test \
    --output-dir "$TMP/out" \
    > "$TMP/stdout" 2> "$TMP/stderr"; then

    echo "FAIL $label: script exited with error"
    cat "$TMP/stderr"
    exit 1
  fi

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

  # Verify the result message.
  grep -Fxq "$expected_result" "$TMP/stdout" || {
    echo "FAIL $label: incorrect RESULT line"
    cat "$TMP/stdout"
    exit 1
  }

  # Verify all three category headings are displayed.
  for section in INTRODUCED RESOLVED REMAINING; do
    grep -Fxq "$section" "$TMP/stdout" || {
      echo "FAIL $label: missing $section section"
      exit 1
    }
  done

  # Verify the terminal counts match the JSON report.
  local introduced resolved remaining

  introduced="$(jq -r '.counts.introduced' "$TMP/out/comparison.json")"
  resolved="$(jq -r '.counts.resolved' "$TMP/out/comparison.json")"
  remaining="$(jq -r '.counts.remaining' "$TMP/out/comparison.json")"

  grep -Eq "^Introduced:[[:space:]]+$introduced$" "$TMP/stdout" || {
    echo "FAIL $label: incorrect introduced count"
    exit 1
  }

  grep -Eq "^Resolved:[[:space:]]+$resolved$" "$TMP/stdout" || {
    echo "FAIL $label: incorrect resolved count"
    exit 1
  }

  grep -Eq "^Remaining:[[:space:]]+$remaining$" "$TMP/stdout" || {
    echo "FAIL $label: incorrect remaining count"
    exit 1
  }

  # Verify the remaining summary count appears exactly once.
  local remaining_count_lines

  remaining_count_lines="$(
    grep -Ec "^Remaining:[[:space:]]+$remaining$" "$TMP/stdout"
  )"

  [[ "$remaining_count_lines" -eq 1 ]] || {
    echo "FAIL $label: remaining count appears $remaining_count_lines times"
    exit 1
  }

  if grep -Eq '^Remaining vulnerabilities:' "$TMP/stdout"; then
    echo "FAIL $label: duplicate remaining summary detected"
    exit 1
  fi

  echo "PASS $label ($actual)"
}

assert_finding_in_section() {
  local label="$1"
  local section="$2"
  local expected="$3"

  if ! awk -v section="$section" -v expected="$expected" '
    $0 ~ ("^" section "[[:space:]]*$") {
      in_section = 1
      next
    }

    /^(INTRODUCED|RESOLVED|REMAINING)[[:space:]]*$/ {
      in_section = 0
    }

    in_section && index($0, expected) {
      found = 1
    }

    END {
      exit !found
    }
  ' "$TMP/stdout"; then
    echo "FAIL $label: '$expected' not found in $section"
    exit 1
  fi

  echo "PASS $label"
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
  "$TMP/candidate.json" \
  'RESULT: New vulnerabilities would be introduced compared with the selected baseline.'

assert_finding_in_section \
  'introduced finding' \
  'INTRODUCED' \
  'HIGH CVE-C git 3.0'

assert_finding_in_section \
  'resolved finding' \
  'RESOLVED' \
  'HIGH CVE-B curl 2.0'

assert_finding_in_section \
  'remaining finding' \
  'REMAINING' \
  'HIGH CVE-A openssl 1.1'

jq -e '
  .remaining[]
  | select(
      .id == "CVE-A" and
      .package == "openssl" and
      .installed == "1.1"
    )
' "$TMP/out/comparison.json" >/dev/null || {
  echo "FAIL remaining finding not found in comparison.json"
  exit 1
}

# Test 2: Identical findings.
fixture "$TMP/same.json" \
  'CVE-A|openssl|1.0' \
  'CVE-B|curl|2.0'

assert_counts \
  'identical findings' \
  '[0,0,2]' \
  "$TMP/same.json" \
  "$TMP/same.json" \
  'RESULT: No new vulnerabilities would be introduced compared with the selected baseline.'

# Test 3: Empty reports.
fixture "$TMP/empty.json"

assert_counts \
  'empty reports' \
  '[0,0,0]' \
  "$TMP/empty.json" \
  "$TMP/empty.json" \
  'RESULT: No new vulnerabilities would be introduced compared with the selected baseline.'

# Test 4: One CVE affecting multiple packages.
fixture "$TMP/two-packages.json" \
  'CVE-A|openssl|1.0' \
  'CVE-A|curl|2.0'

assert_counts \
  'one CVE in distinct packages' \
  '[2,0,0]' \
  "$TMP/empty.json" \
  "$TMP/two-packages.json" \
  'RESULT: New vulnerabilities would be introduced compared with the selected baseline.'

# Test 5: Same CVE and package reported in two targets.
jq -n '
  {
    version: "2.1.0",
    runs: [{
      results: [
        {
          ruleId: "CVE-A",
          message: {
            text: "Package: example-package\nInstalled Version: 1.0\nSeverity: HIGH"
          },
          locations: [{
            physicalLocation: {
              artifactLocation: {
                uri: "target-one"
              }
            }
          }]
        },
        {
          ruleId: "CVE-A",
          message: {
            text: "Package: example-package\nInstalled Version: 1.0\nSeverity: HIGH"
          },
          locations: [{
            physicalLocation: {
              artifactLocation: {
                uri: "target-two"
              }
            }
          }]
        }
      ]
    }]
  }
' > "$TMP/two-targets.json"

assert_counts \
  'same CVE in two targets' \
  '[2,0,0]' \
  "$TMP/empty.json" \
  "$TMP/two-targets.json" \
  'RESULT: New vulnerabilities would be introduced compared with the selected baseline.'

# Test 6: Invalid JSON must fail.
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
