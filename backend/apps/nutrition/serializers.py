from django.db import transaction
from rest_framework import serializers

from .models import DietAssignment, DietPlan, FoodItem, Meal


class FoodItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodItem
        fields = ["id", "name", "portion", "notes", "order"]
        read_only_fields = ["id"]


class MealSerializer(serializers.ModelSerializer):
    items = FoodItemSerializer(many=True, required=False)

    class Meta:
        model = Meal
        fields = ["id", "name", "time", "notes", "order", "items"]
        read_only_fields = ["id"]


class DietPlanSerializer(serializers.ModelSerializer):
    meals = MealSerializer(many=True, required=False)

    class Meta:
        model = DietPlan
        fields = [
            "id", "name", "description", "notes", "is_template", "is_active",
            "meals", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def _write_meals(self, plan, meals_data):
        plan.meals.all().delete()
        for meal_data in meals_data:
            items = meal_data.pop("items", [])
            meal = Meal.objects.create(plan=plan, **meal_data)
            FoodItem.objects.bulk_create([FoodItem(meal=meal, **item) for item in items])

    @transaction.atomic
    def create(self, validated_data):
        meals = validated_data.pop("meals", [])
        plan = DietPlan.objects.create(**validated_data)
        self._write_meals(plan, meals)
        return plan

    @transaction.atomic
    def update(self, instance, validated_data):
        meals = validated_data.pop("meals", None)
        instance = super().update(instance, validated_data)
        if meals is not None:
            self._write_meals(instance, meals)
        return instance


class DietAssignmentSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    plan_name = serializers.CharField(source="plan.name", read_only=True)

    class Meta:
        model = DietAssignment
        fields = [
            "id", "member", "member_name", "plan", "plan_name", "start_date",
            "end_date", "notes", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class MemberDietSerializer(serializers.ModelSerializer):
    plan_detail = DietPlanSerializer(source="plan", read_only=True)

    class Meta:
        model = DietAssignment
        fields = ["id", "plan_detail", "start_date", "end_date", "notes", "created_at"]
