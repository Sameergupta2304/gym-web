from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.core.models import GymSettings

from .models import VisitorBooking, VisitorEnquiry, WalkInVisit

DEFAULT_TRIAL_RULES = {
    "max_days_ahead": 30,
    "min_notice_hours": 2,
    "allowed_slots": [
        "06:00 - 08:00", "08:00 - 10:00", "10:00 - 12:00",
        "16:00 - 18:00", "18:00 - 20:00", "20:00 - 22:00",
    ],
}


def trial_rules() -> dict:
    configured = GymSettings.load().trial_booking_rules or {}
    return {**DEFAULT_TRIAL_RULES, **configured}


class PublicTrialBookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = VisitorBooking
        fields = [
            "full_name", "phone", "email", "preferred_date", "time_slot",
            "fitness_goal", "notes", "consent_contact",
        ]

    def validate_phone(self, value):
        cleaned = "".join(ch for ch in value if ch.isdigit() or ch == "+")
        if len(cleaned.lstrip("+")) < 7:
            raise serializers.ValidationError("Enter a valid mobile number.")
        return cleaned

    def validate_consent_contact(self, value):
        if not value:
            raise serializers.ValidationError("You must consent to being contacted about your visit.")
        return value

    def validate_preferred_date(self, value):
        rules = trial_rules()
        today = timezone.localdate()
        if value < today:
            raise serializers.ValidationError("Please choose a future date.")
        if value > today + timedelta(days=int(rules["max_days_ahead"])):
            raise serializers.ValidationError(
                f"Bookings are open up to {rules['max_days_ahead']} days ahead."
            )
        return value

    def validate_time_slot(self, value):
        allowed = trial_rules().get("allowed_slots") or []
        if allowed and value not in allowed:
            raise serializers.ValidationError("Please choose one of the available time slots.")
        return value

    def validate(self, attrs):
        duplicate = VisitorBooking.objects.filter(
            phone=attrs["phone"],
            preferred_date=attrs["preferred_date"],
            time_slot=attrs["time_slot"],
            status__in=["pending", "confirmed"],
        ).exists()
        if duplicate:
            raise serializers.ValidationError(
                "A trial booking already exists for this phone number at that time."
            )
        return attrs


class TrialBookingStatusSerializer(serializers.Serializer):
    reference = serializers.CharField(max_length=30)
    phone = serializers.CharField(max_length=20)


class PublicBookingResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = VisitorBooking
        fields = ["reference", "status", "preferred_date", "time_slot", "full_name"]


class AdminBookingSerializer(serializers.ModelSerializer):
    handled_by_name = serializers.CharField(source="handled_by.display_name", read_only=True, default="")

    class Meta:
        model = VisitorBooking
        fields = [
            "id", "reference", "full_name", "phone", "email", "preferred_date",
            "time_slot", "fitness_goal", "notes", "consent_contact", "status",
            "source", "admin_notes", "handled_by_name", "converted_member",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "reference", "created_at", "updated_at", "converted_member"]


class WalkInSerializer(serializers.ModelSerializer):
    assigned_staff_name = serializers.CharField(source="assigned_staff.display_name", read_only=True, default="")

    class Meta:
        model = WalkInVisit
        fields = [
            "id", "full_name", "phone", "visit_date", "purpose", "enquiry_notes",
            "assigned_staff", "assigned_staff_name", "follow_up_status",
            "converted_member", "created_at",
        ]
        read_only_fields = ["id", "converted_member", "created_at"]

    def validate_visit_date(self, value):
        if value > timezone.localdate() + timedelta(days=1):
            raise serializers.ValidationError("Walk-in visit date cannot be in the future.")
        return value


class EnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = VisitorEnquiry
        fields = ["full_name", "phone", "email", "message"]
        extra_kwargs = {"email": {"required": False, "allow_blank": True}}

    def validate_phone(self, value):
        cleaned = "".join(ch for ch in value if ch.isdigit() or ch == "+")
        if len(cleaned.lstrip("+")) < 7:
            raise serializers.ValidationError("Enter a valid mobile number.")
        return cleaned


class AdminEnquirySerializer(serializers.ModelSerializer):
    assigned_staff_name = serializers.CharField(source="assigned_staff.display_name", read_only=True, default="")

    class Meta:
        model = VisitorEnquiry
        fields = [
            "id", "full_name", "phone", "email", "message", "source", "internal_notes",
            "follow_up_status", "assigned_staff", "assigned_staff_name", "created_at",
        ]


class ConvertVisitorSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True)
