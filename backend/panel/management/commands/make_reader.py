import secrets
from urllib.parse import quote

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection, transaction
from psycopg2 import sql
from psycopg2.extensions import encrypt_password

from panel.database import columns, tables

ROLE = 'pingbeat_reader'


class Command(BaseCommand):
    help = (
        'Create the database login the panel uses for written queries. It can only read, and not the '
        'columns that hold secrets. Run it again after adding tables or columns.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--new-password', action='store_true')

    def handle(self, new_password, **options):
        role = sql.Identifier(ROLE)
        password = None
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute('SELECT 1 FROM pg_roles WHERE rolname = %s', [ROLE])
            exists = cursor.fetchone()
            if not exists:
                cursor.execute(sql.SQL('CREATE ROLE {} LOGIN NOINHERIT CONNECTION LIMIT 5').format(role))
            if not exists or new_password:
                password = secrets.token_urlsafe(32)
                # Scrambled here, so the password itself never shows up in the database's logs.
                scrambled = encrypt_password(password, ROLE, algorithm='scram-sha-256', scope=connection.connection)
                cursor.execute(sql.SQL('ALTER ROLE {} PASSWORD {}').format(role, sql.Literal(scrambled)))
            cursor.execute(sql.SQL('ALTER ROLE {} SET default_transaction_read_only = on').format(role))
            cursor.execute('SELECT current_schema()')
            schema = sql.Identifier(cursor.fetchone()[0])
            cursor.execute(sql.SQL('GRANT USAGE ON SCHEMA {} TO {}').format(schema, role))

            existing = set(connection.introspection.table_names(cursor))
            for name, model in tables().items():
                if name not in existing:
                    continue
                table = sql.SQL('{}.{}').format(schema, sql.Identifier(name))
                shown = sql.SQL(', ').join(sql.Identifier(field.column) for field in columns(model)[0])
                cursor.execute(sql.SQL('REVOKE ALL ON {} FROM {}').format(table, role))
                cursor.execute(sql.SQL('GRANT SELECT ({}) ON {} TO {}').format(shown, table, role))
                # Where row security is on, a login sees no rows until a policy says it may.
                cursor.execute('SELECT relrowsecurity FROM pg_class WHERE oid = %s::regclass', [table.as_string(cursor.cursor)])
                if cursor.fetchone()[0]:
                    cursor.execute(sql.SQL('DROP POLICY IF EXISTS {} ON {}').format(role, table))
                    cursor.execute(sql.SQL('CREATE POLICY {} ON {} FOR SELECT TO {} USING (true)').format(role, table, role))

        self.stdout.write('The reader can see every table, without the columns that hold secrets.')
        if password:
            database = settings.DATABASES['default']
            # Supabase's pooler wants the project's name after the login's: postgres.abcd
            _, dot, project = database['USER'].partition('.')
            ssl = database.get('OPTIONS', {}).get('sslmode', 'prefer')
            self.stdout.write('\nAdd this line to the server’s .env file, then restart. It won’t be shown again.\n\n')
            self.stdout.write(
                f"PANEL_READER_DATABASE_URL=postgresql://{ROLE}{dot}{project}:{quote(password)}"
                f"@{database['HOST']}:{database['PORT'] or 5432}/{database['NAME']}?sslmode={ssl}\n"
            )
