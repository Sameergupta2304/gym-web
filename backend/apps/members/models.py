from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class MemberProfile(TimeStampedModel):
    GENDER_CHOICES = [
        ("male", "Male"),
        ("female", "Female"),
        ("other", "Other"),
        ("prefer_not_to_say", "Prefer not to say"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="member_profile"
    )
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=20, choices=GENDER_CHOICES, blank=True)
    address = models.TextField(blank=True)
    emergency_contact_name = models.CharField(max_length=120, blank=True)
    emergency_contact_phone = models.CharField(max_length=20, blank=True)
    profile_photo = models.ImageField(upload_to="members/", blank=True, null=True)
    source = models.CharField(max_length=40, default="website", blank=True)
    notes = models.TextField(blank=True, help_text="Internal staff notes. Never exposed to members.")
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_members",
    )
    rejected_reason = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.user.display_name

    @property
    def current_subscription(self):
        return (
            self.subscriptions.filter(status="active")
            .order_by("-start_date")
            .first()
        )
