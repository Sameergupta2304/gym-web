from django.db import transaction
from rest_framework import serializers

from .models import MemberSubscription, MembershipHistory, MembershipPlan


class MembershipPlanSerializer(serializers.ModelSerializer):
    display_duration = serializers.CharField(read_only=True)

    class Meta:
        model = MembershipPlan
        fields = [
            "id", "name", "description", "duration_days", "duration_label",
            "display_duration", "price", "joining_fee", "benefits", "conditions",
            "is_active", "display_order", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class PublicMembershipPlanSerializer(serializers.ModelSerializer):
    display_duration = serializers.CharField(read_only=True)

    class Meta:
        model = MembershipPlan
        fields = [
            "id", "name", "description", "duration_days", "display_duration",
            "price", "joining_fee", "benefits", "conditions",
        ]


class MembershipHistorySerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.display_name", read_only=True, default="")

    class Meta:
        model = MembershipHistory
        fields = ["id", "action", "from_status", "to_status", "note", "actor_name", "created_at"]


class MemberSubscriptionSerializer(serializers.ModelSerializer):
    plan_name = serializers.CharField(source="plan.name", read_only=True)
    benefits = serializers.JSONField(source="plan.benefits", read_only=True)
    days_remaining = serializers.IntegerField(read_only=True)
    payment_status = serializers.SerializerMethodField()

    class Meta:
        model = MemberSubscription
        fields = [
            "id", "plan", "plan_name", "benefits", "status", "start_date", "end_date",
            "price_snapshot", "duration_days_snapshot", "days_remaining",
            "payment_status", "activated_at", "created_at",
        ]

    def get_payment_status(self, obj):
        payments = obj.payments.all()
        if payments.filter(status="success").exists():
            return "paid"
        if payments.filter(status="pending").exists():
            return "pending"
        return "unpaid"


class AdminSubscriptionSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    member_email = serializers.CharField(source="member.user.email", read_only=True)
    member_phone = serializers.CharField(source="member.user.phone", read_only=True)
    plan_name = serializers.CharField(source="plan.name", read_only=True)

    class Meta:
        model = MemberSubscription
        fields = [
            "id", "member", "member_name", "member_email", "member_phone", "plan",
            "plan_name", "status", "start_date", "end_date", "plan_name_snapshot",
            "price_snapshot", "duration_days_snapshot", "activated_at", "notes",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "plan_name_snapshot", "price_snapshot", "duration_days_snapshot",
            "activated_at", "created_at", "updated_at",
        ]


class SubscribeSerializer(serializers.Serializer):
    plan_id = serializers.IntegerField()
    start_date = serializers.DateField(required=False)

    def validate_plan_id(self, value):
        if not MembershipPlan.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("This membership plan is not available.")
        return value


class AssignMembershipSerializer(serializers.Serializer):
    member_id = serializers.IntegerField()
    plan_id = serializers.IntegerField()
    start_date = serializers.DateField(required=False)
    price = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    activate = serializers.BooleanField(default=False)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=300)

    def validate_member_id(self, value):
        from apps.members.models import MemberProfile

        if not MemberProfile.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Member not found.")
        return value

    def validate_plan_id(self, value):
        if not MembershipPlan.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Plan not found.")
        return value


class ExtendMembershipSerializer(serializers.Serializer):
    days = serializers.IntegerField(min_value=1, max_value=730)
    note = serializers.CharField(required=False, allow_blank=True, max_length=300)
