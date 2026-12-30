from celery import shared_task
from django.contrib.auth.models import User

from config import letters
from config.emailing import send_transactional_email

from .names import first_name, hello


# What a code is for -> heading, and who gets this
CODE_EMAILS = {
    'confirm': (
        'Confirm your email address',
        'You’re getting this because someone used this email address on PingBEAT. If it wasn’t you, ignore this and nothing will happen.',
    ),
    'reset': (
        'Choose a new password',
        'You’re getting this because someone asked for a new password for this PingBEAT account. If it wasn’t you, ignore this and your password stays as it is.',
    ),
}


@shared_task
def send_code_email(email, name, code, purpose='confirm'):
    heading, why = CODE_EMAILS[purpose]
    # No links or buttons: the code is all it's for, and spam filters like it plain.
    text, html = letters.write(
        f'Hello {name},' if name else 'Hello,',
        heading,
        ['Enter this code on the PingBEAT page you have open:'],
        None,
        why=why,
        code=code,
        after=['It works for 15 minutes. Don’t share it with anyone. We’ll never ask you for it.'],
    )
    return send_transactional_email(f'{code} is your PingBEAT code', text, email, recipient_name=name, html_content=html)


@shared_task
def send_registration_confirmation_email(user_id):
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return f"User {user_id} does not exist."

    if not user.email:
        return f"User {user_id} does not have an email address."

    text, html = letters.write(
        hello(user),
        'Your PingBEAT account is ready',
        ['Thank you for signing up. PingBEAT checks your websites and APIs around the clock and emails you when one stops working. Setting it up takes a few minutes:'],
        steps=[
            ('Add a monitor', 'Enter the address you want watched and choose how often we should check it.'),
            ('Choose where alerts go', 'New monitors email you at this address. You can also send alerts to Slack, Discord or your own webhook.'),
            ('Share a status page', 'Give your customers one page that shows whether your services are up.'),
        ],
        button=('Add your first monitor', '/monitors/new'),
        after=['If you have a question or something isn’t working as you expect, reply to this email.'],
        signed=True,
        why='You’re getting this because someone created a PingBEAT account with this email address. If it wasn’t you, reply and tell us.',
    )
    return send_transactional_email(
        'Welcome to PingBEAT', text, user.email, recipient_name=first_name(user), html_content=html,
    )
