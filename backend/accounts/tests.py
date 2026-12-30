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

from . import codes, robots
from .models import ConfirmedEmail
from .tasks import send_code_email, send_registration_confirmation_email
from .testing import confirm, last_code, proof

PASSWORD = 'plum-harbour-91'


@override_settings(
    CACHES={'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}},
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    BREVO_API_KEY=None,
    GOOGLE_CLIENT_ID='us',
    CELERY_TASK_ALWAYS_EAGER=True,
    PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'],  # quick, so the tests are too
)
class AccountCase(TestCase):
    def setUp(self):
        cache.clear()
        # The welcome email is sent by hand here, not through the queue.
        queue = mock.patch('accounts.views.send_registration_confirmation_email.delay')
        self.queued = queue.start()
        self.addCleanup(queue.stop)
        # These tests come from one address, which would run into the limit.
        for limit in ('AuthRateThrottle', 'CodeRateThrottle'):
            allow = mock.patch(f'accounts.views.{limit}.allow_request', return_value=True)
            allow.start()
            self.addCleanup(allow.stop)

    def post(self, path, **data):
        return APIClient().post(f'/api/{path}/', data, format='json')

    def ask(self, **more):
        """Fills in the sign-up form, and stops at the code."""
        return self.post('register', **{
            'email': 'uttam.kumar@example.com', 'password': PASSWORD, 'password2': PASSWORD, 'website': '', 'proof': proof(), **more,
        })

    def sign_up(self, **more):
        reply = self.ask(**more)
        return confirm(APIClient(), reply) if reply.status_code == 202 else reply

    def sign_in(self, email='uttam.kumar@example.com', password=PASSWORD, **more):
        return self.post('login', **{'email': email, 'password': password, 'proof': proof(), **more})

    def google(self, path='google-login', data=None, **more):
        said = {'aud': 'us', 'email_verified': 'true', 'email': 'uttam.kumar@example.com', **more}
        with mock.patch('accounts.views.requests.get', return_value=SimpleNamespace(status_code=200, json=lambda: said)):
            return self.post(path, credential='x', **(data or {}))

    def google_sign_up(self, name='', agree=True, **more):
        return self.google('google-signup', {'first_name': name, 'agree': agree, 'proof': proof()}, **more)

    def old_account(self, email='uttam.kumar@example.com', password=PASSWORD):
        """From before we asked anyone to confirm."""
        return User.objects.create_user(email, email, password)


class NameTests(AccountCase):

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
        reply = self.post('register', email='a@example.com', password=PASSWORD, password2=PASSWORD, proof=proof())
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
        self.google_sign_up(email='someone@example.com')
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
        self.google_sign_up()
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


class GoogleTests(AccountCase):
    def test_signing_in_never_makes_an_account(self):
        reply = self.google(given_name='Uttam')
        self.assertEqual(reply.status_code, 404)
        self.assertEqual((reply.data['no_account'], reply.data['email'], reply.data['first_name']), (True, 'uttam.kumar@example.com', 'Uttam'))
        self.assertFalse(User.objects.exists())

    def test_signing_up_takes_a_yes_and_the_robot_check(self):
        self.assertEqual(self.google_sign_up(agree=False).status_code, 400)
        self.assertEqual(self.google_sign_up(agree='true').status_code, 400)
        self.assertEqual(self.google_sign_up(name='evil.com').status_code, 400)
        self.assertEqual(self.google('google-signup', {'agree': True}).status_code, 400)
        self.assertFalse(User.objects.exists())
        reply = self.google_sign_up(name='Uttam')
        self.assertEqual((reply.status_code, reply.data['user']['first_name']), (201, 'Uttam'))
        self.assertEqual(self.google().status_code, 200)
        self.assertEqual(self.google_sign_up().status_code, 200)
        self.assertEqual(User.objects.count(), 1)

    def test_what_google_has_to_say(self):
        self.google_sign_up()
        for said in ({'aud': 'them'}, {'email_verified': 'false'}, {'email': 'nope'}):
            self.assertEqual(self.google(**said).status_code, 400, said)
        self.assertEqual(self.post('google-login', credential={'a': 1}).status_code, 400)

    def test_the_real_owner_locks_out_whoever_used_their_address(self):
        user = self.old_account()
        theirs = str(RefreshToken.for_user(user))
        self.assertEqual(self.google().status_code, 200)
        self.assertEqual(self.sign_in().status_code, 401)
        self.assertEqual(self.post('token/refresh', refresh=theirs).status_code, 401)

    def test_a_confirmed_password_survives_google(self):
        self.sign_up()
        self.google()
        self.assertIn('access', self.sign_in().data)

    def test_a_closed_account_stays_closed(self):
        self.google_sign_up()
        User.objects.update(is_active=False)
        self.assertEqual(self.google().status_code, 403)
        self.assertEqual(self.ask().status_code, 400)


class CodeTests(AccountCase):
    def test_no_account_until_the_code(self):
        reply = self.ask(first_name='Uttam Kumar')
        self.assertEqual((reply.status_code, set(reply.data)), (202, {'waiting', 'email'}))
        self.assertFalse(User.objects.exists())
        self.assertEqual(self.sign_in().status_code, 401)
        text = mail.outbox[0].body
        self.assertIn('Hello Uttam,', text)
        self.assertIn(last_code(), text)
        self.assertNotIn('http', text)
        self.assertNotIn('href="http', mail.outbox[0].alternatives[0][0])

        done = confirm(APIClient(), reply)
        self.assertEqual((done.status_code, done.data['user']['first_name']), (201, 'Uttam Kumar'))
        self.assertTrue(done.data['tokens']['access'])
        self.assertIn('access', self.sign_in().data)
        self.assertEqual(confirm(APIClient(), reply).status_code, 400)

    def test_five_guesses(self):
        reply = self.ask()
        wrong = f'{(int(last_code()) + 1) % 1_000_000:06d}'
        for _ in range(codes.TRIES):
            self.assertIn('isn’t right', confirm(APIClient(), reply, code=wrong).data['detail'])
        self.assertIn('Too many', confirm(APIClient(), reply).data['detail'])
        self.assertIn('run out', confirm(APIClient(), reply).data['detail'])
        self.assertFalse(User.objects.exists())

    def test_nonsense_codes(self):
        for waiting, code in ((None, None), ('x' * 43, '123456'), ({'a': 1}, ['1']), ('\0', '٣')):
            self.assertEqual(self.post('confirm-email', waiting=waiting, code=code).status_code, 400)
        reply = self.ask()
        for code in ('', None, '٣٣٣٣٣٣', {'a': 1}):
            self.assertEqual(confirm(APIClient(), reply, code=code).status_code, 400)

    def test_a_code_belongs_to_one_sign_up(self):
        first = self.ask(email='a@example.com')
        code = last_code()
        second = self.ask(email='b@example.com')
        if code != last_code():
            self.assertEqual(confirm(APIClient(), second, code=code).status_code, 400)
        self.assertEqual(confirm(APIClient(), first, code=f' {code[:3]} {code[3:]} ').data['user']['email'], 'a@example.com')

    def test_how_many_go_out(self):
        for _ in range(codes.EACH_ADDRESS):
            self.assertEqual(self.ask().status_code, 202)
        self.assertEqual(self.ask().status_code, 429)
        with mock.patch('accounts.codes.ALL_HOUR', codes.EACH_ADDRESS + 1):
            self.assertEqual(self.ask(email='b@example.com').status_code, 202)
            self.assertEqual(self.ask(email='c@example.com').status_code, 503)
        self.assertEqual(len(mail.outbox), codes.EACH_ADDRESS + 1)

    def test_an_old_account_is_asked_once(self):
        user = self.old_account()
        old = str(RefreshToken.for_user(user))
        self.assertEqual(self.post('token/refresh', refresh=old).status_code, 401)
        self.assertEqual(self.sign_in(password='wrong').status_code, 401)
        self.assertEqual(len(mail.outbox), 0)
        reply = self.sign_in()
        self.assertEqual(set(reply.data), {'waiting', 'email'})
        done = confirm(APIClient(), reply)
        self.assertEqual(done.status_code, 200)
        self.assertEqual(self.post('token/refresh', refresh=done.data['tokens']['refresh']).status_code, 200)
        self.assertIn('access', self.sign_in().data)

    def test_the_owner_can_claim_an_address_a_bot_used(self):
        user = self.old_account(password='bot-password-77')
        self.assertEqual(self.sign_up(first_name='Uttam').data['user']['id'], user.pk)
        self.assertEqual(self.sign_in(password='bot-password-77').status_code, 401)
        self.assertIn('access', self.sign_in().data)
        self.assertIn('already exists', str(self.ask().data))

    def test_weak_passwords(self):
        for weak in ('short1', '1234567890', 'password', 'uttam.kumar@example.com'):
            self.assertEqual(self.ask(password=weak, password2=weak).status_code, 400, weak)
        self.assertEqual(mail.outbox, [])


class ResetTests(AccountCase):
    NEW = 'amber-lantern-52'

    def forgot(self, email='uttam.kumar@example.com', **more):
        return self.post('forgot-password', **{'email': email, 'proof': proof(), **more})

    def reset(self, reply, code=None, password=NEW):
        return self.post('reset-password', waiting=reply.data['waiting'], code=code or last_code(), password=password)

    def test_a_new_password(self):
        old = self.sign_up(first_name='Uttam Kumar').data['tokens']['refresh']
        reply = self.forgot('Uttam.Kumar@example.com')
        self.assertEqual((reply.status_code, set(reply.data)), (202, {'waiting', 'email'}))
        text = mail.outbox[-1].body
        for part in ('Hello Uttam,', 'password stays as it is'):
            self.assertIn(part, text)
        self.assertNotIn('http', text)
        for _ in range(10):
            self.sign_in(password='wrong')
        self.assertEqual(self.sign_in().status_code, 429)

        done = self.reset(reply)
        self.assertEqual(done.status_code, 200)
        self.assertEqual(self.post('token/refresh', refresh=done.data['tokens']['refresh']).status_code, 200)
        self.assertEqual(self.post('token/refresh', refresh=old).status_code, 401)
        self.assertEqual(self.sign_in().status_code, 401)
        self.assertIn('access', self.sign_in(password=self.NEW).data)
        self.assertEqual(self.reset(reply).status_code, 400)

    def test_nobody_learns_who_has_an_account(self):
        self.sign_up()
        User.objects.create_user('closed@example.com', 'closed@example.com', PASSWORD, is_active=False)
        sent = len(mail.outbox)
        known = self.forgot()
        self.assertEqual(len(mail.outbox), sent + 1)
        wrong = f'{(int(last_code()) + 1) % 1_000_000:06d}'
        for email in ('nobody@example.com', 'closed@example.com'):
            reply = self.forgot(email)
            self.assertEqual((reply.status_code, set(reply.data)), (known.status_code, set(known.data)))
            self.assertEqual(self.reset(reply, wrong).data, self.reset(known, wrong).data)
            self.assertEqual(self.reset(reply, '').status_code, 400)
            for _ in range(2, codes.EACH_ADDRESS + 1):
                self.assertEqual(self.forgot(email).status_code, 202)
            self.assertEqual(self.forgot(email).status_code, 429)
        self.assertEqual(len(mail.outbox), sent + 1)

    def test_a_weak_password_doesnt_use_up_the_code(self):
        self.sign_up()
        reply = self.forgot()
        for weak in ('short1', '1234567890', 'password', 'uttam.kumar@example.com', '', None, 'x' * 129):
            self.assertEqual(self.reset(reply, password=weak).status_code, 400, weak)
        self.assertEqual(self.reset(reply).status_code, 200)

    def test_a_code_only_does_what_it_was_sent_for(self):
        self.sign_up()
        self.assertEqual(confirm(APIClient(), self.forgot()).status_code, 400)
        joining = self.ask(email='b@example.com')
        self.assertEqual(self.reset(joining).status_code, 400)
        self.assertEqual(confirm(APIClient(), joining).status_code, 201)

    def test_google_people_can_add_a_password(self):
        self.google_sign_up()
        self.assertEqual(self.reset(self.forgot()).status_code, 200)
        self.assertIn('access', self.sign_in(password=self.NEW).data)
        self.assertEqual(self.google().status_code, 200)

    def test_it_ends_admin_sessions_and_confirms_the_address(self):
        from panel.access import start_session
        from panel.models import Admin, AdminSession
        user = self.old_account()
        start_session(Admin.objects.create(user=user))
        self.assertEqual(self.reset(self.forgot()).status_code, 200)
        self.assertFalse(AdminSession.objects.exists())
        self.assertIn('access', self.sign_in(password=self.NEW).data)

    def test_it_needs_the_robot_check_and_a_real_address(self):
        self.assertEqual(self.forgot(proof='x').status_code, 400)
        for bad in ('', None, 'nope', {'a': 1}, 'a\0@example.com'):
            self.assertEqual(self.forgot(bad).status_code, 400, bad)


class RobotTests(AccountCase):
    def test_everything_needs_an_answer(self):
        self.sign_up()
        for bad in (None, '', 'x', 'x:1', {'a': 1}, proof()[:-1] + 'x', robots.puzzle()['puzzle'] + ':0' * 300):
            for reply in (self.ask(email='b@example.com', proof=bad), self.sign_in(proof=bad)):
                self.assertEqual(reply.status_code, 400, bad)
                self.assertIn('Reload the page', reply.data['detail'])

    def test_an_answer_works_once_and_not_for_long(self):
        self.sign_up()
        answer = proof()
        self.assertIn('access', self.sign_in(proof=answer).data)
        self.assertEqual(self.sign_in(proof=answer).status_code, 400)
        answer = proof()
        with mock.patch('accounts.robots.LASTS', -1):
            self.assertEqual(self.sign_in(proof=answer).status_code, 400)

    def test_the_puzzle_isnt_kept_by_anything_in_between(self):
        reply = APIClient().get('/api/robot-check/')
        self.assertEqual((reply.status_code, reply['Cache-Control'], reply.data['zeros']), (200, 'no-store', robots.ZEROS))

    def test_ten_wrong_passwords(self):
        self.sign_up()
        for email in ('uttam.kumar@example.com', 'nobody@example.com'):
            for _ in range(10):
                self.assertEqual(self.sign_in(email, 'wrong').status_code, 401)
            self.assertEqual(self.sign_in(email.upper()).status_code, 429)
        self.assertEqual(self.google().status_code, 200)


class KnownPeopleTests(AccountCase):
    def test_who_is_spared_a_code(self):
        from importlib import import_module

        from django.apps import apps

        from panel.models import Activity
        bot, watcher, google, both = (self.old_account(f'{name}@example.com') for name in ('bot', 'watcher', 'google', 'both'))
        Monitor.objects.create(user=watcher, name='Shop', url='https://example.com')
        User.objects.filter(pk=google.pk).update(password='!x')
        for _ in range(2):
            Activity.objects.create(user=both, what='Signed in with Google')
        import_module('accounts.migrations.0002_known_people').confirm(apps, None)
        self.assertEqual(set(ConfirmedEmail.objects.values_list('user__email', flat=True)), {'watcher@example.com', 'google@example.com', 'both@example.com'})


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
