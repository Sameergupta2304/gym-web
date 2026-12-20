from rest_framework import serializers

from .models import Facility, GalleryImage, GymSettings, Testimonial


class PublicSettingsSerializer(serializers.ModelSerializer):
    """Safe subset of settings exposed to the public website."""

    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = GymSettings
        fields = [
            "gym_name",
            "tagline",
            "logo_url",
            "address",
            "phone",
            "whatsapp_number",
            "email",
            "map_url",
            "opening_hours",
            "social_links",
            "currency",
            "timezone",
            "trial_booking_rules",
            "payment_settings",
        ]

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        request = self.context.get("request")
        url = obj.logo.url
        return request.build_absolute_uri(url) if request else url

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Only expose the non-sensitive, presentation-level payment config.
        settings = instance.payment_settings or {}
        data["payment_settings"] = {
            "online_enabled": bool(settings.get("online_enabled", False)),
            "manual_methods": settings.get(
                "manual_methods", ["cash", "upi", "bank_transfer", "other"]
            ),
            "gateway": settings.get("gateway", "razorpay"),
        }
        rules = instance.trial_booking_rules or {}
        data["trial_booking_rules"] = {
            "allowed_slots": rules.get("allowed_slots", []),
            "max_days_ahead": rules.get("max_days_ahead"),
            "min_notice_hours": rules.get("min_notice_hours"),
        }
        return data


class GymSettingsAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = GymSettings
        fields = [
            "gym_name",
            "tagline",
            "logo",
            "address",
            "phone",
            "whatsapp_number",
            "email",
            "map_url",
            "opening_hours",
            "social_links",
            "currency",
            "timezone",
            "membership_rules",
            "trial_booking_rules",
            "payment_settings",
            "notification_settings",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class FacilitySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Facility
        fields = [
            "id", "name", "description", "image", "image_url", "icon",
            "display_order", "is_active", "created_at", "updated_at",
        ]
        extra_kwargs = {"image": {"write_only": True, "required": False}}

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class GalleryImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = GalleryImage
        fields = ["id", "image", "image_url", "caption", "display_order", "is_active"]
        extra_kwargs = {"image": {"write_only": True}}

    def get_image_url(self, obj):
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class TestimonialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Testimonial
        fields = ["id", "author_name", "role", "quote", "rating", "is_active", "created_at"]
