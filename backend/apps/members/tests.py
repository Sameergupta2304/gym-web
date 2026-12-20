from rest_framework.test import APITestCase

from apps.core.test_utils import make_admin, make_member, make_receptionist


class MemberApprovalTests(APITestCase):
    def test_admin_approves_pending_member(self):
        admin = make_admin()
        member_user, profile = make_member(email="pending@example.com", status="pending")
        self.client.force_authenticate(admin)
        response = self.client.post(f"/api/v1/members/{profile.pk}/approve/")
        self.assertEqual(response.status_code, 200, response.data)
        member_user.refresh_from_db()
        profile.refresh_from_db()
        self.assertEqual(member_user.status, "active")
        self.assertEqual(profile.approved_by, admin)
        self.assertIsNotNone(profile.approved_at)
        # The member received an in-app notification.
        self.assertTrue(member_user.notifications.filter(channel="in_app").exists())

    def test_reception_cannot_approve(self):
        reception = make_receptionist()
        _, profile = make_member(email="pending2@example.com", status="pending")
        self.client.force_authenticate(reception)
        response = self.client.post(f"/api/v1/members/{profile.pk}/approve/")
        self.assertEqual(response.status_code, 403)

    def test_member_cannot_list_members(self):
        member_user, _ = make_member()
        self.client.force_authenticate(member_user)
        response = self.client.get("/api/v1/members/")
        self.assertEqual(response.status_code, 403)

    def test_reception_can_list_members(self):
        reception = make_receptionist()
        make_member()
        self.client.force_authenticate(reception)
        response = self.client.get("/api/v1/members/")
        self.assertEqual(response.status_code, 200)
        # Reception gets the limited serializer.
        self.assertNotIn("notes", response.data["results"][0])
