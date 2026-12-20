from rest_framework import serializers

from .models import Announcement, Notification, NotificationPreference, ReminderLog, ReminderRule


class AnnouncementSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source="created_by.display_name", read_only=True, default="")

    class Meta:
        model = Announcement
        fields = [
            "id", "title", "message", "audience", "publish_at", "expires_at",
            "is_active", "created_by_name", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id", "channel", "title", "message", "status", "read_at",
            "related_type", "related_id", "created_at",
        ]
        read_only_fields = fields


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = ["in_app", "email", "whatsapp", "marketing_consent", "updated_at"]
        read_only_fields = ["updated_at"]


class ReminderRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReminderRule
        fields = [
            "id", "name", "trigger", "days_offset", "channels", "template_title",
            "template_message", "is_active", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class ReminderLogSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    rule_name = serializers.CharField(source="rule.name", read_only=True, default="")

    class Meta:
        model = ReminderLog
        fields = [
            "id", "rule", "rule_name", "member", "member_name", "channel",
            "status", "error_message", "created_at",
        ]
