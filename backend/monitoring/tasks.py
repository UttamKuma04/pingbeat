import os
import time
import ssl
import urllib.parse
import logging
import math
from collections import defaultdict
from datetime import datetime, timedelta, timezone as datetime_timezone
import requests as http_requests
import redis
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.timezone import make_aware
from django.core.cache import cache
from django.core.mail import send_mail
from django.conf import settings
from django.db import transaction
from celery import shared_task
from accounts.names import first_name, hello
from config import letters
from config.emailing import send_transactional_email
from . import outside
from .models import Monitor, MonitorLog, Incident, MaintenanceWindow, ApiMetric, ApiMetricSummary


# A hard-killed worker (OOM, deploy restart, forced task termination) still
# self-expires the lock within this window instead of blocking every
# scheduled run indefinitely. Raised from the previous 60s because a full
# check_monitors pass (one HTTP request per active monitor, each up to its
# own timeout_seconds) can legitimately exceed 60s once there are more than
# a handful of monitors, which was letting Celery Beat start overlapping
# runs of the same task.
TASK_LOCK_TTL_SECONDS = 300
REDIS_CACHE_EXCEPTIONS = (redis.exceptions.ConnectionError, redis.exceptions.TimeoutError)
logger = logging.getLogger(__name__)


def _task_lock_key(task_name):
    return f'celery-lock:{task_name}'


def _acquire_task_lock(task_name, timeout=TASK_LOCK_TTL_SECONDS):
    try:
        return cache.add(_task_lock_key(task_name), '1', timeout=timeout)
    except REDIS_CACHE_EXCEPTIONS as exc:
        logger.warning("Skipping %s because Redis task lock acquisition failed: %s", task_name, exc)
        return False


def _release_task_lock(task_name):
    try:
        cache.delete(_task_lock_key(task_name))
    except REDIS_CACHE_EXCEPTIONS as exc:
        logger.warning("Could not release Redis task lock for %s: %s", task_name, exc)


def percentile(values, percentile_rank):
    if not values:
        return 0
    sorted_values = sorted(values)
    index = max(math.ceil((percentile_rank / 100) * len(sorted_values)) - 1, 0)
    return sorted_values[index]


def check_ssl_expiry(url_str):
    try:
        parsed = urllib.parse.urlparse(url_str)
        if parsed.scheme != 'https':
            return None, None
        
        hostname = parsed.hostname
        if not hostname:
            return None, None
        
        if ':' in hostname:
            hostname = hostname.split(':')[0]

        context = ssl.create_default_context()
        # Set a low socket timeout to avoid hanging the celery task
        with outside.connect(hostname, 443, timeout=5) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                if cert:
                    expire_str = cert.get('notAfter')
                    issuer = dict(x[0] for x in cert.get('issuer', []))
                    issuer_name = issuer.get('commonName') or issuer.get('organizationName') or 'Unknown'
                    if expire_str:
                        try:
                            # Try parsing format: "May 29 12:00:00 2026 GMT"
                            expiry_dt = datetime.strptime(expire_str, '%b %d %H:%M:%S %Y %Z')
                        except ValueError:
                            # Try format without timezone abbreviation
                            expiry_dt = datetime.strptime(expire_str[:-4].strip(), '%b %d %H:%M:%S %Y')
                        
                        # Make timezone aware (UTC)
                        expiry_dt = make_aware(expiry_dt, datetime_timezone.utc)
                        return expiry_dt, issuer_name
    except Exception:
        logger.warning("SSL certificate check failed for %s", url_str, exc_info=True)
    return None, None


