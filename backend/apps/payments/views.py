import json
import logging

from django.db import transaction
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsMember, IsReceptionOrAdmin
from apps.core.utils import log_audit
from apps.members.models import MemberProfile
from apps.memberships.services import activate_subscription, record_history
from apps.memberships.models import MemberSubscription

from . import razorpay_service as gateway
from .models import Payment, PaymentAttempt, PaymentMethod, PaymentStatus
from .serializers import (
    AdminPaymentSerializer,
    CreateOrderSerializer,
    ManualPaymentSerializer,
    PaymentAttemptSerializer,
    PaymentSerializer,
    RefundSerializer,
    VerifyPaymentSerializer,
)
from .services import amount_matches, finalize_payment

logger = logging.getLogger(__name__)


class MyPaymentsView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        payments = Payment.objects.filter(member=request.user.member_profile).select_related("subscription")
        return Response(PaymentSerializer(payments, many=True).data)


class MyPaymentDetailView(APIView):
    permission_classes = [IsMember]

    def get(self, request, pk):
        payment = Payment.objects.filter(
            pk=pk, member=request.user.member_profile
        ).select_related("subscription", "member__user").first()
        if payment is None:
            return Response({"detail": "Not found."}, status=404)
        data = PaymentSerializer(payment).data
        data["receipt"] = {
            "invoice_number": payment.invoice_number,
            "gym": "GROW UP",
            "member_name": payment.member.user.display_name,
            "member_email": payment.member.user.email,
            "amount": str(payment.amount),
            "currency": payment.currency,
            "method": payment.get_method_display(),
            "status": payment.get_status_display(),
            "paid_at": payment.paid_at,
            "transaction_reference": payment.transaction_reference,
        }
        return Response(data)


class PaymentConfigView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        return Response(gateway.public_config())


