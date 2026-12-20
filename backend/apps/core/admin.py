from django.contrib import admin

from .models import AuditLog, Facility, GalleryImage, GymSettings, Testimonial


@admin.register(GymSettings)
class GymSettingsAdmin(admin.ModelAdmin):
    list_display = ["gym_name", "phone", "email", "currency", "timezone"]


@admin.register(Facility)
class FacilityAdmin(admin.ModelAdmin):
    list_display = ["name", "display_order", "is_active"]
    prepopulated_fields = {}


@admin.register(GalleryImage)
class GalleryImageAdmin(admin.ModelAdmin):
    list_display = ["caption", "display_order", "is_active"]


@admin.register(Testimonial)
class TestimonialAdmin(admin.ModelAdmin):
    list_display = ["author_name", "rating", "is_active"]


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["action", "entity_type", "entity_id", "actor", "created_at"]
    readonly_fields = [field.name for field in AuditLog._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
