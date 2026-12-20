from rest_framework import serializers

from .models import TrainerProfile


class TrainerProfileSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = TrainerProfile
        fields = [
            "id", "user", "full_name", "slug", "bio", "specialties", "photo",
            "photo_url", "is_active", "display_order", "created_at",
        ]
        read_only_fields = ["id", "slug", "created_at"]
        extra_kwargs = {"photo": {"write_only": True, "required": False}}

    def get_photo_url(self, obj):
        if not obj.photo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.photo.url) if request else obj.photo.url


class PublicTrainerSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = TrainerProfile
        fields = ["id", "full_name", "slug", "bio", "specialties", "photo_url", "display_order"]

    def get_photo_url(self, obj):
        if not obj.photo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.photo.url) if request else obj.photo.url
