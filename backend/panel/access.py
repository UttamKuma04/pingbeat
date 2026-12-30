"""Getting into the panel, and staying in it.

Being signed in to PingBEAT isn't enough. An admin also types a code from their
authenticator app, and gets a separate short-lived token that only the panel
accepts. The panel's own requests carry that token and nothing else.
"""
import hashlib
import secrets
from datetime import timedelta

from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import BasePermission

from .models import AdminSession

IDLE = timedelta(minutes=30)
LONGEST = timedelta(hours=8)


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(admin):
    now = timezone.now()
    AdminSession.objects.filter(admin=admin, started_at__lt=now - LONGEST).delete()
    token = secrets.token_urlsafe(32)
    AdminSession.objects.create(admin=admin, token_hash=_hash(token), last_used_at=now)
    return token


class PanelAuthentication(BaseAuthentication):
    def authenticate(self, request):
        scheme, _, token = request.headers.get('Authorization', '').partition(' ')
        if scheme != 'Panel' or not token:
            return None
        session = AdminSession.objects.select_related('admin__user').filter(token_hash=_hash(token)).first()
        now = timezone.now()
        if not session or session.last_used_at < now - IDLE or session.started_at < now - LONGEST:
            raise AuthenticationFailed('The admin panel has locked itself. Enter a new code.')
        if not session.admin.user.is_active:
            raise AuthenticationFailed('This account is switched off.')
        if session.last_used_at < now - timedelta(minutes=1):
            AdminSession.objects.filter(pk=session.pk).update(last_used_at=now)
        return session.admin.user, session

    def authenticate_header(self, request):
        return 'Panel'


class HasPanelSession(BasePermission):
    def has_permission(self, request, view):
        return isinstance(request.auth, AdminSession)
