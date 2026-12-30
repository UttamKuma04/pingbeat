"""Six-digit codes from an authenticator app (RFC 6238)."""
import base64
import hashlib
import hmac
import struct
import time
from datetime import timedelta
from urllib.parse import quote

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import Admin

STEP_SECONDS = 30
MAX_WRONG = 5
LOCK_FOR = timedelta(minutes=15)


def key_for(admin):
    return hmac.new(settings.SECRET_KEY.encode(), f'panel-code:{admin.code_salt}'.encode(), hashlib.sha256).digest()[:20]


def code_at(key, step):
    digest = hmac.new(key, struct.pack('>Q', step), hashlib.sha1).digest()
    start = digest[-1] & 0x0F
    number = struct.unpack('>I', digest[start:start + 4])[0] & 0x7FFFFFFF
    return f'{number % 1_000_000:06d}'


def typed_key(admin):
    return base64.b32encode(key_for(admin)).decode()


def setup_link(admin):
    label = quote(f'PingBEAT admin:{admin.user.email}')
    return f'otpauth://totp/{label}?secret={typed_key(admin)}&issuer={quote("PingBEAT admin")}'


def check_code(admin, code):
    """Returns what's wrong with the code, or None if it's good. Each code works once."""
    code = ''.join(str(code or '').split())
    with transaction.atomic():
        # Locked, so many guesses sent at once are still counted one by one.
        admin = Admin.objects.select_for_update().get(pk=admin.pk)
        now = timezone.now()
        if admin.locked_until and admin.locked_until > now:
            return 'Too many wrong codes. Try again in 15 minutes.'

        key = key_for(admin)
        this_step = int(time.time()) // STEP_SECONDS
        for step in (this_step - 1, this_step, this_step + 1):
            if hmac.compare_digest(code_at(key, step).encode(), code.encode()):
                if step <= admin.last_step:
                    return 'That code has been used. Wait for the next one.'
                admin.last_step = step
                admin.wrong_codes = 0
                admin.locked_until = None
                admin.save()
                return None

        admin.wrong_codes += 1
        if admin.wrong_codes >= MAX_WRONG:
            admin.wrong_codes = 0
            admin.locked_until = now + LOCK_FOR
        admin.save()
        return 'That code isn’t right.'
