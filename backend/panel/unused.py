"""Accounts nobody seems to use, most of them made by bots with strangers' addresses."""
from datetime import timedelta

from django.contrib.auth.hashers import UNUSABLE_PASSWORD_PREFIX
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Exists, F, OuterRef, Q
from django.utils import timezone

from .models import Activity

# Time for someone who has just signed up to come back and set things up.
WAIT = timedelta(days=7)
AT_ONCE = 500


def unproven():
    """Password accounts with nothing in them that were never opened again after the first day.

    Anyone who has shown the address is theirs, with a code or with Google, is left out.
    """
    with_google = Activity.objects.filter(user=OuterRef('pk'), what='Signed in with Google')
    return User.objects.filter(
        Q(contact__last_seen_at__isnull=True) | Q(contact__last_seen_at__lt=F('date_joined') + timedelta(days=1)),
        ~Exists(with_google), confirmed_email__isnull=True,
        monitors__isnull=True, apm_applications__isnull=True, status_pages__isnull=True,
        panel_admin__isnull=True, is_staff=False, is_superuser=False,
    ).exclude(password__startswith=UNUSABLE_PASSWORD_PREFIX)


def unused():
    return unproven().filter(date_joined__lt=timezone.now() - WAIT)


def delete(ids):
    """Deletes those of `ids` that are still unused, and returns their numbers."""
    with transaction.atomic():
        # Holding the rows stops a monitor being added between the check and the deletion.
        list(User.objects.select_for_update().filter(pk__in=ids).values_list('pk'))
        gone = list(unused().filter(pk__in=ids).values_list('pk', flat=True))
        User.objects.filter(pk__in=gone).delete()
    return gone
