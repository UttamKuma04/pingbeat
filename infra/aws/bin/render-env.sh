#!/bin/bash
# Render /opt/pingbeat/.env from AWS Secrets Manager.
#
# Installed to /opt/pingbeat/bin/ by deploy-local.sh, and re-installed on every
# deploy so it stays in step with this repository. Also run by the pingbeat
# systemd unit before start, so a reboot picks up any rotated secret.
set -euo pipefail

APP_DIR=/opt/pingbeat
REGION="$(cat "$APP_DIR/region")"

DB_JSON="$(aws secretsmanager get-secret-value --region "$REGION" \
  --secret-id pingbeat/db --query SecretString --output text)"
APP_JSON="$(aws secretsmanager get-secret-value --region "$REGION" \
  --secret-id pingbeat/app --query SecretString --output text)"

# Restrictive umask before the write: this file holds the database password and
# the Brevo key, and is bind-mounted into every container.
umask 077

# Docker Compose interpolates "$VAR" inside env_file values. An unescaped "$"
# in a secret is therefore silently replaced with an empty string, which
# presents as "password authentication failed" with no other clue. Two
# defences, one per value class:
#   - username/password go through @uri, so no literal "$" survives at all and
#     dj_database_url unquotes them when it parses DATABASE_URL.
#   - the opaque app values must survive byte-for-byte, so "$" becomes "$$",
#     which is the documented Compose escape for a literal dollar sign.
jq -n --argjson db "$DB_JSON" --argjson app "$APP_JSON" -r '
  ($db.username|@uri) as $u | ($db.password|@uri) as $p |
  ($db.host) as $h | ($db.port // 5432) as $pt | ($db.dbname // "pingbeat") as $d |
  [
    "DATABASE_URL=postgresql://\($u):\($p)@\($h):\($pt)/\($d)",
    "DB_SSL_REQUIRE=True"
  ]
  + ( $app | to_entries
      | map(select(.key != "placeholder"))
      | map("\(.key)=\(.value|tostring|gsub("\\$";"$$"))") )
  | .[]
' > "$APP_DIR/.env.tmp"

mv "$APP_DIR/.env.tmp" "$APP_DIR/.env"
chmod 600 "$APP_DIR/.env"
echo "rendered $APP_DIR/.env with $(wc -l < "$APP_DIR/.env") vars"