@shared_task(bind=True, max_retries=5, default_retry_delay=15)
def check_monitors(self):
    task_name = 'check_monitors'
    if not _acquire_task_lock(task_name):
        return f'{task_name} already running'

    try:
        monitors = list(Monitor.objects.filter(is_active=True))
        results = []
        now = timezone.now()
        probe_region = os.environ.get("PROBE_REGION", "us-east")

        monitor_ids = [m.id for m in monitors]
        # Bulk-fetch the per-monitor lookups this loop needs instead of two
        # queries per monitor per tick (this task runs every 30s).
        last_log_map = {
            log.monitor_id: log
            for log in MonitorLog.objects.filter(monitor_id__in=monitor_ids)
                .order_by('monitor_id', '-checked_at').distinct('monitor_id')
        }
        active_mw_map = {}
        for mw in MaintenanceWindow.objects.filter(
            monitor_id__in=monitor_ids, start_time__lte=now, end_time__gte=now
        ):
            active_mw_map.setdefault(mw.monitor_id, mw)

        for monitor in monitors:
            previous_log = last_log_map.get(monitor.id)
            previous_is_up = previous_log.is_up if previous_log else None

            if previous_log:
                elapsed = (now - previous_log.checked_at).total_seconds()
                if elapsed < (monitor.interval_seconds - 5):
                    continue

            active_mw = active_mw_map.get(monitor.id)
            if active_mw:
                # An incident open when maintenance starts must be closed here,
                # otherwise its duration keeps accruing across the whole
                # maintenance window instead of stopping when the outage was
                # last actually observed.
                with transaction.atomic():
                    Monitor.objects.select_for_update().get(pk=monitor.pk)
                    for incident in monitor.incidents.filter(resolved_at__isnull=True):
                        incident.resolved_at = now
                        incident.duration_seconds = int((now - incident.started_at).total_seconds())
                        incident.save()
                MonitorLog.objects.create(
                    monitor=monitor,
                    is_up=True,
                    status='maintenance',
                    error_message=f"Skipped check due to active maintenance window: {active_mw.label}",
                    region=probe_region,
                )
                results.append(f'{monitor.name}: SKIPPED (Maintenance)')
                continue

            ssl_expiry_date = None
            ssl_days_remaining = None
            ssl_warning = False
            ssl_expiry = None
            ssl_issuer = None
            if monitor.url.startswith('https://'):
                ssl_expiry, ssl_issuer = check_ssl_expiry(monitor.url)
                if ssl_expiry:
                    ssl_expiry_date = ssl_expiry.date()
                    ssl_days_remaining = (ssl_expiry - now).days
                    ssl_warning = ssl_days_remaining < 14
                    monitor.ssl_expiry = ssl_expiry
                    monitor.ssl_issuer = ssl_issuer
                    monitor.save(update_fields=['ssl_expiry', 'ssl_issuer'])

            start_time = time.time()
            is_up = False
            status_code = None
            error_message = ''
            failure_reason = None

            try:
                req_headers = {'User-Agent': 'PingBEAT Monitor/1.0'}
                if monitor.headers:
                    req_headers.update(monitor.headers)
                req_body = monitor.body if monitor.body else None

                response = outside.request(
                    method=monitor.http_method,
                    url=monitor.url,
                    headers=req_headers,
                    data=req_body,
                    timeout=monitor.timeout_seconds,
                )
                response_time_ms = (time.time() - start_time) * 1000
                status_code = response.status_code
                is_up = status_code == monitor.expected_status

                if not is_up:
                    failure_reason = f"Status code assertion failed: expected {monitor.expected_status}, got {status_code}"
                    error_message = failure_reason

                keyword_to_check = monitor.assert_keyword or monitor.keyword
                if is_up and keyword_to_check and keyword_to_check not in response.text:
                    is_up = False
                    failure_reason = f"Keyword assertion failed: '{keyword_to_check}' not found in response body"
                    error_message = failure_reason

                if is_up and monitor.assert_max_response_time_ms is not None and response_time_ms > monitor.assert_max_response_time_ms:
                    is_up = False
                    failure_reason = f"Response time assertion failed: took {response_time_ms:.1f}ms, max allowed {monitor.assert_max_response_time_ms}ms"
                    error_message = failure_reason
            except http_requests.RequestException as exc:
                response_time_ms = (time.time() - start_time) * 1000
                is_up = False
                error_message = str(exc)[:500]
                failure_reason = error_message

            MonitorLog.objects.create(
                monitor=monitor,
                status_code=status_code,
                response_time_ms=round(response_time_ms, 2) if response_time_ms is not None else None,
                is_up=is_up,
                error_message=error_message or '',
                region=probe_region,
                ssl_expiry_date=ssl_expiry_date,
                ssl_days_remaining=ssl_days_remaining,
                ssl_warning=ssl_warning,
                failure_reason=failure_reason,
                status='up' if is_up else 'down'
            )
            results.append(f'{monitor.name}: {"UP" if is_up else "DOWN"}')

            is_transition = previous_is_up is not None and previous_is_up != is_up
            is_initial = previous_is_up is None

            if is_up:
                if is_transition:
                    with transaction.atomic():
                        Monitor.objects.select_for_update().get(pk=monitor.pk)
                        for incident in monitor.incidents.filter(resolved_at__isnull=True):
                            incident.resolved_at = now
                            incident.duration_seconds = int((now - incident.started_at).total_seconds())
                            incident.save()
            else:
                if is_transition or (is_initial and not is_up):
                    # select_for_update() serializes concurrent workers on this
                    # monitor row so two overlapping check_monitors runs can't
                    # both pass the exists() check and create duplicate
                    # "active" incidents for the same monitor.
                    with transaction.atomic():
                        Monitor.objects.select_for_update().get(pk=monitor.pk)
                        if not monitor.incidents.filter(resolved_at__isnull=True).exists():
                            Incident.objects.create(
                                monitor=monitor,
                                started_at=now,
                                error_message=error_message,
                            )

            if monitor.email_alerts or monitor.webhook_url:
                if is_transition or is_initial:
                    send_monitor_alert.delay(monitor.id, previous_is_up, is_up, error_message)

        return results
    except Exception as exc:
        raise self.retry(exc=exc)
    finally:
        _release_task_lock(task_name)

