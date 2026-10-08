# PingBEAT rollback procedure

## There is no platform fallback any more

This document used to describe rolling production back to Render. **Render is no
longer part of this project.** The blueprint (`render.yaml`), the DNS rollback
script that repointed `api.pingbeat.in` at `pingbeat-3.onrender.com`, and the
Render Redis broker in `backend/.env` have all been removed. Do not reintroduce
them, and do not treat any `*.onrender.com` host as a fallback target — those
services are not maintained and were last observed returning 503.

The AWS environment that this directory provisions is also **not currently
running**. As of 2026-10-09 all five stacks (`network`, `data`, `compute`,
`frontend`, `monitoring`) are `DELETE_COMPLETE`, there are no EC2 instances or
Elastic IPs, and the Route 53 hosted zone for `pingbeat.in` has been deleted.

What is actually live:

| Component | Location | State |
|---|---|---|
| Frontend | Vercel | running, serving the current build |
| Database | Supabase `aws-1-ap-south-1.pooler.supabase.com` | running |
| Backend / API | **nowhere** | no host is serving `api.pingbeat.in` |
| Celery worker + beat | **nowhere** | broker removed with Render |
| DNS | Hostinger zone, served by `hermes`/`artemis.dns-parking.com` | see below |

So there is nothing to roll *back to*. Restoring service means choosing a host
for the backend and deploying it — either by recreating the stacks in
`cloudformation/` via `scripts/deploy.sh`, or by running
`docker-compose.prod.yml` (which brings its own Redis container, so it has no
external broker dependency) on a host of your choosing.

## DNS

The domain is registered at Hostinger. The nameservers at the registrar must
point at the pair that actually serves the zone:

```
hermes.dns-parking.com
artemis.dns-parking.com
```

`ns1.dns-parking.com` and `ns2.dns-parking.com` do **not** host this zone and
will leave the domain unresolvable. Records needed in that zone:

| Record | Type | Value |
|---|---|---|
| `pingbeat.in` | A | `216.198.79.1` (Vercel) |
| `www` | CNAME | `d920a5ae8a6453e2.vercel-dns-017.com` |
| `api` | — | whatever host ends up serving the backend |

Do not leave `api` pointing at a released Elastic IP. AWS reassigns released
addresses to other customers, which hands your hostname to a stranger and lets
them pass an HTTP-01 challenge for it.

## Rolling back a bad AWS deploy

Applies only once the stacks are running again. If AWS itself is fine but a code
deploy broke something, the previous source bundle is kept on the host and every
version is retained in S3:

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
retention, point-in-time recovery) or the Supabase dumps archived in
`s3://pingbeat-backups-$ACCT/supabase-dumps/` — both only exist if the `data`
stack and that bucket are still present.

## Credentials to rotate

Every value below sat in plaintext in `backend/.env` while both environments
were live, and some were shared with Render:

- the Brevo API key
- the APM ingest key
- the Supabase database password
- the Render Key Value (Redis) connection string — rendered moot by deleting the
  Render account, but rotate anything that reused its password
- any Render API key issued for deploys

Delete the Render services and account outright rather than suspending them;
there is no longer a reason to keep them reachable.
