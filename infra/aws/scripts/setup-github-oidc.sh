#!/usr/bin/env bash
# Let GitHub Actions deploy to AWS without a stored access key.
#
# Creates the GitHub OIDC identity provider and an IAM role that only this
# repository's main branch can assume. GitHub presents a short-lived signed
# token, AWS verifies it and issues temporary credentials - so there is no
# long-lived secret in the repository, and access dies with the workflow run.
#
# Needs IAM write permission, which pingbeat-deploy deliberately does not have
# (it cannot widen its own permissions). Attach AdministratorAccess in the
# console, run this with --drop-admin, and it removes it again on the way out.
#
# Usage: setup-github-oidc.sh <owner/repo> [--drop-admin]
set -euo pipefail

REPO="${1:?usage: setup-github-oidc.sh <owner/repo> [--drop-admin]}"
DROP_ADMIN="${2:-}"
PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
USER_NAME="${PINGBEAT_IAM_USER:-pingbeat-deploy}"
ROLE_NAME="pingbeat-github-deploy"
BRANCH="${GITHUB_DEPLOY_BRANCH:-main}"

aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

winpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
echo "account $ACCOUNT"
echo "repo    $REPO (branch $BRANCH)"

if [ "$ACCOUNT" = "174683182222" ]; then
  echo "REFUSING: that is the StoreOS account." >&2; exit 1
fi

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

# --- OIDC provider --------------------------------------------------------
# One per account. AWS now validates GitHub's certificate chain itself, so the
# thumbprint is no longer load-bearing, but the API still requires a value.
PROVIDER_ARN="arn:aws:iam::${ACCOUNT}:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$PROVIDER_ARN" >/dev/null 2>&1; then
  echo "  OIDC provider already exists"
else
  aws iam create-open-id-connect-provider \
    --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com \
    --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1 \
    --query 'OpenIDConnectProviderArn' --output text
  echo "  OIDC provider created"
fi

# --- trust policy ---------------------------------------------------------
# StringEquals on the full sub, not StringLike with a wildcard: this role can
# only be assumed by a workflow running on this repo's chosen branch. A fork,
# a pull request, or another branch gets nothing.
cat > "$tmp/trust.json" <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Federated": "${PROVIDER_ARN}" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:${REPO}:ref:refs/heads/${BRANCH}"
        }
      }
    }
  ]
}
JSON

# --- permissions ----------------------------------------------------------
# Narrower than the human deploy user: enough to ship code and confirm it, and
# nothing that can create or destroy infrastructure. A compromised workflow
# cannot delete the database or rewrite the network.
cat > "$tmp/perms.json" <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadStackOutputs",
      "Effect": "Allow",
      "Action": ["cloudformation:DescribeStacks"],
      "Resource": "arn:aws:cloudformation:${REGION}:${ACCOUNT}:stack/pingbeat-*/*"
    },
    {
      "Sid": "PublishSourceBundle",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::pingbeat-artifacts-${ACCOUNT}",
        "arn:aws:s3:::pingbeat-artifacts-${ACCOUNT}/*"
      ]
    },
    {
      "Sid": "UseTheShellDocument",
      "Effect": "Allow",
      "Action": ["ssm:SendCommand"],
      "Resource": "arn:aws:ssm:${REGION}::document/AWS-RunShellScript"
    },
    {
      "Sid": "TargetOnlyPingbeatInstances",
      "Effect": "Allow",
      "Action": ["ssm:SendCommand"],
      "Resource": "arn:aws:ec2:${REGION}:${ACCOUNT}:instance/*",
      "Condition": {
        "StringEquals": { "aws:ResourceTag/Project": "pingbeat" }
      }
    },
    {
      "Sid": "ReadCommandResult",
      "Effect": "Allow",
      "Action": ["ssm:ListCommandInvocations", "ssm:ListCommands", "ssm:GetCommandInvocation"],
      "Resource": "*"
    },
    {
      "Sid": "CapLogRetention",
      "Effect": "Allow",
      "Action": ["logs:PutRetentionPolicy", "logs:DescribeLogGroups"],
      "Resource": "arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/pingbeat/*"
    },
    {
      "Sid": "WhoAmI",
      "Effect": "Allow",
      "Action": "sts:GetCallerIdentity",
      "Resource": "*"
    }
  ]
}
JSON

if aws iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$ROLE_NAME" \
    --policy-document "file://$(winpath "$tmp/trust.json")"
  echo "  role trust policy updated"
else
  aws iam create-role --role-name "$ROLE_NAME" \
    --assume-role-policy-document "file://$(winpath "$tmp/trust.json")" \
    --description "Assumed by GitHub Actions to deploy the PingBEAT backend" \
    --max-session-duration 3600 \
    --tags Key=Project,Value=pingbeat \
    --query 'Role.Arn' --output text >/dev/null
  echo "  role created"
fi

aws iam put-role-policy --role-name "$ROLE_NAME" \
  --policy-name PingbeatGithubDeploy \
  --policy-document "file://$(winpath "$tmp/perms.json")"
echo "  role permissions written"

ROLE_ARN="arn:aws:iam::${ACCOUNT}:role/${ROLE_NAME}"

if [ "$DROP_ADMIN" = "--drop-admin" ]; then
  if aws iam detach-user-policy --user-name "$USER_NAME" \
       --policy-arn arn:aws:iam::aws:policy/AdministratorAccess 2>/dev/null; then
    echo "  detached AdministratorAccess from $USER_NAME"
  else
    echo "  AdministratorAccess was not attached"
  fi
fi

cat <<EOF

Done. Add this as a repository secret named AWS_DEPLOY_ROLE_ARN:

  $ROLE_ARN

  gh secret set AWS_DEPLOY_ROLE_ARN --repo $REPO --body "$ROLE_ARN"

Only workflows running on ${REPO}@${BRANCH} can assume it.
EOF
