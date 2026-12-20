from django.apps import apps
from django.test import TestCase
from rest_framework.test import APIClient


class CorePublicApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_health_check(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")

    def test_public_settings_does_not_leak_secrets(self):
        response = self.client.get("/api/v1/public/settings/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("gym_name", response.data)
        self.assertNotIn("membership_rules", response.data)

    def test_admin_settings_requires_auth(self):
        response = self.client.get("/api/v1/admin/settings/")
        self.assertEqual(response.status_code, 401)
