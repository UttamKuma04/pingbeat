from celery import shared_task
from django.contrib.auth.models import User

from config import letters
from config.emailing import send_transactional_email

from .names import first_name, hello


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
        after=[f'If you have a question or something isn’t working as you expect, write to us at {letters.SUPPORT}.'],
        signed=True,
        why=f'You’re getting this because someone created a PingBEAT account with this email address. If it wasn’t you, tell us at {letters.SUPPORT}.',
    )
    return send_transactional_email(
        'Welcome to PingBEAT', text, user.email, recipient_name=first_name(user), html_content=html,
    )
