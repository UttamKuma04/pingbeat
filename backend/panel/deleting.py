"""Deleting rows from the panel, along with everything that belongs to them."""
from collections import Counter

from django.core.exceptions import ValidationError
from django.db import OperationalError, connection, router, transaction
from django.db.models import ProtectedError, RestrictedError
from django.db.models.deletion import Collector

from .models import Activity, Admin

AT_ONCE = 50  # one page of a table

# Without these the site stops working, or stops checking anybody's monitors.
SYSTEM = {'django_content_type', 'auth_permission', 'django_session'}
SCHEDULE = 'django_celery_beat_'


class CantDelete(Exception):
    """A reason the person in the panel can read."""


def is_system(model):
    table = model._meta.db_table
    return table in SYSTEM or table.startswith(SCHEDULE)


def _collect(model, ids):
    if is_system(model):
        raise CantDelete('PingBEAT needs this table to run, so its rows can’t be deleted here.')
    try:
        ids = [model._meta.pk.to_python(pk) for pk in ids]
        # Held until the end, so nothing can be added to them halfway through.
        rows = model._base_manager.select_for_update(of=('self',)).filter(pk__in=ids)
        found = list(rows)
    except (ValidationError, ValueError, OverflowError) as error:
        raise CantDelete('Those aren’t rows in this table.') from error
    if not found:
        raise CantDelete('Those rows have already gone.')
    if model is Activity and any(row.by_admin for row in found):
        raise CantDelete('The admin log can’t be deleted. It clears itself after 180 days.')

    collector = Collector(using=router.db_for_write(model), origin=found)
    try:
        collector.collect(found)
    except (ProtectedError, RestrictedError) as error:
        raise CantDelete('Something else still needs those rows.') from error
    if Admin in collector.data or any(rows.model is Admin and rows.exists() for rows in collector.fast_deletes):
        raise CantDelete('That’s an admin. Take away their access on the server first, with “python manage.py make_admin --remove”.')
    return found, collector


def _in_time(seconds):
    with connection.cursor() as cursor:
        cursor.execute(f"SET LOCAL statement_timeout = '{int(seconds)}s'")


def look(model, ids):
    """How many rows would go from each table, the chosen ones included."""
    try:
        with transaction.atomic():
            _in_time(8)
            _, collector = _collect(model, ids)
            going = Counter({kind._meta.db_table: len(rows) for kind, rows in collector.data.items()})
            # Put together first, as one row can belong to two things that are going.
            together = {}
            for rows in collector.fast_deletes:
                together[rows.model] = together[rows.model] | rows if rows.model in together else rows
            for kind, rows in together.items():
                going[kind._meta.db_table] += rows.count()
    except OperationalError as error:
        raise CantDelete('Counting what belongs to those rows took too long. Choose fewer.') from error
    return {table: count for table, count in going.items() if count}


def delete(model, ids):
    """Returns (the ids that went, how many rows went from each table)."""
    try:
        with transaction.atomic():
            _in_time(20)
            found, collector = _collect(model, ids)
            ids = [row.pk for row in found]
            _, gone = collector.delete()
    except OperationalError as error:
        raise CantDelete('That took too long, so nothing was deleted. Choose fewer, or delete the monitors first.') from error
    return ids, {label: count for label, count in gone.items() if count}
