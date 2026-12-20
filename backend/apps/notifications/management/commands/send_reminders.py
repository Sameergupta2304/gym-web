from django.core.management.base import BaseCommand

from apps.notifications.services import send_reminders


class Command(BaseCommand):
    help = "Send membership/payment reminders according to configured reminder rules."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Evaluate without sending.")

    def handle(self, *args, **options):
        result = send_reminders(dry_run=options["dry_run"])
        self.stdout.write(self.style.SUCCESS(f"Reminder run complete: {result}"))
