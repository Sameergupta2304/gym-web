from django.contrib import admin

from .models import Announcement, Notification, ReminderLog, ReminderRule


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ["title", "audience", "is_active", "publish_at", "expires_at"]


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ["recipient", "channel", "title", "status", "created_at"]
    list_filter = ["channel", "status"]


@admin.register(ReminderRule)
class ReminderRuleAdmin(admin.ModelAdmin):
    list_display = ["name", "trigger", "days_offset", "is_active"]


@admin.register(ReminderLog)
class ReminderLogAdmin(admin.ModelAdmin):
    list_display = ["member", "rule", "channel", "status", "created_at"]
    list_filter = ["channel", "status"]
