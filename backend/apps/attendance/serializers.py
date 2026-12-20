from rest_framework import serializers

from .models import Attendance


class AttendanceSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    member_email = serializers.CharField(source="member.user.email", read_only=True)
    duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = [
            "id", "member", "member_name", "member_email", "check_in", "check_out",
            "source", "notes", "duration_minutes",
        ]
        read_only_fields = ["id", "member", "check_in", "check_out", "source", "notes"]

    def get_duration_minutes(self, obj):
        if not obj.check_out:
            return None
        return int((obj.check_out - obj.check_in).total_seconds() // 60)


class MyAttendanceSerializer(serializers.ModelSerializer):
    duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = ["id", "check_in", "check_out", "source", "duration_minutes"]

    def get_duration_minutes(self, obj):
        if not obj.check_out:
            return None
        return int((obj.check_out - obj.check_in).total_seconds() // 60)


class ManualCheckInSerializer(serializers.Serializer):
    member_id = serializers.IntegerField(required=False)
    query = serializers.CharField(required=False, allow_blank=True, help_text="Email or phone")
    override = serializers.BooleanField(default=False)
    note = serializers.CharField(required=False, allow_blank=True, max_length=300)

    def validate(self, attrs):
        if not attrs.get("member_id") and not attrs.get("query"):
            raise serializers.ValidationError("Provide a member id or a search query.")
        return attrs


class CheckOutSerializer(serializers.Serializer):
    attendance_id = serializers.IntegerField()


class QrCheckInSerializer(serializers.Serializer):
    token = serializers.CharField()


class AttendanceCorrectionSerializer(serializers.Serializer):
    check_in = serializers.DateTimeField(required=False)
    check_out = serializers.DateTimeField(required=False, allow_null=True)
    reason = serializers.CharField(max_length=300)

    def validate(self, attrs):
        if "check_in" not in attrs and "check_out" not in attrs:
            raise serializers.ValidationError("Provide at least one field to correct.")
        if attrs.get("check_in") and attrs.get("check_out") and attrs["check_out"] < attrs["check_in"]:
            raise serializers.ValidationError({"check_out": "Check-out must be after check-in."})
        return attrs
