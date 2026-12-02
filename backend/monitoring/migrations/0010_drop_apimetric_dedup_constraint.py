from django.db import migrations, models


class Migration(migrations.Migration):
    """Drop the row-level APM dedup constraint.

    0006 added a UniqueConstraint on
    (application, endpoint, method, status_code, timestamp) so that a retried
    metric batch could not be counted twice. Combined with
    bulk_create(ignore_conflicts=True) in process_apm_metrics, it also
    discarded *legitimate* traffic: two real requests that hit the same
    endpoint with the same method and status inside the same timestamp tick
    are indistinguishable from a replay. Any SDK emitting second-resolution
    timestamps collapsed an entire second of traffic into a single row, so
    busy endpoints reported a small fraction of their real volume while
    ingest still answered 202 with the full queued_metrics count.

    Replay protection now lives at the batch level instead: apm_ingest
    fingerprints each payload per API key, and process_apm_metrics inserts
    inside a transaction so a retry cannot land a partial batch twice.
    """

    dependencies = [
        ('monitoring', '0009_incident_monitoring__monitor_db69c3_idx'),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name='apimetric',
            name='apimetric_dedup_constraint',
        ),
    ]
