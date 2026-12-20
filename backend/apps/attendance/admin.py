from django.contrib import admin

from .models import Attendance


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ["member", "check_in", "check_out", "source", "recorded_by"]
    list_filter = ["source", "check_in"]
    search_fields = ["member__user__email", "member__user__first_name"]
    date_hierarchy = "check_in"
