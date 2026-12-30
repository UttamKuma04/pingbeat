# Deploying the PingBEAT backend to a single VPS

This runs `docker-compose.prod.yml` on one Linux host. That stack is
self-contained: it brings its own Redis for the Celery broker and its own Caddy
for TLS, so the only external dependency is the Supabase database.

Supersedes the AWS path in `../aws/` (all of those stacks are currently torn
down) and the Render deployment (removed from the project entirely).

## Current deployment

Provisioned 2026-10-28 in AWS account 564580818691, region ap-south-1, under the
`pingbeat-credits` AWS CLI/SSO profile. These are resource identifiers, not
secrets.

Supersedes the previous instance in account 889971544068 (`i-03e4ebf2bb24e2609`,
EIP `16.4.97.208`), which has been terminated — that account's credits were
being consumed with nothing to show for it, so the stack was moved wholesale to
this account to use its AWS credits instead.

| | |
|---|---|
| Instance | `i-05bb097d78d067712` (t4g.small, Ubuntu 24.04 arm64) |
| Elastic IP | `3.7.30.69` |
| Security group | `sg-0afd57bfdf0edf81a` |
| Key pair | `pingbeat-vps-credits`, private key at `~/.ssh/pingbeat-vps-credits.pem` |
| Source | `/opt/pingbeat/src`, config in `/opt/pingbeat/{.env,Caddyfile}` |
| GitHub access | read-only deploy key on the repo (title `pingbeat-vps-credits`), private key at `~/.ssh/github_deploy` on the host — HTTPS clone no longer works since GitHub dropped password auth |

```bash
aws sso login --profile pingbeat-credits
ssh -i ~/.ssh/pingbeat-vps-credits.pem ubuntu@3.7.30.69
```

SSH is restricted to a single operator IP. If your home address changes you will
be locked out until you authorise the new one:

```bash
aws ec2 authorize-security-group-ingress --profile pingbeat-credits --region ap-south-1 --group-id sg-0afd57bfdf0edf81a --protocol tcp --port 22 --cidr "$(curl -s https://checkip.amazonaws.com)/32"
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

GitHub no longer accepts a password over HTTPS for git operations, so cloning
needs either a personal access token or, preferably, a read-only deploy key
scoped to just this repo (repo → Settings → Deploy keys → Add deploy key, write
access unchecked):

```bash
mkdir -p /opt/pingbeat
ssh-keygen -t ed25519 -C "<host-name>" -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub   # paste into the repo's Deploy keys page

GIT_SSH_COMMAND="ssh -i ~/.ssh/github_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" \
  git clone git@github.com:UttamKuma04/pingbeat.git /opt/pingbeat/src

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

Push to `main`. `.github/workflows/backend.yml` tests every backend change and,
if it passes, deploys it. Watch it under the repository's Actions tab, or with
`gh run watch`. To deploy again without a change, press "Run workflow" there or
run `gh workflow run backend.yml`.

GitHub holds no keys. It signs in to AWS as the `pingbeat-github-deploy` role,
which only this repository's `main` branch can use, and which can only run the
`pingbeat-deploy` command on this server. That command fetches the commit and
runs `deploy/deploy.sh`, which builds it, starts it and waits for it to be
healthy. If it isn't, the last version (`pingbeat-backend:previous`) is put back
and the run fails. Database changes aren't undone, so make them in a way the last
version can live with.

`/opt/pingbeat/.env` and `/opt/pingbeat/Caddyfile` aren't part of this. Change
those on the server, then run `docker compose -f docker-compose.prod.yml up -d`
(or `restart caddy`).

`deploy/setup.sh` made the AWS side. Run it again after changing
`deploy/ssm-document.json`. If the server is ever replaced, change its id in
`setup.sh` and `backend.yml` first.

By hand, if GitHub is down:

```bash
cd /opt/pingbeat/src && git pull && sudo bash infra/vps/deploy/deploy.sh
```

## The admin panel

It lives at `https://www.pingbeat.in/admin`. Getting in takes a normal sign-in
plus a code from an authenticator app, and only these commands can let someone
in. Make the account on the website first.

```bash
cd /opt/pingbeat/src
# Let someone in. Scan the code it draws with an authenticator app.
docker compose -f docker-compose.prod.yml exec web python manage.py make_admin you@example.com
# Lost the phone? Run it again: the old key and any open sessions stop working.
# Take someone out:
docker compose -f docker-compose.prod.yml exec web python manage.py make_admin you@example.com --remove
```

Written queries use their own database login, which can only read and can't see
the columns that hold passwords and keys:

```bash
docker compose -f docker-compose.prod.yml exec web python manage.py make_reader
# Put the line it prints in /opt/pingbeat/.env, then:
docker compose -f docker-compose.prod.yml up -d
```

Run `make_reader` again after an update that adds tables or columns, or queries
can't see them. It keeps the password unless you add `--new-password`.

Changing `SECRET_KEY` stops every authenticator key, and every "stop these
emails" link already sent. Run `make_admin` again afterwards.

Django's own admin at `/admin/` on the API is off, because it only asks for a
password. `DJANGO_ADMIN=True` in the `.env` turns it back on.

## Logs and recovery

```bash
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml logs -f worker
docker compose -f docker-compose.prod.yml restart web
```

Redis persists to the `redis_data` volume with `appendonly yes`, so a reboot
does not lose the queue or the beat locks. Certificates persist in `caddy_data`
— keep that volume, or Let's Encrypt rate limits will bite on repeated rebuilds.
