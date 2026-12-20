import secrets
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    UPI = "upi", "UPI"
    BANK_TRANSFER = "bank_transfer", "Bank transfer"
    RAZORPAY = "razorpay", "Razorpay"
    OTHER = "other", "Other"


class PaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    SUCCESS = "success", "Success"
    FAILED = "failed", "Failed"
    REFUNDED = "refunded", "Refunded"


def _invoice_number():
    return f"INV-{timezone.now():%Y%m}-{secrets.token_hex(3).upper()}"


class Payment(TimeStampedModel):
    invoice_number = models.CharField(max_length=32, unique=True, default=_invoice_number, editable=False)
    member = models.ForeignKey(
        "members.MemberProfile", on_delete=models.PROTECT, related_name="payments"
    )
    subscription = models.ForeignKey(
        "memberships.MemberSubscription",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="payments",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")
    method = models.CharField(max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.CASH)
    status = models.CharField(max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.PENDING)
    gateway_reference = models.CharField(max_length=120, blank=True, db_index=True)
    transaction_reference = models.CharField(max_length=120, blank=True)
    notes = models.CharField(max_length=300, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="recorded_payments",
    )
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["member", "status"]),
            models.Index(fields=["status", "created_at"]),
        ]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="payment_amount_positive"),
        ]

    def __str__(self):
        return f"{self.invoice_number} - {self.member} - {self.amount} {self.status}"

    def mark_success(self, *, transaction_reference="", paid_at=None):
        if self.status == PaymentStatus.SUCCESS:
            return False
        self.status = PaymentStatus.SUCCESS
        if transaction_reference:
            self.transaction_reference = transaction_reference
        self.paid_at = paid_at or timezone.now()
        self.save(update_fields=["status", "transaction_reference", "paid_at", "updated_at"])
        return True


class PaymentAttempt(TimeStampedModel):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="attempts")
    gateway = models.CharField(max_length=40, default="razorpay")
    order_id = models.CharField(max_length=120, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=20, default="created")
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    error_message = models.CharField(max_length=300, blank=True)
    raw_response = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["order_id"])]

    def __str__(self):
        return f"{self.gateway}:{self.order_id} ({self.status})"
