"""What's refused, and counting how often something has been tried."""
import hashlib

from django.core.cache import cache
from rest_framework import status
from rest_framework.exceptions import APIException


class Refused(APIException):
    """Sent to the browser as {'detail': reason}."""
    def __init__(self, reason, status_code=status.HTTP_400_BAD_REQUEST):
        super().__init__(reason)
        self.status_code = status_code


def _key(name, who):
    return f'{name}:{hashlib.sha256(str(who).encode()).hexdigest()}'


def count(name, who, seconds):
    """Adds one, and returns how many there have been since the first, `seconds` ago at most."""
    key = _key(name, who)
    cache.add(key, 0, seconds)
    try:
        return cache.incr(key)
    except ValueError:  # it ran out in between
        cache.set(key, 1, seconds)
        return 1


def so_far(name, who):
    return cache.get(_key(name, who), 0)


def forget(name, who):
    cache.delete(_key(name, who))


def first_time(name, who, seconds):
    return cache.add(_key(name, who), 1, seconds)
