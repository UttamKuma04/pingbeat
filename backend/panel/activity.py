"""Keeps a record of what people do, from one place, so no view has to remember to."""
import logging

from django.core.cache import cache
from django.db import DatabaseError
from django.utils import timezone

from .models import Activity, Contact

logger = logging.getLogger(__name__)

SEEN_EVERY = 600  # seconds

# (method, name of the address) -> what to call it
ACTIONS = {
    ('POST', 'register'): 'Made an account',
    ('POST', 'login'): 'Signed in',
    ('POST', 'google_login'): 'Signed in with Google',
    ('POST', 'monitor-list'): 'Added a monitor',
    ('PUT', 'monitor-detail'): 'Changed a monitor',
    ('PATCH', 'monitor-detail'): 'Changed a monitor',
    ('DELETE', 'monitor-detail'): 'Deleted a monitor',
    ('POST', 'monitor-pause'): 'Paused a monitor',
    ('POST', 'monitor-resume'): 'Resumed a monitor',
    ('POST', 'monitor-bulk-action'): 'Changed several monitors',
    ('GET', 'monitor-export-csv'): 'Downloaded a check log',
    ('POST', 'status-page-list'): 'Added a status page',
    ('PUT', 'status-page-detail'): 'Changed a status page',
    ('PATCH', 'status-page-detail'): 'Changed a status page',
    ('DELETE', 'status-page-detail'): 'Deleted a status page',
    ('POST', 'maintenance-window-list'): 'Planned some work',
    ('DELETE', 'maintenance-window-detail'): 'Cancelled planned work',
    ('POST', 'apm-application-list'): 'Added an app',
    ('DELETE', 'apm-application-detail'): 'Deleted an app',
    ('POST', 'apm-application-rotate-key'): 'Changed an app’s key',
}


def ip_of(request):
    # Caddy replaces this header with the address that connected to it, so
    # a visitor can't make one up.
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '').split(',')[-1].strip()
    return forwarded or request.META.get('REMOTE_ADDR') or None


def record(user, what, detail='', request=None, by_admin=False):
    try:
        Activity.objects.create(
            user=user, what=what, detail=str(detail)[:5000], by_admin=by_admin,
            ip=ip_of(request) if request else None,
        )
    except DatabaseError:
        logger.exception('Could not record activity')


def _detail(match, response):
    data = getattr(response, 'data', None)
    if isinstance(data, dict):
        named = data.get('name') or data.get('title') or data.get('label') or data.get('message')
        if named:
            return named
    number = match.kwargs.get('pk')
    return f'Number {number}' if number else ''


class ActivityMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        match = request.resolver_match
        # Signing in happens before there's a user on the request, so those views put one here.
        user = getattr(request, 'signed_in_as', None) or getattr(request, 'user', None)
        if match and user and user.is_authenticated and match.app_name != 'panel' and response.status_code < 400:
            try:
                self.note(request, response, match, user)
            except Exception:
                # The visitor's request has already worked. Don't spoil it over this.
                logger.exception('Could not note activity')
        return response

    def note(self, request, response, match, user):
        if cache.add(f'seen:{user.pk}', 1, SEEN_EVERY):
            Contact.objects.update_or_create(user=user, defaults={'last_seen_at': timezone.now()})
        what = ACTIONS.get((request.method, match.url_name))
        if what:
            record(user, what, _detail(match, response), request)
