from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.utils import generate_reference


class VisitorBooking(TimeStampedModel):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("confirmed", "Confirmed"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
        ("no_show", "No-show"),
    ]
    SOURCE_CHOICES = [("website", "Website"), ("walk_in", "Walk-in"), ("phone", "Phone"), ("reception", "Reception")]

    reference = models.CharField(max_length=20, unique=True, blank=True, editable=False)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, db_index=True)
    email = models.EmailField(blank=True)
    preferred_date = models.DateField()
    time_slot = models.CharField(max_length=40)
    fitness_goal = models.CharField(max_length=200, blank=True)
    notes = models.TextField(blank=True)
    consent_contact = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="website")
    admin_notes = models.TextField(blank=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    converted_member = models.ForeignKey(
        "members.MemberProfile", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="trial_bookings",
    )

    class Meta:
        ordering = ["-preferred_date", "-created_at"]
        indexes = [
            models.Index(fields=["status", "preferred_date"]),
            models.Index(fields=["phone", "preferred_date"]),
        ]

    def __str__(self):
        return f"{self.reference} {self.full_name}"

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = generate_reference("TRL")
        super().save(*args, **kwargs)


class VisitorEnquiry(TimeStampedModel):
    FOLLOW_UP_CHOICES = [
        ("new", "New"),
        ("contacted", "Contacted"),
        ("converted", "Converted"),
        ("closed", "Closed"),
    ]

    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, db_index=True)
    email = models.EmailField(blank=True)
    message = models.TextField(blank=True)
    source = models.CharField(max_length=40, default="website")
    internal_notes = models.TextField(blank=True)
    follow_up_status = models.CharField(max_length=20, choices=FOLLOW_UP_CHOICES, default="new")
    assigned_staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="assigned_enquiries",
    )

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "visitor enquiries"

    def __str__(self):
        return f"{self.full_name} ({self.phone})"


class WalkInVisit(TimeStampedModel):
    FOLLOW_UP_CHOICES = VisitorEnquiry.FOLLOW_UP_CHOICES

    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, db_index=True)
    visit_date = models.DateField()
    purpose = models.CharField(max_length=120, blank=True)
    enquiry_notes = models.TextField(blank=True)
    assigned_staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="assigned_walkins",
    )
    follow_up_status = models.CharField(max_length=20, choices=FOLLOW_UP_CHOICES, default="new")
    converted_member = models.ForeignKey(
        "members.MemberProfile", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="walkin_visits",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="created_walkins",
    )

    class Meta:
        ordering = ["-visit_date", "-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.visit_date})"
