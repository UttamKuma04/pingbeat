#!/usr/bin/env bash
# Cap retention on the PingBEAT CloudWatch log groups.
#
# These groups are created at runtime by the Docker awslogs driver and the
# CloudWatch agent, not by CloudFormation, so retention cannot be declared in a
# template - CloudFormation refuses to create a log group that already exists.
# Without this they default to "never expire" and accrue storage cost forever.
#
# Idempotent; safe to re-run after any deploy.
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
DAYS="${1:-14}"

# MSYS_NO_PATHCONV stops Git Bash rewriting the leading-slash log group names
# into Windows paths before the CLI ever sees them.
export MSYS_NO_PATHCONV=1

for group in /pingbeat/containers /pingbeat/bootstrap; do
  if aws logs describe-log-groups --log-group-name-prefix "$group" \
       --profile "$PROFILE" --region "$REGION" \
       --query 'logGroups[0].logGroupName' --output text | grep -q "^$group$"; then
    aws logs put-retention-policy --log-group-name "$group" \
      --retention-in-days "$DAYS" --profile "$PROFILE" --region "$REGION"
    echo "$group -> ${DAYS}d"
  else
    echo "$group not created yet - skipping (re-run after the stack has started)"
  fi
done
