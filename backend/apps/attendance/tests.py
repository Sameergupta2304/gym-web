from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.attendance.models import Attendance
from apps.core.models import AuditLog
from apps.core.test_utils import make_admin, make_member, make_plan, make_subscription, make_receptionist
from apps.memberships.models import SubscriptionStatus


class AttendanceTests(APITestCase):
    def setUp(self):
        self.admin = make_admin()
        self.reception = make_receptionist()
        self.member_user, self.member = make_member()
        self.plan = make_plan()
        self.subscription = make_subscription(
            member=self.member, plan=self.plan, status=SubscriptionStatus.ACTIVE
        )

    def test_reception_check_in_and_duplicate_prevention(self):
        self.client.force_authenticate(self.reception)
        response = self.client.post(
            "/api/v1/attendance/check-in/", {"member_id": self.member.pk}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Attendance.objects.count(), 1)

        duplicate = self.client.post(
            "/api/v1/attendance/check-in/", {"member_id": self.member.pk}, format="json"
        )
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(Attendance.objects.count(), 1)

    def test_expired_membership_blocks_check_in(self):
        self.subscription.end_date = timezone.localdate() - timedelta(days=1)
        self.subscription.start_date = timezone.localdate() - timedelta(days=31)
        self.subscription.save()
        self.client.force_authenticate(self.reception)
        response = self.client.post(
            "/api/v1/attendance/check-in/", {"member_id": self.member.pk}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Membership", response.data["detail"])

    def test_reception_cannot_override(self):
        self.subscription.status = SubscriptionStatus.EXPIRED
        self.subscription.save()
        self.client.force_authenticate(self.reception)
        response = self.client.post(
            "/api/v1/attendance/check-in/",
            {"member_id": self.member.pk, "override": True},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_member_cannot_check_in(self):
        self.client.force_authenticate(self.member_user)
        response = self.client.post(
            "/api/v1/attendance/check-in/", {"member_id": self.member.pk}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_qr_check_in(self):
        self.client.force_authenticate(self.member_user)
        token_response = self.client.get("/api/v1/attendance/qr-token/")
        self.assertEqual(token_response.status_code, 200)
        token = token_response.data["token"]

        self.client.force_authenticate(self.reception)
        response = self.client.post("/api/v1/attendance/qr-check-in/", {"token": token}, format="json")
        self.assertEqual(response.status_code, 201, response.data)

        invalid = self.client.post("/api/v1/attendance/qr-check-in/", {"token": "garbage"}, format="json")
        self.assertEqual(invalid.status_code, 400)

    def test_admin_correction_creates_audit_log(self):
        attendance = Attendance.objects.create(member=self.member, recorded_by=self.reception)
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            f"/api/v1/attendance/admin/{attendance.pk}/correct/",
            {"check_out": timezone.now().isoformat(), "reason": "Member forgot to check out"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(AuditLog.objects.filter(action="attendance.correct").exists())
