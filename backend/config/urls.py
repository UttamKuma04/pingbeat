from django.conf import settings
from django.contrib import admin
from django.urls import path, include
from django.contrib.sitemaps.views import sitemap
from django.http import HttpResponse, JsonResponse
from django.views.decorators.http import require_GET
from django.db import connection
from django.core.cache import cache

from monitoring.sitemaps import sitemaps
from panel.views import unsubscribe


@require_GET
def healthz(request):
    """Unauthenticated liveness/readiness probe.

    Used by the AWS deployment verification and by the CloudWatch alarm on the
    application host. It reports Postgres and Redis separately so a failing
    check says which dependency broke, and returns 503 if either is down so a
    monitor can alert on the status code alone.
    """
    checks = {}

    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        checks['database'] = 'ok'
    except Exception as exc:
        checks['database'] = f'error: {exc.__class__.__name__}'

    try:
        cache.set('healthz', '1', timeout=10)
        checks['redis'] = 'ok' if cache.get('healthz') == '1' else 'error: readback failed'
    except Exception as exc:
        checks['redis'] = f'error: {exc.__class__.__name__}'

    healthy = all(v == 'ok' for v in checks.values())
    return JsonResponse(
        {'status': 'ok' if healthy else 'degraded', 'checks': checks},
        status=200 if healthy else 503,
    )

@require_GET
def robots_txt(request):
    """
    Generate dynamic robots.txt containing crawl rules and pointing
    to the canonical dynamic sitemap on the primary domain.
    """
    lines = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /dashboard",
        "Disallow: /monitors/",
        "Disallow: /analytics",
        "Disallow: /apm",
        "Disallow: /incidents",
        "Disallow: /logs",
        "Disallow: /settings",
        "Disallow: /status-pages",
        "Disallow: /login",
        "Disallow: /register",
        "Disallow: /forgot-password",
        "",
        "Sitemap: https://pingbeat.in/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain")

urlpatterns = [
    path('healthz', healthz, name='healthz'),
    path('api/', include('accounts.urls')),
    path('api/', include('monitoring.urls')),
    path('api/panel/', include('panel.urls')),
    path('api/unsubscribe/<str:token>/', unsubscribe, name='unsubscribe'),
    path('sitemap.xml', sitemap, {'sitemaps': sitemaps}, name='django.contrib.sitemaps.views.sitemap'),
    path('robots.txt', robots_txt, name='robots_txt'),
]

if settings.DJANGO_ADMIN:
    urlpatterns.append(path('admin/', admin.site.urls))
