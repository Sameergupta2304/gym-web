import uuid

from django.conf import settings
from django.core.cache import cache
from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class GymSettings(models.Model):
    """Singleton holding every configurable business detail.

    Nothing about the gym (address, prices, hours, contact) is hardcoded in
    the frontend: it is all read from this record through the public API.
    """

    singleton_id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    gym_name = models.CharField(max_length=120, default="GROW UP")
    tagline = models.CharField(max_length=160, default="GROW STRONGER. EVERY SINGLE DAY.")
    logo = models.ImageField(upload_to="brand/", blank=True, null=True)
    address = models.TextField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    whatsapp_number = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    map_url = models.URLField(blank=True)
    opening_hours = models.JSONField(default=dict, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    currency = models.CharField(max_length=8, default="INR")
    timezone = models.CharField(max_length=64, default="Asia/Kolkata")
    # Business rules kept as structured JSON so admins can tune them.
    membership_rules = models.JSONField(default=dict, blank=True)
    trial_booking_rules = models.JSONField(default=dict, blank=True)
    payment_settings = models.JSONField(default=dict, blank=True)
    notification_settings = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Gym settings"
        verbose_name_plural = "Gym settings"

    def __str__(self):
        return self.gym_name

    def save(self, *args, **kwargs):
        self.singleton_id = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls) -> "GymSettings":
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Facility(TimeStampedModel):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="facilities/", blank=True, null=True)
    icon = models.CharField(max_length=64, blank=True, help_text="Lucide icon name")
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name_plural = "facilities"

    def __str__(self):
        return self.name


class GalleryImage(TimeStampedModel):
    image = models.ImageField(upload_to="gallery/")
    caption = models.CharField(max_length=200, blank=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return self.caption or f"Gallery image {self.pk}"


class Testimonial(TimeStampedModel):
    """Only genuine, administrator-supplied testimonials are shown.

    Records are inactive by default so the public site never displays
    fabricated social proof.
    """

    author_name = models.CharField(max_length=120)
    role = models.CharField(max_length=120, blank=True)
    quote = models.TextField()
    rating = models.PositiveSmallIntegerField(default=5)
    is_active = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.author_name} testimonial"


class AuditLog(models.Model):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_logs",
    )
    action = models.CharField(max_length=80)
    entity_type = models.CharField(max_length=80, blank=True)
    entity_id = models.CharField(max_length=64, blank=True)
    changes = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["entity_type", "entity_id"]),
            models.Index(fields=["action", "created_at"]),
        ]

    def __str__(self):
        return f"{self.action} {self.entity_type}:{self.entity_id}"


class OneTimeToken(models.Model):
    """Short-lived, single-use token for password reset flows."""

    PURPOSE_PASSWORD_RESET = "password_reset"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    purpose = models.CharField(max_length=40, default=PURPOSE_PASSWORD_RESET)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def is_valid(self) -> bool:
        from django.utils import timezone

        return self.used_at is None and self.expires_at > timezone.now()
