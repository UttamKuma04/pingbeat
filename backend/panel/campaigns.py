"""Emails to many people at once, sent a few at a time."""
import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core import signing
from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from django.utils.html import escape, linebreaks, urlize

from accounts.names import first_name
from config import letters
from config.emailing import send_campaign_email

from .models import Campaign, Contact, Delivery
from .unused import unproven

logger = logging.getLogger(__name__)

BATCH = 20
STOP_AFTER = 3  # failures in a row
SALT = 'unsubscribe'

AUDIENCES = {
    'everyone': 'Everyone',
    'new': 'Joined in the last 30 days',
    'no_monitors': 'Hasn’t added a monitor',
    'has_monitors': 'Has at least one monitor',
    'away': 'Hasn’t been back for 30 days',
}


def people(audience):
    """Leaves out anyone who has asked us to stop, and accounts that look like a bot made them."""
    month_ago = timezone.now() - timedelta(days=30)
    users = User.objects.filter(is_active=True, contact__unsubscribed_at__isnull=True).exclude(email='').exclude(pk__in=unproven())
    if audience == 'new':
        return users.filter(date_joined__gte=month_ago)
    if audience == 'no_monitors':
        return users.filter(monitors__isnull=True)
    if audience == 'has_monitors':
        return users.filter(monitors__isnull=False).distinct()
    if audience == 'away':
        return users.filter(contact__last_seen_at__lt=month_ago)
    return users


def counts(campaign):
    found = dict(campaign.deliveries.values_list('status').annotate(Count('id')).order_by())
    return {status: found.get(status, 0) for status in ('waiting', 'trying', 'sent', 'failed', 'skipped')}


def start(campaign_id):
    """Returns how many people it's going to, or None if it isn't a draft any more."""
    with transaction.atomic():
        campaign = Campaign.objects.select_for_update().get(pk=campaign_id)
        if campaign.status != Campaign.DRAFT:
            return None
        to = list(people(campaign.audience).values_list('pk', flat=True))
        if to:
            Delivery.objects.bulk_create([Delivery(campaign=campaign, user_id=pk) for pk in to], batch_size=1000)
            campaign.status = Campaign.SENDING
            campaign.started_at = timezone.now()
            campaign.save()
        return len(to)


def carry_on(campaign_id):
    """Starts a stopped campaign again, or tries the failed ones of a finished campaign again."""
    with transaction.atomic():
        campaign = Campaign.objects.select_for_update().get(pk=campaign_id)
        if campaign.status not in (Campaign.STOPPED, Campaign.SENT):
            return False
        campaign.deliveries.filter(status=Delivery.FAILED).update(status=Delivery.WAITING, error='')
        if not campaign.deliveries.filter(status=Delivery.WAITING).exists():
            return False
        campaign.status, campaign.note, campaign.finished_at = Campaign.SENDING, '', None
        campaign.save()
        return True


def stop(campaign_id, note=''):
    return Campaign.objects.filter(pk=campaign_id, status=Campaign.SENDING).update(status=Campaign.STOPPED, note=note[:300])


def token_for(user_id):
    return signing.dumps(user_id, salt=SALT)


def send_one(campaign, user):
    token = token_for(user.pk)
    # After the "#", so it stays out of server logs and page counts.
    page = f'{settings.SITE_URL}/unsubscribe#{token}'
    name = first_name(user) or 'there'
    subject, body = (text.replace('{name}', name) for text in (campaign.subject, campaign.body))
    why = 'You’re getting this because you have a PingBEAT account.'
    send_campaign_email(
        subject,
        f'{body}\n\n--\n{why}\nStop these emails: {page}\n',
        letters.frame(
            linebreaks(urlize(escape(body))).replace('<p>', f'<p style="{letters.P}">'),
            f'{why} <a href="{page}" style="color:#46574f">Stop these emails</a>. Alerts about your monitors aren’t affected.',
        ),
        user.email,
        {
            'List-Unsubscribe': f'<{settings.PUBLIC_API_URL}/unsubscribe/{token}/>',
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
    )


def set_unsubscribed(token, unsubscribed):
    user_id = signing.loads(token, salt=SALT)
    if not User.objects.filter(pk=user_id).exists():
        return
    Contact.objects.update_or_create(user_id=user_id, defaults={'unsubscribed_at': timezone.now() if unsubscribed else None})


def left_today():
    day_ago = timezone.now() - timedelta(days=1)
    used = Delivery.objects.filter(tried_at__gte=day_ago).count()
    return max(0, settings.CAMPAIGN_DAILY_LIMIT - used)


def send_batch():
    """Run every minute. Sends the next few emails of the oldest campaign that's going out."""
    campaign = Campaign.objects.filter(status=Campaign.SENDING).order_by('started_at').first()
    if not campaign:
        return 'Nothing to send'

    failures = 0
    sent = 0
    # The limit keeps campaigns from using up the day's emails and holding back alerts.
    for delivery in campaign.deliveries.filter(status=Delivery.WAITING).select_related('user').order_by('pk')[:min(BATCH, left_today())]:
        if not Campaign.objects.filter(pk=campaign.pk, status=Campaign.SENDING).exists():
            return f'Stopped after {sent}'
        contact = Contact.objects.filter(user=delivery.user).first()
        if (contact and contact.unsubscribed_at) or not delivery.user.is_active or not delivery.user.email:
            Delivery.objects.filter(pk=delivery.pk).update(status=Delivery.SKIPPED)
            continue
        claimed = Delivery.objects.filter(pk=delivery.pk, status=Delivery.WAITING).update(status=Delivery.TRYING, tried_at=timezone.now())
        if not claimed:
            continue
        try:
            send_one(campaign, delivery.user)
        except Exception as error:
            logger.warning('Campaign %s: delivery %s failed', campaign.pk, delivery.pk, exc_info=True)
            Delivery.objects.filter(pk=delivery.pk).update(status=Delivery.FAILED, error=str(error)[:300])
            failures += 1
            if failures == STOP_AFTER:
                stop(campaign.pk, f'Stopped after {STOP_AFTER} failures in a row: {error}')
                return f'Stopped after {sent}'
            continue
        failures = 0
        sent += 1
        Delivery.objects.filter(pk=delivery.pk).update(status=Delivery.SENT)

    if not campaign.deliveries.filter(status=Delivery.WAITING).exists():
        Campaign.objects.filter(pk=campaign.pk, status=Campaign.SENDING).update(status=Campaign.SENT, finished_at=timezone.now())
    return f'Sent {sent}'
