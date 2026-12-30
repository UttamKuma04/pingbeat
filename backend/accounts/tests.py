from datetime import timedelta
from types import SimpleNamespace
from unittest import mock

from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from config import letters
from monitoring.models import ApiMetricSummary, Application, Incident, Monitor
from monitoring.tasks import _send_apm_slow_endpoint_email, send_monitor_alert
from panel.campaigns import send_one
from panel.models import Campaign

from .tasks import send_registration_confirmation_email


@override_settings(
    CACHES={'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}},
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    BREVO_API_KEY=None,
    GOOGLE_CLIENT_ID='us',
)
class NameTests(TestCase):
    def setUp(self):
        cache.clear()
        # The welcome email is sent by hand here, not through the queue.
        queue = mock.patch('accounts.views.send_registration_confirmation_email.delay')
        self.queued = queue.start()
        self.addCleanup(queue.stop)

    def sign_up(self, **more):
        return APIClient().post('/api/register/', {
            'email': 'uttam.kumar@example.com', 'password': 'pass-word-1', 'password2': 'pass-word-1', 'website': '', **more,
        }, format='json')

    def google(self, **more):
        said = {'aud': 'us', 'email_verified': 'true', 'email': 'uttam.kumar@example.com', **more}
        with mock.patch('accounts.views.requests.get', return_value=SimpleNamespace(status_code=200, json=lambda: said)):
            return APIClient().post('/api/google-login/', {'credential': 'x'})

    def every_email(self, user):
        mail.outbox.clear()
        monitor = Monitor.objects.create(user=user, name='Shop', url='https://example.com', email_alerts=True)
        app = Application.objects.create(user=user, name='App')
        send_registration_confirmation_email(user.pk)
        send_monitor_alert(monitor.pk, True, False, 'Timed out')
        _send_apm_slow_endpoint_email(ApiMetricSummary(
            application=app, endpoint='/x', p95_latency=3000, requests_count=1, minute_bucket=timezone.now(),
        ), 2000)
        send_one(Campaign(subject='For {name}', body='Hello {name},'), user)
        self.assertEqual(len(mail.outbox), 4)
        return mail.outbox

    def test_every_email_uses_only_the_first_name(self):
        self.assertEqual(self.sign_up(first_name='Uttam Kumar').status_code, 201)
        for message in self.every_email(User.objects.get()):
            for text in [message.body, *(part[0] for part in getattr(message, 'alternatives', []))]:
                self.assertIn('Hello Uttam,', text)
                self.assertNotIn('Kumar', text)
                self.assertNotIn('uttam.kumar@', text)

    def test_no_name_means_no_name(self):
        self.sign_up()
        welcome, alert, slow, campaign = self.every_email(User.objects.get())
        for message in (welcome, alert, slow):
            self.assertTrue(message.body.startswith('Hello,\n'), message.body[:40])
        self.assertIn('Hello there,', campaign.body)
        self.assertEqual(campaign.subject, 'For there')

    def test_bots_that_fill_the_hidden_box_or_skip_the_form_get_no_account(self):
        for caught in ('https://spam.example', ' ', None):
            self.assertEqual(self.sign_up(website=caught).status_code, 400)
        reply = APIClient().post('/api/register/', {'email': 'a@example.com', 'password': 'pass-word-1', 'password2': 'pass-word-1'})
        self.assertIn('Reload the page', reply.data['detail'])
        self.assertFalse(User.objects.exists())
        self.assertEqual(self.sign_up().status_code, 201)

    @override_settings(BREVO_API_KEY='k', BREVO_SENDER_EMAIL='alerts@example.com')
    def test_what_brevo_is_told(self):
        for name, to in (('Uttam Kumar', {'email': 'a@example.com', 'name': 'Uttam'}), ('', {'email': 'a@example.com'})):
            user, _ = User.objects.update_or_create(username='a@example.com', defaults={'email': 'a@example.com', 'first_name': name})
            with mock.patch('config.emailing.requests.post', return_value=SimpleNamespace(status_code=201)) as post:
                send_registration_confirmation_email(user.pk)
            self.assertEqual(post.call_args.kwargs['json']['to'], [to])

    def test_only_addresses_we_know_are_theirs_get_a_welcome(self):
        self.sign_up()
        self.queued.assert_not_called()
        self.google(email='someone@example.com')
        self.google(email='someone@example.com')
        self.queued.assert_called_once_with(User.objects.get(username='someone@example.com').pk)

    def test_few_links_and_nothing_hidden(self):
        self.sign_up()
        for message in self.every_email(User.objects.get()):
            html = message.alternatives[0][0]
            self.assertLessEqual(html.count('href="http'), 2)
            self.assertNotIn('display:none', html)

    def test_google_gives_the_name(self):
        self.sign_up()
        self.google(given_name='Uttam')
        self.assertEqual(User.objects.get().first_name, 'Uttam')
        self.google(given_name='Someone')
        self.assertEqual(User.objects.get().first_name, 'Uttam')

    def test_google_name_we_cant_use_doesnt_stop_anyone(self):
        for odd in (None, '', 'x' * 60, 'visit evil.com'):
            self.assertEqual(self.google(given_name=odd).status_code, 200)
            self.assertEqual(User.objects.get().first_name, '')

    def test_a_name_cant_carry_a_message(self):
        for bad in ('http://evil.com', 'evil.com', 'Win $100', '<b>x</b>', 'a' * 31, 'a\nBcc', 'x@y'):
            self.assertEqual(self.sign_up(first_name=bad).status_code, 400, bad)
        self.assertFalse(User.objects.exists())

    def test_names_from_everywhere(self):
        user = User.objects.create_user('a@example.com', 'a@example.com')
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {RefreshToken.for_user(user).access_token}')
        for name in ('उत्तम', 'José', "D'Arcy", 'Anne-Marie', '明', ''):
            reply = client.patch('/api/me/', {'first_name': name}, format='json')
            self.assertEqual((reply.status_code, reply.data['first_name']), (200, name))

    def test_nothing_else_can_be_changed(self):
        user = User.objects.create_user('a@example.com', 'a@example.com')
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {RefreshToken.for_user(user).access_token}')
        client.patch('/api/me/', {
            'email': 'b@example.com', 'username': 'b', 'is_admin': True, 'is_superuser': True, 'id': 99,
            'date_joined': str(timezone.now()),
        }, format='json')
        before = User.objects.get()
        self.assertEqual((before.pk, before.email, before.username, before.is_superuser, before.date_joined),
                         (user.pk, 'a@example.com', 'a@example.com', False, user.date_joined))


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend', BREVO_API_KEY=None)
class AlertEmailTests(TestCase):
    def setUp(self):
        user = User.objects.create_user('a@example.com', 'a@example.com', first_name='Uttam')
        self.monitor = Monitor.objects.create(user=user, name='Shop', url='https://example.com', email_alerts=True)

    def alert(self, before, now, error=''):
        mail.outbox.clear()
        send_monitor_alert(self.monitor.pk, before, now, error)
        return mail.outbox[0].subject, mail.outbox[0].body, mail.outbox[0].alternatives[0][0]

    def outage(self, minutes, **more):
        # started_at is always the moment it's saved, so it has to be moved after.
        incident = Incident.objects.create(monitor=self.monitor, error_message='Read timed out.', **more)
        Incident.objects.filter(pk=incident.pk).update(started_at=timezone.now() - timedelta(minutes=minutes))

    def test_down(self):
        raw = "HTTPSConnectionPool(host='example.com', port=443): Max retries exceeded (Caused by NameResolutionError())"
        subject, text, html = self.alert(True, False, raw)
        self.assertEqual(subject, 'Down: Shop')
        for part in (text, html):
            self.assertIn('domain name couldn’t be found', part)
            self.assertIn(f'/monitors/{self.monitor.pk}/edit', part)
            self.assertIn('every 5 minutes', part)
            self.assertNotIn('ConnectionPool', part)

    def test_back_up_says_how_long(self):
        self.outage(200, resolved_at=timezone.now() - timedelta(minutes=190), duration_seconds=600)
        self.outage(65, resolved_at=timezone.now(), duration_seconds=3900)
        subject, text, _ = self.alert(False, True)
        self.assertEqual(subject, 'Back up: Shop (down for 1 hour 5 minutes)')
        self.assertIn('Cause: It didn’t answer in time', text)

    def test_back_up_but_already_down_again(self):
        self.outage(1)
        self.assertEqual(self.alert(False, True)[0], 'Back up: Shop')

    def test_first_check(self):
        self.assertEqual(self.alert(None, True)[0], 'Now monitoring Shop')
        self.assertIn('check that the address', self.alert(None, False, 'x')[1])

    def test_a_monitor_name_is_only_text(self):
        self.monitor.name = 'DOWN <img src=x>\nBcc: b@example.com'
        self.monitor.save()
        subject, _, html = self.alert(None, True)
        self.assertEqual(subject, 'Now monitoring DOWN <img src=x> Bcc: b@example.com')
        self.assertNotIn('<img src=x>', html)
        self.assertIn('DOWN &lt;img src=x&gt;', html)

    def test_reasons(self):
        for error, said in (
            ('Status code assertion failed: expected 200, got 503', 'It answered 503 (Service Unavailable) instead of 200 (OK)'),
            ('Status code assertion failed: expected 200, got 599', 'It answered 599 instead of 200 (OK)'),
            ("Keyword assertion failed: 'Buy' not found in response body", 'The page didn’t contain “Buy”'),
            ('Response time assertion failed: took 5230.4ms, max allowed 2000ms', 'It took 5,230 ms, over your limit of 2,000 ms'),
            ('SSLError(CERTIFICATE_VERIFY_FAILED)', 'There’s a problem with its SSL certificate'),
            ('Something new', 'Something new'),
            ('', 'The check failed without saying why'),
        ):
            self.assertEqual(letters.reason(error), said)

    def test_spans(self):
        for seconds, said in ((-5, 'less than a minute'), (59, 'less than a minute'), (60, '1 minute'), (3600, '1 hour'),
                              (3661, '1 hour 1 minute'), (86400 + 120, '1 day'), (2 * 86400 + 3 * 3600 + 60, '2 days 3 hours')):
            self.assertEqual(letters.span(seconds), said)
        self.assertEqual([letters.every(n) for n in (30, 60, 300, 3600)], ['every 30 seconds', 'every minute', 'every 5 minutes', 'every hour'])
