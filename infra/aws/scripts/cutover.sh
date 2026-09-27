#!/usr/bin/env bash
# Switch production traffic for pingbeat.in from Render/Vercel to AWS.
#
# Preconditions, all checked before anything changes:
#   1. The pingbeat.in nameservers point at the Route 53 delegation set.
#   2. The ACM certificate has validated (it cannot until (1) is true).
#   3. The AWS stack passes verify.sh over its Elastic IP.
#
# Steps, in order:
#   - attach the certificate and custom domains to the CloudFront distribution
#   - re-sync the database from Supabase, to pick up writes since the first load
#   - repoint api.pingbeat.in at the Elastic IP, and the apex/www at CloudFront
#   - wait for Caddy to obtain the api.pingbeat.in certificate over HTTP-01
#   - re-verify against the real hostnames
#
# Render, Vercel and Supabase are left running. Rollback is scripts/rollback-dns.sh.
#
# Usage: cutover.sh [--check | --apply]
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
PROJECT=pingbeat
MODE="${1:---check}"
REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"

# CloudFront's alias target zone id is a fixed global constant.
CF_ZONE_ID=Z2FDTNDATAQYW2

aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

ZID="$(aws route53 list-hosted-zones-by-name --dns-name pingbeat.in \
  --query "HostedZones[?Name=='pingbeat.in.'].Id | [0]" --output text)"
ZID="${ZID#/hostedzone/}"
APP_IP="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-compute \
  --query "Stacks[0].Outputs[?OutputKey=='PublicIp'].OutputValue" --output text)"
# CloudFront is optional. This account is not yet verified for
# CloudFront, so the frontend stack may not exist; when it doesn't, the apex and
# www records are left pointing at Vercel and only api.pingbeat.in moves to AWS.
CF_DOMAIN="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-frontend \
  --query "Stacks[0].Outputs[?OutputKey=='DistributionDomain'].OutputValue" --output text 2>/dev/null || true)"
if [ -z "$CF_DOMAIN" ] || [ "$CF_DOMAIN" = "None" ]; then
  HAVE_CF=0
  CF_DOMAIN="(none - frontend stays on Vercel)"
else
  HAVE_CF=1
fi
CERT_ARN="$(aws acm list-certificates --region us-east-1 \
  --query "CertificateSummaryList[?DomainName=='pingbeat.in'].CertificateArn | [0]" --output text)"
CERT_STATUS="$(aws acm describe-certificate --region us-east-1 --certificate-arn "$CERT_ARN" \
  --query 'Certificate.Status' --output text)"

echo "zone            $ZID"
echo "app elastic ip  $APP_IP"
echo "cloudfront      $CF_DOMAIN"
echo "certificate     $CERT_STATUS"

# --- preconditions --------------------------------------------------------
echo
echo "== preconditions =="
ok=0

# Ask the .in registry, not a caching resolver. The parent zone is the only
# authoritative answer for delegation; public resolvers return whatever they
# have cached, which differs between them (and between anycast nodes of the
# same one) for as long as the previous NS TTL runs. An earlier version of this
# check asked 8.8.8.8 and flapped between OK and BLOCK minutes apart.
LIVE_NS=0
for tld in ns1.registry.in ns2.registry.in; do
  n="$(nslookup -type=NS pingbeat.in "$tld" 2>/dev/null | grep -c 'awsdns' || true)"
  [ "$n" -ge 1 ] && { LIVE_NS=$n; break; }
done
if [ "$LIVE_NS" -ge 1 ]; then
  echo "  OK    nameservers delegated to Route 53 (confirmed at the .in registry)"
  # Caches that still hold the old delegation keep sending users to the
  # Hostinger zone, and therefore to Render, until their TTL expires. Surface
  # which ones, because that is the real cutover risk - see the note below.
  for r in 8.8.8.8 1.1.1.1 9.9.9.9; do
    c="$(nslookup -type=NS pingbeat.in "$r" 2>/dev/null | grep -c 'awsdns' || true)"
    [ "$c" -eq 0 ] && echo "        NOTE: resolver $r still has the old delegation cached"
  done
else
  echo "  BLOCK nameservers still at the old provider - update them at Hostinger first"; ok=1
fi

# The ACM certificate is only used by CloudFront. api.pingbeat.in gets its
# certificate from Caddy over Let's Encrypt, so a backend-only cutover does not
# depend on ACM at all and must not be blocked by it.
if [ "$HAVE_CF" = "1" ]; then
  if [ "$CERT_STATUS" = "ISSUED" ]; then
    echo "  OK    ACM certificate issued"
  else
    echo "  BLOCK ACM certificate is $CERT_STATUS - CloudFront needs it"; ok=1
  fi
else
  echo "  SKIP  ACM certificate is $CERT_STATUS - not needed without CloudFront"
  echo "        (api.pingbeat.in gets its TLS from Caddy via Let's Encrypt)"
fi

if "$REPO_ROOT/infra/aws/scripts/verify.sh" "http://$APP_IP" >/dev/null 2>&1; then
  echo "  OK    AWS stack passes verification over its Elastic IP"
else
  echo "  BLOCK verify.sh fails against http://$APP_IP"; ok=1
fi

if [ "$ok" -ne 0 ]; then
  echo
  echo "Not ready to cut over."
  exit 1
