from django.contrib.auth.models import User
from django.db import models


class ConfirmedEmail(models.Model):
    """Somebody has shown that this user's address is theirs. Without one, they can't sign in."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='confirmed_email')
    at = models.DateTimeField(auto_now_add=True)
