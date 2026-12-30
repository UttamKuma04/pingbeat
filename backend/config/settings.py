import os
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.environ.get('SECRET_KEY', 'django-insecure-pingbeat-dev-key-change-in-production')

DEBUG = os.environ.get('DEBUG', 'False').lower() in ('true', '1', 'yes')

ALLOWED_HOSTS = [host.strip() for host in os.getenv("ALLOWED_HOSTS", "").split(",") if host.strip()]

CSRF_TRUSTED_ORIGINS = os.getenv(
    "CSRF_TRUSTED_ORIGINS", ""
).split(",")
CSRF_TRUSTED_ORIGINS = [origin.strip() for origin in CSRF_TRUSTED_ORIGINS if origin.strip()]

CORS_ALLOWED_ORIGINS = os.getenv(
    "CORS_ALLOWED_ORIGINS", ""
).split(",")
CORS_ALLOWED_ORIGINS = [origin.strip() for origin in CORS_ALLOWED_ORIGINS if origin.strip()]

CORS_ALLOW_ALL_ORIGINS = False



INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.sitemaps',
    # Third-party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_celery_beat',
    # Local apps
    'accounts',
    'monitoring',
    'panel',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'config.pingbeat_apm.PingBeatAPMMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'panel.activity.ActivityMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'


import dj_database_url


DATABASE_URL = os.environ.get('DATABASE_URL')
if DATABASE_URL:
    db_conn_max_age = int(os.environ.get('DB_CONN_MAX_AGE', '0' if DEBUG else '600'))
    DATABASES = {
        'default': dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=db_conn_max_age,
            ssl_require=os.environ.get('DB_SSL_REQUIRE', 'True').lower() in ('true', '1', 'yes')
        )
    }
    DATABASES['default']['CONN_HEALTH_CHECKS'] = True
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('DB_NAME', 'pingbeat'),
            'USER': os.environ.get('DB_USER', 'postgres'),
            'PASSWORD': os.environ.get('DB_PASSWORD', 'postgres'),
            'HOST': os.environ.get('DB_HOST', 'localhost'),
            'PORT': os.environ.get('DB_PORT', '5432'),
        }
    }
    DATABASES['default']['CONN_HEALTH_CHECKS'] = True

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]


REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    # Only the auth endpoints (register/login/google-login) opt into the
    # 'auth' scope via AuthRateThrottle; everything else is intentionally
    # left unthrottled so public status pages/badges aren't put at risk of
    # a blanket per-IP cap that could break legitimate shared/embedded use.
    'DEFAULT_THROTTLE_RATES': {
        # Visitors reach us through the website's host, so many of them share an
        # address. accounts/robots.py and the limit on wrong passwords do the rest.
        'auth': '30/min',
        'code': '30/min',
    },
}

if not DEBUG:
    REST_FRAMEWORK['DEFAULT_RENDERER_CLASSES'] = (
        'rest_framework.renderers.JSONRenderer',
    )



SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
}

GOOGLE_CLIENT_ID = os.environ.get(
    'GOOGLE_CLIENT_ID',
    '1091250855625-00rf2erbba7u9acaeapknl82p890jst4.apps.googleusercontent.com'
)


# CORS configuration handled dynamically at the top of the file


CELERY_BROKER_URL = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')
CELERY_RESULT_BACKEND = None
CELERY_TASK_IGNORE_RESULT = True

# Default prefetch multiplier is 4x concurrency, so a worker restart after
# downtime can pull a large batch of backlogged messages into memory all at
# once. 1x means it only holds as many unacked messages as it has threads,
# so recovering from a backlog is gradual instead of a single load spike.
CELERY_WORKER_PREFETCH_MULTIPLIER = 1

# Django cache backend – uses the same Redis instance, DB 1 to avoid key collisions
_redis_url = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': _redis_url,
        'OPTIONS': {
            'db': 1,
        },
        'KEY_PREFIX': 'pingbeat',
        'TIMEOUT': 300,  # default 5 minutes; individual cache.set() calls override this
    }
}
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_BROKER_CONNECTION_RETRY = True
CELERY_BROKER_CONNECTION_MAX_RETRIES = None