def _monitor_email(monitor, previous_is_up, is_up, error_message):
    """The (subject, text, html) for a monitor that went down, came back or was checked for the first time."""
    name = letters.one_line(monitor.name)
    often = letters.every(monitor.interval_seconds)
    now = letters.when(timezone.now())
    facts = [('Monitor', name), ('Address', monitor.url)]

    if is_up and previous_is_up is None:
        subject = f'Now monitoring {name}'
        heading = f'{name} is up and being monitored'
        intro = f'The first check of {name} went through. We’ll keep checking it {often} and email you if it goes down.'
        facts += [('Status', 'Up'), ('First check', now)]
        after = []
    elif is_up:
        # The newest one. If it's open, the monitor has already gone down again.
        outage = monitor.incidents.first()
        lasted = letters.span(outage.duration_seconds) if outage and outage.resolved_at and outage.duration_seconds is not None else ''
        subject = f'Back up: {name}' + (f' (down for {lasted})' if lasted else '')
        heading = f'{name} is back up'
        intro = f'{name} is answering normally again. You don’t need to do anything.'
        if lasted:
            facts += [
                ('Went down', letters.when(outage.started_at)),
                ('Came back', letters.when(outage.resolved_at)),
                ('Down for', lasted),
                ('Cause', letters.reason(outage.error_message)),
            ]
        else:
            facts.append(('Came back', now))
        after = [f'Times are when our checks noticed the change. We check this monitor {often}.']
    else:
        first = previous_is_up is None
        subject = f'Down: {name}'
        heading = f'{name} is down'
        intro = f'The first check of {name} failed.' if first else f'{name} failed its latest check.'
        facts += [('Reason', letters.reason(error_message)), ('Noticed', now)]
        after = [f'We’re still checking it {often} and will email you as soon as it’s back up.']
        if first:
            after.insert(0, 'If you can open it yourself, check that the address and the expected status code are right in the monitor’s settings.')

    text, html = letters.write(
        hello(monitor.user), heading, [intro], facts=facts, after=after,
        button=('View this monitor' if is_up else 'See what happened', f'/monitors/{monitor.pk}'),
        why='You’re getting this because email alerts are on for this monitor.',
        turn_off=('Change its alerts', f'/monitors/{monitor.pk}/edit'),
        colour=letters.GOOD if is_up else letters.BAD,
    )
    return subject, text, html


