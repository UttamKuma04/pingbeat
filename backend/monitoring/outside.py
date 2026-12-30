"""Requests to addresses that people type in: monitors, webhooks and certificates.

They leave from our own server, which can also reach things the internet can't,
such as the cache, the other containers and the cloud's own settings page. So
everything here only ever connects to a public address.

The name is looked up once and we connect to exactly what was checked. Checking
first and letting the library look it up again would let a name answer with a
public address for the check and an internal one a moment later. Redirects go
through the same door.
"""
import ipaddress
import socket
from urllib.parse import urlsplit

import requests
from requests.adapters import HTTPAdapter
from urllib3.connection import HTTPConnection, HTTPSConnection
from urllib3.connectionpool import HTTPConnectionPool, HTTPSConnectionPool
from urllib3.exceptions import ConnectTimeoutError, HTTPError, NameResolutionError, NewConnectionError
from urllib3.util import connection as plain

_IPV6_INTERNET = ipaddress.ip_network('2000::/3')
_INSIDE_NAMES = ('localhost', 'local', 'internal', 'lan', 'home.arpa')


class NotPublic(requests.RequestException):
    """The address is inside a private network. letters.py and reason.js look for this wording."""

    def __init__(self, host):
        super().__init__(f'Not a public address: {host}')


class Inside(Exception):
    """NotPublic for inside urllib3, which would wrap anything that counts as an OSError."""


def is_public(address):
    ip = ipaddress.ip_address(address)
    ip = getattr(ip, 'ipv4_mapped', None) or ip
    if not ip.is_global or ip.is_multicast or ip.is_reserved:
        return False
    if ip.version == 6:
        # The two old tunnels carry an IPv4 address inside, which could be a private one.
        return ip in _IPV6_INTERNET and not ip.sixtofour and not ip.teredo
    return True


def looks_internal(url):
    """Whether an address is plainly not on the internet, without looking its name up."""
    host = (urlsplit(url).hostname or '').rstrip('.').lower()
    try:
        return not is_public(host)
    except ValueError:
        return '.' not in host or any(host.endswith('.' + name) for name in _INSIDE_NAMES)


def connect(host, port, timeout, **options):
    """A socket to a public address of `host`, or Inside if it has none."""
    try:
        found = socket.getaddrinfo(host.strip('[]'), port, plain.allowed_gai_family(), socket.SOCK_STREAM)
    except UnicodeError as error:  # a name that can't exist, like "a..b.com"
        raise socket.gaierror(socket.EAI_NONAME, 'Name or service not known') from error

    addresses = [address for address in dict.fromkeys(item[4][0] for item in found) if is_public(address)]
    if not addresses:
        raise Inside(host)
    for address in addresses:
        try:
            return plain.create_connection((address, port), timeout, **options)
        except OSError as error:
            problem = error
    raise problem


class _Guarded:
    """The connection step of urllib3, with connect() in place of its own lookup."""

    def _new_conn(self):
        try:
            return connect(
                self._dns_host, self.port, self.timeout,
                source_address=self.source_address, socket_options=self.socket_options,
            )
        except socket.gaierror as error:
            raise NameResolutionError(self.host, self, error) from error
        except TimeoutError as error:
            raise ConnectTimeoutError(
                self, f'Connection to {self.host} timed out. (connect timeout={self.timeout})',
            ) from error
        except OSError as error:
            raise NewConnectionError(self, f'Failed to establish a new connection: {error}') from error


class _GuardedHTTP(_Guarded, HTTPConnection):
    pass


class _GuardedHTTPS(_Guarded, HTTPSConnection):
    pass


class _HTTPPool(HTTPConnectionPool):
    ConnectionCls = _GuardedHTTP


class _HTTPSPool(HTTPSConnectionPool):
    ConnectionCls = _GuardedHTTPS


class _Adapter(HTTPAdapter):
    def init_poolmanager(self, *args, **kwargs):
        super().init_poolmanager(*args, **kwargs)
        self.poolmanager.pool_classes_by_scheme = {'http': _HTTPPool, 'https': _HTTPSPool}


def request(method, url, **kwargs):
    """requests.request(), for the internet only. Whatever goes wrong is a RequestException."""
    with requests.Session() as session:
        # A proxy from the environment would do the connecting for us, unchecked.
        session.trust_env = False
        session.mount('http://', _Adapter())
        session.mount('https://', _Adapter())
        try:
            return session.request(method, url, **kwargs)
        except Inside as error:
            raise NotPublic(error) from None
        except requests.RequestException:
            raise
        except (HTTPError, ValueError) as error:
            # A header or address the libraries choke on. One monitor's typo mustn't stop the others' checks.
            raise requests.RequestException(f'The request couldn’t be made: {error}') from error
