import hashlib
import hmac
import json

from django.test import override_settings
from rest_framework.test import APITestCase

from apps.core.test_utils import make_admin, make_member, make_plan, make_subscription, make_receptionist
from apps.memberships.models import SubscriptionStatus
from apps.payments.models import Payment, PaymentStatus


class PaymentTests(APITestCase):
    def setUp(self):
        self.admin = make_admin()
        self.reception = make_receptionist()
        self.member_user, self.member = make_member()
        self.plan = make_plan()
        self.subscription = make_subscription(member=self.member, plan=self.plan)

    def test_reception_records_manual_payment(self):
        self.client.force_authenticate(self.reception)
        response = self.client.post(
            "/api/v1/payments/manual/",
            {
                "member_id": self.member.pk,
                "subscription_id": self.subscription.pk,
                "amount": "1500.00",
                "method": "cash",
                "transaction_reference": "CASH-01",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        payment = Payment.objects.get()
        self.assertEqual(payment.status, PaymentStatus.SUCCESS)
        self.assertEqual(payment.recorded_by, self.reception)

    def test_reception_cannot_view_admin_payment_reports(self):
        self.client.force_authenticate(self.reception)
        response = self.client.get("/api/v1/payments/admin/")
        self.assertEqual(response.status_code, 403)

    def test_admin_can_view_payment_reports(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/v1/payments/admin/")
        self.assertEqual(response.status_code, 200)

    def test_member_payment_isolation(self):
        other_user, other_member = make_member(email="other@example.com", phone="+919333333333")
        Payment.objects.create(member=self.member, amount="100.00", status=PaymentStatus.SUCCESS)
        payment_other = Payment.objects.create(member=other_member, amount="999.00", status=PaymentStatus.SUCCESS)
        self.client.force_authenticate(self.member_user)
        response = self.client.get("/api/v1/payments/me/")
        self.assertEqual(response.status_code, 200)
        ids = [row["id"] for row in response.data]
        self.assertNotIn(payment_other.pk, ids)

        detail = self.client.get(f"/api/v1/payments/me/{payment_other.pk}/")
        self.assertEqual(detail.status_code, 404)

    def test_create_order_returns_503_without_gateway(self):
        self.client.force_authenticate(self.member_user)
        response = self.client.post(
            "/api/v1/payments/create-order/", {"subscription_id": self.subscription.pk}, format="json"
        )
        self.assertEqual(response.status_code, 503)

    def _webhook(self, payload: dict, secret: str = "test-webhook-secret"):
        body = json.dumps(payload).encode()
        signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        return self.client.post(
            "/api/v1/payments/webhook/",
            data=body,
            content_type="application/json",
            HTTP_X_RAZORPAY_SIGNATURE=signature,
        )

    @override_settings(RAZORPAY_WEBHOOK_SECRET="test-webhook-secret")
    def test_webhook_verifies_and_is_idempotent(self):
        payment = Payment.objects.create(
            member=self.member,
            subscription=self.subscription,
            amount="1500.00",
            method="razorpay",
            status=PaymentStatus.PENDING,
            gateway_reference="order_test_123",
        )
        payload = {
            "event": "payment.captured",
            "payload": {
                "payment": {
                    "entity": {
                        "id": "pay_test_123",
                        "order_id": "order_test_123",
                        "amount": 150000,
                        "status": "captured",
                    }
                }
            },
        }
        first = self._webhook(payload)
        self.assertEqual(first.status_code, 200, first.data)
        payment.refresh_from_db()
        self.subscription.refresh_from_db()
        self.assertEqual(payment.status, PaymentStatus.SUCCESS)
        self.assertEqual(self.subscription.status, SubscriptionStatus.ACTIVE)
        history_count = self.subscription.history.count()

        second = self._webhook(payload)
        self.assertEqual(second.status_code, 200)
        payment.refresh_from_db()
        self.subscription.refresh_from_db()
        self.assertEqual(payment.status, PaymentStatus.SUCCESS)
        self.assertEqual(self.subscription.history.count(), history_count)

    @override_settings(RAZORPAY_WEBHOOK_SECRET="test-webhook-secret")
    def test_webhook_rejects_bad_signature(self):
        response = self.client.post(
            "/api/v1/payments/webhook/",
            data=json.dumps({"event": "payment.captured"}).encode(),
            content_type="application/json",
            HTTP_X_RAZORPAY_SIGNATURE="invalid",
        )
        self.assertEqual(response.status_code, 400)

    @override_settings(RAZORPAY_WEBHOOK_SECRET="test-webhook-secret")
    def test_webhook_rejects_amount_mismatch(self):
        Payment.objects.create(
            member=self.member, subscription=self.subscription, amount="1500.00",
            method="razorpay", status=PaymentStatus.PENDING, gateway_reference="order_mismatch",
        )
        payload = {
            "event": "payment.captured",
            "payload": {"payment": {"entity": {"id": "pay_x", "order_id": "order_mismatch", "amount": 100}}},
        }
        response = self._webhook(payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "amount_mismatch")
        self.assertEqual(Payment.objects.get(gateway_reference="order_mismatch").status, PaymentStatus.PENDING)
