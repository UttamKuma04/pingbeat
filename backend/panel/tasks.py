from datetime import timedelta

from celery import shared_task
from django.core.cache import cache
from django.utils import timezone

from . import campaigns
from .models import Activity

LOCK = 'celery-lock:send_campaigns'


@shared_task
def send_campaigns():
    # Longer than 20 emails can take at 10 seconds each.
    if not cache.add(LOCK, 1, timeout=300):
        return 'Already running'
    try:
        return campaigns.send_batch()
    finally:
        cache.delete(LOCK)


@shared_task
def forget_old_activity():
    # frontend/src/pages/PrivacyPage.jsx says this too. Change them together.
    deleted, _ = Activity.objects.filter(at__lt=timezone.now() - timedelta(days=180)).delete()
    return f'Deleted {deleted}'
