#!/bin/bash
# PingBEAT application host bootstrap (Amazon Linux 2023, arm64).
#
# Provisions the host: packages, Docker, swap, CloudWatch agent, log driver and
# the systemd unit. It deliberately does not contain the deploy logic - that
# lives in infra/aws/bin/deploy-local.sh and ships with the source bundle, so a
# fix there reaches the host on the next deploy instead of being frozen at
# whatever first boot wrote.
#
# Expects AWS_REGION and ARTIFACTS_BUCKET in the environment (set by the
# CloudFormation UserData shim in cloudformation/03-compute.yaml).
set -euxo pipefail
exec > >(tee /var/log/pingbeat-bootstrap.log) 2>&1

REGION="${AWS_REGION}"
ARTIFACTS_BUCKET="${ARTIFACTS_BUCKET}"
APP_DIR=/opt/pingbeat
SRC_DIR="$APP_DIR/src"

mkdir -p "$APP_DIR/bin"
echo "$REGION" > "$APP_DIR/region"
echo "$ARTIFACTS_BUCKET" > "$APP_DIR/artifacts-bucket"

dnf update -y
# awscli v2 is preinstalled on AL2023 and there is no `awscli` package, so
# asking dnf for it would abort the whole bootstrap under `set -e`.
dnf install -y docker jq amazon-cloudwatch-agent tar gzip
command -v aws

systemctl enable --now docker

# Compose v2 as a docker CLI plugin (the dnf package lags on AL2023 arm64).
DOCKER_PLUGINS=/usr/libexec/docker/cli-plugins
mkdir -p "$DOCKER_PLUGINS"
curl -fsSL -o "$DOCKER_PLUGINS/docker-compose" \
  "https://github.com/docker/compose/releases/download/v2.32.4/docker-compose-linux-aarch64"
chmod +x "$DOCKER_PLUGINS/docker-compose"
docker compose version

# --- CloudWatch agent: the host metrics Docker does not report -------------
cat > /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json <<'CWA'
{
  "agent": { "metrics_collection_interval": 60, "run_as_user": "root" },
  "metrics": {
    "namespace": "PingBEAT",
    "append_dimensions": { "InstanceId": "${aws:InstanceId}" },
    "metrics_collected": {
      "mem":  { "measurement": [ "mem_used_percent" ] },
      "disk": { "measurement": [ "used_percent" ], "resources": [ "/" ] },
      "swap": { "measurement": [ "swap_used_percent" ] }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/pingbeat-bootstrap.log",
            "log_group_name": "/pingbeat/bootstrap",
            "log_stream_name": "{instance_id}"
          }
        ]
      }
    }
  }
}
CWA
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json

# Container stdout goes to CloudWatch Logs via the awslogs driver, so every
# service's logs land in one place with no per-service configuration.
mkdir -p /etc/docker
cat > /etc/docker/daemon.json <<DOCKERD
{
  "log-driver": "awslogs",
  "log-opts": {
    "awslogs-region": "$REGION",
    "awslogs-group": "/pingbeat/containers",
    "awslogs-create-group": "true",
    "tag": "{{.Name}}"
  }
}
DOCKERD
systemctl restart docker

# 2 GB swap. The t4g.small has 2 GB RAM, and `docker compose build` plus four
# Celery threads can transiently exceed it; without swap the OOM killer takes
# out the worker, which is a silent failure from the outside.
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# --- systemd unit so the stack returns after a reboot --------------------
cat > /etc/systemd/system/pingbeat.service <<'UNIT'
[Unit]
Description=PingBEAT application stack
Requires=docker.service
After=docker.service network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/pingbeat/src
# Re-render .env on every boot so a rotated secret is picked up automatically.
ExecStartPre=/opt/pingbeat/bin/render-env.sh
ExecStart=/usr/bin/docker compose -f docker-compose.prod.yml up -d
ExecStop=/usr/bin/docker compose -f docker-compose.prod.yml down

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable pingbeat.service

# --- first deploy ---------------------------------------------------------
# Bootstrap the deploy path by extracting the bundle once by hand, then hand
# over to its own deploy-local.sh, which re-installs the helper scripts and
# takes over from there. Guarded so a missing bundle leaves a diagnosable host
# rather than failing the cloud-init run.
if aws s3 ls "s3://$ARTIFACTS_BUCKET/source/pingbeat-src.tar.gz" --region "$REGION"; then
  aws s3 cp "s3://$ARTIFACTS_BUCKET/source/pingbeat-src.tar.gz" /tmp/bootstrap-src.tar.gz --region "$REGION"
  rm -rf "$SRC_DIR"; mkdir -p "$SRC_DIR"
  tar xzf /tmp/bootstrap-src.tar.gz -C "$SRC_DIR"
  rm -f /tmp/bootstrap-src.tar.gz
  install -m 755 "$SRC_DIR/infra/aws/bin/deploy-local.sh" "$APP_DIR/bin/deploy-local.sh"
  install -m 755 "$SRC_DIR/infra/aws/bin/render-env.sh"   "$APP_DIR/bin/render-env.sh"
  "$APP_DIR/bin/deploy-local.sh"
else
  echo "NOTE: no source bundle in s3://$ARTIFACTS_BUCKET/source/ yet - run deploy.sh"
fi

echo "pingbeat bootstrap complete"
