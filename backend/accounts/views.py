import logging
import requests
from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from panel.models import AdminSession

from . import codes, robots
from .limits import Refused, count, forget, so_far
from .models import ConfirmedEmail
from .names import first_name, is_name
from .serializers import (
    ConfirmedTokenRefreshSerializer, EmailTokenObtainPairSerializer, FirstNameField, RegisterSerializer, UserSerializer,
    can_be_claimed, find,
)
from .tasks import send_registration_confirmation_email

logger = logging.getLogger(__name__)

WRONG_PASSWORDS = 10
WRONG_FOR = 15 * 60


class AuthRateThrottle(AnonRateThrottle):
    """Per-IP throttle for unauthenticated auth endpoints (register/login/google-login)."""
    scope = 'auth'


class CodeRateThrottle(AnonRateThrottle):
    scope = 'code'


class EmailTokenObtainPairView(TokenObtainPairView):
    """Signs in with an email and password.

    Answers with tokens, or with `waiting` if a code has gone to their address first.
    """
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [AuthRateThrottle]

    def post(self, request, *args, **kwargs):
        robots.check(request)
        # Counted for each address whether or not it has an account, so this doesn't give away which do.
        email = str(request.data.get('email') or '').strip().lower()
        if so_far('wrong-password', email) >= WRONG_PASSWORDS:
            raise Refused(
                'Too many wrong passwords. Try again in 15 minutes, or choose a new password.',
                status.HTTP_429_TOO_MANY_REQUESTS,
            )
        try:
            response = super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            count('wrong-password', email, WRONG_FOR)
            raise
        forget('wrong-password', email)
        return response


class ConfirmedTokenRefreshView(TokenRefreshView):
    serializer_class = ConfirmedTokenRefreshSerializer


def _signed_in(request, user, did=None, status_code=status.HTTP_200_OK):
    request._request.signed_in_as = user  # these two are for panel.activity
    request._request.did = did
    refresh = RefreshToken.for_user(user)
    return Response({
        'user': UserSerializer(user).data,
        'tokens': {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }
    }, status=status_code)


def _shut_out(user):
    """Ends every session of an account, the admin panel's included."""
    AdminSession.objects.filter(admin__user=user).delete()
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


