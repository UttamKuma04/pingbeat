import logging

from django.apps import AppConfig
from django.db.models.signals import post_migrate

logger = logging.getLogger(__name__)


def schedule(sender, **kwargs):
    # The scheduler only reads the database. See config/celery.py.
    from django_celery_beat.models import CrontabSchedule, IntervalSchedule, PeriodicTask

    try:
        minute, _ = IntervalSchedule.objects.get_or_create(every=60, period='seconds')
        PeriodicTask.objects.update_or_create(
            name='Send Campaigns',
            defaults={'task': 'panel.tasks.send_campaigns', 'interval': minute, 'expire_seconds': 55},
        )
        night, _ = CrontabSchedule.objects.get_or_create(hour=0, minute=30)
        PeriodicTask.objects.update_or_create(
            name='Forget Old Activity',
            defaults={'task': 'panel.tasks.forget_old_activity', 'crontab': night, 'expire_seconds': 3600},
        )
    except Exception:
        logger.exception('Could not schedule the panel’s jobs')


class PanelConfig(AppConfig):
    name = 'panel'
    default_auto_field = 'django.db.models.BigAutoField'

    def ready(self):
        post_migrate.connect(schedule, sender=self)
