#!/usr/bin/env bash
# Deploy the current working tree to the PingBEAT application host.
#
# Bundles the source, uploads it to the artifacts bucket, and asks the instance
# over SSM to pull and restart. There is no SSH and no inbound admin port; SSM
# Run Command is the only control path.
#
# Usage: deploy.sh [--backend-only | --frontend-only]
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
PROJECT=pingbeat
REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
MODE="${1:-all}"

aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

ARTIFACTS="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-data \
  --query "Stacks[0].Outputs[?OutputKey=='ArtifactsBucketName'].OutputValue" --output text)"
FRONTEND_BUCKET="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-data \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendBucketName'].OutputValue" --output text)"

deploy_backend() {
  echo "==> bundling source"
  local tmp; tmp="$(mktemp -d)"
  # Ship only what the image build needs. Excluding .venv and node_modules
  # keeps the bundle small enough that the upload is a few seconds.
  tar czf "$tmp/pingbeat-src.tar.gz" -C "$REPO_ROOT" \
    --exclude='.git' --exclude='.venv' --exclude='node_modules' \
    --exclude='__pycache__' --exclude='*.pyc' --exclude='frontend/dist' \
    --exclude='.claude' --exclude='.agents' \
    backend docker-compose.prod.yml infra

  echo "==> uploading bundle and bootstrap script"
  aws s3 cp "$tmp/pingbeat-src.tar.gz" "s3://$ARTIFACTS/source/pingbeat-src.tar.gz"
  aws s3 cp "$REPO_ROOT/infra/aws/user-data.sh" "s3://$ARTIFACTS/bootstrap/user-data.sh"
  rm -rf "$tmp"

  local iid
  iid="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-compute \
    --query "Stacks[0].Outputs[?OutputKey=='InstanceId'].OutputValue" --output text)"

  echo "==> triggering deploy on $iid via SSM"
  local cmd
  cmd="$(aws ssm send-command --instance-ids "$iid" \
    --document-name AWS-RunShellScript \
    --comment "pingbeat deploy $(date -u +%Y%m%dT%H%M%SZ)" \
    --parameters 'commands=["/opt/pingbeat/bin/deploy-local.sh"]' \
    --timeout-seconds 900 \
    --query 'Command.CommandId' --output text)"

  echo "    command id: $cmd"
  while :; do
    local st
    st="$(aws ssm list-command-invocations --command-id "$cmd" --details \
      --query 'CommandInvocations[0].Status' --output text)"
    case "$st" in
      Success) echo "    deploy succeeded"; break ;;
      Failed|Cancelled|TimedOut)
        echo "    deploy $st - output follows:" >&2
        aws ssm list-command-invocations --command-id "$cmd" --details \
          --query 'CommandInvocations[0].CommandPlugins[0].Output' --output text >&2
        return 1 ;;
      *) sleep 15 ;;
    esac
  done
}

deploy_frontend() {
  echo "==> building frontend"
  ( cd "$REPO_ROOT/frontend" && npm ci && npm run build )

  echo "==> syncing to s3://$FRONTEND_BUCKET"
  # Hashed asset filenames get a one-year immutable cache; everything else is
  # revalidated so a deploy is visible immediately.
  aws s3 sync "$REPO_ROOT/frontend/dist/" "s3://$FRONTEND_BUCKET/" \
    --delete --exclude 'index.html' \
    --cache-control 'public, max-age=31536000, immutable'
  aws s3 cp "$REPO_ROOT/frontend/dist/index.html" "s3://$FRONTEND_BUCKET/index.html" \
    --cache-control 'public, max-age=0, must-revalidate' \
    --content-type 'text/html; charset=utf-8'

  local dist
  dist="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-frontend \
    --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" --output text 2>/dev/null || true)"
  if [ -n "$dist" ] && [ "$dist" != "None" ]; then
    echo "==> invalidating CloudFront $dist"
    aws cloudfront create-invalidation --distribution-id "$dist" \
      --paths '/*' --query 'Invalidation.Id' --output text
  fi
}

case "$MODE" in
  --backend-only) deploy_backend ;;
  --frontend-only) deploy_frontend ;;
  all) deploy_backend; deploy_frontend ;;
  *) echo "usage: deploy.sh [--backend-only|--frontend-only]" >&2; exit 2 ;;
esac

echo "==> done"
