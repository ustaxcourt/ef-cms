#!/usr/bin/env bash
set -euo pipefail

# DAW-29: Build Docker images locally for vulnerability scanning.
# No ECR uploads or CI/CD changes.

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: $0 [--image] [ci|puppeteer|batch|all]"
}

IMAGE="all"

case "${1:-}" in
  --image)
    if [[ $# -ne 2 ]]; then
      usage
      exit 1
    fi
    IMAGE="$2"
    ;;
  "")
    ;;
  *)
    if [[ $# -ne 1 ]]; then
      usage
      exit 1
    fi
    IMAGE="$1"
    ;;
esac

build_ci() {
  echo "Building CI Docker image..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    -t ef-cms-us-east-1:local \
    -f Dockerfile .

  echo "Built: ef-cms-us-east-1:local"
}

build_puppeteer() {
  echo "Building Puppeteer Docker image..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    -t dawson-puppeteer:local \
    -f web-api/runtimes/puppeteer/Dockerfile \
    web-api/runtimes/puppeteer

  echo "Built: dawson-puppeteer:local"
}

build_batch() {
  echo "Building Batch Docker image..."

  docker build \
    --platform linux/amd64 \
    --no-cache \
    --build-arg AWS_REGION="${AWS_REGION:-us-east-1}" \
    --build-arg WEBSOCKET_API_GATEWAY_ID="${WEBSOCKET_API_GATEWAY_ID:-}" \
    -t docket-entry-zipper:local \
    -f web-api/terraform/modules/batch/docker-image/Dockerfile \
    web-api/terraform/modules/batch/docker-image

  echo "Built: docket-entry-zipper:local"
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
  *)
    usage
    exit 1
    ;;
esac

echo
echo "Docker image build completed successfully."
echo "Images are available locally for Trivy scanning."
