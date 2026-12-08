from django.db import migrations, models


def forwards(apps, schema_editor):
    from todos.series import materialize_existing_events, materialize_existing_todos

    materialize_existing_todos()
    materialize_existing_events()


def backwards(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("todos", "0021_shift_day_duration"),
    ]

    operations = [
        migrations.AddField(
            model_name="todo",
            name="series_id",
            field=models.UUIDField(
                blank=True, db_index=True, null=True, verbose_name="Серия повтора"
            ),
        ),
        migrations.AddField(
            model_name="todo",
            name="series_until",
            field=models.DateField(
                blank=True, null=True, verbose_name="Конец серии"
            ),
        ),
        migrations.AddIndex(
            model_name="todo",
            index=models.Index(
                fields=["user", "series_id"],
                name="todo_user_series_idx",
            ),
        ),
        migrations.AddField(
            model_name="event",
            name="series_id",
            field=models.UUIDField(
                blank=True, db_index=True, null=True, verbose_name="Серия повтора"
            ),
        ),
        migrations.AddField(
            model_name="event",
            name="series_until",
            field=models.DateField(
                blank=True, null=True, verbose_name="Конец серии"
            ),
        ),
        migrations.AddField(
            model_name="event",
            name="attended",
            field=models.BooleanField(default=False, verbose_name="Был"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(
                fields=["user", "series_id"],
                name="event_user_series_idx",
            ),
        ),
        migrations.RunPython(forwards, backwards),
    ]
