from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core import signing
from django.core.paginator import Paginator
from django.db import OperationalError, transaction
from django.db.models import Count, F, OuterRef, Q, Subquery
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from monitoring.models import Application, Incident, Monitor, StatusPage

from . import campaigns, database, deleting, unused
from .access import IDLE, HasPanelSession, PanelAuthentication, start_session
from .activity import ip_of
from .codes import check_code
from .models import Activity, Admin, Campaign, Delivery

PER_PAGE = 25


def panel_view(*methods):
    """Every view here but the two at the bottom needs a panel session."""
    def wrap(view):
        view = permission_classes([HasPanelSession])(view)
        view = authentication_classes([PanelAuthentication])(view)
        return api_view(methods)(view)
    return wrap


def audit(request, what, detail=''):
    # Unlike activity.record, this may fail the request: what can't be written down isn't done.
    Activity.objects.create(user=request.user, what=what, detail=str(detail)[:5000], ip=ip_of(request), by_admin=True)


def wrong(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': message}, status=code)


def paged(request, rows, shape):
    page = Paginator(rows, PER_PAGE).get_page(request.query_params.get('page'))
    return {'rows': [shape(row) for row in page], 'count': page.paginator.count, 'page': page.number, 'pages': page.paginator.num_pages}


def activity_row(row):
    return {'id': row.pk, 'user': row.user_id, 'email': row.user.email, 'what': row.what, 'detail': row.detail, 'ip': row.ip, 'at': row.at}


# Getting in and out

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def unlock(request):
    """The one place a normal sign-in is accepted. To anyone who isn't an admin, there's nothing here."""
    admin = Admin.objects.select_related('user').filter(user=request.user).first()
    if not admin:
        return wrong('Not found.', status.HTTP_404_NOT_FOUND)
    if request.method == 'GET':
        return Response({'admin': True})
    problem = check_code(admin, request.data.get('code'))
    if problem:
        audit(request, 'Failed to unlock the panel', problem)
        return wrong(problem)
    audit(request, 'Unlocked the panel')
    return Response({'token': start_session(admin), 'idle_minutes': IDLE.seconds // 60})


@panel_view('POST')
def lock(request):
    request.auth.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


# People and what they do

@panel_view('GET')
def overview(request):
    now = timezone.now()
    week = now - timedelta(days=7)
    return Response({
        'users': User.objects.count(),
        'joined_this_week': User.objects.filter(date_joined__gte=week).count(),
        'seen_this_week': User.objects.filter(contact__last_seen_at__gte=week).count(),
        'monitors': Monitor.objects.filter(is_active=True).count(),
        'down_now': Incident.objects.filter(resolved_at__isnull=True, monitor__is_active=True).values('monitor').distinct().count(),
        'apps': Application.objects.count(),
        'newest': [
            {'id': user.pk, 'email': user.email, 'joined': user.date_joined}
            for user in User.objects.order_by('-date_joined')[:5]
        ],
        'latest': [activity_row(row) for row in Activity.objects.filter(by_admin=False).select_related('user')[:8]],
    })


@panel_view('GET')
def users(request):
    rows = User.objects.annotate(
        monitor_count=Count('monitors', distinct=True),
        app_count=Count('apm_applications', distinct=True),
        seen=F('contact__last_seen_at'),
    )
    search = request.query_params.get('q', '').strip()
    if search:
        rows = rows.filter(Q(email__icontains=search) | Q(username__icontains=search))
    order = {
        'joined': [F('date_joined').desc()],
        'seen': [F('seen').desc(nulls_last=True)],
        'monitors': [F('monitor_count').desc()],
    }.get(request.query_params.get('sort'), [F('date_joined').desc()])
    return Response(paged(request, rows.order_by(*order, '-pk'), lambda user: {
        'id': user.pk, 'email': user.email or user.username, 'joined': user.date_joined, 'seen': user.seen,
        'monitors': user.monitor_count, 'apps': user.app_count, 'active': user.is_active,
    }))


@panel_view('GET')
def user_detail(request, pk):
    user = get_object_or_404(User.objects.select_related('contact'), pk=pk)
    # Turning the page of someone's activity isn't looking them up again.
    if request.query_params.get('page', '1') == '1':
        audit(request, 'Looked at a user', user.email or user.username)
    contact = getattr(user, 'contact', None)
    down = set(Incident.objects.filter(monitor__user=user, resolved_at__isnull=True).values_list('monitor_id', flat=True))
    return Response({
        'id': user.pk,
        'email': user.email or user.username,
        'first_name': user.first_name,
        'joined': user.date_joined,
        'seen': contact and contact.last_seen_at,
        'active': user.is_active,
        'password': user.has_usable_password(),
        'unsubscribed': contact and contact.unsubscribed_at,
        'monitors': [
            {'id': m.pk, 'name': m.name, 'url': m.url, 'added': m.created_at, 'on': m.is_active, 'down': m.pk in down, 'every': m.interval_seconds}
            for m in user.monitors.order_by('-created_at')
        ],
        'apps': [{'id': a.pk, 'name': a.name, 'added': a.created_at} for a in user.apm_applications.all()],
        'status_pages': [
            {'id': p.pk, 'title': p.title, 'slug': p.slug, 'public': p.is_public}
            for p in StatusPage.objects.filter(user=user)
        ],
        'activity': paged(request, user.activity.filter(by_admin=False).select_related('user'), activity_row),
    })


@panel_view('GET', 'POST')
def unused_accounts(request):
    if request.method == 'GET':
        signed_up_from = Activity.objects.filter(user=OuterRef('pk'), what__startswith='Made an account').order_by('at').values('ip')[:1]
        rows = unused.unused().annotate(ip=Subquery(signed_up_from), seen=F('contact__last_seen_at')).order_by('-date_joined', '-pk')
        return Response({
            'count': rows.count(),
            'rows': [
                {'id': user.pk, 'email': user.email or user.username, 'first_name': user.first_name,
                 'joined': user.date_joined, 'seen': user.seen, 'ip': user.ip}
                for user in rows[:unused.AT_ONCE]
            ],
        })

    ids = request.data.get('ids')
    if not isinstance(ids, list) or not 0 < len(ids) <= unused.AT_ONCE or not all(type(pk) is int and 0 < pk < 2**31 for pk in ids):
        return wrong(f'Choose between 1 and {unused.AT_ONCE} accounts.')
    # There's no getting them back, so it takes a fresh code, like sending a campaign.
    problem = check_code(request.auth.admin, request.data.get('code'))
    if problem:
        audit(request, 'Failed to delete unused accounts', problem)
        return wrong(problem)
    with transaction.atomic():
        gone = unused.delete(ids)
        # Numbers, not addresses: someone who has been deleted shouldn't live on in the log.
        audit(request, 'Deleted unused accounts', f'{len(gone)}: numbers {", ".join(map(str, sorted(gone)))}')
    return Response({'deleted': len(gone), 'kept': len(set(ids)) - len(gone)})


@panel_view('GET')
def activity(request):
    rows = Activity.objects.filter(by_admin=request.query_params.get('by') == 'admin').select_related('user')
    search = request.query_params.get('q', '').strip()
    if search:
        rows = rows.filter(Q(user__email__icontains=search) | Q(what__icontains=search) | Q(detail__icontains=search))
    return Response(paged(request, rows, activity_row))


# Campaigns

class CampaignSerializer(serializers.ModelSerializer):
    subject = serializers.RegexField(r'\A[^\r\n]+\Z', max_length=150, error_messages={'invalid': 'Keep the subject on one line.'})
    body = serializers.CharField(max_length=20000)
    audience = serializers.ChoiceField(list(campaigns.AUDIENCES))
    counts = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = ('id', 'subject', 'body', 'audience', 'status', 'note', 'created_at', 'started_at', 'finished_at', 'counts')
        read_only_fields = ('status', 'note', 'started_at', 'finished_at')

    def get_counts(self, campaign):
        return campaigns.counts(campaign)


@panel_view('GET', 'POST')
def campaign_list(request):
    if request.method == 'POST':
        serializer = CampaignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save(created_by=request.user)
        audit(request, 'Wrote a campaign', campaign.subject)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response({
        'rows': CampaignSerializer(Campaign.objects.all()[:100], many=True).data,
        'audiences': [{'key': key, 'label': label, 'people': campaigns.people(key).count()} for key, label in campaigns.AUDIENCES.items()],
        'daily_limit': settings.CAMPAIGN_DAILY_LIMIT,
        'left_today': campaigns.left_today(),
    })


@panel_view('GET', 'PUT', 'DELETE')
def campaign_detail(request, pk):
    campaign = get_object_or_404(Campaign, pk=pk)
    if request.method == 'GET':
        failed = campaign.deliveries.filter(status=Delivery.FAILED).select_related('user')[:50]
        return Response({
            **CampaignSerializer(campaign).data,
            'failed': [{'email': row.user.email, 'error': row.error} for row in failed],
        })
    if campaign.status != Campaign.DRAFT:
        return wrong('This one has already gone out, so it can’t be changed.')
    if request.method == 'DELETE':
        audit(request, 'Deleted a draft campaign', campaign.subject)
        campaign.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    serializer = CampaignSerializer(campaign, data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@panel_view('POST')
def campaign_action(request, pk, action):
    campaign = get_object_or_404(Campaign, pk=pk)
    if action == 'test':
        try:
            campaigns.send_one(campaign, request.user)
        except Exception as error:
            return wrong(f'The test didn’t go out. {error}')
        audit(request, 'Sent a test email', campaign.subject)
        return Response({'to': request.user.email})

    if action == 'stop':
        if not campaigns.stop(pk):
            return wrong('It isn’t being sent.')
        audit(request, 'Stopped a campaign', campaign.subject)
        return Response(CampaignSerializer(Campaign.objects.get(pk=pk)).data)

    # Emailing people takes a fresh code, so an open panel on an unlocked laptop isn't enough.
    problem = check_code(request.auth.admin, request.data.get('code'))
    if problem:
        audit(request, 'Failed to send a campaign', f'{campaign.subject}: {problem}')
        return wrong(problem)
    if action == 'send':
        going_to = campaigns.start(pk)
        if going_to is None:
            return wrong('This one has already gone out.')
        if not going_to:
            return wrong('Nobody matches that choice of people.')
        audit(request, 'Sent a campaign', f'{campaign.subject}, to {going_to}')
    else:
        if not campaigns.carry_on(pk):
            return wrong('There’s nobody left to send it to.')
        audit(request, 'Carried on with a campaign', campaign.subject)
    return Response(CampaignSerializer(Campaign.objects.get(pk=pk)).data)


# The database

@panel_view('GET')
def table_list(request):
    return Response({'tables': database.list_tables(), 'queries': bool(settings.PANEL_READER_DATABASE_URL)})


@panel_view('GET')
def table_rows(request, table):
    model = database.tables().get(table)
    if not model:
        return wrong('There’s no such table.', status.HTTP_404_NOT_FOUND)
    search = request.query_params.get('q', '').strip()
    page = request.query_params.get('page', '')
    page = min(max(int(page), 1), 10_000) if page.isdecimal() and len(page) < 7 else 1
    audit(request, 'Looked at a table', f'{table}, page {page}' + (f', searching for “{search}”' if search else ''))
    try:
        return Response(database.browse(model, search, page))
    except OperationalError:
        return wrong('That took longer than 8 seconds, so it was stopped. Try a narrower search.')


@panel_view('POST')
def table_delete(request, table):
    """Without a code, says what would go. With one, deletes it."""
    model = database.tables().get(table)
    if not model:
        return wrong('There’s no such table.', status.HTTP_404_NOT_FOUND)
    ids = request.data.get('ids')
    if not isinstance(ids, list) or not 0 < len(ids) <= deleting.AT_ONCE or not all(type(pk) in (int, str) for pk in ids):
        return wrong(f'Choose between 1 and {deleting.AT_ONCE} rows.')
    try:
        going = deleting.look(model, ids)
        if 'code' not in request.data:
            return Response({'going': going})
        problem = check_code(request.auth.admin, request.data.get('code'))
        if problem:
            audit(request, 'Failed to delete rows', f'{table}: {problem}')
            return wrong(problem)
        with transaction.atomic():
            gone, counts = deleting.delete(model, ids)
            # Numbers, not what was in them: what's deleted shouldn't live on in the log.
            audit(
                request, 'Deleted a user' if model is User and len(gone) == 1 else 'Deleted rows',
                f'{table}, numbers {", ".join(map(str, gone))}. Went with everything of theirs: '
                + ', '.join(f'{count} {label}' for label, count in counts.items()),
            )
    except deleting.CantDelete as reason:
        return wrong(str(reason))
    return Response({'deleted': len(gone)})


@panel_view('POST')
def query(request):
    sql = request.data.get('sql')
    if not isinstance(sql, str) or len(sql) > 5000 or '\0' in sql:
        return wrong('Write a query of up to 5,000 characters.')
    audit(request, 'Ran a query', sql)
    try:
        return Response(database.run_query(sql))
    except database.QueryProblem as problem:
        return wrong(str(problem))


# Open to anyone holding the link from an email

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def unsubscribe(request, token):
    """Mail apps call this themselves for their own Unsubscribe button. A GET must do nothing, since scanners open links."""
    try:
        campaigns.set_unsubscribed(token, request.data.get('undo') is not True)
    except signing.BadSignature:
        return wrong('This link isn’t complete. Try opening it from the email again.')
    return Response({'ok': True})
