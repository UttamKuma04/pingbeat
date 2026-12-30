"""What tests need to get past the robot check and the emailed code."""
import hashlib
import itertools
import re

from django.core import mail

from . import robots


def proof():
    puzzle = robots.puzzle()['puzzle']
    return next(
        answer for answer in (f'{puzzle}:{number}' for number in itertools.count())
        if not int.from_bytes(hashlib.sha256(answer.encode()).digest(), 'big') >> (256 - robots.ZEROS)
    )


def last_code():
    return re.match(r'(\d{6}) is your', mail.outbox[-1].subject)[1]


def confirm(client, reply, **more):
    return client.post('/api/confirm-email/', {'waiting': reply.data['waiting'], 'code': last_code(), **more}, format='json')