# Explicitly opt out (silences the Celery 5.1 CPendingDeprecationWarning).
# When True, any task executing at the moment the broker connection drops is
# force-terminated instead of finishing normally. Render's Redis proxy closes
# idle connections periodically (see CELERY_BROKER_TRANSPORT_OPTIONS below),
# so with True, check_monitors could be killed mid-run, its Redis task-lock
# would never be released in `finally`, and monitor checks would silently
# stall for up to TASK_LOCK_TTL_SECONDS until the lock expired. Our tasks are
# short and safe to occasionally duplicate, so we let them finish instead.
CELERY_WORKER_CANCEL_LONG_RUNNING_TASKS_ON_CONNECTION_LOSS = False


import socket as _socket

_KEEPALIVE_OPTIONS = {}
try:
    # Linux only – set aggressive keepalive timers
    _KEEPALIVE_OPTIONS[_socket.TCP_KEEPIDLE] = 60   # start probes after 60 s idle
    _KEEPALIVE_OPTIONS[_socket.TCP_KEEPINTVL] = 10  # re-probe every 10 s
    _KEEPALIVE_OPTIONS[_socket.TCP_KEEPCNT] = 5     # drop after 5 missed probes
except AttributeError:
    pass  # Windows / macOS – keepalive enabled at OS level via TCP_NODELAY

CELERY_BROKER_TRANSPORT_OPTIONS = {
    'health_check_interval': 25,
    'visibility_timeout': 3600,
    'socket_timeout': 5,
    'socket_connect_timeout': 5,
    'retry_on_timeout': True,
    'socket_keepalive': True,
    'socket_keepalive_options': _KEEPALIVE_OPTIONS,
}
CELERY_RESULT_BACKEND_TRANSPORT_OPTIONS = {
    'health_check_interval': 25,
    'socket_timeout': 5,
    'socket_connect_timeout': 5,
    'retry_on_timeout': True,
    'socket_keepalive': True,
    'socket_keepalive_options': _KEEPALIVE_OPTIONS,
}

CELERY_REDIS_SOCKET_TIMEOUT = 5
CELERY_REDIS_SOCKET_CONNECT_TIMEOUT = 5
CELERY_REDIS_SOCKET_KEEPALIVE = True
CELERY_REDIS_SOCKET_KEEPALIVE_OPTIONS = _KEEPALIVE_OPTIONS

# Also patch the Django cache connection pool with the same keepalive options
CACHES['default']['OPTIONS'].update({
    'socket_keepalive': True,
    'socket_keepalive_options': _KEEPALIVE_OPTIONS,
    'health_check_interval': 25,
    'socket_timeout': 5,
    'socket_connect_timeout': 5,
    'retry_on_timeout': True,
})

if CELERY_BROKER_URL.startswith('rediss://'):
    import ssl
    CELERY_BROKER_USE_SSL = {
        'ssl_cert_reqs': ssl.CERT_NONE
    }
    CELERY_REDIS_BACKEND_USE_SSL = {
        'ssl_cert_reqs': ssl.CERT_NONE
    }
    # Also configure the Django cache backend for TLS Redis
    CACHES['default']['OPTIONS']['ssl_cert_reqs'] = ssl.CERT_NONE


# Internationalization

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True


STATIC_URL = 'static/'

# collectstatic target. Required by the AWS deployment: the web container runs
# collectstatic into this directory, which is a shared volume that Caddy serves
# directly at /static/, so Django never handles a static request in production.
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Caddy terminates TLS and forwards over plain HTTP inside the Docker network.
# Without this, request.is_secure() is False behind the proxy, which makes
# Django build http:// absolute URLs (sitemap, admin redirects) and refuse to
# set cookies marked secure.
if os.environ.get('TRUST_PROXY_SSL_HEADER', 'False' if DEBUG else 'True').lower() in ('true', '1', 'yes'):
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend' if DEBUG
    else 'django.core.mail.backends.smtp.EmailBackend'
)
DEFAULT_FROM_EMAIL = os.environ.get('BREVO_SENDER_EMAIL', 'alerts@pingbeat.com')

