from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class DietPlan(TimeStampedModel):
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    notes = models.TextField(blank=True, help_text="Comments from the trainer or nutritionist.")
    is_template = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class Meal(models.Model):
    plan = models.ForeignKey(DietPlan, on_delete=models.CASCADE, related_name="meals")
    name = models.CharField(max_length=120)
    time = models.CharField(max_length=40, blank=True, help_text="e.g. 07:30 or 'Post-workout'")
    notes = models.CharField(max_length=300, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.plan.name} - {self.name}"


class FoodItem(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=150)
    portion = models.CharField(max_length=100, blank=True)
    notes = models.CharField(max_length=300, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name


class DietAssignment(TimeStampedModel):
    member = models.ForeignKey(
        "members.MemberProfile", on_delete=models.CASCADE, related_name="diet_assignments"
    )
    plan = models.ForeignKey(DietPlan, on_delete=models.PROTECT, related_name="assignments")
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    notes = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-start_date"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(end_date__isnull=True) | models.Q(end_date__gte=models.F("start_date")),
                name="diet_assignment_end_after_start",
            )
        ]

    def __str__(self):
        return f"{self.member} - {self.plan.name}"
