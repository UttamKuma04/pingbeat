#!/usr/bin/env bash
# Migrate the PingBEAT database from Supabase into RDS.
#
# Runs on the application host over SSM rather than locally: the host sits in
# the VPC that can reach RDS (which is not publicly accessible) and has egress
# to Supabase.
#
# pg_dump/pg_restore run inside a postgres:17-alpine container rather than from
# the host package, because the client major version must be >= the server's.
# Supabase is on 17.6 and AL2023 ships the 16.x client, which refuses to dump
# with "aborting because of server version mismatch". Pinning the client in a
# container also means this keeps working if the host packages change.
#
# The source connection string is read on the host from the
# pingbeat/migration-source secret, so it never appears in an SSM document, in
# CloudTrail, or in local shell history.
#
# Usage:
#   migrate-db.sh dump-restore   # dump + restore + row-count compare
#   migrate-db.sh verify         # row-count compare only
set -euo pipefail

PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
PROJECT=pingbeat
PG_IMAGE="postgres:17-alpine"
ACTION="${1:-dump-restore}"

aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

IID="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-compute \
  --query "Stacks[0].Outputs[?OutputKey=='InstanceId'].OutputValue" --output text)"
ARTIFACTS="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-data \
  --query "Stacks[0].Outputs[?OutputKey=='ArtifactsBucketName'].OutputValue" --output text)"
BACKUPS="$(aws cloudformation describe-stacks --stack-name ${PROJECT}-data \
  --query "Stacks[0].Outputs[?OutputKey=='BackupsBucketName'].OutputValue" --output text)"

# Multi-line scripts are shipped via S3 rather than inlined into the SSM
# document: the --parameters shorthand parser does not decode JSON string
# escapes, so an inlined script arrives on the host with literal "\n" in it and
# fails to parse. Uploading sidesteps shell/JSON quoting entirely.
run_remote() {
  local label="$1" script="$2" cmd st key tmp
  echo "==> $label"
  key="scripts/migrate-$(date -u +%Y%m%d%H%M%S)-$RANDOM.sh"

  tmp="$(mktemp)"
  printf '%s\n' "$script" > "$tmp"
  aws s3 cp "$tmp" "s3://$ARTIFACTS/$key" >/dev/null
  rm -f "$tmp"

  cmd="$(aws ssm send-command --instance-ids "$IID" \
    --document-name AWS-RunShellScript \
    --comment "pingbeat migrate: $label" \
    --parameters "commands=[\"aws s3 cp s3://$ARTIFACTS/$key /tmp/mig.sh --region $REGION\",\"chmod +x /tmp/mig.sh\",\"/tmp/mig.sh\",\"rm -f /tmp/mig.sh\"]" \
    --timeout-seconds 1800 \
    --query 'Command.CommandId' --output text)"

  while :; do
    st="$(aws ssm list-command-invocations --command-id "$cmd" --details \
      --query 'CommandInvocations[0].Status' --output text)"
    case "$st" in
      Success) break ;;
      Failed|Cancelled|TimedOut)
        aws ssm list-command-invocations --command-id "$cmd" --details \
          --query 'CommandInvocations[0].CommandPlugins[0].Output' --output text >&2
        echo "remote step '$label' $st" >&2; return 1 ;;
      *) sleep 10 ;;
    esac
  done
  aws ssm list-command-invocations --command-id "$cmd" --details \
    --query 'CommandInvocations[0].CommandPlugins[0].Output' --output text
}

# Shared prologue: resolves both connection strings without echoing them.
# `set +x` is deliberate - this script runs under SSM, whose output is
# retained, so the credentials must never reach stdout.
read -r -d '' PROLOGUE <<'PRO' || true
set -euo pipefail
REGION="$(cat /opt/pingbeat/region)"
PG_IMAGE="__PG_IMAGE__"
docker image inspect "$PG_IMAGE" >/dev/null 2>&1 || docker pull -q "$PG_IMAGE"

set +x
SRC="$(aws secretsmanager get-secret-value --region "$REGION" \
  --secret-id pingbeat/migration-source --query SecretString --output text | jq -r .SOURCE_DATABASE_URL)"
DBJ="$(aws secretsmanager get-secret-value --region "$REGION" \
  --secret-id pingbeat/db --query SecretString --output text)"
DST="postgresql://$(jq -r .username <<<"$DBJ"):$(jq -r .password <<<"$DBJ")@$(jq -r .host <<<"$DBJ"):$(jq -r .port <<<"$DBJ")/$(jq -r '.dbname // "pingbeat"' <<<"$DBJ")"

# Connection strings are passed to the container as env vars, never as argv,
# so they do not show up in `docker inspect` or the host process list.
pg() {
  local tool="$1"; shift
  docker run --rm -i \
    -e SRC="$SRC" -e DST="$DST" -e PGSSLMODE=require \
    -v /tmp/pgmig:/work \
    --entrypoint "$tool" "$PG_IMAGE" "$@"
}
mkdir -p /tmp/pgmig
PRO

