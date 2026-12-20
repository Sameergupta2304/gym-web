from django.conf import settings
from django.db import models
from django.utils import timezone


class Attendance(models.Model):
    SOURCE_CHOICES = [("manual", "Manual"), ("qr", "QR code")]

    member = models.ForeignKey(
        "members.MemberProfile", on_delete=models.CASCADE, related_name="attendance"
    )
    check_in = models.DateTimeField(default=timezone.now)
    check_out = models.DateTimeField(null=True, blank=True)
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="manual")
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="recorded_attendance",
    )
    notes = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-check_in"]
        indexes = [
            models.Index(fields=["member", "check_in"]),
            models.Index(fields=["check_in"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(check_out__isnull=True) | models.Q(check_out__gte=models.F("check_in")),
                name="attendance_checkout_after_checkin",
            )
        ]

    def __str__(self):
        return f"{self.member} @ {self.check_in:%Y-%m-%d %H:%M}"

    @property
    def is_open(self) -> bool:
        return self.check_out is None
