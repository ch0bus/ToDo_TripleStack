from django.core.management.base import BaseCommand

from todos.series import extend_open_series


class Command(BaseCommand):
    help = "Дописать открытые серии повтора на 90 дней вперёд."

    def handle(self, *args, **options):
        result = extend_open_series()
        self.stdout.write(f"todos={result['todos']} events={result['events']}")