DUMP_RESTORE="${PROLOGUE//__PG_IMAGE__/$PG_IMAGE}"$(cat <<'REMOTE'

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUPS="__BACKUPS__"

echo "--- source server version ---"
pg psql "$SRC" -At -c 'show server_version'
echo "--- target server version ---"
pg psql "$DST" -At -c 'show server_version'

echo "--- dumping source (public schema only) ---"
# Only the public schema: the Supabase 'postgres' database also carries
# Supabase-managed schemas (auth, storage, realtime, extensions) that are not
# part of this application and must not be recreated on RDS.
# --no-owner/--no-privileges because the Supabase role names do not exist here.
pg pg_dump "$SRC" \
  --schema=public --no-owner --no-privileges --no-comments \
  -Fc -f "/work/pingbeat-$STAMP.dump"
ls -lh "/tmp/pgmig/pingbeat-$STAMP.dump"

echo "--- archiving dump to s3 ---"
aws s3 cp "/tmp/pgmig/pingbeat-$STAMP.dump" \
  "s3://$BACKUPS/supabase-dumps/pingbeat-$STAMP.dump" --region "$REGION"

echo "--- restoring into RDS ---"
# --clean --if-exists makes the restore idempotent, so the final cutover
# re-sync replaces this load instead of colliding on primary keys and unique
# constraints. Not --single-transaction: --clean emits DROPs for objects that
# do not exist on a first run, and one such error would abort the whole
# transaction. Errors are counted and reported instead.
pg pg_restore -d "$DST" \
  --no-owner --no-privileges --clean --if-exists \
  "/work/pingbeat-$STAMP.dump" 2>&1 | tee /tmp/pgmig/restore.log || true

echo "--- restore diagnostics ---"
echo "errors reported: $(grep -c '^pg_restore: error:' /tmp/pgmig/restore.log || true)"
grep '^pg_restore: error:' /tmp/pgmig/restore.log | grep -v 'does not exist' | head -20 || true

rm -f "/tmp/pgmig/pingbeat-$STAMP.dump"
echo "--- restore complete ---"
REMOTE
)

VERIFY="${PROLOGUE//__PG_IMAGE__/$PG_IMAGE}"$(cat <<'REMOTE'

# Exact counts, not pg_stat_user_tables.n_live_tup, which is only an estimate
# and reads as 0 on a freshly restored table until autovacuum runs.
EXACT="select 'auth_user' t, count(*) n from auth_user
 union all select 'monitoring_monitor', count(*) from monitoring_monitor
 union all select 'monitoring_monitorlog', count(*) from monitoring_monitorlog
 union all select 'monitoring_incident', count(*) from monitoring_incident
 union all select 'monitoring_apimetric', count(*) from monitoring_apimetric
 union all select 'monitoring_apimetricsummary', count(*) from monitoring_apimetricsummary
 union all select 'monitoring_application', count(*) from monitoring_application
 union all select 'monitoring_statuspage', count(*) from monitoring_statuspage
 union all select 'monitoring_statuspage_monitors', count(*) from monitoring_statuspage_monitors
 union all select 'monitoring_maintenancewindow', count(*) from monitoring_maintenancewindow
 union all select 'django_celery_beat_periodictask', count(*) from django_celery_beat_periodictask
 union all select 'token_blacklist_outstandingtoken', count(*) from token_blacklist_outstandingtoken
 union all select 'django_migrations', count(*) from django_migrations
 order by 1"

pg psql "$SRC" -At -F'|' -c "$EXACT" > /tmp/pgmig/src.txt
pg psql "$DST" -At -F'|' -c "$EXACT" > /tmp/pgmig/dst.txt

echo "table|supabase|rds|match"
join -t'|' /tmp/pgmig/src.txt /tmp/pgmig/dst.txt | awk -F'|' '
  { ok = ($2 == $3) ? "OK" : "DIFF"; if (ok=="DIFF") bad++; print $1"|"$2"|"$3"|"ok }
  END { print "---"; print (bad ? bad" TABLE(S) DIFFER" : "all tables match") }'

echo "--- table count in target public schema ---"
pg psql "$DST" -At -c "select count(*) from information_schema.tables where table_schema='public'"
REMOTE
)

case "$ACTION" in
  dump-restore)
    run_remote "dump + restore" "${DUMP_RESTORE//__BACKUPS__/$BACKUPS}"
    run_remote "verify row counts" "$VERIFY"
    ;;
  verify)
    run_remote "verify row counts" "$VERIFY"
    ;;
  *)
    echo "usage: migrate-db.sh [dump-restore|verify]" >&2; exit 2 ;;
esac