@shared_task
def send_monitor_alert(monitor_id, previous_is_up, is_up, error_message=''):
    """Send alert via configured channel (email, Discord, Slack, custom webhook)."""
    try:
        monitor = Monitor.objects.get(id=monitor_id)
        user = monitor.user

        status_text = "UP" if is_up else "DOWN"
        icon = "🟢" if is_up else "🔴"
        if previous_is_up is None:
            status_text = "UP (Initial Check)" if is_up else "DOWN (Initial Outage)"

        # 1. Handle Webhooks (Discord, Slack, Custom Webhook)
        if monitor.webhook_url:
            try:
                if monitor.notification_channel == 'discord':
                    payload = {
                        "content": f"{icon} **[{status_text.upper()}]** Monitor **{monitor.name}** ({monitor.url}) is {status_text.split(' ')[0]}.\n*Details:* {error_message or 'No issues'}"
                    }
                    outside.request('POST', monitor.webhook_url, json=payload, timeout=10)
                
                elif monitor.notification_channel == 'slack':
                    payload = {
                        "text": f"{icon} *[{status_text.upper()}]* Monitor *{monitor.name}* ({monitor.url}) is {status_text.split(' ')[0]}.\n*Details:* {error_message or 'No issues'}"
                    }
                    outside.request('POST', monitor.webhook_url, json=payload, timeout=10)
                
                elif monitor.notification_channel == 'webhook':
                    payload = {
                        "monitor_id": monitor.id,
                        "name": monitor.name,
                        "url": monitor.url,
                        "event": "recovered" if is_up else "outage",
                        "previous_status": "up" if previous_is_up else "down" if previous_is_up is not None else None,
                        "current_status": "up" if is_up else "down",
                        "error_message": error_message,
                        "timestamp": timezone.now().isoformat()
                    }
                    outside.request('POST', monitor.webhook_url, json=payload, timeout=10)
            except Exception:
                logger.exception("Failed to send webhook notification for monitor %s", monitor_id)

        # 2. Handle Email Alert
        if monitor.email_alerts and user.email:
            subject, text, html = _monitor_email(monitor, previous_is_up, is_up, error_message)
            return send_transactional_email(
                subject, text, user.email, recipient_name=first_name(user), html_content=html,
            )

    except Monitor.DoesNotExist:
        return f"Monitor {monitor_id} does not exist."


@shared_task
def cleanup_old_logs(days_to_keep=30):
    """Delete logs older than a configurable number of days to prevent database bloat."""
    cutoff_date = timezone.now() - timedelta(days=days_to_keep)
    deleted_count, _ = MonitorLog.objects.filter(checked_at__lt=cutoff_date).delete()
    apm_days = getattr(settings, 'APM_METRIC_RETENTION_DAYS', 7)
    apm_cutoff = timezone.now() - timedelta(days=apm_days)
    # Purge by the client-reported event time (timestamp), not ingestion
    # time (created_at), so late/backfilled batches are retained/purged
    # based on when the request actually happened, matching what every APM
    # analytics endpoint filters on.
    deleted_metrics, _ = ApiMetric.objects.filter(timestamp__lt=apm_cutoff).delete()
    summary_days = getattr(settings, 'APM_SUMMARY_RETENTION_DAYS', 90)
    summary_cutoff = timezone.now() - timedelta(days=summary_days)
    deleted_summaries, _ = ApiMetricSummary.objects.filter(minute_bucket__lt=summary_cutoff).delete()

    # Resolved incidents are low-volume but higher-value (MTTR history), so
    # they get a much longer, separately configurable retention window than
    # raw check logs rather than never being purged at all.
    incident_days = getattr(settings, 'INCIDENT_RETENTION_DAYS', 180)
    incident_cutoff = timezone.now() - timedelta(days=incident_days)
    deleted_incidents, _ = Incident.objects.filter(resolved_at__lt=incident_cutoff).delete()

    return (
        f"Deleted {deleted_count} logs older than {days_to_keep} days, "
        f"{deleted_metrics} APM metrics, {deleted_summaries} APM summaries, "
        f"and {deleted_incidents} resolved incidents."
    )


