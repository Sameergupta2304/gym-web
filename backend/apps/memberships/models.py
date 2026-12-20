from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class MembershipPlan(TimeStampedModel):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    duration_days = models.PositiveIntegerField(
        help_text="Length of the plan in days, e.g. 30, 90, 180, 365."
    )
    duration_label = models.CharField(
        max_length=60, blank=True, help_text="Optional display label, e.g. 'Monthly'."
    )
    price = models.DecimalField(max_digits=10, decimal_places=2)
    joining_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    benefits = models.JSONField(default=list, blank=True, help_text="List of benefit strings.")
    conditions = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "price"]
        indexes = [models.Index(fields=["is_active", "display_order"])]

    def __str__(self):
        return self.name

    @property
    def display_duration(self) -> str:
        if self.duration_label:
            return self.duration_label
        if self.duration_days % 365 == 0 and self.duration_days >= 365:
            return f"{self.duration_days // 365} year(s)"
        if self.duration_days % 30 == 0:
            return f"{self.duration_days // 30} month(s)"
        return f"{self.duration_days} days"


class SubscriptionStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ACTIVE = "active", "Active"
    EXPIRED = "expired", "Expired"
    SUSPENDED = "suspended", "Suspended"
    CANCELLED = "cancelled", "Cancelled"


class MemberSubscription(TimeStampedModel):
    member = models.ForeignKey(
        "members.MemberProfile", on_delete=models.CASCADE, related_name="subscriptions"
    )
    plan = models.ForeignKey(MembershipPlan, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(
        max_length=20, choices=SubscriptionStatus.choices, default=SubscriptionStatus.PENDING
    )
    start_date = models.DateField()
    end_date = models.DateField()
    # Immutable snapshots preserve history even if the plan changes later.
    plan_name_snapshot = models.CharField(max_length=120)
    price_snapshot = models.DecimalField(max_digits=10, decimal_places=2)
    duration_days_snapshot = models.PositiveIntegerField()
    activated_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="created_subscriptions",
    )
    notes = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["member", "status"]),
            models.Index(fields=["status", "end_date"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(end_date__gte=models.F("start_date")),
                name="subscription_end_after_start",
            ),
        ]

    def __str__(self):
        return f"{self.member} - {self.plan_name_snapshot} ({self.status})"

    def save(self, *args, **kwargs):
        if not self.plan_name_snapshot:
            self.plan_name_snapshot = self.plan.name
        if self.price_snapshot is None:
            self.price_snapshot = self.plan.price
        if not self.duration_days_snapshot:
            self.duration_days_snapshot = self.plan.duration_days
        if not self.end_date:
            self.end_date = self.start_date + timedelta(days=self.duration_days_snapshot)
        super().save(*args, **kwargs)

    @property
    def is_currently_valid(self) -> bool:
        today = timezone.localdate()
        return self.status == SubscriptionStatus.ACTIVE and self.start_date <= today <= self.end_date

    @property
    def days_remaining(self) -> int:
        return (self.end_date - timezone.localdate()).days


class MembershipHistory(models.Model):
    subscription = models.ForeignKey(
        MemberSubscription, on_delete=models.CASCADE, related_name="history"
    )
    action = models.CharField(max_length=60)
    from_status = models.CharField(max_length=20, blank=True)
    to_status = models.CharField(max_length=20, blank=True)
    note = models.CharField(max_length=300, blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
