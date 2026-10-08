# Deploying the PingBEAT backend to a single VPS

This runs `docker-compose.prod.yml` on one Linux host. That stack is
self-contained: it brings its own Redis for the Celery broker and its own Caddy
for TLS, so the only external dependency is the Supabase database.

Supersedes the AWS path in `../aws/` (all of those stacks are currently torn
down) and the Render deployment (removed from the project entirely).

## Current deployment

Provisioned 2026-10-09 in AWS account 889971544068, region ap-south-1. These are
resource identifiers, not secrets.

| | |
|---|---|
| Instance | `i-03e4ebf2bb24e2609` (t4g.small, Ubuntu 24.04 arm64) |
| Elastic IP | `16.4.97.208` (allocation `eipalloc-0c1de57e3e302522e`) |
| Security group | `sg-048e09f2ac432f160` |
| Key pair | `pingbeat-vps`, private key at `~/.ssh/pingbeat-vps.pem` |
| Source | `/opt/pingbeat/src`, config in `/opt/pingbeat/{.env,Caddyfile}` |

```bash
ssh -i ~/.ssh/pingbeat-vps.pem ubuntu@16.4.97.208
```

SSH is restricted to a single operator IP. If your home address changes you will
be locked out until you authorise the new one:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-048e09f2ac432f160   --protocol tcp --port 22 --cidr "$(curl -s https://checkip.amazonaws.com)/32"
```

Ports 80 and 443 are open to the world; 80 must stay that way for Let's Encrypt
renewals.

The instance was created directly rather than through `../aws/cloudformation/`,
because this is a single box running the compose stack against Supabase, not the
full VPC/RDS/CloudFront architecture those templates build.

## What you need first

- A VPS running Ubuntu 22.04 or 24.04. 2 vCPU / 2 GB RAM is enough — the probe
  work is I/O bound. Note its public IP.
- Ports 80 and 443 open. **Port 80 is not optional**: Caddy uses HTTP-01 to
  issue and renew the certificate, so closing it breaks renewal 60 days later.
- The Supabase connection string.
- DNS you can edit at Hostinger.

## 1. Host setup

```bash
ssh root@<vps-ip>

apt-get update && apt-get install -y ca-certificates curl git
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
```

## 2. Source and configuration

`docker-compose.prod.yml` reads `/opt/pingbeat/.env` and mounts
`/opt/pingbeat/Caddyfile`, both by absolute path, so those two files live
outside the checkout.

```bash
mkdir -p /opt/pingbeat
git clone https://github.com/UttamKuma04/pingbeat.git /opt/pingbeat/src

cp /opt/pingbeat/src/infra/vps/Caddyfile /opt/pingbeat/Caddyfile

install -m 600 /dev/null /opt/pingbeat/.env
# Fill in every <...> placeholder from infra/vps/env.example:
vi /opt/pingbeat/.env
```

Create the env file with mode 600 *before* writing to it, so the credentials are
never briefly world-readable.

## 3. Start it

```bash
cd /opt/pingbeat/src
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

The `web` service runs `migrate` then `collectstatic` before gunicorn. The
`post_migrate` hook in `monitoring/models.py` is what seeds the
`django_celery_beat` periodic tasks, which is why migrate has to finish before
beat starts — the compose file already orders this correctly.

## 4. Verify over plain HTTP, before touching DNS

The `:80` block in the Caddyfile serves on the bare IP precisely so this works
before `api.pingbeat.in` points anywhere:

```bash
curl -sI http://<vps-ip>/healthz        # expect 200
curl -s  http://<vps-ip>/robots.txt     # expect the generated robots.txt
```

If this fails, fix it now. Moving DNS first only makes the failure harder to
see.

## 5. Point DNS at the host

At Hostinger, in the `pingbeat.in` zone:

| Record | Type | Value |
|---|---|---|
| `api` | A | `<vps-ip>` |

Delete any previous `api` record first — in particular an A record pointing at
`13.207.156.141`, the released AWS Elastic IP. That address is no longer yours.

While you are there, the registrar currently lists **six** nameservers: the two
that serve the zone (`hermes`/`artemis.dns-parking.com`) and four dead
`*.awsdns-*` entries left over from Route 53. Delete the four AWS ones. They
answer REFUSED, so every resolver that happens to pick one pays a retry.

Once the record propagates, Caddy issues the certificate on its own:

```bash
docker compose -f docker-compose.prod.yml logs -f caddy   # watch for "certificate obtained"
curl -sI https://api.pingbeat.in/healthz                  # expect 200
```

## 6. Confirm the frontend is wired up

The deployed bundle calls the API by absolute URL, baked in at build time from a
Vercel environment variable, so it must read exactly:

```
VITE_API_BASE_URL=https://api.pingbeat.in/api
```

Check it under the Vercel project's Settings → Environment Variables. Changing
it requires a redeploy to take effect — it is compiled into the bundle, not read
at runtime.

Then confirm end to end, including the Google sign-in path that fails whenever
the backend is unreachable:

```bash
curl -sI https://www.pingbeat.in/robots.txt                      # expect 200, not 502
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' -d '{"credential":"x"}' \
  https://api.pingbeat.in/api/google-login/                      # expect 400, not a timeout
```

A `400` there is success: it means Django received the request and rejected a
bogus credential. A timeout means DNS or the host is still wrong.

## Updating

```bash
cd /opt/pingbeat/src
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

## Logs and recovery

```bash
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml logs -f worker
docker compose -f docker-compose.prod.yml restart web
```

Redis persists to the `redis_data` volume with `appendonly yes`, so a reboot
does not lose the queue or the beat locks. Certificates persist in `caddy_data`
— keep that volume, or Let's Encrypt rate limits will bite on repeated rebuilds.