fi

if [ "$MODE" != "--apply" ]; then
  echo
  echo "All preconditions met. Re-run with --apply to cut over."
  exit 0
fi

# --- 1. custom domains on CloudFront -------------------------------------
if [ "$HAVE_CF" = "1" ]; then
  echo
  echo "== attaching certificate and custom domains to CloudFront =="
  aws cloudformation deploy \
    --template-file "$REPO_ROOT/infra/aws/cloudformation/04-frontend.yaml" \
    --stack-name ${PROJECT}-frontend --tags Project=${PROJECT} \
    --parameter-overrides ApiOrigin=api.pingbeat.in "CertificateArn=$CERT_ARN"
else
  echo
  echo "== skipping CloudFront: no frontend stack =="
  echo "   The apex and www records stay on Vercel. Deploy the updated"
  echo "   frontend/vercel.json so Vercel proxies /api to api.pingbeat.in."
fi

# --- 2. final database sync ----------------------------------------------
# Supabase has kept taking writes from Render since the first load, so this
# replaces the RDS copy with current data. The restore is idempotent
# (--clean --if-exists), which is what makes a re-run safe.
echo
echo "== final database re-sync from Supabase =="
"$REPO_ROOT/infra/aws/scripts/migrate-db.sh" dump-restore

# --- 3. DNS ---------------------------------------------------------------
echo
echo "== repointing DNS at AWS =="
API_CHANGE='{"Action":"UPSERT","ResourceRecordSet":{
      "Name":"api.pingbeat.in","Type":"A","TTL":60,
      "ResourceRecords":[{"Value":"'"$APP_IP"'"}]}}'

if [ "$HAVE_CF" = "1" ]; then
  BATCH="$(cat <<JSON
{
  "Comment": "Cutover to AWS",
  "Changes": [
    $API_CHANGE,
    {"Action":"UPSERT","ResourceRecordSet":{
      "Name":"pingbeat.in","Type":"A",
      "AliasTarget":{"HostedZoneId":"$CF_ZONE_ID","DNSName":"$CF_DOMAIN","EvaluateTargetHealth":false}}},
    {"Action":"UPSERT","ResourceRecordSet":{
      "Name":"www.pingbeat.in","Type":"A",
      "AliasTarget":{"HostedZoneId":"$CF_ZONE_ID","DNSName":"$CF_DOMAIN","EvaluateTargetHealth":false}}}
  ]
}
JSON
)"
  RETYPE="api.pingbeat.in. www.pingbeat.in."
else
  # Backend only: the apex and www keep their seeded Vercel records untouched.
  BATCH="{\"Comment\":\"Cutover: backend only\",\"Changes\":[$API_CHANGE]}"
  RETYPE="api.pingbeat.in."
fi

# api.pingbeat.in is a CNAME today and becomes an A record (and www likewise
# when CloudFront is in play). Route 53 cannot UPSERT across a type change, so
# the old CNAMEs are deleted first.
for name in $RETYPE; do
  existing="$(aws route53 list-resource-record-sets --hosted-zone-id "$ZID" \
    --query "ResourceRecordSets[?Name=='$name'&&Type=='CNAME']" --output json)"
  if [ "$(python -c 'import json,sys; print(len(json.load(sys.stdin)))' <<<"$existing")" != "0" ]; then
    echo "  deleting old CNAME for $name"
    python - "$ZID" "$existing" "$PROFILE" <<'PY'
import json, subprocess, sys
zid, blob, profile = sys.argv[1], sys.argv[2], sys.argv[3]
changes = [{"Action": "DELETE", "ResourceRecordSet": r} for r in json.loads(blob)]
subprocess.run(["aws", "route53", "change-resource-record-sets",
                "--hosted-zone-id", zid, "--profile", profile,
                "--change-batch", json.dumps({"Changes": changes}),
                "--query", "ChangeInfo.Status", "--output", "text"], check=True)
PY
  fi
done

CHANGE_ID="$(aws route53 change-resource-record-sets --hosted-zone-id "$ZID" \
  --change-batch "$BATCH" --query 'ChangeInfo.Id' --output text)"
echo "  change $CHANGE_ID submitted, waiting for INSYNC"
aws route53 wait resource-record-sets-changed --id "$CHANGE_ID"
echo "  DNS in sync"

# --- 4. TLS for api.pingbeat.in ------------------------------------------
# Caddy can only complete the HTTP-01 challenge once api.pingbeat.in resolves to
# this host, which has just become true. It retries on its own; this only waits.
echo
echo "== waiting for Caddy to obtain the api.pingbeat.in certificate =="
for i in $(seq 1 30); do
  if curl -sS --max-time 10 "https://api.pingbeat.in/healthz" >/dev/null 2>&1; then
    echo "  HTTPS live after ${i} attempt(s)"; break
  fi
  printf '  attempt %s/30 - not yet\n' "$i"
  sleep 20
done

# --- 5. verify -----------------------------------------------------------
echo
echo "== verifying against production hostnames =="
"$REPO_ROOT/infra/aws/scripts/verify.sh" https://api.pingbeat.in --with-auth

echo
echo "Cutover complete. Rollback: infra/aws/scripts/rollback-dns.sh --apply"
