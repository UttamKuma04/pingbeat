#!/usr/bin/env bash
# Builds the code that's checked out, starts it, and puts the last version back
# if the new one doesn't answer. Runs on the server as root: by the AWS command
# in ssm-document.json after each push, or by hand with
#   sudo bash /opt/pingbeat/src/infra/vps/deploy/deploy.sh
#
# A database change made by the new version isn't undone, only the code is.
set -euo pipefail

cd /opt/pingbeat/src
IMAGE=pingbeat-backend
# Without this, building the same code twice gives two different images, and
# nothing would tell a needless restart from a real one.
export BUILDX_NO_DEFAULT_ATTESTATIONS=1
compose() { docker compose -f docker-compose.prod.yml "$@"; }
image_id() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }

# Prints how often the three containers have restarted, if they all run the image we
# want and the site answers through Caddy with the database and Redis both working.
healthy() {
  local wanted name state counts=
  wanted=$(image_id "$IMAGE:latest")
  for name in web worker beat; do
    state=$(docker inspect -f '{{.Image}} {{.State.Status}} {{.RestartCount}}' "$(compose ps -aq "$name")" 2>/dev/null) || return 1
    [ "${state% *}" = "$wanted running" ] || return 1
    counts+=" ${state##* }"
  done
  curl -fsS -o /dev/null -m 10 --resolve api.pingbeat.in:443:127.0.0.1 https://api.pingbeat.in/healthz 2>/dev/null || return 1
  echo "$counts"
}

# Healthy twice, a few seconds apart and with no restart in between, so a start
# that crashes late is caught.
settles() {
  local first second
  for _ in $(seq 40); do
    if first=$(healthy); then
      sleep 10
      second=$(healthy) && [ "$first" = "$second" ] && return 0
    fi
    sleep 4
  done
  return 1
}

before=$(image_id "$IMAGE:latest")
# Kept under another name first, as Docker drops the old image once a new one has its name.
[ -z "$before" ] || docker tag "$IMAGE:latest" "$IMAGE:previous"
echo "Building $(git -c safe.directory="$PWD" log -1 --format='%h %s')"
compose build --quiet web  # all three share the image

compose up -d --no-build || true  # settles() decides whether that worked

if settles; then
  echo "It's up and healthy."
  # The disk is small. Only leftovers with no name go, and the older build steps.
  docker image prune -f >/dev/null
  docker builder prune -f --max-used-space 600MB >/dev/null
  df -h / | awk 'NR==2 {print "Disk: " $5 " used, " $4 " free"}'
  exit 0
fi

echo "The new version didn't come up. Its last words:"
compose ps -a --format '{{.Name}}: {{.Status}}'
# This ends up in a public log, so only the kind of error is shown.
compose logs --no-log-prefix --tail 200 web worker beat 2>&1 | grep -oE '^[A-Za-z_.]+(Error|Exception|Improperly[A-Za-z]+)\b' | sort | uniq -c | tail -5 || true

if [ -z "$before" ] || [ "$before" = "$(image_id "$IMAGE:latest")" ]; then
  echo "There's no earlier version to go back to."
  exit 1
fi
echo "Going back to the last version."
docker tag "$IMAGE:previous" "$IMAGE:latest"
compose up -d --no-build || true
settles && echo "The last version is running again." || echo "The last version isn't healthy either. Someone needs to look."
exit 1
