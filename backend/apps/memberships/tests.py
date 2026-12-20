from datetime import timedelta

from django.core.exceptions import ValidationError
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.core.test_utils import make_admin, make_member, make_plan, make_subscription
from apps.memberships.models import MemberSubscription, SubscriptionStatus
from apps.memberships.services import activate_subscription, expire_overdue_subscriptions


class MembershipLifecycleTests(APITestCase):
    def test_activation_and_overlap_prevention(self):
        _, member = make_member()
        plan = make_plan()
        first = make_subscription(member=member, plan=plan)
        activate_subscription(first)
        first.refresh_from_db()
        self.assertEqual(first.status, SubscriptionStatus.ACTIVE)

        second = make_subscription(member=member, plan=plan)
        with self.assertRaises(ValidationError):
            activate_subscription(second)

    def test_expiry_service(self):
        _, member = make_member()
        plan = make_plan()
        old_start = timezone.localdate() - timedelta(days=60)
        subscription = make_subscription(member=member, plan=plan, status=SubscriptionStatus.ACTIVE, start=old_start)
        self.assertEqual(subscription.end_date, old_start + timedelta(days=30))
        count = expire_overdue_subscriptions()
        self.assertEqual(count, 1)
        subscription.refresh_from_db()
        self.assertEqual(subscription.status, SubscriptionStatus.EXPIRED)
        self.assertTrue(subscription.history.filter(action="expired").exists())

    def test_member_subscribe_creates_pending_and_cannot_set_status(self):
        member_user, _ = make_member()
        plan = make_plan()
        self.client.force_authenticate(member_user)
        response = self.client.post(
            "/api/v1/memberships/subscribe/",
            {"plan_id": plan.pk, "status": "active"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        subscription = MemberSubscription.objects.get(pk=response.data["id"])
        self.assertEqual(subscription.status, SubscriptionStatus.PENDING)

    def test_public_plans_only_active(self):
        make_plan(name="Visible", active=True)
        make_plan(name="Hidden", active=False)
        response = self.client.get("/api/v1/memberships/public/plans/")
        self.assertEqual(response.status_code, 200)
        names = [plan["name"] for plan in response.data]
        self.assertIn("Visible", names)
        self.assertNotIn("Hidden", names)

    def test_admin_assign_membership(self):
        admin = make_admin()
        _, member = make_member()
        plan = make_plan()
        self.client.force_authenticate(admin)
        response = self.client.post(
            "/api/v1/memberships/admin/assign/",
            {"member_id": member.pk, "plan_id": plan.pk, "activate": True},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        subscription = MemberSubscription.objects.get(pk=response.data["id"])
        self.assertEqual(subscription.status, SubscriptionStatus.ACTIVE)

    def test_future_renewal_is_not_clamped_to_today(self):
        _, member = make_member()
        plan = make_plan()
        current = make_subscription(member=member, plan=plan)
        activate_subscription(current)
        current.refresh_from_db()
        renewal = make_subscription(member=member, plan=plan, start=current.end_date + timedelta(days=1))
        activate_subscription(renewal)
        renewal.refresh_from_db()
        self.assertEqual(renewal.start_date, current.end_date + timedelta(days=1))
        self.assertEqual(renewal.status, SubscriptionStatus.ACTIVE)

    def test_membership_lookup_requires_staff(self):
        member_user, _ = make_member()
        self.client.force_authenticate(member_user)
        response = self.client.get("/api/v1/memberships/lookup/?q=member@example.com")
        self.assertEqual(response.status_code, 403)