BREVO_API_KEY = os.environ.get('BREVO_API_KEY')
BREVO_SENDER_EMAIL = os.environ.get('BREVO_SENDER_EMAIL')
BREVO_SENDER_NAME = os.environ.get('BREVO_SENDER_NAME', 'Pingbeat')

# The admin panel (backend/panel). Django's own admin only asks for a password
# and can change anything, so it stays off unless someone turns it on.
DJANGO_ADMIN = os.environ.get('DJANGO_ADMIN', str(DEBUG)).lower() in ('true', '1', 'yes')
# A login that can only read. `manage.py make_reader` prints this line.
PANEL_READER_DATABASE_URL = os.environ.get('PANEL_READER_DATABASE_URL', '')
# Campaign emails in any 24 hours. Keep it well under what the Brevo plan
# allows in a day: alerts about outages come out of the same allowance.
CAMPAIGN_DAILY_LIMIT = int(os.environ.get('CAMPAIGN_DAILY_LIMIT', '150'))
SITE_URL = os.environ.get('SITE_URL', 'https://www.pingbeat.in').rstrip('/')
PUBLIC_API_URL = os.environ.get('PUBLIC_API_URL', 'https://api.pingbeat.in/api').rstrip('/')


# PingBEAT self-APM SDK integration. The middleware is loaded but remains a no-op
# until an API key is provided through the environment.
PINGBEAT_APM_API_KEY = os.environ.get('PINGBEAT_APM_API_KEY', os.environ.get('PINGBEAT_API_KEY', ''))
PINGBEAT_APM_INGEST_URL = os.environ.get('PINGBEAT_APM_INGEST_URL', 'http://localhost:8000/api/apm/ingest/')
PINGBEAT_APM_FLUSH_INTERVAL_SECONDS = int(os.environ.get('PINGBEAT_APM_FLUSH_INTERVAL_SECONDS', '30'))
PINGBEAT_APM_MAX_BATCH_SIZE = int(os.environ.get('PINGBEAT_APM_MAX_BATCH_SIZE', '500'))
PINGBEAT_APM_TIMEOUT_SECONDS = int(os.environ.get('PINGBEAT_APM_TIMEOUT_SECONDS', '5'))
PINGBEAT_APM_SYNC_INGEST = os.environ.get(
    'PINGBEAT_APM_SYNC_INGEST',
    'True' if DEBUG else 'False'
).lower() in ('true', '1', 'yes')
PINGBEAT_APM_LOCAL_CAPTURE = os.environ.get(
    'PINGBEAT_APM_LOCAL_CAPTURE',
    'True' if DEBUG else 'False'
).lower() in ('true', '1', 'yes')
PINGBEAT_APM_EXCLUDED_PATHS = tuple(
    path.strip()
    for path in os.environ.get(
        'PINGBEAT_APM_EXCLUDED_PATHS',
        '/api/apm/ingest/,/api/panel/,/admin/,/static/',
    ).split(',')
    if path.strip()
)
APM_INGEST_RATE_LIMIT = int(os.environ.get('APM_INGEST_RATE_LIMIT', '60'))
APM_METRIC_RETENTION_DAYS = int(os.environ.get('APM_METRIC_RETENTION_DAYS', '7'))
APM_SUMMARY_RETENTION_DAYS = int(os.environ.get('APM_SUMMARY_RETENTION_DAYS', '90'))
INCIDENT_RETENTION_DAYS = int(os.environ.get('INCIDENT_RETENTION_DAYS', '180'))
APM_SLOW_ENDPOINT_THRESHOLD_MS = int(os.environ.get('APM_SLOW_ENDPOINT_THRESHOLD_MS', '2000'))
