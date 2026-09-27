#!/usr/bin/env bash
# Populate the pingbeat/app secret in AWS Secrets Manager.
#
# Values are read from a local env file (default backend/.env, i.e. the ones
# already in use on Render) so that no live third-party key is ever written
# into this repository. SECRET_KEY is left alone: CloudFormation generated it
# inside the secret and it must not be rotated casually, because rotating it
# invalidates every active session and password-reset token.
#
# Usage: seed-secrets.sh <app-public-ip> [path-to-env-file]
set -euo pipefail

APP_IP="${1:?usage: seed-secrets.sh <app-public-ip> [env-file]}"
ENV_FILE="${2:-$(dirname "$0")/../../../backend/.env}"
PROFILE="${AWS_PROFILE:-pingbeat}"
REGION="${AWS_REGION:-ap-south-1}"
SECRET_ID="pingbeat/app"

[ -f "$ENV_FILE" ] || { echo "env file not found: $ENV_FILE" >&2; exit 1; }

echo "Reading carry-over values from $ENV_FILE"

python - "$ENV_FILE" "$APP_IP" "$SECRET_ID" "$PROFILE" "$REGION" <<'PY'
import json, subprocess, sys

env_file, app_ip, secret_id, profile, region = sys.argv[1:6]

src = {}
for line in open(env_file, encoding="utf-8"):
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    src[k.strip()] = v.strip()

# Carried over from Render as-is.
CARRY = [
    "BREVO_API_KEY", "BREVO_SENDER_EMAIL", "BREVO_SENDER_NAME",
    "PINGBEAT_APM_API_KEY", "PINGBEAT_APM_FLUSH_INTERVAL_SECONDS",
    "PINGBEAT_APM_LOCAL_CAPTURE", "PINGBEAT_APM_SYNC_INGEST",
]

desired = {k: src[k] for k in CARRY if k in src}

# DATABASE_URL and REDIS_URL are intentionally absent: the instance builds
# DATABASE_URL from the pingbeat/db secret, and REDIS_URL is set per-service
# in docker-compose.prod.yml to the in-network Redis container.
desired.update({
    "DEBUG": "False",
    "DJANGO_SETTINGS_MODULE": "config.settings",
    # A Google OAuth *client* id is public by design (it ships in the frontend
    # bundle). Defaulted here rather than required from the env file because
    # backend/.env omits it and relies on the settings.py fallback; setting it
    # explicitly keeps the deployed config self-describing.
    "GOOGLE_CLIENT_ID": src.get(
        "GOOGLE_CLIENT_ID",
        "1091250855625-00rf2erbba7u9acaeapknl82p890jst4.apps.googleusercontent.com",
    ),
    # The Elastic IP is included so the stack can be verified over plain HTTP
    # before any DNS change; it stays afterwards so the Route 53 health check
    # (which probes the IP, not the hostname) keeps passing.
    "ALLOWED_HOSTS": ",".join([
        "api.pingbeat.in", "pingbeat.in", "www.pingbeat.in", app_ip, "localhost", "127.0.0.1",
    ]),
    "CORS_ALLOWED_ORIGINS": "https://pingbeat.in,https://www.pingbeat.in,https://api.pingbeat.in",
    "CSRF_TRUSTED_ORIGINS": "https://api.pingbeat.in,https://pingbeat.in,https://www.pingbeat.in",
    "PINGBEAT_APM_INGEST_URL": "https://api.pingbeat.in/api/apm/ingest/",
    # Stamped onto every MonitorLog row. Was "us-east" on Render (Oregon);
    # probes now originate from ap-south-1, and the logs should say so.
    "PROBE_REGION": "ap-south",
    "TRUST_PROXY_SSL_HEADER": "True",
    # Django keeps connections open for 10 min; db.t4g.micro allows ~85 total.
    "DB_CONN_MAX_AGE": "600",
})

# Merge into the existing secret so the generated SECRET_KEY survives.
cur = subprocess.run(
    ["aws", "secretsmanager", "get-secret-value", "--secret-id", secret_id,
     "--query", "SecretString", "--output", "text",
     "--profile", profile, "--region", region],
    capture_output=True, text=True, check=True,
).stdout.strip()
existing = json.loads(cur)

if "SECRET_KEY" not in existing:
    sys.exit("refusing to write: existing secret has no SECRET_KEY")

merged = {"SECRET_KEY": existing["SECRET_KEY"], **desired}

subprocess.run(
    ["aws", "secretsmanager", "put-secret-value", "--secret-id", secret_id,
     "--secret-string", json.dumps(merged),
     "--profile", profile, "--region", region,
     "--query", "VersionId", "--output", "text"],
    check=True,
)

missing = [k for k in CARRY if k not in desired]
print(f"wrote {len(merged)} keys to {secret_id}")
if missing:
    print(f"WARNING: not found in {env_file}, left unset: {', '.join(missing)}")
PY
