from io import StringIO

import segno
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db.models import Q

from panel.codes import setup_link, typed_key
from panel.models import Admin


class Command(BaseCommand):
    help = 'Let someone into the admin panel, or take them out. This is the only way to do either.'

    def add_arguments(self, parser):
        parser.add_argument('email')
        parser.add_argument('--remove', action='store_true', help='Take them out of the panel. Their account stays.')

    def handle(self, email, remove, **options):
        user = User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).first()
        if not user:
            raise CommandError(f'Nobody has signed up as {email}. Make the account on the website first.')
        # Running it again replaces the old key and ends any open sessions.
        removed, _ = Admin.objects.filter(user=user).delete()
        if remove:
            self.stdout.write(f'{user.email} is out of the panel.' if removed else f'{user.email} wasn’t in the panel.')
            return

        admin = Admin.objects.create(user=user)
        self.stdout.write(f'\nScan this with an authenticator app on {user.email}’s phone:\n\n')
        # In one piece, because self.stdout.write starts a new line each time.
        picture = StringIO()
        segno.make(setup_link(admin)).terminal(out=picture, compact=True)
        self.stdout.write(picture.getvalue())
        self.stdout.write(f'\nOr type this key in: {typed_key(admin)}\n')
        self.stdout.write('Don’t share or save it. If the phone is lost, run this again for a new one.\n')
