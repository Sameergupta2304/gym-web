from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AccountStatus, Role

User = get_user_model()


def normalize_phone(value: str) -> str:
    return "".join(ch for ch in (value or "") if ch.isdigit() or ch == "+")


class UserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "phone", "username", "first_name", "last_name", "full_name", "role", "status"]
        read_only_fields = ["id", "email", "role", "status"]


class MeSerializer(UserSummarySerializer):
    member_profile = serializers.SerializerMethodField()
    trainer_profile = serializers.SerializerMethodField()

    class Meta(UserSummarySerializer.Meta):
        fields = UserSummarySerializer.Meta.fields + [
            "member_profile", "trainer_profile", "date_joined", "last_login"
        ]

    def get_member_profile(self, obj):
        profile = getattr(obj, "member_profile", None)
        if profile is None:
            return None
        from apps.members.serializers import MemberProfileSerializer

        return MemberProfileSerializer(profile, context=self.context).data

    def get_trainer_profile(self, obj):
        profile = getattr(obj, "trainer_profile", None)
        if profile is None:
            return None
        from apps.trainers.serializers import TrainerProfileSerializer

        return TrainerProfileSerializer(profile, context=self.context).data


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.ChoiceField(
        choices=["male", "female", "other", "prefer_not_to_say"], required=False, allow_blank=True
    )
    address = serializers.CharField(required=False, allow_blank=True, max_length=500)
    emergency_contact_name = serializers.CharField(required=False, allow_blank=True, max_length=120)
    emergency_contact_phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    accepted_terms = serializers.BooleanField()

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone(self, value):
        value = normalize_phone(value)
        if len(value.lstrip("+")) < 7:
            raise serializers.ValidationError("Enter a valid mobile number.")
        if User.objects.filter(phone=value).exists():
            raise serializers.ValidationError("An account with this mobile number already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        if not attrs.get("accepted_terms"):
            raise serializers.ValidationError({"accepted_terms": "You must accept the terms and privacy policy."})
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        from apps.members.models import MemberProfile

        full_name = validated_data.pop("full_name").strip()
        validated_data.pop("password_confirm")
        validated_data.pop("accepted_terms")
        password = validated_data.pop("password")
        profile_data = {
            "date_of_birth": validated_data.pop("date_of_birth", None),
            "gender": validated_data.pop("gender", ""),
            "address": validated_data.pop("address", ""),
            "emergency_contact_name": validated_data.pop("emergency_contact_name", ""),
            "emergency_contact_phone": validated_data.pop("emergency_contact_phone", ""),
        }
        first_name, _, last_name = full_name.partition(" ")
        user = User.objects.create_user(
            email=validated_data["email"],
            password=password,
            phone=validated_data["phone"],
            first_name=first_name,
            last_name=last_name,
            role=Role.MEMBER,
            status=AccountStatus.PENDING,
        )
        MemberProfile.objects.create(user=user, **profile_data)
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text="Email, mobile number or username")
    password = serializers.CharField(write_only=True)


class TokenPairSerializer(serializers.Serializer):
    access = serializers.CharField(read_only=True)
    refresh = serializers.CharField(read_only=True)
    user = MeSerializer(read_only=True)

    @staticmethod
    def for_user(user):
        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": user,
        }


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError({"new_password_confirm": "Passwords do not match."})
        validate_password(attrs["new_password"], self.context.get("user"))
        return attrs


class StaffSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "email", "phone", "first_name", "last_name", "full_name",
            "role", "status", "is_active", "date_joined", "last_login",
        ]
        read_only_fields = ["id", "date_joined", "last_login", "is_active"]


class StaffCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=[Role.ADMIN, Role.RECEPTIONIST, Role.TRAINER])
    password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        full_name = validated_data.pop("full_name").strip()
        first_name, _, last_name = full_name.partition(" ")
        return User.objects.create_user(
            first_name=first_name,
            last_name=last_name,
            status=AccountStatus.ACTIVE,
            **validated_data,
        )
