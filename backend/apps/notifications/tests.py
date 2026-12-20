from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.core.test_utils import make_member, make_plan, make_subscription
from apps.memberships.models import SubscriptionStatus
from apps.notifications.models import Announcement, ReminderLog, ReminderRule
from apps.notifications.services import send_reminders


class ReminderTests(APITestCase):
    def test_reminders_are_deduplicated(self):
        _, member = make_member()
        plan = make_plan()
        start = timezone.localdate() - timedelta(days=23)
        subscription = make_subscription(member=member, plan=plan, status=SubscriptionStatus.ACTIVE, start=start)
        # Ends in exactly 7 days (30-day plan from 23 days ago).
        ReminderRule.objects.create(
            name="7 days before expiry",
            trigger="expiry_before",
            days_offset=7,
            channels=["in_app"],
            template_title="Membership expiring",
            template_message="Hi {member_name}, your plan ends {end_date}.",
        )
        first = send_reminders()
        self.assertGreaterEqual(first["sent"], 1)
        count = ReminderLog.objects.count()
        second = send_reminders()
        self.assertEqual(ReminderLog.objects.count(), count)
        self.assertGreaterEqual(second["skipped"], 1)
        self.assertTrue(member.user.notifications.filter(channel="in_app").exists())
        subscription.refresh_from_db()

    def test_announcement_visibility(self):
        member_user, _ = make_member()
        Announcement.objects.create(title="Visible", message="Hello", audience="members", is_active=True)
        Announcement.objects.create(
            title="Expired", message="Old", audience="members", is_active=True,
            expires_at=timezone.now() - timedelta(days=1),
        )
        Announcement.objects.create(title="Staff only", message="Internal", audience="staff", is_active=True)
        self.client.force_authenticate(member_user)
        response = self.client.get("/api/v1/notifications/announcements/")
        self.assertEqual(response.status_code, 200)
        titles = [item["title"] for item in response.data]
        self.assertEqual(titles, ["Visible"])

    def test_notifications_api_and_mark_read(self):
        member_user, _ = make_member()
        from apps.notifications.models import Notification

        item = Notification.objects.create(
            recipient=member_user, channel="in_app", title="Hello", message="Message"
        )
        self.client.force_authenticate(member_user)
        listing = self.client.get("/api/v1/notifications/me/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["count"], 1)
        unread = self.client.get("/api/v1/notifications/me/unread-count/")
        self.assertEqual(unread.data["unread"], 1)
        read = self.client.post(f"/api/v1/notifications/me/{item.pk}/read/")
        self.assertEqual(read.status_code, 200)
        item.refresh_from_db()
        self.assertIsNotNone(item.read_at)

    def test_notification_preferences(self):
        member_user, _ = make_member()
        self.client.force_authenticate(member_user)
        response = self.client.patch(
            "/api/v1/notifications/preferences/",
            {"email": False, "whatsapp": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["email"])
        self.assertTrue(response.data["whatsapp"])
