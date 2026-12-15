#!/usr/bin/env bash
set -e

case "${CIRCLE_BRANCH:-}" in
  develop) ENV="dev" ;;
  irs) ENV="irs" ;;
  prod) ENV="prod" ;;
  migration) ENV="mig" ;;
  test) ENV="test" ;;
  staging) ENV="stg" ;;
  experimental1) ENV="exp1" ;;
  experimental2) ENV="exp2" ;;
  experimental3) ENV="exp3" ;;
  experimental4) ENV="exp4" ;;
  experimental5) ENV="exp5" ;;
  experimental6) ENV="exp6" ;;
  experimental7) ENV="exp7" ;;
  experimental8) ENV="exp8" ;;
  experimental9) ENV="exp9" ;;
  *)
    echo "ERROR - Unknown Circle Branch: '${CIRCLE_BRANCH:-}'" >&2
    exit 1
    ;;
esac

export ENV
exec ./scripts/env/prepare-deployment-environment.sh
