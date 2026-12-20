from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.visitors.models import VisitorBooking


class VisitorBookingTests(APITestCase):
    def _payload(self, **overrides):
        tomorrow = (timezone.localdate() + timedelta(days=1)).isoformat()
        payload = {
            "full_name": "Ravi Sharma",
            "phone": "+919444444444",
            "email": "ravi@example.com",
            "preferred_date": tomorrow,
            "time_slot": "06:00 - 08:00",
            "fitness_goal": "strength",
            "notes": "",
            "consent_contact": True,
        }
        payload.update(overrides)
        return payload

    def test_trial_booking_creates_reference(self):
        response = self.client.post("/api/v1/visitors/public/trial-bookings/", self._payload(), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        booking = VisitorBooking.objects.get()
        self.assertTrue(booking.reference.startswith("TRL-"))
        self.assertEqual(response.data["booking"]["reference"], booking.reference)

    def test_past_date_rejected(self):
        yesterday = (timezone.localdate() - timedelta(days=1)).isoformat()
        response = self.client.post(
            "/api/v1/visitors/public/trial-bookings/", self._payload(preferred_date=yesterday), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_duplicate_booking_rejected(self):
        self.client.post("/api/v1/visitors/public/trial-bookings/", self._payload(), format="json")
        response = self.client.post("/api/v1/visitors/public/trial-bookings/", self._payload(), format="json")
        self.assertEqual(response.status_code, 400)

    def test_consent_required(self):
        response = self.client.post(
            "/api/v1/visitors/public/trial-bookings/", self._payload(consent_contact=False), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_status_lookup_requires_matching_phone(self):
        created = self.client.post(
            "/api/v1/visitors/public/trial-bookings/", self._payload(), format="json"
        ).data["booking"]
        wrong = self.client.post(
            "/api/v1/visitors/public/booking-status/",
            {"reference": created["reference"], "phone": "+910000000000"},
            format="json",
        )
        self.assertEqual(wrong.status_code, 404)
        right = self.client.post(
            "/api/v1/visitors/public/booking-status/",
            {"reference": created["reference"], "phone": "+919444444444"},
            format="json",
        )
        self.assertEqual(right.status_code, 200)
        self.assertEqual(right.data["status"], "pending")
        # No private fields are exposed.
        self.assertNotIn("email", right.data)
        self.assertNotIn("notes", right.data)

    def test_contact_enquiry(self):
        response = self.client.post(
            "/api/v1/visitors/public/enquiries/",
            {"full_name": "Neha", "phone": "+919555555555", "email": "", "message": "Do you have evening batches?"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
