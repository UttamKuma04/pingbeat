import socket
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import requests
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIClient

from config import letters
from . import outside, tasks
from .models import Monitor

INSIDE = [
    '127.0.0.1', '10.0.0.5', '172.18.0.2', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1',
    '224.0.0.1', '240.0.0.1', '255.255.255.255', '::', '::1', 'fe80::1', 'fec0::1', 'fc00::1', 'fd00:ec2::254', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:169.254.169.254', '::127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:0:7f00:1::1',
]
OUTSIDE = ['93.184.215.14', '1.1.1.1', '::ffff:1.1.1.1', '2606:4700:4700::1111']


class Site(BaseHTTPRequestHandler):
    """A small web server that plays the public internet."""

    def do_GET(self):
        self.server.seen.append(self.headers['Host'])
        if self.path.startswith('/to?'):
            self.send_response(302)
            self.send_header('Location', self.path[4:])
            self.end_headers()
        else:
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'all good')

    do_POST = do_GET

    def log_message(self, *args):
        pass


class Internet:
    """Names answer from `names`; connections to public addresses land on Site."""

    def start(self, names):
        self.site = HTTPServer(('127.0.0.1', 0), Site)
        self.site.seen = []
        threading.Thread(target=self.site.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(self.site.server_close)
        self.addCleanup(self.site.shutdown)
        self.dialled = []

        real = socket.getaddrinfo

        def look_up(host, port, *args, **kwargs):
            answer = names.get(host)
            if callable(answer):
                answer = answer()
            if answer is None:
                return real(host, port, socket.AF_INET, socket.SOCK_STREAM, 0, socket.AI_NUMERICHOST)
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, '', (ip, port)) for ip in answer]

        def dial(address, timeout, **options):
            self.dialled.append(address[0])
            return socket.create_connection(self.site.server_address, 5)

        for target, stand_in in [
            ('monitoring.outside.socket.getaddrinfo', look_up),
            ('monitoring.outside.plain.create_connection', dial),
        ]:
            patch = mock.patch(target, stand_in)
            patch.start()
            self.addCleanup(patch.stop)


class AddressTests(SimpleTestCase):
    def test_only_public_addresses_count(self):
        for address in INSIDE:
            with self.subTest(address):
                self.assertFalse(outside.is_public(address))
        for address in OUTSIDE:
            with self.subTest(address):
                self.assertTrue(outside.is_public(address))

    def test_first_look_at_an_address(self):
        for url in ['http://localhost:8000/', 'http://redis:6379', 'http://web.local/', 'http://db.internal./',
                    'http://127.0.0.1', 'http://[::1]/', 'http://user@10.0.0.1/', 'http://169.254.169.254/latest/']:
            with self.subTest(url):
                self.assertTrue(outside.looks_internal(url))
        for url in ['https://www.pingbeat.in/', 'http://1.1.1.1:8080/', 'https://internal.example.com/', 'https://local.co']:
            with self.subTest(url):
                self.assertFalse(outside.looks_internal(url))


