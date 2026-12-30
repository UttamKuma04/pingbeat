#!/usr/bin/env bash
# End-to-end smoke test against a PingBEAT deployment.
#
# Takes a base URL so the same script verifies the AWS stack over its Elastic IP
# before cutover and over https://api.pingbeat.in after it.
#
# Usage: verify.sh <base-url> [--with-auth]
#   --with-auth  additionally register a throwaway user and exercise the
#                authenticated monitor endpoints. Creates a real row in
#                auth_user, so it is opt-in.
set -uo pipefail

BASE="${1:?usage: verify.sh <base-url> [--with-auth]}"
WITH_AUTH="${2:-}"
BASE="${BASE%/}"

# python3 on Amazon Linux, python on most dev machines - resolve once so this
# script runs unchanged locally and on the application host.
PY="$(command -v python3 || command -v python)"
[ -n "$PY" ] || { echo "neither python3 nor python found" >&2; exit 2; }

pass=0; fail=0
CURL=(curl -sS --max-time 25)

check() {
  local label="$1" expected="$2" got="$3"
  if [ "$got" = "$expected" ]; then
    printf '  PASS  %-46s %s\n' "$label" "$got"; pass=$((pass+1))
  else
    printf '  FAIL  %-46s got %s, want %s\n' "$label" "$got" "$expected"; fail=$((fail+1))
  fi
}

code() { "${CURL[@]}" -o /dev/null -w '%{http_code}' "$@"; }

echo "=== PingBEAT verification against $BASE ==="

echo "-- unauthenticated surface"
check "GET /healthz"                 200 "$(code "$BASE/healthz")"
check "GET /robots.txt"              200 "$(code "$BASE/robots.txt")"
check "GET /sitemap.xml"             200 "$(code "$BASE/sitemap.xml")"
# DRF default permission is IsAuthenticated, so an anonymous list must be 401.
check "GET /api/monitors/ anon"      401 "$(code "$BASE/api/monitors/")"
check "GET /admin/ redirects"        302 "$(code "$BASE/admin/")"

echo "-- health payload"
HEALTH="$("${CURL[@]}" "$BASE/healthz")"
echo "     $HEALTH"
check "health.status"                ok "$("$PY" -c 'import json,sys; print(json.load(sys.stdin).get("status",""))' <<<"$HEALTH")"
check "health.checks.database"       ok "$("$PY" -c 'import json,sys; print(json.load(sys.stdin)["checks"].get("database",""))' <<<"$HEALTH")"
check "health.checks.redis"          ok "$("$PY" -c 'import json,sys; print(json.load(sys.stdin)["checks"].get("redis",""))' <<<"$HEALTH")"

echo "-- static files (served by Caddy from the collectstatic volume)"
check "GET /static/admin/css/base.css" 200 "$(code "$BASE/static/admin/css/base.css")"

echo "-- APM ingest rejects an unknown key"
# The payload has to be well-formed: apm_ingest runs serializer validation
# before the API-key lookup, so an empty metrics array returns 400 (validation)
# and never reaches the 401 branch this is meant to exercise.
APM_BODY='{"metrics":[{"endpoint":"/verify","method":"GET","status_code":200,"response_time_ms":12.5,"timestamp":"2026-01-01T00:00:00Z"}]}'
check "POST /api/apm/ingest/ bad key" 401 \
  "$(code -X POST -H 'Content-Type: application/json' \
      -H 'X-API-Key: pb_definitely_not_a_real_key' \
      -d "$APM_BODY" "$BASE/api/apm/ingest/")"

if [ "$WITH_AUTH" = "--with-auth" ]; then
  echo "-- authenticated flow"
  EMAIL="verify-$(date +%s)@pingbeat-verify.invalid"
  PW="Verify-$(date +%s)-Aa1"

  # RegisterSerializer requires password2 and rejects a mismatch.
  REG="$("${CURL[@]}" -X POST -H 'Content-Type: application/json' \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PW\",\"password2\":\"$PW\",\"website\":\"\"}" "$BASE/api/register/")"
  echo "     register: $(head -c 160 <<<"$REG")"

  TOK="$("${CURL[@]}" -X POST -H 'Content-Type: application/json' \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PW\"}" "$BASE/api/login/" \
    | "$PY" -c 'import json,sys
try: print(json.load(sys.stdin).get("access",""))
except Exception: print("")')"

  if [ -z "$TOK" ]; then
    printf '  FAIL  %-46s no access token returned\n' "login"; fail=$((fail+1))
  else
    printf '  PASS  %-46s token acquired\n' "login"; pass=$((pass+1))
    AUTH=(-H "Authorization: Bearer $TOK")
    check "GET /api/me/"               200 "$(code "${AUTH[@]}" "$BASE/api/me/")"
    check "GET /api/monitors/ authed"  200 "$(code "${AUTH[@]}" "$BASE/api/monitors/")"
    check "GET /api/analytics/"        200 "$(code "${AUTH[@]}" "$BASE/api/analytics/")"
    check "GET /api/logs/"             200 "$(code "${AUTH[@]}" "$BASE/api/logs/")"
    check "GET /api/incidents/"        200 "$(code "${AUTH[@]}" "$BASE/api/incidents/")"
    check "GET /api/status-pages/"     200 "$(code "${AUTH[@]}" "$BASE/api/status-pages/")"
    check "GET /api/apm/analytics/"    200 "$(code "${AUTH[@]}" "$BASE/api/apm/analytics/")"

    CREATED="$("${CURL[@]}" "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
      -d '{"name":"verify-probe","url":"https://example.com","interval_seconds":300,"is_active":false}' \
      "$BASE/api/monitors/")"
    MID="$("$PY" -c 'import json,sys
try: print(json.load(sys.stdin).get("id",""))
except Exception: print("")' <<<"$CREATED")"
    if [ -n "$MID" ]; then
      printf '  PASS  %-46s id=%s\n' "POST /api/monitors/ create" "$MID"; pass=$((pass+1))
      check "DELETE /api/monitors/$MID/" 204 "$(code "${AUTH[@]}" -X DELETE "$BASE/api/monitors/$MID/")"
    else
      printf '  FAIL  %-46s %s\n' "POST /api/monitors/ create" "$(head -c 140 <<<"$CREATED")"; fail=$((fail+1))
    fi
  fi
fi

echo
echo "=== $pass passed, $fail failed ==="
[ "$fail" -eq 0 ]
