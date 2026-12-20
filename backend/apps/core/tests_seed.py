import tempfile
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

User = get_user_model()


@override_settings(DEBUG=True, MEDIA_ROOT=tempfile.mkdtemp())
class SeedDemoDataTests(TestCase):
    def _run(self, *args):
        out = StringIO()
        call_command("seed_demo_data", *args, stdout=out)
        return out.getvalue()

    @override_settings(DEBUG=False)
    def test_refuses_to_run_when_debug_is_false(self):
        with self.assertRaises(CommandError):
            self._run()

    def test_creates_admin_and_never_resets_password(self):
        self._run()
        admin = User.objects.get(username="admin")
        self.assertEqual(admin.role, "admin")
        self.assertTrue(admin.is_staff)
        self.assertTrue(admin.is_superuser)
        original_hash = admin.password
        self._run()
        admin.refresh_from_db()
        self.assertEqual(admin.password, original_hash)

    def test_admin_can_log_in_with_seeded_credentials(self):
        self._run()
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "admin", "password": "GrowUp@2026!"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["user"]["role"], "admin")

    def test_demo_seed_is_idempotent_and_creates_no_successful_payments(self):
        from apps.attendance.models import Attendance
        from apps.core.models import Facility, GalleryImage
        from apps.members.models import MemberProfile
        from apps.memberships.models import MembershipPlan
        from apps.notifications.models import Announcement
        from apps.nutrition.models import DietPlan
        from apps.payments.models import Payment
        from apps.trainers.models import TrainerProfile
        from apps.visitors.models import VisitorBooking
        from apps.workouts.models import WorkoutPlan

        self._run("--demo")
        models = [
            MemberProfile, MembershipPlan, TrainerProfile, VisitorBooking,
            Attendance, WorkoutPlan, DietPlan, Announcement, Facility, GalleryImage,
            Payment,
        ]
        first = {model.__name__: model.objects.count() for model in models}
        self.assertGreater(first["MemberProfile"], 0)
        self.assertGreater(first["Attendance"], 0)

        self._run("--demo")
        second = {model.__name__: model.objects.count() for model in models}
        self.assertEqual(first, second)
        self.assertFalse(Payment.objects.filter(status="success").exists())
        self.assertTrue(
            MemberProfile.objects.filter(notes__startswith="[DEMO]").exists()
        )
