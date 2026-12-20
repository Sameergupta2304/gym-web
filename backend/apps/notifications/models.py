from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Announcement(TimeStampedModel):
    AUDIENCE_CHOICES = [
        ("all", "Everyone"),
        ("members", "Members"),
        ("trainers", "Trainers"),
        ("staff", "Staff"),
    ]

    title = models.CharField(max_length=200)
    message = models.TextField()
    audience = models.CharField(max_length=20, choices=AUDIENCE_CHOICES, default="members")
    publish_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class NotificationPreference(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preferences"
    )
    in_app = models.BooleanField(default=True)
    email = models.BooleanField(default=True)
    whatsapp = models.BooleanField(default=False)
    marketing_consent = models.BooleanField(default=False)

    def __str__(self):
        return f"Preferences for {self.user}"


class Notification(TimeStampedModel):
    CHANNEL_CHOICES = [("in_app", "In-app"), ("email", "Email"), ("whatsapp", "WhatsApp")]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("sent", "Sent"),
        ("failed", "Failed"),
        ("skipped", "Skipped"),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default="in_app")
    title = models.CharField(max_length=200)
    message = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="sent")
    error_message = models.CharField(max_length=300, blank=True)
    related_type = models.CharField(max_length=60, blank=True)
    related_id = models.CharField(max_length=64, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["recipient", "read_at"])]

    def __str__(self):
        return f"{self.recipient} - {self.title}"


class ReminderRule(TimeStampedModel):
    TRIGGER_CHOICES = [
        ("expiry_before", "Days before membership expiry"),
        ("expired", "Membership expired"),
        ("due_before", "Days before payment due"),
        ("overdue", "Payment overdue"),
    ]

    name = models.CharField(max_length=120)
    trigger = models.CharField(max_length=30, choices=TRIGGER_CHOICES)
    days_offset = models.PositiveIntegerField(default=7)
    channels = models.JSONField(default=list, help_text="List of: in_app, email, whatsapp")
    template_title = models.CharField(max_length=200)
    template_message = models.TextField(
        help_text="You can use {member_name}, {plan_name}, {end_date}, {amount}, {invoice_number}."
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["trigger", "days_offset"]

    def __str__(self):
        return self.name


class ReminderLog(TimeStampedModel):
    rule = models.ForeignKey(ReminderRule, null=True, blank=True, on_delete=models.SET_NULL)
    member = models.ForeignKey("members.MemberProfile", on_delete=models.CASCADE, related_name="reminder_logs")
    subscription = models.ForeignKey(
        "memberships.MemberSubscription", null=True, blank=True, on_delete=models.SET_NULL
    )
    payment = models.ForeignKey(
        "payments.Payment", null=True, blank=True, on_delete=models.SET_NULL
    )
    channel = models.CharField(max_length=20)
    dedupe_key = models.CharField(max_length=160, unique=True)
    status = models.CharField(max_length=20, default="sent")
    error_message = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["member", "created_at"])]