class CreateOrderView(APIView):
    permission_classes = [IsMember]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payments"

    def post(self, request):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = request.user.member_profile
        subscription = MemberSubscription.objects.filter(
            pk=serializer.validated_data["subscription_id"], member=member
        ).first()
        if subscription is None:
            return Response({"detail": "Membership not found."}, status=404)
        if subscription.status not in {"pending", "active"}:
            return Response({"detail": "This membership cannot be paid for."}, status=400)
        if Payment.objects.filter(
            subscription=subscription, status=PaymentStatus.SUCCESS
        ).exists():
            return Response({"detail": "This membership is already paid."}, status=400)
        if not gateway.is_configured():
            return Response(
                {"detail": "Online payments are not configured. Please pay at the gym."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        payment = Payment.objects.create(
            member=member,
            subscription=subscription,
            amount=subscription.price_snapshot,
            currency="INR",
            method=PaymentMethod.RAZORPAY,
            status=PaymentStatus.PENDING,
            notes="Online membership payment",
        )
        try:
            order = gateway.create_order(
                amount=payment.amount,
                currency=payment.currency,
                receipt=payment.invoice_number,
                notes={"payment_id": str(payment.pk), "member_id": str(member.pk)},
            )
        except gateway.GatewayError as exc:
            payment.status = PaymentStatus.FAILED
            payment.save(update_fields=["status", "updated_at"])
            return Response({"detail": str(exc)}, status=502)

        payment.gateway_reference = order["id"]
        payment.save(update_fields=["gateway_reference", "updated_at"])
        PaymentAttempt.objects.create(
            payment=payment,
            order_id=order["id"],
            status="created",
            amount=payment.amount,
            raw_response={"order_id": order["id"], "amount": order.get("amount")},
        )
        return Response(
            {
                "payment_id": payment.pk,
                "order_id": order["id"],
                "amount": int(order.get("amount", payment.amount * 100)),
                "currency": order.get("currency", payment.currency),
                "key_id": gateway.public_config()["key_id"],
                "invoice_number": payment.invoice_number,
                "subscription_id": subscription.pk,
                "prefill": {
                    "name": request.user.display_name,
                    "email": request.user.email,
                    "contact": request.user.phone,
                },
            },
            status=201,
        )


class VerifyPaymentView(APIView):
    permission_classes = [IsMember]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payments"

    def post(self, request):
        serializer = VerifyPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = request.user.member_profile
        payment = Payment.objects.filter(
            member=member, gateway_reference=data["razorpay_order_id"]
        ).first()
        if payment is None:
            return Response({"detail": "Payment not found."}, status=404)
        if payment.status == PaymentStatus.SUCCESS:
            return Response({"detail": "Payment already verified.", "status": "success"})

        attempt = payment.attempts.filter(order_id=data["razorpay_order_id"]).first()
        if not gateway.verify_payment_signature(
            order_id=data["razorpay_order_id"],
            payment_id=data["razorpay_payment_id"],
            signature=data["razorpay_signature"],
        ):
            if attempt:
                attempt.status = "signature_failed"
                attempt.gateway_payment_id = data["razorpay_payment_id"]
                attempt.save(update_fields=["status", "gateway_payment_id", "updated_at"])
            payment.status = PaymentStatus.FAILED
            payment.save(update_fields=["status", "updated_at"])
            return Response({"detail": "Payment verification failed."}, status=400)

        # Confirm with the gateway that the payment really succeeded for the
        # expected amount before trusting it.
        try:
            gateway_payment = gateway.fetch_payment(data["razorpay_payment_id"])
        except gateway.GatewayError as exc:
            return Response({"detail": str(exc)}, status=502)
        if gateway_payment.get("status") not in {"captured", "authorized"}:
            return Response({"detail": "Payment was not completed."}, status=400)
        if not amount_matches(payment.amount, gateway_payment.get("amount")):
            logger.warning("Amount mismatch for payment %s", payment.pk)
            return Response({"detail": "Payment amount mismatch."}, status=400)

        with transaction.atomic():
            payment, _ = finalize_payment(
                payment_id=payment.pk,
                transaction_reference=data["razorpay_payment_id"],
                gateway_payment_id=data["razorpay_payment_id"],
            )
            if attempt:
                attempt.status = "verified"
                attempt.gateway_payment_id = data["razorpay_payment_id"]
                attempt.raw_response = {
                    "status": gateway_payment.get("status"),
                    "amount": gateway_payment.get("amount"),
                }
                attempt.save(update_fields=["status", "gateway_payment_id", "raw_response", "updated_at"])
        return Response({"detail": "Payment verified.", "status": "success", "invoice_number": payment.invoice_number})


@method_decorator(csrf_exempt, name="dispatch")
class RazorpayWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    def post(self, request):
        signature = request.headers.get("X-Razorpay-Signature", "")
        body = request.body
        if not gateway.verify_webhook_signature(body=body, signature=signature):
            return Response({"detail": "Invalid signature."}, status=400)
        try:
            payload = json.loads(body.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return Response({"detail": "Invalid payload."}, status=400)

        event = payload.get("event", "")
        entity = (
            payload.get("payload", {}).get("payment", {}).get("entity", {})
            or payload.get("payload", {}).get("order", {}).get("entity", {})
        )
        order_id = entity.get("order_id") or entity.get("id", "")
        gateway_payment_id = entity.get("id", "")
        amount = entity.get("amount")

        payment = None
        if order_id:
            payment = Payment.objects.filter(gateway_reference=order_id).first()
        if payment is None:
            payment_id = (entity.get("notes") or {}).get("payment_id")
            if payment_id:
                payment = Payment.objects.filter(pk=payment_id).first()
        if payment is None:
            # Valid but unrelated event: acknowledge so Razorpay stops retrying.
            return Response({"status": "ignored"})

        with transaction.atomic():
            locked = Payment.objects.select_for_update().get(pk=payment.pk)
            if event in {"payment.captured", "order.paid"}:
                if amount is not None and not amount_matches(locked.amount, amount):
                    logger.warning("Webhook amount mismatch for payment %s", locked.pk)
                    return Response({"status": "amount_mismatch"})
                finalize_payment(
                    payment_id=locked.pk,
                    transaction_reference=gateway_payment_id or locked.gateway_reference,
                    gateway_payment_id=gateway_payment_id,
                )
            elif event == "payment.failed":
                if locked.status == PaymentStatus.PENDING:
                    locked.status = PaymentStatus.FAILED
                    locked.save(update_fields=["status", "updated_at"])
                PaymentAttempt.objects.create(
                    payment=locked,
                    order_id=order_id,
                    gateway_payment_id=gateway_payment_id,
                    status="failed",
                    amount=locked.amount,
                    error_message="Gateway reported a failed payment.",
                    raw_response={"event": event},
                )
        return Response({"status": "ok"})


class PaymentAdminViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Payment.objects.select_related("member__user", "subscription", "recorded_by").all()
    serializer_class = AdminPaymentSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["status", "method"]
    search_fields = ["invoice_number", "member__user__email", "member__user__first_name", "transaction_reference"]

    def get_queryset(self):
        qs = super().get_queryset()
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        return qs

    @action(detail=True, methods=["get"], url_path="attempts")
    def attempts(self, request, pk=None):
        payment = self.get_object()
        return Response(PaymentAttemptSerializer(payment.attempts.all(), many=True).data)

    @action(detail=True, methods=["post"], url_path="refund")
    def refund(self, request, pk=None):
        payment = self.get_object()
        serializer = RefundSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if payment.status != PaymentStatus.SUCCESS:
            return Response({"detail": "Only successful payments can be marked refunded."}, status=400)
        payment.status = PaymentStatus.REFUNDED
        payment.notes = (
            payment.notes + f" | Refund: {serializer.validated_data.get('reason', '')}"
        )[:300]
        payment.save(update_fields=["status", "notes", "updated_at"])
        log_audit(request.user, "payment.refund", payment, {"reason": serializer.validated_data.get("reason", "")}, request)
        return Response(AdminPaymentSerializer(payment).data)


class ManualPaymentView(APIView):
    permission_classes = [IsReceptionOrAdmin]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payments"

    @transaction.atomic
    def post(self, request):
        serializer = ManualPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = MemberProfile.objects.get(pk=data["member_id"])
        subscription = None
        if data.get("subscription_id"):
            subscription = MemberSubscription.objects.get(pk=data["subscription_id"])
        from django.utils import timezone

        payment = Payment.objects.create(
            member=member,
            subscription=subscription,
            amount=data["amount"],
            method=data["method"],
            status=PaymentStatus.SUCCESS,
            transaction_reference=data.get("transaction_reference", ""),
            notes=data.get("notes", ""),
            recorded_by=request.user,
            paid_at=timezone.now(),
        )

        activated = False
        if data.get("activate_membership") and subscription:
            if request.user.role != "admin" and not request.user.is_superuser:
                log_audit(request.user, "payment.manual", payment, {"member": member.pk}, request)
                return Response(
                    {
                        "detail": "Payment recorded. Membership activation requires an administrator.",
                        "payment": AdminPaymentSerializer(payment).data,
                    },
                    status=201,
                )
            try:
                activate_subscription(subscription, actor=request.user)
                record_history(subscription, "activated_payment", "", "active", actor=request.user)
                activated = True
            except Exception as exc:  # noqa: BLE001
                raise ValidationError(str(exc))
        log_audit(
            request.user, "payment.manual", payment,
            {"amount": str(payment.amount), "method": payment.method}, request,
        )
        return Response(
            {
                "detail": "Payment recorded.",
                "payment": AdminPaymentSerializer(payment).data,
                "membership_activated": activated,
            },
            status=201,
        )


class MemberPaymentLookupView(APIView):
    """Front desk can check a specific member's payment status (no reports)."""

    permission_classes = [IsReceptionOrAdmin]

    def get(self, request):
        member_id = request.query_params.get("member_id")
        if not member_id:
            return Response({"detail": "member_id is required."}, status=400)
        payments = Payment.objects.filter(member_id=member_id).select_related("subscription")[:50]
        return Response(PaymentSerializer(payments, many=True).data)
