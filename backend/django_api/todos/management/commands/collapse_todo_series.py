from django.core.management.base import BaseCommand

from todos.series import collapse_event_series, collapse_todo_series


class Command(BaseCommand):
    help = "Схлопнуть серии задач и событий: одна строка на серию, без повтора."

    def handle(self, *args, **options):
        todos = collapse_todo_series()
        events = collapse_event_series()
        self.stdout.write(
            "todos kept={kept} deleted={deleted}; "
            "events kept={ek} deleted={ed}".format(
                kept=todos["kept"],
                deleted=todos["deleted"],
                ek=events["kept"],
                ed=events["deleted"],
            )
        )
