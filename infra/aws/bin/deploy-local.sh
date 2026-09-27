#!/bin/bash
# Pull the current source bundle from S3 and restart the stack.
#
# This is the on-host half of scripts/deploy.sh. It re-installs itself and
# render-env.sh from the bundle on every run, so a fix to either script ships
# with the next deploy instead of being frozen at whatever first boot wrote.
set -euo pipefail

APP_DIR=/opt/pingbeat
SRC_DIR="$APP_DIR/src"
REGION="$(cat "$APP_DIR/region")"
BUCKET="$(cat "$APP_DIR/artifacts-bucket")"

aws s3 cp "s3://$BUCKET/source/pingbeat-src.tar.gz" /tmp/pingbeat-src.tar.gz --region "$REGION"

# Unpack beside the live tree and swap, so a truncated download cannot leave a
# half-extracted source directory behind. src.old is kept as a one-step
# rollback target (see ROLLBACK.md).
rm -rf "$SRC_DIR.new"; mkdir -p "$SRC_DIR.new"
tar xzf /tmp/pingbeat-src.tar.gz -C "$SRC_DIR.new"
rm -rf "$SRC_DIR.old"
if [ -d "$SRC_DIR" ]; then mv "$SRC_DIR" "$SRC_DIR.old"; fi
mv "$SRC_DIR.new" "$SRC_DIR"
rm -f /tmp/pingbeat-src.tar.gz

# Refresh the on-host tooling from the bundle we just unpacked.
install -m 755 "$SRC_DIR/infra/aws/bin/render-env.sh"  "$APP_DIR/bin/render-env.sh"
install -m 755 "$SRC_DIR/infra/aws/bin/deploy-local.sh" "$APP_DIR/bin/deploy-local.sh"
install -m 644 "$SRC_DIR/infra/aws/Caddyfile"           "$APP_DIR/Caddyfile"

"$APP_DIR/bin/render-env.sh"

cd "$SRC_DIR"
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d --remove-orphans
docker image prune -f
docker compose -f docker-compose.prod.yml ps
