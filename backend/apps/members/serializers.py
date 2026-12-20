from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import MemberProfile

User = get_user_model()


class MemberProfileSerializer(serializers.ModelSerializer):
    """Fields a member may read and edit about themselves."""

    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", required=False, allow_blank=True)
    first_name = serializers.CharField(source="user.first_name", required=False, allow_blank=True)
    last_name = serializers.CharField(source="user.last_name", required=False, allow_blank=True)
    full_name = serializers.CharField(source="user.display_name", read_only=True)
    profile_photo_url = serializers.SerializerMethodField()
    account_status = serializers.CharField(source="user.status", read_only=True)

    class Meta:
        model = MemberProfile
        fields = [
            "id", "email", "phone", "first_name", "last_name", "full_name",
            "date_of_birth", "gender", "address", "emergency_contact_name",
            "emergency_contact_phone", "profile_photo", "profile_photo_url",
            "account_status", "approved_at", "created_at",
        ]
        extra_kwargs = {"profile_photo": {"write_only": True, "required": False}}
        read_only_fields = ["id", "approved_at", "created_at", "account_status"]

    def get_profile_photo_url(self, obj):
        if not obj.profile_photo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.profile_photo.url) if request else obj.profile_photo.url

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        instance = super().update(instance, validated_data)
        if user_data:
            user = instance.user
            for field, value in user_data.items():
                setattr(user, field, value)
            user.save(update_fields=list(user_data.keys()))
        return instance


class MemberAdminSerializer(serializers.ModelSerializer):
    """Full member record for administrators."""

    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    full_name = serializers.CharField(source="user.display_name", read_only=True)
    account_status = serializers.CharField(source="user.status", read_only=True)
    role = serializers.CharField(source="user.role", read_only=True)
    membership_status = serializers.SerializerMethodField()
    current_plan = serializers.SerializerMethodField()
    membership_end = serializers.SerializerMethodField()
    current_subscription_id = serializers.SerializerMethodField()

    class Meta:
        model = MemberProfile
        fields = [
            "id", "user_id", "email", "phone", "full_name", "date_of_birth", "gender",
            "address", "emergency_contact_name", "emergency_contact_phone",
            "account_status", "role", "membership_status", "current_plan",
            "membership_end", "current_subscription_id", "notes", "source",
            "approved_at", "rejected_reason", "created_at",
        ]

    def get_membership_status(self, obj):
        sub = obj.current_subscription
        return sub.status if sub else "none"

    def get_current_plan(self, obj):
        sub = obj.current_subscription
        return sub.plan_name_snapshot if sub else None

    def get_membership_end(self, obj):
        sub = obj.current_subscription
        return sub.end_date if sub else None

    def get_current_subscription_id(self, obj):
        sub = obj.current_subscription
        return sub.pk if sub else None


class MemberReceptionSerializer(serializers.ModelSerializer):
    """Limited view for front-desk staff."""

    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    full_name = serializers.CharField(source="user.display_name", read_only=True)
    account_status = serializers.CharField(source="user.status", read_only=True)

    class Meta:
        model = MemberProfile
        fields = ["id", "email", "phone", "full_name", "account_status", "profile_photo"]


class ApprovalActionSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=300)
