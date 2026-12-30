import logging
import requests
from django.conf import settings
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .names import is_name
from .serializers import EmailTokenObtainPairSerializer, RegisterSerializer, UserSerializer
from .tasks import send_registration_confirmation_email

logger = logging.getLogger(__name__)


class AuthRateThrottle(AnonRateThrottle):
    """Per-IP throttle for unauthenticated auth endpoints (register/login/google-login)."""
    scope = 'auth'


class EmailTokenObtainPairView(TokenObtainPairView):
    """JWT login endpoint that accepts an email field."""
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [AuthRateThrottle]


def _auth_payload_for_user(request, user):
    request._request.signed_in_as = user  # for panel.activity
    refresh = RefreshToken.for_user(user)
    return {
        'user': UserSerializer(user).data,
        'tokens': {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }
    }


def _queue_registration_confirmation_email(user):
    """Queue confirmation email delivery through Redis/Celery."""
    try:
        send_registration_confirmation_email.delay(user.id)
    except Exception:
        logger.exception("Registration confirmation email could not be queued for %s", user.email)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def register(request):
    """Register a new user and return JWT tokens.

    No welcome email here: nothing shows the address is theirs, and bots sign
    up with strangers' addresses. Emailing those gets our other emails, alerts
    included, marked as spam. Google sign-ups do get one.
    """
    # A box on the form that people can't see. Bots fill it in, or skip the form
    # and don't send it at all.
    if request.data.get('website') != '':
        logger.info('Sign-up refused: the hidden box was %s', 'filled in' if request.data.get('website') else 'missing')
        return Response(
            {'detail': 'That didn’t go through. Reload the page and try again, or use your Google account.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        return Response(_auth_payload_for_user(request, user), status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def google_login(request):
    """Validate a Google ID token and return JWT tokens."""
    credential = request.data.get('credential')

    if not credential:
        return Response({'detail': 'Google credential is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        google_response = requests.get(
            'https://oauth2.googleapis.com/tokeninfo',
            params={'id_token': credential},
            timeout=5,
        )
    except requests.RequestException:
        return Response(
            {'detail': 'Unable to verify Google credential. Please try again.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if google_response.status_code != 200:
        return Response({'detail': 'Invalid Google credential.'}, status=status.HTTP_400_BAD_REQUEST)

    payload = google_response.json()
    if payload.get('aud') != settings.GOOGLE_CLIENT_ID:
        return Response({'detail': 'Google credential is not for this application.'}, status=status.HTTP_400_BAD_REQUEST)

    if str(payload.get('email_verified')).lower() != 'true':
        return Response({'detail': 'Google email is not verified.'}, status=status.HTTP_400_BAD_REQUEST)

    email = (payload.get('email') or '').strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return Response({'detail': 'Google account did not return a valid email.'}, status=status.HTTP_400_BAD_REQUEST)

    username_max_length = User._meta.get_field('username').max_length
    if len(email) > username_max_length:
        return Response(
            {'detail': f'Email must be {username_max_length} characters or fewer.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).first()
    created = False
    if user is None:
        user = User.objects.create_user(username=email, email=email)
        created = True
    elif user.email != email:
        user.email = email
        user.save(update_fields=['email'])

    # Google knows their name, so there's no need to ask. One they've set themselves stays.
    name = str(payload.get('given_name') or '').strip()
    if name and not user.first_name and is_name(name):
        user.first_name = name
        user.save(update_fields=['first_name'])

    if created:
        _queue_registration_confirmation_email(user)

    return Response(_auth_payload_for_user(request, user), status=status.HTTP_200_OK)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def me(request):
    """The signed-in user's profile. Only the first name can be changed."""
    if request.method == 'PATCH':
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    return Response(UserSerializer(request.user).data)
