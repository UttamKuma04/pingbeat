# PingBEAT on AWS

Infrastructure and runbook for the PingBEAT production deployment in AWS
account `<ACCOUNT_ID>`, region **ap-south-1** (Mumbai).

The real account id is deliberately not committed - this repository is public, and
every script resolves it at run time from `aws sts get-caller-identity`.

This account is deliberately separate from the StoreOS account
(`174683182222`). Nothing here should ever be pointed at StoreOS credentials,
the `storeos` SSO profile, or StoreOS resources.

## Architecture

```
                          Route 53  (pingbeat.in)
                                 |
        +------------------------+-------------------------+
        |                                                  |
  pingbeat.in                                        api.pingbeat.in
  www.pingbeat.in                                          |  A -> Elastic IP
        |  A/AAAA alias                                     |
  CloudFront distribution                             EC2 t4g.small
   |          |                                       (public subnet)
   |          +-- /api/*, /sitemap.xml, /robots.txt -->  Caddy :80/:443
   |              (CachingDisabled)                        |  TLS via Let's Encrypt
   |                                                       +-> web    (gunicorn, 3w x 2t)
   +-- default --> S3 pingbeat-frontend-<acct>              +-> worker (celery, 4 threads)
                   (private, OAC)                           +-> beat   (DatabaseScheduler)
                                                            +-> redis  (broker + cache + locks)
                                                                  |
                                                            RDS PostgreSQL 16
                                                            db.t4g.micro
                                                            (private subnets)
```

Supporting services: Secrets Manager (`pingbeat/db`, `pingbeat/app`),
CloudWatch Logs (`/pingbeat/containers`, `/pingbeat/bootstrap`), CloudWatch
alarms + SNS (`pingbeat-alerts`), Route 53 health check on `/healthz`, and S3
buckets for the frontend bundle, deploy artifacts and database dumps.

### Why a single host

This tier was chosen for cost: the whole stack runs on one t4g.small with
Redis as a container rather than ElastiCache, and there is no load balancer or
NAT gateway. The tradeoff is explicit — **the application host is a single
point of failure**, and a redeploy is a brief restart rather than a rolling
update. Mitigations in place: an Elastic IP so the address survives an instance
rebuild, `restart: unless-stopped` on every container, a systemd unit that
brings the stack back after a reboot, and Redis AOF persistence so the Celery
queue survives a restart.

## Stacks

Deploy in order; each imports exports from the previous one.

| Stack | Template | Contents |
|---|---|---|
| `pingbeat-network` | `cloudformation/01-network.yaml` | VPC, 2 public + 2 private subnets, IGW, security groups, DB subnet group |
| `pingbeat-data` | `cloudformation/02-data.yaml` | RDS PostgreSQL 16, Secrets Manager secrets, 3 S3 buckets |
| `pingbeat-compute` | `cloudformation/03-compute.yaml` | EC2 instance, IAM role, instance profile, Elastic IP |
| `pingbeat-frontend` | `cloudformation/04-frontend.yaml` | CloudFront, OAC, bucket policy, response headers policy |
| `pingbeat-monitoring` | `cloudformation/05-monitoring.yaml` | SNS topic, alarms, log groups, Route 53 health check |
| `pingbeat-healthcheck-alarm` | `cloudformation/06-healthcheck-alarm.yaml` | **us-east-1**: alarm on the health check |

Two footguns worth knowing before you re-run any of this:

- **Pass the AMI id explicitly.** `03-compute.yaml` takes `LatestAmiId` as an
  `AWS::EC2::Image::Id` rather than `AWS::SSM::Parameter::Value<...>`, because
  CloudFormation drops the leading slash from an `/aws/service/...` default and
  the lookup fails with `not a valid namespace`. Resolve it first:
  ```bash
  aws ec2 describe-images --owners amazon \
    --filters 'Name=name,Values=al2023-ami-2023.*-kernel-6.1-arm64' 'Name=state,Values=available' \
    --query 'reverse(sort_by(Images,&CreationDate))[0].ImageId' --output text
  ```
- **Git Bash mangles leading-slash arguments.** Any AWS CLI argument that
  begins with `/` (SSM parameter paths, for instance) is rewritten into a
  Windows path by MSYS. Prefix the command with `MSYS_NO_PATHCONV=1`, or run it
  from PowerShell.

## Everyday operations

All of these assume `AWS_PROFILE=pingbeat`.

```bash
# Deploy backend + frontend
infra/aws/scripts/deploy.sh

# One side only
infra/aws/scripts/deploy.sh --backend-only
infra/aws/scripts/deploy.sh --frontend-only

# Smoke test (add --with-auth to exercise the authenticated endpoints)
infra/aws/scripts/verify.sh https://api.pingbeat.in --with-auth

# Shell on the application host - no SSH key, no inbound port 22
aws ssm start-session --target "$(aws cloudformation describe-stacks \
  --stack-name pingbeat-compute \
  --query "Stacks[0].Outputs[?OutputKey=='InstanceId'].OutputValue" --output text)"

# Container logs
aws logs tail /pingbeat/containers --follow
```

On the host itself:

```bash
cd /opt/pingbeat/src
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f worker
/opt/pingbeat/bin/render-env.sh      # re-render .env after a secret change
/opt/pingbeat/bin/deploy-local.sh    # re-pull the bundle and restart
```

### Changing an environment variable

Environment values live in the `pingbeat/app` secret, never in a file in this
repository. Update the secret, then re-render and restart:

```bash
aws secretsmanager put-secret-value --secret-id pingbeat/app --secret-string '<json>'
aws ssm send-command --instance-ids <id> --document-name AWS-RunShellScript \
  --parameters 'commands=["/opt/pingbeat/bin/render-env.sh && systemctl restart pingbeat"]'
```

`SECRET_KEY` is generated inside the secret by CloudFormation. Rotating it
invalidates every active session and password-reset token, so treat it as a
deliberate action rather than routine hygiene.

## Database

`scripts/migrate-db.sh` runs `pg_dump`/`pg_restore` on the application host
over SSM, because the host has the Postgres client, sits inside the VPC that
can reach the (non-public) RDS instance, and has egress to Supabase. The source
connection string is read on the host from the `pingbeat/migration-source`
secret so it never lands in an SSM document or in CloudTrail.

```bash
infra/aws/scripts/migrate-db.sh dump-restore   # dump, restore, compare counts
infra/aws/scripts/migrate-db.sh verify         # compare counts only
```

Notes:

- Only the `public` schema is migrated. The Supabase `postgres` database also
  carries Supabase-managed schemas (`auth`, `storage`, `realtime`, …) that are
  not part of this application.
- The dump goes through the Supabase **session-mode** pooler on port 5432, not
  the transaction-mode pooler on 6543 — `pg_dump` needs session features. The
  direct `db.<project>.supabase.co` host is IPv6-only and unreachable from this
  IPv4 VPC.
- Every dump is archived to `s3://pingbeat-backups-<acct>/supabase-dumps/`.
- RDS has `DeletionProtection` on and a `Snapshot` deletion policy, so deleting
  the data stack cannot destroy the database.

## Rollback

The Render, Vercel and Supabase deployments are left running and untouched, so
rollback is a DNS change and nothing else. See `ROLLBACK.md` in this directory.
