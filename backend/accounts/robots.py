"""Makes signing in and signing up cost a program some work.

The browser gets a puzzle, and has to find a number that makes a hash start
with enough zeros. That takes well under a second and happens while the person
types, but adds up for a script that tries thousands of times, and stops any
that never opens the page. Each answer works once.

It won't stop a program that drives a real browser. For new accounts, the code
sent by email (codes.py) does that.
"""
import hashlib
import secrets

from django.core import signing

from .limits import Refused, first_time

ZEROS = 13  # bits, so about 8,000 tries. More makes slow phones wait
LASTS = 600  # seconds
SALT = 'robot-check'


def puzzle():
    return {'puzzle': signing.dumps(secrets.token_urlsafe(12), salt=SALT), 'zeros': ZEROS}


def solved(answer):
    puzzle_part, _, number = answer.rpartition(':')
    if not number.isdecimal() or len(answer) > 500:
        return False
    if int.from_bytes(hashlib.sha256(answer.encode()).digest(), 'big') >> (256 - ZEROS):
        return False
    try:
        signing.loads(puzzle_part, salt=SALT, max_age=LASTS)
    except signing.BadSignature:  # covers one that's too old
        return False
    return first_time('puzzle', puzzle_part, LASTS)


def check(request):
    answer = request.data.get('proof')
    if not isinstance(answer, str) or not solved(answer):
        raise Refused('We couldn’t tell that you’re not a bot. Reload the page and try again.')
