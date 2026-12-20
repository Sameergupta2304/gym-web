from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class WorkoutPlan(TimeStampedModel):
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    trainer = models.ForeignKey(
        "trainers.TrainerProfile", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="workout_plans",
    )
    is_template = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class WorkoutDay(models.Model):
    plan = models.ForeignKey(WorkoutPlan, on_delete=models.CASCADE, related_name="days")
    day_number = models.PositiveIntegerField(default=1)
    label = models.CharField(max_length=120, default="Training day")
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["day_number"]
        constraints = [
            models.UniqueConstraint(fields=["plan", "day_number"], name="unique_workout_day")
        ]

    def __str__(self):
        return f"{self.plan.name} - Day {self.day_number}"


class Exercise(models.Model):
    day = models.ForeignKey(WorkoutDay, on_delete=models.CASCADE, related_name="exercises")
    name = models.CharField(max_length=150)
    sets = models.PositiveIntegerField(default=3)
    reps = models.CharField(max_length=20, default="10")
    rest_seconds = models.PositiveIntegerField(default=60)
    notes = models.CharField(max_length=300, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name


class WorkoutAssignment(TimeStampedModel):
    member = models.ForeignKey(
        "members.MemberProfile", on_delete=models.CASCADE, related_name="workout_assignments"
    )
    plan = models.ForeignKey(
        WorkoutPlan, on_delete=models.PROTECT, related_name="assignments"
    )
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
                name="workout_assignment_end_after_start",
            )
        ]

    def __str__(self):
        return f"{self.member} - {self.plan.name}"
