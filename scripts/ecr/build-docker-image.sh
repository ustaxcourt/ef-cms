#!/usr/bin/env bash
set -euo pipefail

# DAW-29: Build candidate Docker images locally for vulnerability scanning.
# The published ECR baseline is pulled separately, not rebuilt here.
# No ECR uploads or CI/CD changes.

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: $0 [--image ci|puppeteer|batch|all] [--context PATH] [--tag TAG]"
}

IMAGE="all"
CONTEXT="$REPO_ROOT"
TAG="local"

# Preserve the existing positional image argument.
if [[ $# -gt 0 && "$1" != --* ]]; then
  IMAGE="$1"
  shift
fi

while (($#)); do
  case "$1" in
    --image)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      IMAGE="$2"
      shift 2
      ;;
    --context)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      CONTEXT="$2"
      shift 2
      ;;
    --tag)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      TAG="$2"
      shift 2
      ;;
    *)
      usage
      exit 1
      ;;
  esac
done

case "$IMAGE" in
  ci|puppeteer|batch|all) ;;
  *) usage; exit 1 ;;
esac

[[ -d "$CONTEXT" ]] || {
  echo "Build context does not exist: $CONTEXT" >&2
  exit 1
}

CONTEXT="$(cd "$CONTEXT" && pwd)"

build_ci() {
  echo "Building CI Docker image from $CONTEXT..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    -t "ef-cms-us-east-1:$TAG" \
    -f "$CONTEXT/Dockerfile" \
    "$CONTEXT"

  echo "Built: ef-cms-us-east-1:$TAG"
}

build_puppeteer() {
  echo "Building Puppeteer Docker image from $CONTEXT..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    -t "dawson-puppeteer:$TAG" \
    -f "$CONTEXT/web-api/runtimes/puppeteer/Dockerfile" \
    "$CONTEXT/web-api/runtimes/puppeteer"

  echo "Built: dawson-puppeteer:$TAG"
}

build_batch() {
  echo "Building Batch Docker image from $CONTEXT..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    --build-arg "AWS_REGION=${AWS_REGION:-us-east-1}" \
    --build-arg "WEBSOCKET_API_GATEWAY_ID=${WEBSOCKET_API_GATEWAY_ID:-}" \
    -t "docket-entry-zipper:$TAG" \
    -f "$CONTEXT/web-api/terraform/modules/batch/docker-image/Dockerfile" \
    "$CONTEXT/web-api/terraform/modules/batch/docker-image"

  echo "Built: docket-entry-zipper:$TAG"
}

case "$IMAGE" in
  ci)
    build_ci
    ;;
  puppeteer)
    build_puppeteer
    ;;
  batch)
    build_batch
    ;;
  all)
    build_ci
    build_puppeteer
    build_batch
    ;;
esac

echo
echo "Docker image build completed successfully."
echo "Images are available locally for Trivy scanning."
