#!/usr/bin/env bash
# Point pingbeat.in back at Render and Vercel.
#
# This is the whole rollback. The Render services, the Render Redis instance,
# the Supabase database and the Vercel deployment are all left running and
# untouched by the migration, so reverting DNS restores the previous production
# stack exactly as it was - no restore step, no rebuild.
#
# Record TTLs were deliberately lowered before cutover (60s on api), so this
# takes effect in about a minute.
#
# Usage: rollback-dns.sh [--apply]      (dry run without --apply)
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
ZONE_NAME="pingbeat.in."
APPLY="${1:-}"

aws() { command aws --profile "$PROFILE" "$@"; }

ZID="$(aws route53 list-hosted-zones-by-name --dns-name pingbeat.in \
  --query "HostedZones[?Name=='$ZONE_NAME'].Id | [0]" --output text)"
[ "$ZID" != "None" ] || { echo "hosted zone for pingbeat.in not found" >&2; exit 1; }

# The pre-migration targets, captured from live DNS before any change was made.
RENDER_API="pingbeat-3.onrender.com"
VERCEL_WWW="d920a5ae8a6453e2.vercel-dns-017.com"
VERCEL_APEX_IP="216.198.79.1"

BATCH="$(cat <<JSON
{
  "Comment": "Rollback: restore Render/Vercel targets",
  "Changes": [
    {"Action":"UPSERT","ResourceRecordSet":{"Name":"api.pingbeat.in","Type":"CNAME","TTL":60,
      "ResourceRecords":[{"Value":"$RENDER_API"}]}},
    {"Action":"UPSERT","ResourceRecordSet":{"Name":"www.pingbeat.in","Type":"CNAME","TTL":60,
      "ResourceRecords":[{"Value":"$VERCEL_WWW"}]}},
    {"Action":"UPSERT","ResourceRecordSet":{"Name":"pingbeat.in","Type":"A","TTL":60,
      "ResourceRecords":[{"Value":"$VERCEL_APEX_IP"}]}}
  ]
}
JSON
)"

echo "Hosted zone: $ZID"
echo "Current records:"
aws route53 list-resource-record-sets --hosted-zone-id "$ZID" \
  --query "ResourceRecordSets[?Type=='A'||Type=='CNAME'].[Name,Type,TTL,AliasTarget.DNSName,ResourceRecords[0].Value]" \
  --output text

if [ "$APPLY" != "--apply" ]; then
  echo
  echo "DRY RUN. Would apply:"
  echo "$BATCH"
  echo
  echo "Re-run with --apply to roll back."
  exit 0
fi

# Alias records and simple records cannot be UPSERTed over each other in one
# call when the type changes, so delete any alias A records first.
for name in pingbeat.in. www.pingbeat.in. api.pingbeat.in.; do
  alias_target="$(aws route53 list-resource-record-sets --hosted-zone-id "$ZID" \
    --query "ResourceRecordSets[?Name=='$name'&&Type=='A'&&AliasTarget!=null]" --output json)"
  if [ "$(python -c 'import json,sys; print(len(json.load(sys.stdin)))' <<<"$alias_target")" != "0" ]; then
    echo "deleting alias A record for $name"
    python - "$ZID" "$alias_target" "$PROFILE" <<'PY'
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

echo "applying rollback batch"
aws route53 change-resource-record-sets --hosted-zone-id "$ZID" \
  --change-batch "$BATCH" --query 'ChangeInfo.Id' --output text

echo
echo "Rolled back. Verify in ~60s:"
echo "  nslookup api.pingbeat.in 8.8.8.8"
echo "  curl -sI https://api.pingbeat.in/robots.txt"
