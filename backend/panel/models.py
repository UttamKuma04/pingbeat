"""What the admin panel needs to remember: who may use it, what people did, and emails sent to users."""
import secrets

from django.contrib.auth.models import User
from django.db import models


def new_salt():
    return secrets.token_hex(20)


class Admin(models.Model):
    """Someone allowed into the panel. Only `manage.py make_admin` on the server adds one."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='panel_admin')
    # The authenticator key is worked out from this and SECRET_KEY, so a copy
    # of the database isn't enough to make codes. See panel/codes.py.
    code_salt = models.CharField(max_length=40, default=new_salt)
    last_step = models.BigIntegerField(default=0)
    wrong_codes = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class AdminSession(models.Model):
    admin = models.ForeignKey(Admin, on_delete=models.CASCADE, related_name='sessions')
    token_hash = models.CharField(max_length=64, unique=True)
    started_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField()


class Contact(models.Model):
    """When someone was last here, and whether they want news from us."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='contact')
    last_seen_at = models.DateTimeField(null=True, blank=True)
    unsubscribed_at = models.DateTimeField(null=True, blank=True)


class Activity(models.Model):
    """One thing somebody did. `by_admin` marks what was done in the panel."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='activity')
    what = models.CharField(max_length=80)
    detail = models.TextField(blank=True, default='')
    ip = models.GenericIPAddressField(null=True, blank=True)
    by_admin = models.BooleanField(default=False)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-at', '-id']
        verbose_name_plural = 'activity'
        indexes = [
            models.Index(fields=['by_admin', '-at']),
            models.Index(fields=['user', '-at']),
        ]


class Campaign(models.Model):
    DRAFT, SENDING, STOPPED, SENT = 'draft', 'sending', 'stopped', 'sent'

    subject = models.CharField(max_length=150)
    body = models.TextField()
    audience = models.CharField(max_length=20, default='everyone')
    status = models.CharField(max_length=10, default=DRAFT)
    # Why it stopped, in words for the person reading the panel.
    note = models.CharField(max_length=300, blank=True, default='')
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']


class Delivery(models.Model):
    """One campaign to one person. Marked `trying` before we send, so a crash can't send it twice."""
    WAITING, TRYING, SENT, FAILED, SKIPPED = 'waiting', 'trying', 'sent', 'failed', 'skipped'

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name='deliveries')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='+')
    status = models.CharField(max_length=10, default=WAITING)
    tried_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True, default='')

    class Meta:
        verbose_name_plural = 'deliveries'
        constraints = [models.UniqueConstraint(fields=['campaign', 'user'], name='one_delivery_per_person')]
        indexes = [models.Index(fields=['campaign', 'status']), models.Index(fields=['tried_at'])]
