"""Looking at the database from the panel. Nothing here can change it; that's deleting.py.

Two ways in. Browsing goes through Django and leaves out the columns that hold
secrets. Written queries go through a separate database login that has only
been given the other columns, so it's PostgreSQL that says no, not a check of
the query's text. `manage.py make_reader` creates that login.
"""
import json
import math
import re

import psycopg2
from django.apps import apps
from django.conf import settings
from django.db import connection, models, transaction

from .deleting import is_system

PAGE = 50
MAX_ROWS = 500
MAX_CELL = 2000
TIMEOUT = "SET LOCAL statement_timeout = '8s'"

SECRET_NAME = re.compile(r'password|secret|token|api_key|salt|hash|jti|session_(key|data)')
# People put their own sites' keys in these.
SECRET_COLUMNS = {('monitoring_monitor', name) for name in ('headers', 'body', 'webhook_url')}


class QueryProblem(Exception):
    """Something the person writing the query can read and fix."""


def tables():
    return {
        model._meta.db_table: model
        for model in apps.get_models(include_auto_created=True)
        if model._meta.managed and not model._meta.proxy
    }


def is_secret(table, field):
    # Links to other tables are only numbers, whatever they're called.
    return (table, field.column) in SECRET_COLUMNS or (
        not field.is_relation and not field.primary_key and bool(SECRET_NAME.search(field.column))
    ) or (field.primary_key and field.column == 'session_key')


def columns(model):
    """(ones to show, names of the hidden ones)"""
    table = model._meta.db_table
    shown = [field for field in model._meta.concrete_fields if not is_secret(table, field)]
    hidden = [field.column for field in model._meta.concrete_fields if is_secret(table, field)]
    return shown, hidden


def cell(value):
    if value is None or isinstance(value, (bool, int)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else str(value)
    if isinstance(value, (dict, list)):
        value = json.dumps(value, default=str, ensure_ascii=False)
    elif hasattr(value, 'isoformat'):
        value = value.isoformat()
    elif isinstance(value, (bytes, memoryview)):
        value = f'{len(value)} bytes'
    value = str(value)
    return value if len(value) <= MAX_CELL else f'{value[:MAX_CELL]}…'


def list_tables():
    known = tables()
    with connection.cursor() as cursor:
        # A close guess that PostgreSQL keeps up to date. Counting the check log for real is slow.
        cursor.execute(
            'SELECT relname, reltuples::bigint FROM pg_class'
            " WHERE relkind = 'r' AND relnamespace = current_schema()::regnamespace AND relname = ANY(%s)",
            [list(known)],
        )
        guesses = dict(cursor.fetchall())
    result = []
    for name in sorted(guesses):
        exact = guesses[name] < 5000
        shown, hidden = columns(known[name])
        result.append({
            'name': name,
            'rows': known[name]._base_manager.count() if exact else guesses[name],
            'exact': exact,
            'columns': [field.column for field in shown],
            'hidden': hidden,
        })
    return result


def browse(model, search='', page=1):
    shown, hidden = columns(model)
    names = [field.attname for field in shown]
    rows = model._base_manager.order_by('-pk')
    if search:
        wanted = models.Q()
        for field in shown:
            if isinstance(field, (models.CharField, models.TextField)):
                wanted |= models.Q(**{f'{field.attname}__icontains': search})
            elif search.isdecimal() and len(search) < 10 and (field.primary_key or field.is_relation):
                wanted |= models.Q(**{field.attname: int(search)})
        rows = rows.filter(wanted) if wanted else rows.none()
    start = (page - 1) * PAGE
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(TIMEOUT)
        found = list(rows.values_list('pk', *names)[start:start + PAGE + 1])
    return {
        'columns': [field.column for field in shown],
        # What to call each row when deleting it, if this table allows that.
        'keys': None if is_system(model) else [row[0] for row in found[:PAGE]],
        'hidden': hidden,
        'rows': [[cell(value) for value in row[1:]] for row in found[:PAGE]],
        'more': len(found) > PAGE,
    }


def run_query(sql):
    if not settings.PANEL_READER_DATABASE_URL:
        raise QueryProblem('Written queries aren’t set up yet. Run “python manage.py make_reader” on the server.')
    sql = sql.strip().rstrip(';').strip()
    if not sql:
        raise QueryProblem('Write a query first.')
    if ';' in sql:
        raise QueryProblem('One query at a time, please, with no “;” in the middle.')

    link = None
    try:
        link = psycopg2.connect(settings.PANEL_READER_DATABASE_URL, connect_timeout=5, application_name='pingbeat-panel')
        link.set_session(readonly=True)
        with link.cursor() as cursor:
            cursor.execute(TIMEOUT)
        # A named cursor only accepts queries that read, and hands rows over as we ask for them.
        with link.cursor(name='panel') as cursor:
            cursor.execute(sql)
            found = cursor.fetchmany(MAX_ROWS + 1)
            names = [column.name for column in cursor.description or []]
    except psycopg2.errors.InsufficientPrivilege as error:
        raise QueryProblem(
            f'{error.diag.message_primary}. Columns that hold secrets are off limits, and so is “select *” on a '
            'table that has one. Name the columns you want.'
        ) from error
    except psycopg2.errors.QueryCanceled as error:
        raise QueryProblem('That took longer than 8 seconds, so it was stopped.') from error
    except psycopg2.Error as error:
        # A failed connection has no diag message, and its text can name the server.
        raise QueryProblem(error.diag.message_primary or 'Couldn’t reach the database.') from error
    finally:
        if link:
            link.rollback() if not link.closed else None
            link.close()
    return {
        'columns': names,
        'rows': [[cell(value) for value in row] for row in found[:MAX_ROWS]],
        'more': len(found) > MAX_ROWS,
    }
