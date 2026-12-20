from django.contrib import admin

from .models import MemberProfile


@admin.register(MemberProfile)
class MemberProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "source", "approved_at", "created_at"]
    search_fields = ["user__email", "user__phone", "user__first_name", "user__last_name"]
    list_filter = ["source"]
    raw_id_fields = ["user", "approved_by"]
