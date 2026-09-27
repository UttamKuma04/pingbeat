# PingBEAT rollback procedure

The migration was done additively. Nothing on Render, Vercel or Supabase was
stopped, deleted or reconfigured, so **rollback is a DNS change and nothing
else** — there is no restore step and nothing to rebuild.

## What is still running as a fallback

| Component | Location | State |
|---|---|---|
| Backend (web) | Render `pingbeat-3` (`api.pingbeat.in` target) | running, untouched |
| Backend (web, second instance) | Render `pingbeat` / `pingbeat-tf8x.onrender.com` | running, untouched |
| Celery worker + beat | wherever they were before the migration | untouched |
| Database | Supabase `aws-1-ap-south-1.pooler.supabase.com` | running, untouched, still receiving writes from Render |
| Redis | Render Key Value instance (Oregon) | running, untouched |
| Frontend | Vercel | running, untouched |

Because the Render backend never stopped, Supabase has stayed current the whole
time. The AWS deployment is a *copy*, not a move.

## Rollback

```bash
export AWS_PROFILE=pingbeat
infra/aws/scripts/rollback-dns.sh            # dry run, prints what it would do
infra/aws/scripts/rollback-dns.sh --apply    # actually roll back
```

This restores three records in the Route 53 zone:

| Record | Back to |
|---|---|
| `api.pingbeat.in` CNAME | `pingbeat-3.onrender.com` |
| `www.pingbeat.in` CNAME | `d920a5ae8a6453e2.vercel-dns-017.com` |
| `pingbeat.in` A | `216.198.79.1` (Vercel) |

### Before relying on this: check Render still claims the hostname

During the cutover the `api.pingbeat.in` custom domain was removed from the
Render service. **Reverting DNS is not sufficient on its own if that is still
the case** — Render routes by Host header, and will refuse a hostname it has no
custom-domain entry for, so rollback would restore DNS and still serve errors.

Re-add it in the Render dashboard for the service behind `pingbeat-3`:
Settings → Custom Domains → Add `api.pingbeat.in`. Render will list it as
unverified because DNS now points at AWS; that is expected and harmless. The
entry only needs to *exist* so that a rollback works immediately rather than
requiring a dashboard edit during an incident.

Confirm the service itself is alive at any time with:

```bash
curl -sI https://pingbeat-3.onrender.com/robots.txt   # expect 200
```

### Applying the rollback

There are now **two** DNS records to revert, because the cutover deliberately
pointed both zones at AWS to eliminate the stale-resolver split:

1. **Route 53** — `rollback-dns.sh --apply` handles this.
2. **Hostinger** — the `api` record must be changed back **by hand**: delete the
   `A` record pointing at the Elastic IP and recreate the `CNAME` to
   `pingbeat-3.onrender.com`. Resolvers still holding the old delegation read
   this zone, so skipping it leaves some users pointed at AWS.

TTLs are 60s in Route 53 and 300s at Hostinger, so this is live within a few
minutes. Verify:

```bash
nslookup api.pingbeat.in 8.8.8.8
curl -sI https://api.pingbeat.in/robots.txt     # expect Server: cloudflare (Render)
curl -sI https://www.pingbeat.in/               # expect Server: Vercel
```

### If the Route 53 zone itself is the problem

A second, independent escape hatch: change the nameservers at Hostinger back to
`hermes.dns-parking.com` and `artemis.dns-parking.com`. The original Hostinger
zone records are still there, so this reverts to the pre-migration DNS entirely
and takes AWS out of the path. This is slower (NS TTL, typically under an hour)
so prefer the record-level rollback above.

## The one thing rollback does not reverse

Writes that landed in **RDS** after cutover do not exist in Supabase. Rolling
back DNS sends traffic to Render/Supabase, which will be missing whatever was
written on AWS in the interim.

What that means in practice, by table:

- `monitoring_monitorlog`, `monitoring_apimetric`, `monitoring_apimetricsummary` —
  append-only telemetry regenerated every 30–60s. Losing an interval of these is
  not meaningful; they refill on their own.
- `auth_user`, `monitoring_monitor`, `monitoring_statuspage`,
  `monitoring_application` — real user data. A signup or a new monitor created
  on AWS after cutover would be lost.

So: if rollback happens **within minutes** of cutover, just roll back. If AWS
has been serving production for longer and users have signed up or created
monitors, carry those rows back first:

```bash
# Dump only the user-data tables from RDS, then load into Supabase.
aws ssm start-session --target <instance-id>
# on the host:
docker run --rm -i -e PGSSLMODE=require -v /tmp/pgmig:/work postgres:17-alpine \
  pg_dump "<rds-url>" --data-only \
    -t auth_user -t monitoring_monitor -t monitoring_statuspage \
    -t monitoring_statuspage_monitors -t monitoring_application \
    -t monitoring_maintenancewindow \
    -Fc -f /work/aws-delta.dump
```

Then restore into Supabase with `--data-only` and resolve primary-key conflicts
by hand — sequences will have diverged between the two databases. This is a
manual reconciliation, not a scripted one, which is the main reason to decide
quickly whether AWS is keeping production.

## Rolling back a bad AWS deploy (not a platform rollback)

If AWS itself is fine but a code deploy broke something, the previous source
bundle is still on the host and every version is retained in S3:

```bash
ACCT=$(aws sts get-caller-identity --query Account --output text)

# On the host - the previous extracted tree is kept:
cd /opt/pingbeat/src.old && docker compose -f docker-compose.prod.yml up -d --build

# Or roll the artifact back from S3 versioning:
aws s3api list-object-versions --bucket pingbeat-artifacts-$ACCT \
  --prefix source/pingbeat-src.tar.gz \
  --query 'Versions[].[VersionId,LastModified]' --output table
aws s3api get-object --bucket pingbeat-artifacts-$ACCT \
  --key source/pingbeat-src.tar.gz --version-id <id> /tmp/prev.tar.gz
```

Database rollback for a bad migration uses the RDS automated backups (7-day
retention, point-in-time recovery) or the pre-cutover Supabase dumps archived in
`s3://pingbeat-backups-$ACCT/supabase-dumps/`.

## Decommissioning (only once AWS is proven)

Do not do any of this until you are confident. It is all irreversible, and it is
what removes the rollback path.

1. Delete the `pingbeat/migration-source` secret and drop its entry from the
   instance role in `cloudformation/03-compute.yaml`.
2. Suspend (do not delete) the Render services, and watch for a week.
3. Remove the Vercel project's `/api` rewrite, then the project.
4. Take a final Supabase dump to S3, then pause the Supabase project.
5. Rotate every credential that was shared between the two environments — the
   Brevo API key, the APM ingest key, the Supabase database password and the
   Render API key. They all existed in plaintext in `backend/.env` during the
   migration.
