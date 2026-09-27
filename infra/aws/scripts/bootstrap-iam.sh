#!/usr/bin/env bash
# Create the PingBEAT deploy identity's policies and attach them.
#
# Account-agnostic: the account id is read from STS and substituted into the
# policy templates, which carry an __ACCOUNT_ID__ placeholder. This is what
# makes moving the whole deployment to a different AWS account cheap.
#
# Needs IAM write permission to run. Two ways to get there on a fresh account:
#   - run it with a root access key (as a one-off), or
#   - attach AdministratorAccess to the user in the console, run this, then
#     pass --drop-admin to remove AdministratorAccess again.
#
# Idempotent: re-running creates a new policy version rather than failing.
#
# Usage: bootstrap-iam.sh [--drop-admin]
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
USER_NAME="${PINGBEAT_IAM_USER:-pingbeat-deploy}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
DROP_ADMIN="${1:-}"

aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
CALLER="$(aws sts get-caller-identity --query Arn --output text)"
echo "account $ACCOUNT"
echo "caller  $CALLER"

# Guard: never provision PingBEAT into the StoreOS account.
if [ "$ACCOUNT" = "174683182222" ]; then
  echo "REFUSING: 174683182222 is the StoreOS account. PingBEAT must stay separate." >&2
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Under Git Bash the AWS CLI is a native Windows binary and cannot read an MSYS
# path like /tmp/xxx, so file:// arguments must be handed over in Windows form.
# cygpath -m yields C:/... which works for both the CLI and the shell.
winpath() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi
}

put_policy() {
  local name="$1" src="$2" desc="$3" arn doc
  arn="arn:aws:iam::${ACCOUNT}:policy/${name}"
  sed "s/__ACCOUNT_ID__/${ACCOUNT}/g" "$HERE/$src" > "$tmp/$name.json"
  doc="file://$(winpath "$tmp/$name.json")"

  if aws iam get-policy --policy-arn "$arn" >/dev/null 2>&1; then
    # Policies cap at 5 versions; prune the oldest non-default before adding.
    local oldest
    oldest="$(aws iam list-policy-versions --policy-arn "$arn" \
      --query 'sort_by(Versions[?IsDefaultVersion==`false`],&CreateDate)[0].VersionId' \
      --output text 2>/dev/null || echo None)"
    local count
    count="$(aws iam list-policy-versions --policy-arn "$arn" --query 'length(Versions)' --output text)"
    if [ "$count" -ge 5 ] && [ "$oldest" != "None" ]; then
      aws iam delete-policy-version --policy-arn "$arn" --version-id "$oldest"
    fi
    aws iam create-policy-version --policy-arn "$arn" \
      --policy-document "$doc" --set-as-default \
      --query 'PolicyVersion.VersionId' --output text
    echo "  updated $name"
  else
    aws iam create-policy --policy-name "$name" \
      --policy-document "$doc" --description "$desc" \
      --query 'Policy.Arn' --output text >/dev/null
    echo "  created $name"
  fi

  aws iam attach-user-policy --user-name "$USER_NAME" --policy-arn "$arn"
  echo "  attached $name to $USER_NAME"
}

echo
echo "== policies =="
put_policy PingbeatDeployPolicy           iam-deploy-policy.json \
  "Scoped provisioning permissions for the PingBEAT deployment"
put_policy PingbeatSelfServiceCredentials iam-self-service-policy.json \
  "Lets the user change their own password and manage their own MFA"
put_policy PingbeatBillingReadOnly        iam-billing-readonly-policy.json \
  "Read-only billing, credits and Cost Explorer access"

# A sensible password policy, in case console access is added later.
aws iam update-account-password-policy \
  --minimum-password-length 14 --require-uppercase-characters \
  --require-lowercase-characters --require-numbers --require-symbols \
  --allow-users-to-change-password --max-password-age 365 \
  --password-reuse-prevention 5 2>/dev/null \
  && echo "  account password policy set" \
  || echo "  NOTE: could not set the account password policy (needs iam:UpdateAccountPasswordPolicy)"

if [ "$DROP_ADMIN" = "--drop-admin" ]; then
  echo
  echo "== removing AdministratorAccess =="
  if aws iam detach-user-policy --user-name "$USER_NAME" \
       --policy-arn arn:aws:iam::aws:policy/AdministratorAccess 2>/dev/null; then
    echo "  detached AdministratorAccess - the user now runs on the scoped policy only"
  else
    echo "  AdministratorAccess was not attached, nothing to detach"
  fi
fi

echo
echo "== attached policies on $USER_NAME =="
aws iam list-attached-user-policies --user-name "$USER_NAME" \
  --query 'AttachedPolicies[].PolicyName' --output text
