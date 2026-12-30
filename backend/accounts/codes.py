"""Six-digit codes sent by email, to show that an address belongs to the person using it."""
import logging
import secrets

from django.core.cache import cache
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework import status

from .limits import Refused, count, first_time
from .tasks import send_code_email

logger = logging.getLogger(__name__)

LASTS = 15 * 60
TRIES = 5
HOUR, DAY = 3600, 86400
EACH_ADDRESS = 4  # an hour
# For everyone together. Outage alerts share the same daily allowance, and bots mustn't use it up.
ALL_HOUR, ALL_DAY = 40, 120


def _scramble(waiting_id, code):
    return salted_hmac('email-code', f'{waiting_id}:{code}').hexdigest()


def send(email, name, purpose='confirm', deliver=True, **remember):
    """Emails a code, and returns what the browser needs to send it back.

    With `deliver` off everything looks the same from outside but no email goes
    and no code will work, so nobody can find out which addresses have accounts.
    """
    if count('codes-to', email, HOUR) > EACH_ADDRESS:
        raise Refused('We’ve sent that address several codes already. Try again in an hour.', status.HTTP_429_TOO_MANY_REQUESTS)
    if count('codes', 'hour', HOUR) > ALL_HOUR or count('codes', 'day', DAY) > ALL_DAY:
        logger.error('No more codes can be sent for now. Bots may be signing up.')
        raise Refused('We can’t send any more codes right now. Try again later, or use your Google account.', status.HTTP_503_SERVICE_UNAVAILABLE)

    code = f'{secrets.randbelow(1_000_000):06d}'
    waiting_id = secrets.token_urlsafe(32)
    cache.set(f'code:{waiting_id}', {
        'email': email, 'purpose': purpose, 'code': _scramble(waiting_id, code) if deliver else '', **remember,
    }, LASTS)
    try:
        if deliver:
            send_code_email.delay(email, name, code, purpose)
    except Exception as error:
        logger.exception('A code could not be queued')
        raise Refused('We couldn’t send the code. Try again in a moment.', status.HTTP_503_SERVICE_UNAVAILABLE) from error
    return {'waiting': waiting_id, 'email': email}


def look_up(waiting_id, purpose='confirm'):
    waiting_id = str(waiting_id or '')
    waiting = cache.get(f'code:{waiting_id}') if len(waiting_id) == 43 else None
    # A code sent for one thing mustn't work for another.
    if not waiting or waiting['purpose'] != purpose:
        raise Refused('That code has run out. Ask for a new one.')
    return waiting


def check(waiting_id, code, purpose='confirm'):
    """Returns what `send` was asked to remember, or refuses."""
    waiting = look_up(waiting_id, purpose)
    code = ''.join(str(code or '').split())
    if count('code-tries', waiting_id, LASTS) > TRIES:
        cache.delete(f'code:{waiting_id}')
        raise Refused('Too many wrong codes. Ask for a new one.')
    if not constant_time_compare(_scramble(waiting_id, code), waiting['code']):
        raise Refused('That code isn’t right.')
    if not first_time('code-used', waiting_id, LASTS):
        raise Refused('That code has been used.')
    cache.delete(f'code:{waiting_id}')
    return waiting
