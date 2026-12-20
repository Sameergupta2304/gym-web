from django.contrib import admin

from .models import TrainerProfile


@admin.register(TrainerProfile)
class TrainerProfileAdmin(admin.ModelAdmin):
    list_display = ["full_name", "is_active", "display_order"]
    list_filter = ["is_active"]
    prepopulated_fields = {}
