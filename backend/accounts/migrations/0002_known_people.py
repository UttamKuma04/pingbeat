from django.db import migrations
from django.db.models import Q


def confirm(apps, schema_editor):
    """Spares people we already know from being asked for a code.

    That's anyone who has used Google, has something set up, or runs the panel.
    What's left is password accounts with nothing in them, mostly made by bots.
    """
    User = apps.get_model('auth', 'User')
    ConfirmedEmail = apps.get_model('accounts', 'ConfirmedEmail')

    def owners(app, model):
        return apps.get_model(app, model).objects.values('user')

    known = User.objects.filter(
        Q(password__startswith='!') | Q(is_staff=True) | Q(is_superuser=True)
        | Q(pk__in=owners('monitoring', 'Monitor')) | Q(pk__in=owners('monitoring', 'StatusPage'))
        | Q(pk__in=owners('monitoring', 'Application')) | Q(pk__in=owners('panel', 'Admin'))
        | Q(pk__in=owners('panel', 'Activity').filter(what='Signed in with Google'))
    )
    ConfirmedEmail.objects.bulk_create([ConfirmedEmail(user=user) for user in known], ignore_conflicts=True)


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0001_initial'),
        ('monitoring', '0010_drop_apimetric_dedup_constraint'),
        ('panel', '0001_initial'),
    ]
    operations = [migrations.RunPython(confirm, migrations.RunPython.noop)]
