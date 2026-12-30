#!/usr/bin/env bash
# Lets GitHub Actions deploy to the server, without keys and without opening SSH.
# Run once from a computer signed in to the right AWS account, and again after
# changing ssm-document.json or a policy below. It's safe to repeat.
#
#   AWS_PROFILE=pingbeat-credits bash infra/vps/deploy/setup.sh
#
# The account holds other projects too, so everything here names PingBEAT's own
# server. The GitHub sign-in provider is shared with them and is only used.
set -euo pipefail
cd "$(dirname "$0")"

export AWS_REGION=ap-south-1 AWS_PAGER=""
ACCOUNT=564580818691
INSTANCE=i-05bb097d78d067712
REPO=UttamKuma04/pingbeat
DOCUMENT=pingbeat-deploy
SERVER_ROLE=pingbeat-server
GITHUB_ROLE=pingbeat-github-deploy

[ "$(aws sts get-caller-identity --query Account --output text | tr -d '\r')" = "$ACCOUNT" ] || { echo "Wrong AWS account."; exit 1; }
quiet() { "$@" >/dev/null; }

echo "1. Keep containers away from the server's own credentials"
# PingBEAT opens addresses that people type in. One hop stops a container from
# reaching 169.254.169.254, while the server itself still can.
quiet aws ec2 modify-instance-metadata-options --instance-id "$INSTANCE" --http-tokens required --http-put-response-hop-limit 1
for _ in $(seq 20); do
  now=$(aws ec2 describe-instances --instance-ids "$INSTANCE" --query 'Reservations[0].Instances[0].MetadataOptions.[State,HttpPutResponseHopLimit]' --output text | tr -d '\r')
  [ "$now" = "$(printf 'applied\t1')" ] && break
  sleep 3
done
[ "$now" = "$(printf 'applied\t1')" ] || { echo "The hop limit didn't change."; exit 1; }

echo "2. Let the server receive commands, and nothing more"
if ! aws iam get-role --role-name "$SERVER_ROLE" >/dev/null 2>&1; then
  quiet aws iam create-role --role-name "$SERVER_ROLE" --description "PingBEAT server: receives deploy commands" \
    --tags Key=Project,Value=pingbeat --assume-role-policy-document '{
      "Version": "2012-10-17",
      "Statement": [{"Effect": "Allow", "Principal": {"Service": "ec2.amazonaws.com"}, "Action": "sts:AssumeRole"}]}'
fi
# Amazon's ready-made policy for this also reads every stored parameter in the account.
aws iam put-role-policy --role-name "$SERVER_ROLE" --policy-name receive-commands --policy-document '{
  "Version": "2012-10-17",
  "Statement": [{"Effect": "Allow", "Resource": "*", "Action": [
    "ssm:UpdateInstanceInformation", "ssm:ListInstanceAssociations",
    "ssmmessages:CreateControlChannel", "ssmmessages:OpenControlChannel",
    "ssmmessages:CreateDataChannel", "ssmmessages:OpenDataChannel",
    "ec2messages:AcknowledgeMessage", "ec2messages:DeleteMessage", "ec2messages:FailMessage",
    "ec2messages:GetEndpoint", "ec2messages:GetMessages", "ec2messages:SendReply"]}]}'
if ! aws iam get-instance-profile --instance-profile-name "$SERVER_ROLE" >/dev/null 2>&1; then
  quiet aws iam create-instance-profile --instance-profile-name "$SERVER_ROLE"
  aws iam add-role-to-instance-profile --instance-profile-name "$SERVER_ROLE" --role-name "$SERVER_ROLE"
fi
attached=$(aws ec2 describe-iam-instance-profile-associations --filters "Name=instance-id,Values=$INSTANCE" "Name=state,Values=associated" \
  --query 'IamInstanceProfileAssociations[0].IamInstanceProfile.Arn' --output text | tr -d '\r')
case "$attached" in
  None)
    for _ in $(seq 10); do  # a new profile takes a few seconds to be known everywhere
      aws ec2 associate-iam-instance-profile --instance-id "$INSTANCE" --iam-instance-profile Name="$SERVER_ROLE" >/dev/null 2>&1 && attached=done && break
      sleep 5
    done
    [ "$attached" = done ] || { echo "Couldn't attach the role to the server."; exit 1; } ;;
  */"$SERVER_ROLE") ;;
  *) echo "The server already has another role: $attached"; exit 1 ;;
esac

echo "3. The one command GitHub may run"
if aws ssm describe-document --name "$DOCUMENT" >/dev/null 2>&1; then
  version=$(aws ssm update-document --name "$DOCUMENT" --document-version '$LATEST' --content file://ssm-document.json \
    --query DocumentDescription.DocumentVersion --output text 2>&1 | tr -d '\r') || {
      grep -q DuplicateDocumentContent <<<"$version" && version="" || { echo "$version"; exit 1; }; }
  [ -z "$version" ] || quiet aws ssm update-document-default-version --name "$DOCUMENT" --document-version "$version"
else
  quiet aws ssm create-document --name "$DOCUMENT" --document-type Command --target-type /AWS::EC2::Instance \
    --content file://ssm-document.json --tags Key=Project,Value=pingbeat
fi

echo "4. Let this repository's main branch run it"
trust='{
  "Version": "2012-10-17",
  "Statement": [{"Effect": "Allow", "Action": "sts:AssumeRoleWithWebIdentity",
    "Principal": {"Federated": "arn:aws:iam::'"$ACCOUNT"':oidc-provider/token.actions.githubusercontent.com"},
    "Condition": {"StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:'"$REPO"':ref:refs/heads/main"}}}]}'
if aws iam get-role --role-name "$GITHUB_ROLE" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$GITHUB_ROLE" --policy-document "$trust"
else
  quiet aws iam create-role --role-name "$GITHUB_ROLE" --description "GitHub Actions: deploys PingBEAT's backend" \
    --tags Key=Project,Value=pingbeat --assume-role-policy-document "$trust"
fi
# Reading a result can't be limited to one server, but needs the id of the command.
aws iam put-role-policy --role-name "$GITHUB_ROLE" --policy-name deploy --policy-document '{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect": "Allow", "Action": "ssm:SendCommand", "Resource": [
      "arn:aws:ssm:'"$AWS_REGION:$ACCOUNT"':document/'"$DOCUMENT"'",
      "arn:aws:ec2:'"$AWS_REGION:$ACCOUNT"':instance/'"$INSTANCE"'"]},
    {"Effect": "Allow", "Action": "ssm:GetCommandInvocation", "Resource": "*"}]}'

echo "Done. If the server isn't listed by 'aws ssm describe-instance-information' within a few"
echo "minutes, run 'sudo snap restart amazon-ssm-agent' on it."