@shared_task(bind=True, max_retries=3, default_retry_delay=5)
def process_apm_metrics(self, application_id, metrics):
    """Persist one SDK batch using bulk_create for ingest throughput."""
    try:
        rows = []
        for metric in metrics:
            timestamp = parse_datetime(metric['timestamp']) if isinstance(metric['timestamp'], str) else metric['timestamp']
            if timestamp and timezone.is_naive(timestamp):
                timestamp = timezone.make_aware(timestamp, datetime_timezone.utc)

            rows.append(ApiMetric(
                application_id=application_id,
                endpoint=metric['endpoint'],
                method=metric['method'].upper(),
                status_code=metric['status_code'],
                response_time_ms=round(float(metric['response_time_ms']), 2),
                timestamp=timestamp or timezone.now(),
                error_message=(metric.get('error_message') or '')[:2000],
            ))

        # atomic() is what makes the retry below safe now that ApiMetric has
        # no uniqueness constraint to fall back on: a failure part-way
        # through rolls the whole batch back, so the retry re-inserts it
        # exactly once instead of duplicating whatever already landed.
        with transaction.atomic():
            ApiMetric.objects.bulk_create(rows, batch_size=1000)
        return f"Inserted {len(rows)} APM metrics for application {application_id}."
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=5, default_retry_delay=15)
def aggregate_apm_metrics(self, minutes_back=10):
    task_name = 'aggregate_apm_metrics'
    if not _acquire_task_lock(task_name):
        return f'{task_name} already running'

    try:
        end = timezone.now().replace(second=0, microsecond=0)
        start = end - timedelta(minutes=minutes_back)
        metrics = ApiMetric.objects.filter(
            timestamp__gte=start,
            timestamp__lt=end,
        ).only('application_id', 'endpoint', 'status_code', 'response_time_ms', 'timestamp')

        groups = defaultdict(list)
        for metric in metrics:
            minute_bucket = metric.timestamp.replace(second=0, microsecond=0)
            groups[(metric.application_id, metric.endpoint, minute_bucket)].append(metric)

        updated_count = 0
        for (application_id, endpoint, minute_bucket), rows in groups.items():
            request_count = len(rows)
            response_times = [row.response_time_ms for row in rows]
            error_count = len([row for row in rows if row.status_code >= 400])
            avg_response_time = sum(response_times) / request_count

            ApiMetricSummary.objects.update_or_create(
                application_id=application_id,
                endpoint=endpoint,
                minute_bucket=minute_bucket,
                defaults={
                    'requests_count': request_count,
                    'avg_response_time': round(avg_response_time, 2),
                    'p95_latency': round(percentile(response_times, 95), 2),
                    'p99_latency': round(percentile(response_times, 99), 2),
                    'error_rate': round((error_count / request_count) * 100, 2),
                },
            )
            updated_count += 1

        return f"Updated {updated_count} APM summary buckets."
    except Exception as exc:
        raise self.retry(exc=exc)
    finally:
        _release_task_lock(task_name)


@shared_task(bind=True, max_retries=5, default_retry_delay=15)
def check_apm_slow_endpoints(self):
    task_name = 'check_apm_slow_endpoints'
    if not _acquire_task_lock(task_name):
        return f'{task_name} already running'

    try:
        threshold_ms = getattr(settings, 'APM_SLOW_ENDPOINT_THRESHOLD_MS', 2000)
        window = timezone.now() - timedelta(minutes=5)
        summaries = ApiMetricSummary.objects.filter(
            minute_bucket__gte=window,
            p95_latency__gte=threshold_ms,
        ).select_related('application__user')

        sent = 0
        for summary in summaries:
            alert_key = f'apm_slow_alert:{summary.application_id}:{summary.endpoint}'
            try:
                alert_recently_sent = cache.get(alert_key)
            except REDIS_CACHE_EXCEPTIONS as exc:
                logger.warning(
                    "Skipping slow endpoint alert for application %s endpoint %s because Redis cache lookup failed: %s",
                    summary.application_id,
                    summary.endpoint,
                    exc,
                )
                continue
            if alert_recently_sent:
                continue
            _send_apm_slow_endpoint_email(summary, threshold_ms)
            try:
                cache.set(alert_key, True, timeout=3600)
            except REDIS_CACHE_EXCEPTIONS as exc:
                logger.warning("Could not write Redis slow endpoint alert key %s: %s", alert_key, exc)
            sent += 1

        return f"Sent {sent} APM slow endpoint alerts."
    except Exception as exc:
        raise self.retry(exc=exc)
    finally:
        _release_task_lock(task_name)


def _send_apm_slow_endpoint_email(summary, threshold_ms):
    user = summary.application.user
    if not user.email:
        return

    app = letters.one_line(summary.application.name)
    p95 = f'{summary.p95_latency:,.0f} ms'
    text, html = letters.write(
        hello(user),
        f'A slow endpoint in {app}',
        [f'Requests to {summary.endpoint} are slow to answer: the slowest 5% took {p95} or more.'],
        facts=[
            ('Application', f'{app} ({summary.application.environment})'),
            ('Endpoint', summary.endpoint),
            ('Slowest 5%', f'{p95} or more (we alert from {threshold_ms:,} ms)'),
            ('Average', f'{summary.avg_response_time:,.0f} ms'),
            ('Requests', f'{summary.requests_count:,}, {summary.error_rate:g}% with errors'),
            ('Measured', f'{letters.when(summary.minute_bucket)}, over one minute'),
        ],
        button=('View requests', '/apm'),
        after=['We won’t email you about this endpoint again for at least an hour.'],
        why='You’re getting this because this application sends its request times to PingBEAT.',
        colour=letters.SLOW,
    )
    subject = f'Slow endpoint in {app}: {letters.one_line(summary.endpoint)}'
    send_mail(subject, text, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True, html_message=html)