@api_view(['GET'])
@permission_classes([AllowAny])
def robot_check(request):
    return Response(robots.puzzle(), headers={'Cache-Control': 'no-store'})


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def register(request):
    """Checks a sign-up and emails a code. `confirm_email` makes the account."""
    # A box on the form that people can't see. Bots fill it in, or skip the form
    # and don't send it at all.
    if request.data.get('website') != '':
        logger.info('Sign-up refused: the hidden box was %s', 'filled in' if request.data.get('website') else 'missing')
        raise Refused('That didn’t go through. Reload the page and try again, or use your Google account.')
    robots.check(request)
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    wanted = serializer.validated_data
    name = wanted.get('first_name', '')
    return Response(
        codes.send(wanted['email'], (name.split() or [''])[0], first_name=name, password=make_password(wanted['password'])),
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([CodeRateThrottle])
def confirm_email(request):
    """Takes the code. Finishes a sign-up, or a first sign-in to an older account."""
    waiting = codes.check(request.data.get('waiting'), request.data.get('code'))

    if 'user' in waiting:
        user = User.objects.filter(pk=waiting['user'], is_active=True).first()
        if not user:
            raise Refused('That account is no longer there.')
        ConfirmedEmail.objects.get_or_create(user=user)
        return _signed_in(request, user, 'Confirmed their email and signed in')

    email = waiting['email']
    try:
        with transaction.atomic():
            user = find(email)
            if user and not can_be_claimed(user):
                raise Refused('An account with this email already exists.')
            if user:
                _shut_out(user)
            else:
                user = User(username=email, email=email)
            user.password = waiting['password']
            user.first_name = waiting['first_name']
            user.save()
            ConfirmedEmail.objects.create(user=user)
    except IntegrityError as error:  # two sign-ups finished at the same moment
        raise Refused('An account with this email already exists.') from error
    return _signed_in(request, user, 'Made an account', status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def forgot_password(request):
    """Emails a code for choosing a new password, if there's an account.

    The answer is the same either way.
    """
    robots.check(request)
    email = serializers.EmailField().run_validation(request.data.get('email')).strip().lower()
    user = find(email)
    known = bool(user and user.is_active)
    return Response(
        codes.send(email, first_name(user) if known else '', 'reset', deliver=known, user=user.pk if known else None),
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([CodeRateThrottle])
def reset_password(request):
    """Takes the code and a new password, and signs them in. Everyone else is signed out."""
    waiting, password = request.data.get('waiting'), request.data.get('password')
    if not isinstance(password, str) or len(password) > 128:
        raise Refused('Choose a password of up to 128 characters.')
    # Before the code, which only works once.
    email = codes.look_up(waiting, 'reset')['email']
    try:
        validate_password(password, User(username=email, email=email))
    except ValidationError as error:
        raise Refused(' '.join(error.messages)) from error

    user = User.objects.filter(pk=codes.check(waiting, request.data.get('code'), 'reset')['user'], is_active=True).first()
    if not user:
        raise Refused('That account is no longer there.')
    with transaction.atomic():
        user.set_password(password)
        user.save(update_fields=['password'])
        # The code went to their address, so that's confirmed as well.
        ConfirmedEmail.objects.get_or_create(user=user)
        _shut_out(user)
    forget('wrong-password', email)
    return _signed_in(request, user, 'Chose a new password')


def _ask_google(credential):
    """Returns the email address and what else Google says, or refuses."""
    if not credential or not isinstance(credential, str):
        raise Refused('Google credential is required.')

    try:
        google_response = requests.get(
            'https://oauth2.googleapis.com/tokeninfo',
            params={'id_token': credential},
            timeout=5,
        )
    except requests.RequestException as error:
        raise Refused('Unable to verify Google credential. Please try again.', status.HTTP_503_SERVICE_UNAVAILABLE) from error

    if google_response.status_code != 200:
        raise Refused('Google’s confirmation has run out. Press the Google button again.')

    payload = google_response.json()
    if payload.get('aud') != settings.GOOGLE_CLIENT_ID:
        raise Refused('Google credential is not for this application.')

    if str(payload.get('email_verified')).lower() != 'true':
        raise Refused('Google email is not verified.')

    email = (payload.get('email') or '').strip().lower()
    try:
        validate_email(email)
    except ValidationError as error:
        raise Refused('Google account did not return a valid email.') from error

    username_max_length = User._meta.get_field('username').max_length
    if len(email) > username_max_length:
        raise Refused(f'Email must be {username_max_length} characters or fewer.')
    return email, payload


def _google_name(payload):
    name = str(payload.get('given_name') or '').strip()
    return name if is_name(name) else ''


def _enter_with_google(request, user, email, payload):
    if not user.is_active:
        raise Refused('This account has been closed.', status.HTTP_403_FORBIDDEN)
    if can_be_claimed(user):
        # Somebody made this with a password and never showed the address was
        # theirs. Google says who the owner is, so whoever it was is locked out.
        _shut_out(user)
        user.set_unusable_password()
        ConfirmedEmail.objects.get_or_create(user=user)
    user.email = email
    # Google knows their name, so there's no need to ask. One they've set themselves stays.
    user.first_name = user.first_name or _google_name(payload)
    user.save(update_fields=['email', 'first_name', 'password'])
    return _signed_in(request, user, 'Signed in with Google')


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def google_login(request):
    """Signs in to an account that exists. It never makes one; that's `google_signup`."""
    email, payload = _ask_google(request.data.get('credential'))
    user = find(email)
    if not user:
        return Response({
            'detail': f'There’s no PingBEAT account for {email} yet.',
            'no_account': True, 'email': email, 'first_name': _google_name(payload),
        }, status=status.HTTP_404_NOT_FOUND)
    return _enter_with_google(request, user, email, payload)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def google_signup(request):
    """Makes an account for a Google address, once they've said that's what they want."""
    robots.check(request)
    if request.data.get('agree') is not True:
        raise Refused('Tick the box to say you want an account.')
    name = FirstNameField().run_validation(request.data.get('first_name', ''))
    email, payload = _ask_google(request.data.get('credential'))
    user = find(email)
    if user:
        return _enter_with_google(request, user, email, payload)

    try:
        with transaction.atomic():
            user = User.objects.create_user(username=email, email=email, first_name=name)
            ConfirmedEmail.objects.create(user=user)
    except IntegrityError as error:  # pressed twice
        raise Refused('That account was just made. Sign in with Google.') from error
    try:
        send_registration_confirmation_email.delay(user.id)
    except Exception:
        logger.exception('Registration confirmation email could not be queued for %s', user.email)
    return _signed_in(request, user, 'Made an account with Google', status.HTTP_201_CREATED)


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
