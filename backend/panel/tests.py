import time
from datetime import timedelta
from io import StringIO
from unittest import mock

import psycopg2
from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.db import OperationalError, connection
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.testing import confirm, proof
from monitoring.models import Application, Incident, Monitor, MonitorLog, StatusPage

from . import campaigns, database, deleting, unused
from .codes import STEP_SECONDS, code_at, key_for
from .models import Activity, Admin, AdminSession, Campaign, Contact, Delivery

LOCAL = override_settings(
    CACHES={'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}},
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    BREVO_API_KEY=None,
    PANEL_READER_DATABASE_URL='',
    CELERY_TASK_ALWAYS_EAGER=True,
    # Quick, so the tests are too.
    PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'],
)


class PanelCase:
    def setUp(self):
        cache.clear()
        self.boss = User.objects.create_user('boss@example.com', 'boss@example.com', 'a-long-password')
        self.admin = Admin.objects.create(user=self.boss)
        self.ann = User.objects.create_user('ann@example.com', 'ann@example.com', 'a-long-password')
        self.step = int(time.time()) // STEP_SECONDS

    def signed_in(self, user):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {RefreshToken.for_user(user).access_token}')
        return client

    def fresh_code(self):
        Admin.objects.update(last_step=0)
        return code_at(key_for(self.admin), int(time.time()) // STEP_SECONDS)

    def inside(self):
        token = self.signed_in(self.boss).post('/api/panel/unlock/', {'code': self.fresh_code()}).data['token']
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Panel {token}')
        return client


@LOCAL
class AccessTests(PanelCase, TestCase):
    ADDRESSES = [
        ('post', 'lock/'), ('get', 'overview/'), ('get', 'users/'), ('get', 'users/1/'), ('get', 'users/unused/'),
        ('post', 'users/unused/'), ('get', 'activity/'),
        ('get', 'campaigns/'), ('post', 'campaigns/'), ('get', 'campaigns/1/'), ('delete', 'campaigns/1/'),
        ('post', 'campaigns/1/send/'), ('post', 'campaigns/1/test/'), ('get', 'tables/'),
        ('get', 'tables/auth_user/'), ('post', 'tables/auth_user/delete/'), ('post', 'query/'),
    ]

    def test_codes_match_the_standard(self):
        # From RFC 6238, appendix B, cut down to six digits.
        for at, code in ((59, '287082'), (1111111109, '081804'), (20000000000, '353130')):
            self.assertEqual(code_at(b'12345678901234567890', at // 30), code)

    def test_nothing_opens_without_a_panel_session(self):
        made_up = APIClient()
        made_up.credentials(HTTP_AUTHORIZATION='Panel nonsense')
        for client in (APIClient(), self.signed_in(self.ann), self.signed_in(self.boss), made_up):
            for method, address in self.ADDRESSES:
                self.assertIn(getattr(client, method)(f'/api/panel/{address}').status_code, (401, 403), address)

    def test_the_panel_token_only_works_in_the_panel(self):
        self.assertEqual(self.inside().get('/api/me/').status_code, 401)

    def test_someone_who_isnt_an_admin_finds_nothing(self):
        ann = self.signed_in(self.ann)
        self.ann.is_staff = self.ann.is_superuser = True
        self.ann.save()
        self.assertEqual(ann.get('/api/panel/unlock/').status_code, 404)
        self.assertEqual(ann.post('/api/panel/unlock/', {'code': self.fresh_code()}).status_code, 404)

    def test_a_code_works_once(self):
        boss = self.signed_in(self.boss)
        code = self.fresh_code()
        self.assertEqual(boss.post('/api/panel/unlock/', {'code': code}).status_code, 200)
        self.assertEqual(boss.post('/api/panel/unlock/', {'code': code}).status_code, 400)

    def test_five_wrong_codes_lock_it(self):
        boss = self.signed_in(self.boss)
        for code in ('', 'abcdef', '١٢٣٤٥٦', None, '0'):
            self.assertEqual(boss.post('/api/panel/unlock/', {'code': code}, format='json').status_code, 400)
        self.assertEqual(boss.post('/api/panel/unlock/', {'code': self.fresh_code()}).status_code, 400)
        Admin.objects.update(locked_until=timezone.now() - timedelta(seconds=1))
        self.assertEqual(boss.post('/api/panel/unlock/', {'code': self.fresh_code()}).status_code, 200)
        self.assertEqual(Activity.objects.filter(what='Failed to unlock the panel').count(), 6)

    def test_sessions_end(self):
        for change in (
            {'last_used_at': timezone.now() - timedelta(minutes=31)},
            {'started_at': timezone.now() - timedelta(hours=9)},
        ):
            client = self.inside()
            self.assertEqual(client.get('/api/panel/overview/').status_code, 200)
            AdminSession.objects.update(**change)
            self.assertEqual(client.get('/api/panel/overview/').status_code, 401)
        client = self.inside()
        client.post('/api/panel/lock/')
        self.assertEqual(client.get('/api/panel/overview/').status_code, 401)
        client = self.inside()
        self.admin.delete()
        self.assertEqual(client.get('/api/panel/overview/').status_code, 401)

    def test_switched_off_account_is_shut_out(self):
        client = self.inside()
        User.objects.filter(pk=self.boss.pk).update(is_active=False)
        self.assertEqual(client.get('/api/panel/overview/').status_code, 401)

    def test_make_admin_replaces_the_key_and_ends_sessions(self):
        client, old = self.inside(), key_for(self.admin)
        out = StringIO()
        call_command('make_admin', 'BOSS@example.com', stdout=out)
        self.assertIn('Or type this key in', out.getvalue())
        self.assertNotEqual(key_for(Admin.objects.get()), old)
        self.assertEqual(client.get('/api/panel/overview/').status_code, 401)
        call_command('make_admin', 'boss@example.com', remove=True, stdout=out)
        self.assertFalse(Admin.objects.exists())


@LOCAL
class ActivityTests(PanelCase, TestCase):
    def test_signing_up_and_in_is_noted(self):
        client = APIClient()
        word = 'plum-harbour-91'
        confirm(client, client.post('/api/register/', {'email': 'new@example.com', 'password': word, 'password2': word, 'website': '', 'proof': proof()}))
        client.post('/api/login/', {'email': 'new@example.com', 'password': word, 'proof': proof()}, HTTP_X_FORWARDED_FOR='203.0.113.9')
        client.post('/api/login/', {'email': 'new@example.com', 'password': 'wrong', 'proof': proof()})
        rows = Activity.objects.filter(user__email='new@example.com').order_by('pk')
        self.assertEqual([row.what for row in rows], ['Made an account', 'Signed in'])
        self.assertEqual(rows[1].ip, '203.0.113.9')
        self.assertIsNotNone(Contact.objects.get(user__email='new@example.com').last_seen_at)

    def test_monitor_changes_are_noted_and_reading_is_not(self):
        ann = self.signed_in(self.ann)
        made = ann.post('/api/monitors/', {'name': 'Shop', 'url': 'https://example.com'}, format='json')
        self.assertEqual(made.status_code, 201, made.data)
        ann.get('/api/monitors/')
        ann.post(f'/api/monitors/{made.data["id"]}/pause/')
        ann.delete(f'/api/monitors/{made.data["id"]}/')
        rows = Activity.objects.order_by('pk').values_list('what', 'detail')
        self.assertEqual(list(rows), [
            ('Added a monitor', 'Shop'), ('Paused a monitor', 'Shop'), ('Deleted a monitor', f'Number {made.data["id"]}'),
        ])

    def test_a_fault_in_recording_doesnt_reach_the_user(self):
        with mock.patch('panel.activity.cache.add', side_effect=RuntimeError):
            self.assertEqual(self.signed_in(self.ann).get('/api/me/').status_code, 200)

    def test_the_admin_sees_people_and_leaves_a_trace(self):
        Monitor.objects.create(user=self.ann, name='Shop', url='https://example.com', headers={'X-Key': 'hush'})
        self.signed_in(self.ann).get('/api/me/')
        client = self.inside()
        found = client.get('/api/panel/users/?q=ANN&sort=seen').data
        self.assertEqual([(row['email'], row['monitors']) for row in found['rows']], [('ann@example.com', 1)])
        detail = client.get(f'/api/panel/users/{self.ann.pk}/')
        self.assertEqual(detail.data['monitors'][0]['name'], 'Shop')
        self.assertNotIn(b'hush', detail.content)
        self.assertEqual(client.get('/api/panel/overview/').data['users'], 2)
        log = client.get('/api/panel/activity/?by=admin').data['rows']
        self.assertEqual([row['what'] for row in log], ['Looked at a user', 'Unlocked the panel'])


@LOCAL
class UnusedTests(PanelCase, TestCase):
    ADDRESS = '/api/panel/users/unused/'

    def account(self, name, days=10, seen=None, password='a-long-password'):
        user = User.objects.create_user(f'{name}@example.com', f'{name}@example.com', password)
        joined = timezone.now() - timedelta(days=days)
        User.objects.filter(pk=user.pk).update(date_joined=joined)
        if seen is not None:
            Contact.objects.create(user=user, last_seen_at=joined + timedelta(days=seen))
        return user

    def setUp(self):
        super().setUp()
        self.bot = self.account('bot', seen=0)
        self.silent = self.account('silent')
        self.new = self.account('new', days=2)
        self.back = self.account('back', seen=3)
        self.google = self.account('google', password=None)
        self.both = self.account('both')
        Activity.objects.create(user=self.both, what='Signed in with Google')
        Activity.objects.create(user=self.bot, what='Made an account', ip='203.0.113.9')
        Monitor.objects.create(user=self.account('monitor'), name='a', url='https://a.example')
        Application.objects.create(user=self.account('app'), name='a')
        StatusPage.objects.create(user=self.account('page'), title='a', slug='a')
        self.account('staff')
        User.objects.filter(username='staff@example.com').update(is_staff=True)
        User.objects.filter(pk=self.boss.pk).update(date_joined=timezone.now() - timedelta(days=90))

    def test_only_unused_accounts_are_listed(self):
        found = self.inside().get(self.ADDRESS).data
        self.assertEqual({row['email']: row['ip'] for row in found['rows']}, {'bot@example.com': '203.0.113.9', 'silent@example.com': None})
        self.assertEqual(found['count'], 2)

    def test_deleting_takes_a_code_and_only_touches_unused_ones(self):
        client, before = self.inside(), User.objects.count()
        everyone = list(User.objects.values_list('pk', flat=True))
        self.assertEqual(client.post(self.ADDRESS, {'ids': everyone, 'code': 'nope'}, format='json').status_code, 400)
        self.assertEqual(User.objects.count(), before)
        reply = client.post(self.ADDRESS, {'ids': everyone, 'code': self.fresh_code()}, format='json')
        self.assertEqual(reply.data, {'deleted': 2, 'kept': before - 2})
        self.assertFalse(User.objects.filter(pk__in=[self.bot.pk, self.silent.pk]).exists())
        self.assertEqual(User.objects.count(), before - 2)
        log = Activity.objects.get(what='Deleted unused accounts')
        self.assertEqual(log.detail, f'2: numbers {self.bot.pk}, {self.silent.pk}')

    def test_one_used_since_the_list_was_opened_is_kept(self):
        Monitor.objects.create(user=self.bot, name='a', url='https://a.example')
        self.assertEqual(unused.delete([self.bot.pk, self.silent.pk]), [self.silent.pk])

    def test_odd_choices_are_refused(self):
        client = self.inside()
        for ids in (None, [], 'all', ['1'], [True], [-1], [2**40], list(range(1, 502))):
            self.assertEqual(client.post(self.ADDRESS, {'ids': ids, 'code': self.fresh_code()}, format='json').status_code, 400, ids)

    def test_campaigns_leave_them_out(self):
        for audience in ('everyone', 'new', 'no_monitors'):
            emails = {user.email for user in campaigns.people(audience)}
            self.assertFalse(emails & {'bot@example.com', 'silent@example.com', 'new@example.com'}, audience)
        self.assertLessEqual({'back@example.com', 'google@example.com', 'both@example.com'}, {user.email for user in campaigns.people('no_monitors')})


@LOCAL
class DeletingTests(PanelCase, TestCase):
    def setUp(self):
        super().setUp()
        self.shop = Monitor.objects.create(user=self.ann, name='Shop', url='https://a.example')
        for _ in range(3):
            MonitorLog.objects.create(monitor=self.shop, is_up=True)
        Incident.objects.create(monitor=self.shop)
        StatusPage.objects.create(user=self.ann, title='a', slug='a').monitors.add(self.shop)
        Activity.objects.create(user=self.ann, what='Signed in')
        self.theirs = Monitor.objects.create(user=self.boss, name='Mine', url='https://b.example')
        self.client = self.inside()

    def ask(self, table, ids, **more):
        return self.client.post(f'/api/panel/tables/{table}/delete/', {'ids': ids, **more}, format='json')

    def test_deleting_a_user(self):
        going = self.ask('auth_user', [self.ann.pk])
        self.assertEqual(going.data['going'], {
            'auth_user': 1, 'monitoring_monitor': 1, 'monitoring_monitorlog': 3, 'monitoring_incident': 1,
            'monitoring_statuspage': 1, 'monitoring_statuspage_monitors': 1, 'panel_activity': 1,
        })
        self.assertEqual(self.ask('auth_user', [self.ann.pk], code='nope').status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.ann.pk).exists())
        self.assertEqual(self.ask('auth_user', [self.ann.pk], code=self.fresh_code()).data, {'deleted': 1})
        self.assertEqual(list(User.objects.all()), [self.boss])
        self.assertEqual((list(Monitor.objects.all()), MonitorLog.objects.count(), StatusPage.objects.count()), ([self.theirs], 0, 0))
        log = Activity.objects.get(what='Deleted a user')
        self.assertIn(f'numbers {self.ann.pk}.', log.detail)
        self.assertNotIn('ann@', log.detail)
        self.assertEqual(self.ask('auth_user', [self.ann.pk]).data['detail'], 'Those rows have already gone.')

    def test_deleting_rows(self):
        browsed = self.client.get('/api/panel/tables/monitoring_monitorlog/').data
        self.assertEqual(len(browsed['keys']), 3)
        self.assertEqual(self.ask('monitoring_monitorlog', browsed['keys'][:2], code=self.fresh_code()).data, {'deleted': 2})
        self.assertEqual(list(MonitorLog.objects.values_list('pk', flat=True)), browsed['keys'][2:])
        self.assertTrue(Monitor.objects.filter(pk=self.shop.pk).exists())

    def test_what_cant_be_deleted(self):
        log = Activity.objects.filter(by_admin=True).first()
        for table, ids in (
            ('auth_user', [self.boss.pk]), ('auth_user', [self.ann.pk, self.boss.pk]), ('panel_admin', [self.admin.pk]),
            ('panel_activity', [log.pk]), ('django_celery_beat_periodictask', [1]), ('django_content_type', [1]),
            ('auth_permission', [1]), ('django_session', ['a']),
        ):
            reply = self.ask(table, ids, code=self.fresh_code())
            self.assertEqual(reply.status_code, 400, table)
        self.assertEqual(User.objects.count(), 2)
        self.assertTrue(Activity.objects.filter(pk=log.pk).exists())
        self.assertIsNone(self.client.get('/api/panel/tables/django_celery_beat_periodictask/').data['keys'])

    def test_odd_requests(self):
        for ids in (None, [], 'all', [None], [True], ['x'], [2**70], [[1]], list(range(51))):
            self.assertEqual(self.ask('auth_user', ids, code=self.fresh_code()).status_code, 400, ids)
        self.assertEqual(self.ask('pg_shadow', [1]).status_code, 404)

    def test_every_table_can_be_asked_about(self):
        for name, model in database.tables().items():
            for row in model._base_manager.all()[:1]:
                self.assertIn(self.ask(name, [row.pk]).status_code, (200, 400), name)

    def test_too_slow_deletes_nothing(self):
        with mock.patch('panel.deleting.Collector.delete', side_effect=OperationalError):
            self.assertIn('nothing was deleted', self.ask('auth_user', [self.ann.pk], code=self.fresh_code()).data['detail'])
        self.assertTrue(User.objects.filter(pk=self.ann.pk).exists())
        self.assertFalse(Activity.objects.filter(what='Deleted a user').exists())


@LOCAL
class CampaignTests(PanelCase, TestCase):
    def setUp(self):
        super().setUp()
        # A Google account, since campaigns skip password accounts nobody has used.
        self.ann.set_unusable_password()
        self.ann.save()

    def draft(self, **more):
        return Campaign.objects.create(subject='Hello', body='News\n\n<b> https://example.com', **more)

    def test_whole_run(self):
        client = self.inside()
        made = client.post('/api/panel/campaigns/', {'subject': 'Hello', 'body': 'News', 'audience': 'everyone'})
        address = f'/api/panel/campaigns/{made.data["id"]}'
        self.assertEqual(client.post(f'{address}/send/', {'code': 'nope'}).status_code, 400)
        self.assertEqual(Delivery.objects.count(), 0)
        self.assertEqual(client.post(f'{address}/send/', {'code': self.fresh_code()}).data['status'], 'sending')
        self.assertEqual(client.post(f'{address}/send/', {'code': self.fresh_code()}).status_code, 400)
        self.assertEqual(client.put(f'{address}/', {'subject': 'x', 'body': 'x', 'audience': 'everyone'}).status_code, 400)
        campaigns.send_batch()
        campaigns.send_batch()
        self.assertCountEqual([m.to[0] for m in mail.outbox], ['boss@example.com', 'ann@example.com'])
        self.assertEqual(client.get(f'{address}/').data['status'], 'sent')

    def test_people_who_said_no_are_left_out(self):
        token = campaigns.token_for(self.ann.pk)
        self.assertEqual(APIClient().get(f'/api/unsubscribe/{token}/').status_code, 405)
        # What a mail app sends for its own button.
        self.assertEqual(APIClient().post(f'/api/unsubscribe/{token}/', {'List-Unsubscribe': 'One-Click'}).status_code, 200)
        self.assertEqual(list(campaigns.people('everyone')), [self.boss])
        APIClient().post(f'/api/unsubscribe/{token}/', {'undo': True}, format='json')
        self.assertEqual(campaigns.people('everyone').count(), 2)
        self.assertEqual(APIClient().post(f'/api/unsubscribe/{token}x/').status_code, 400)

    def test_saying_no_halfway_through_counts(self):
        campaign = self.draft()
        campaigns.start(campaign.pk)
        campaigns.set_unsubscribed(campaigns.token_for(self.ann.pk), True)
        campaigns.send_batch()
        self.assertEqual([m.to[0] for m in mail.outbox], ['boss@example.com'])
        self.assertEqual(campaigns.counts(campaign)['skipped'], 1)

    def test_email_is_escaped_and_can_be_stopped(self):
        campaigns.send_one(self.draft(), self.ann)
        message = mail.outbox[0]
        html = message.alternatives[0][0]
        self.assertIn('&lt;b&gt; <a href="https://example.com', html)
        self.assertIn('/unsubscribe#', html)
        self.assertIn('/unsubscribe#', message.body)
        self.assertIn('One-Click', message.extra_headers['List-Unsubscribe-Post'])

    @override_settings(CAMPAIGN_DAILY_LIMIT=1)
    def test_daily_limit(self):
        campaign = self.draft()
        campaigns.start(campaign.pk)
        campaigns.send_batch()
        campaigns.send_batch()
        self.assertEqual(len(mail.outbox), 1)
        Delivery.objects.filter(status='sent').update(tried_at=timezone.now() - timedelta(days=2))
        campaigns.send_batch()
        self.assertEqual(len(mail.outbox), 2)

    def test_stops_itself_when_nothing_goes_out_then_carries_on(self):
        for n in range(4):
            User.objects.create_user(f'{n}@example.com', f'{n}@example.com')
        campaign = self.draft()
        campaigns.start(campaign.pk)
        with mock.patch('panel.campaigns.send_campaign_email', side_effect=RuntimeError('Brevo said 429')) as send:
            campaigns.send_batch()
            campaigns.send_batch()
        self.assertEqual(send.call_count, 3)
        campaign.refresh_from_db()
        self.assertEqual(campaign.status, 'stopped')
        self.assertIn('429', campaign.note)
        self.assertTrue(campaigns.carry_on(campaign.pk))
        campaigns.send_batch()
        self.assertEqual(len(mail.outbox), 6)

    def test_audiences(self):
        Monitor.objects.create(user=self.ann, name='a', url='https://a.example')
        Monitor.objects.create(user=self.ann, name='b', url='https://b.example')
        Contact.objects.create(user=self.ann, last_seen_at=timezone.now() - timedelta(days=40))
        User.objects.filter(pk=self.boss.pk).update(date_joined=timezone.now() - timedelta(days=40))
        self.assertEqual({key: [u.email[:4] for u in campaigns.people(key)] for key in campaigns.AUDIENCES if key != 'everyone'}, {
            'new': ['ann@'], 'no_monitors': ['boss'], 'has_monitors': ['ann@'], 'away': ['ann@'],
        })

    def test_subject_stays_on_one_line(self):
        reply = self.inside().post('/api/panel/campaigns/', {'subject': 'a\nBcc: x@example.com', 'body': 'x', 'audience': 'everyone'}, format='json')
        self.assertEqual(reply.status_code, 400)


@LOCAL
class DatabaseTests(PanelCase, TransactionTestCase):
    """Uses the real login make_reader creates, since what it's refused is the whole point."""

    def setUp(self):
        super().setUp()
        Application.objects.create(user=self.ann, name='App', api_key='pb_hush')
        # Logins belong to the whole server, not the test database, so this mustn't be the real one.
        named = mock.patch('panel.management.commands.make_reader.ROLE', 'pingbeat_reader_test')
        named.start()
        self.addCleanup(named.stop)
        self.addCleanup(self.drop_reader)
        out = StringIO()
        call_command('make_reader', new_password=True, stdout=out)
        self.address = out.getvalue().split('PANEL_READER_DATABASE_URL=')[1].strip()
        self.settings_on = override_settings(PANEL_READER_DATABASE_URL=self.address)
        self.settings_on.enable()
        self.addCleanup(self.settings_on.disable)

    def drop_reader(self):
        with connection.cursor() as cursor:
            cursor.execute('DROP OWNED BY pingbeat_reader_test')
            cursor.execute('DROP ROLE pingbeat_reader_test')

    def refused(self, sql):
        with self.assertRaises(database.QueryProblem, msg=sql) as caught:
            database.run_query(sql)
        return str(caught.exception)

    def test_browsing_hides_secrets(self):
        client = self.inside()
        for table in client.get('/api/panel/tables/').data['tables']:
            reply = client.get(f'/api/panel/tables/{table["name"]}/?q=a')
            self.assertEqual(reply.status_code, 200, table['name'])
        people = client.get('/api/panel/tables/auth_user/?q=ann')
        self.assertEqual(len(people.data['rows']), 1)
        self.assertEqual(people.data['hidden'], ['password'])
        self.assertNotIn(self.ann.password.encode(), people.content)
        self.assertNotIn(b'hush', client.get('/api/panel/tables/monitoring_application/').content)
        self.assertEqual(client.get('/api/panel/tables/pg_shadow/').status_code, 404)

    def test_what_is_hidden(self):
        hidden = {(name, column) for name, model in database.tables().items() for column in database.columns(model)[1]}
        self.assertLessEqual({
            ('auth_user', 'password'), ('monitoring_application', 'api_key'), ('monitoring_monitor', 'headers'),
            ('monitoring_monitor', 'body'), ('monitoring_monitor', 'webhook_url'), ('panel_admin', 'code_salt'),
            ('panel_adminsession', 'token_hash'), ('token_blacklist_outstandingtoken', 'token'),
            ('token_blacklist_outstandingtoken', 'jti'), ('django_session', 'session_key'), ('django_session', 'session_data'),
        }, hidden)

    def test_queries_read(self):
        client = self.inside()
        reply = client.post('/api/panel/query/', {'sql': "select email, 1.5::numeric, now(), '{\"a\":1}'::jsonb, 'NaN'::float8 from auth_user where email like 'a%';"})
        self.assertEqual(reply.status_code, 200, reply.data)
        self.assertEqual(reply.data['rows'][0][0], 'ann@example.com')
        self.assertIn('select email', Activity.objects.filter(what='Ran a query').get().detail)
        self.assertTrue(database.run_query('select generate_series(1, 5000)')['more'])

    def test_queries_cant_reach_secrets(self):
        for sql in (
            'select password from auth_user', 'select * from auth_user', 'select u from auth_user u',
            'select api_key from monitoring_application', 'select rolpassword from pg_authid',
            "select set_config('role', 'postgres', true), query_to_xml('select password from auth_user', true, true, '')",
            "select pg_read_file('/etc/passwd')",
        ):
            self.refused(sql)

    def test_queries_cant_change_anything(self):
        for sql in (
            "delete from auth_user", "update auth_user set email = 'x'", 'drop table auth_user',
            'with gone as (delete from auth_user returning id) select * from gone',
            'select 1; delete from auth_user', 'commit; delete from auth_user', '', ';',
        ):
            self.refused(sql)
        self.assertEqual(User.objects.count(), 2)
        # Even with the login itself, and none of our own checks in the way.
        link = psycopg2.connect(self.address)
        self.addCleanup(link.close)
        link.autocommit = True
        with link.cursor() as cursor:
            cursor.execute('SET default_transaction_read_only = off')
            for sql in ('delete from auth_user', "update auth_user set email = 'x'", 'create table public.x (a int)', 'set role postgres'):
                with self.assertRaises(psycopg2.errors.InsufficientPrivilege, msg=sql):
                    cursor.execute(sql)

    def test_slow_queries_are_stopped(self):
        with mock.patch('panel.database.TIMEOUT', "SET LOCAL statement_timeout = '200ms'"):
            self.assertIn('longer than', self.refused('select pg_sleep(5)'))

    def test_row_security_doesnt_hide_rows(self):
        with connection.cursor() as cursor:
            cursor.execute('ALTER TABLE monitoring_application ENABLE ROW LEVEL SECURITY')
        self.addCleanup(self.row_security_off)
        self.assertEqual(database.run_query('select name from monitoring_application')['rows'], [])
        call_command('make_reader', stdout=StringIO())
        self.assertEqual(database.run_query('select name from monitoring_application')['rows'], [['App']])

    def row_security_off(self):
        with connection.cursor() as cursor:
            cursor.execute('ALTER TABLE monitoring_application DISABLE ROW LEVEL SECURITY')

    def test_not_set_up(self):
        with override_settings(PANEL_READER_DATABASE_URL=''):
            self.assertIn('make_reader', self.refused('select 1'))
