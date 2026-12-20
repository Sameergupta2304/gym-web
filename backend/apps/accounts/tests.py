from django.urls import reverse
from rest_framework.test import APITestCase

from apps.core.test_utils import DEFAULT_PASSWORD, make_admin, make_member, make_receptionist


class AuthenticationTests(APITestCase):
    def test_registration_creates_pending_member(self):
        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Asha Kumar",
                "email": "asha@example.com",
                "phone": "+919111111111",
                "password": DEFAULT_PASSWORD,
                "password_confirm": DEFAULT_PASSWORD,
                "accepted_terms": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        from django.contrib.auth import get_user_model

        user = get_user_model().objects.get(email="asha@example.com")
        self.assertEqual(user.status, "pending")
        self.assertEqual(user.role, "member")
        self.assertTrue(user.member_profile)
        self.assertTrue(user.check_password(DEFAULT_PASSWORD))

    def test_duplicate_email_rejected(self):
        make_member(email="dup@example.com")
        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Other Person",
                "email": "dup@example.com",
                "phone": "+919111111112",
                "password": DEFAULT_PASSWORD,
                "password_confirm": DEFAULT_PASSWORD,
                "accepted_terms": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.data["errors"])

    def test_login_with_email_and_phone(self):
        make_member(email="login@example.com", phone="+919222222222")
        for identifier in ("login@example.com", "+919222222222"):
            response = self.client.post(
                "/api/v1/auth/login/",
                {"identifier": identifier, "password": DEFAULT_PASSWORD},
                format="json",
            )
            self.assertEqual(response.status_code, 200, response.data)
            self.assertIn("access", response.data)
            self.assertIn("refresh", response.data)

    def test_login_with_username(self):
        user, _ = make_member(email="handle@example.com")
        user.username = "memberhandle"
        user.save(update_fields=["username"])
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "memberhandle", "password": DEFAULT_PASSWORD},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["user"]["username"], "memberhandle")

    def test_login_invalid_credentials_generic(self):
        make_member(email="nobody@example.com")
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "nobody@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.data["detail"], "Invalid credentials.")

    def test_pending_member_cannot_access_member_area(self):
        user, _ = make_member(status="pending")
        self.client.force_authenticate(user)
        response = self.client.get("/api/v1/members/me/overview/")
        self.assertEqual(response.status_code, 403)

    def test_approved_member_can_access_member_area(self):
        user, _ = make_member()
        self.client.force_authenticate(user)
        response = self.client.get("/api/v1/members/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["email"], user.email)

    def test_reception_cannot_access_admin_settings(self):
        reception = make_receptionist()
        self.client.force_authenticate(reception)
        response = self.client.get("/api/v1/admin/settings/")
        self.assertEqual(response.status_code, 403)

    def test_admin_can_access_admin_settings(self):
        admin = make_admin()
        self.client.force_authenticate(admin)
        response = self.client.get("/api/v1/admin/settings/")
        self.assertEqual(response.status_code, 200)

    def test_me_requires_authentication(self):
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 401)

    def test_password_change(self):
        user, _ = make_member()
        self.client.force_authenticate(user)
        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "current_password": DEFAULT_PASSWORD,
                "new_password": "An0therStr0ng!",
                "new_password_confirm": "An0therStr0ng!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password("An0therStr0ng!"))