class RequestTests(Internet, SimpleTestCase):
    def test_public_address_works(self):
        self.start({'shop.example.com': ['93.184.215.14']})
        response = outside.request('GET', 'http://shop.example.com/', timeout=5)
        self.assertEqual((response.status_code, response.text), (200, 'all good'))
        self.assertEqual(self.dialled, ['93.184.215.14'])
        self.assertEqual(self.site.seen, ['shop.example.com'])

    def test_internal_addresses_are_never_dialled(self):
        self.start({'sneaky.example.com': ['127.0.0.1'], 'redis': ['172.18.0.3'], 'cloud.example.com': ['169.254.169.254']})
        for url in ['http://sneaky.example.com/', 'https://sneaky.example.com/', 'http://redis:6379/', 'http://cloud.example.com/',
                    'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://127.1/']:
            with self.subTest(url), self.assertRaises(outside.NotPublic):
                outside.request('GET', url, timeout=5)
        self.assertEqual(self.dialled, [])

    def test_redirect_inside_is_refused(self):
        self.start({'shop.example.com': ['93.184.215.14']})
        for target in ['http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data/']:
            with self.subTest(target), self.assertRaises(outside.NotPublic):
                outside.request('GET', f'http://shop.example.com/to?{target}', timeout=5)
        self.assertEqual(set(self.dialled), {'93.184.215.14'})
        with self.assertRaises(requests.RequestException):
            outside.request('GET', 'http://shop.example.com/to?file:///etc/passwd', timeout=5)

    def test_redirect_to_a_public_address_works(self):
        self.start({'shop.example.com': ['93.184.215.14'], 'www.example.com': ['1.1.1.1']})
        response = outside.request('GET', 'http://shop.example.com/to?http://www.example.com/', timeout=5)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.dialled, ['93.184.215.14', '1.1.1.1'])

    def test_name_that_changes_its_answer(self):
        answers = iter([['93.184.215.14'], ['127.0.0.1'], ['127.0.0.1']])
        self.start({'flip.example.com': lambda: next(answers)})
        outside.request('GET', 'http://flip.example.com/', timeout=5)
        self.assertEqual(self.dialled, ['93.184.215.14'])
        with self.assertRaises(outside.NotPublic):
            outside.request('GET', 'http://flip.example.com/', timeout=5)
        self.assertEqual(self.dialled, ['93.184.215.14'])

    def test_mixed_answers_use_the_public_one(self):
        self.start({'mixed.example.com': ['10.0.0.1', '93.184.215.14']})
        outside.request('GET', 'http://mixed.example.com/', timeout=5)
        self.assertEqual(self.dialled, ['93.184.215.14'])

    def test_proxy_in_the_environment_is_ignored(self):
        self.start({'shop.example.com': ['93.184.215.14']})
        with mock.patch.dict('os.environ', {'HTTP_PROXY': 'http://127.0.0.1:9', 'http_proxy': 'http://127.0.0.1:9'}):
            outside.request('GET', 'http://shop.example.com/', timeout=5)
        self.assertEqual(self.dialled, ['93.184.215.14'])

    def test_every_failure_is_a_request_exception(self):
        self.start({'shop.example.com': ['93.184.215.14']})
        for url, headers in [('http://a..b.com/', {}), (f'http://{"a" * 70}.com/', {}), ('http://shop.example.com/', {'X-Name': 'नमस्ते'})]:
            with self.subTest(url), self.assertRaises(requests.RequestException):
                outside.request('GET', url, headers=headers, timeout=5)

    def test_usual_failures_keep_their_usual_words(self):
        self.start({'shop.example.com': ['93.184.215.14']})
        for error, words in [
            (socket.gaierror(socket.EAI_NONAME, 'Name or service not known'), 'couldn’t be found'),
            (ConnectionRefusedError('Connection refused'), 'refused'),
            (TimeoutError('timed out'), 'in time'),
        ]:
            with self.subTest(words), mock.patch('monitoring.outside.connect', side_effect=error):
                with self.assertRaises(requests.RequestException) as caught:
                    outside.request('GET', 'http://shop.example.com/', timeout=5)
                self.assertIn(words, letters.reason(str(caught.exception)))


class MonitorTests(Internet, TestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user('mo', 'mo@example.com', 'a-long-Passw0rd')

    def monitor(self, **more):
        return Monitor.objects.create(**{'user': self.user, 'name': 'Shop', 'url': 'http://shop.example.com/', 'email_alerts': False, **more})

    def test_check_records_internal_as_down_and_carries_on(self):
        self.start({'shop.example.com': ['93.184.215.14'], 'sneaky.example.com': ['172.18.0.3']})
        sneaky = self.monitor(url='https://sneaky.example.com/')
        broken = self.monitor(headers={'X-Name': 'नमस्ते'})
        good = self.monitor()
        tasks.check_monitors.apply(throw=True)
        self.assertTrue(good.logs.get().is_up)
        self.assertFalse(broken.logs.get().is_up)
        log = sneaky.logs.get()
        self.assertFalse(log.is_up)
        self.assertEqual(log.error_message, 'Not a public address: sneaky.example.com')
        self.assertIn('private network', letters.reason(log.error_message))
        self.assertEqual(self.dialled, ['93.184.215.14'])

    def test_certificate_check_stays_outside(self):
        self.start({'sneaky.example.com': ['127.0.0.1']})
        self.assertEqual(tasks.check_ssl_expiry('https://sneaky.example.com/'), (None, None))
        self.assertEqual(self.dialled, [])

    def test_webhooks_stay_outside(self):
        self.start({'hooks.example.com': ['1.1.1.1'], 'sneaky.example.com': ['172.18.0.3']})
        for channel in ['discord', 'slack', 'webhook']:
            for host in ['sneaky', 'hooks']:
                self.dialled.clear()
                monitor = self.monitor(notification_channel=channel, webhook_url=f'http://{host}.example.com/in')
                tasks.send_monitor_alert(monitor.id, True, False, 'gone')
                self.assertEqual(self.dialled, ['1.1.1.1'] if host == 'hooks' else [], (channel, host))

    def test_form_refuses_internal_addresses(self):
        client = APIClient()
        client.force_authenticate(self.user)
        good = {'name': 'Shop', 'url': 'https://shop.example.com/'}
        for field in ['url', 'webhook_url']:
            for address in ['http://localhost:8000/', 'http://127.0.0.1/', 'http://169.254.169.254/latest/', 'http://db.internal/',
                            'ftp://shop.example.com/']:
                with self.subTest(field=field, address=address):
                    response = client.post('/api/monitors/', {**good, field: address}, format='json')
                    self.assertEqual(response.status_code, 400)
                    self.assertIn(field, response.data)
        for more in [{}, {'webhook_url': None}, {'webhook_url': ''}, {'webhook_url': 'https://hooks.example.com/x'}]:
            with self.subTest(more):
                self.assertEqual(client.post('/api/monitors/', {**good, **more}, format='json').status_code, 201)
