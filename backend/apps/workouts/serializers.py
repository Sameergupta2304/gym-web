from django.db import transaction
from rest_framework import serializers

from .models import Exercise, WorkoutAssignment, WorkoutDay, WorkoutPlan


class ExerciseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Exercise
        fields = ["id", "name", "sets", "reps", "rest_seconds", "notes", "order"]
        read_only_fields = ["id"]


class WorkoutDaySerializer(serializers.ModelSerializer):
    exercises = ExerciseSerializer(many=True, required=False)

    class Meta:
        model = WorkoutDay
        fields = ["id", "day_number", "label", "notes", "exercises"]
        read_only_fields = ["id"]


class WorkoutPlanSerializer(serializers.ModelSerializer):
    days = WorkoutDaySerializer(many=True, required=False)
    trainer_name = serializers.CharField(source="trainer.full_name", read_only=True, default="")

    class Meta:
        model = WorkoutPlan
        fields = [
            "id", "name", "description", "trainer", "trainer_name", "is_template",
            "is_active", "days", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def _write_days(self, plan, days_data):
        plan.days.all().delete()
        for day_data in days_data:
            exercises = day_data.pop("exercises", [])
            day = WorkoutDay.objects.create(plan=plan, **day_data)
            Exercise.objects.bulk_create([Exercise(day=day, **ex) for ex in exercises])

    @transaction.atomic
    def create(self, validated_data):
        days = validated_data.pop("days", [])
        plan = WorkoutPlan.objects.create(**validated_data)
        self._write_days(plan, days)
        return plan

    @transaction.atomic
    def update(self, instance, validated_data):
        days = validated_data.pop("days", None)
        instance = super().update(instance, validated_data)
        if days is not None:
            self._write_days(instance, days)
        return instance


class WorkoutAssignmentSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    plan_name = serializers.CharField(source="plan.name", read_only=True)

    class Meta:
        model = WorkoutAssignment
        fields = [
            "id", "member", "member_name", "plan", "plan_name", "start_date",
            "end_date", "notes", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class MemberWorkoutSerializer(serializers.ModelSerializer):
    plan_detail = WorkoutPlanSerializer(source="plan", read_only=True)

    class Meta:
        model = WorkoutAssignment
        fields = ["id", "plan_detail", "start_date", "end_date", "notes", "created_at"]
