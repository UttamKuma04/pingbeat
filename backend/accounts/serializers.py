from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db.models import Q
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenObtainSerializer, TokenRefreshSerializer

from . import codes
from .models import ConfirmedEmail
from .names import LONGEST, first_name, is_name


def find(email):
    return User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).first()


def can_be_claimed(user):
    """Made with a password, but nobody ever showed the address was theirs.

    Whoever does so now is the owner, so they can have the account.
    """
    return user.is_active and not ConfirmedEmail.objects.filter(user=user).exists()


class FirstNameField(serializers.CharField):
    def __init__(self, **kwargs):
        super().__init__(max_length=LONGEST, allow_blank=True, required=False, **kwargs)

    def run_validation(self, *args, **kwargs):
        name = super().run_validation(*args, **kwargs)
        if isinstance(name, str) and not is_name(name):
            raise serializers.ValidationError('Use only letters in your first name.')
        return name


class RegisterSerializer(serializers.Serializer):
    """Checks a sign-up. The account is only made once the address is confirmed."""
    email = serializers.EmailField()
    first_name = FirstNameField()
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)
    password2 = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)

    def validate_email(self, value):
        email = value.strip().lower()
        username_max_length = User._meta.get_field('username').max_length

        if len(email) > username_max_length:
            raise serializers.ValidationError(
                f'Email must be {username_max_length} characters or fewer.'
            )

        user = find(email)
        if user and not can_be_claimed(user):
            raise serializers.ValidationError('An account with this email already exists.')

        return email

    def validate(self, data):
        if data['password'] != data['password2']:
            raise serializers.ValidationError({'password': 'Passwords do not match.'})
        try:
            validate_password(data['password'], User(username=data['email'], email=data['email'], first_name=data.get('first_name', '')))
        except ValidationError as error:
            raise serializers.ValidationError({'password': error.messages}) from error
        return data


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Login with email while Django continues using username internally."""
    email = serializers.EmailField(write_only=True)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields.pop(self.username_field, None)

    def validate(self, attrs):
        email = attrs['email'].strip().lower()
        user = find(email)
        username = user.get_username() if user else email
        # Only checks the password. The tokens wait until we know the address is theirs.
        TokenObtainSerializer.validate(self, {self.username_field: username, 'password': attrs['password']})
        if not ConfirmedEmail.objects.filter(user=self.user).exists():
            return codes.send(self.user.email, first_name(self.user), user=self.user.pk)
        self.context['request']._request.signed_in_as = self.user  # for panel.activity
        refresh = self.get_token(self.user)
        return {'refresh': str(refresh), 'access': str(refresh.access_token)}


class ConfirmedTokenRefreshSerializer(TokenRefreshSerializer):
    """Ends the sessions of accounts that never confirmed their address."""
    def validate(self, attrs):
        user_id = self.token_class(attrs['refresh']).get('user_id')
        if not ConfirmedEmail.objects.filter(user_id=user_id).exists():
            raise InvalidToken('Sign in again.')
        return super().validate(attrs)


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user profile data."""
    # Only decides whether to show a link. The panel checks for itself.
    is_admin = serializers.SerializerMethodField()
    first_name = FirstNameField()

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'date_joined', 'is_admin')
        read_only_fields = ('username', 'email', 'date_joined')

    def get_is_admin(self, user):
        return hasattr(user, 'panel_admin')
