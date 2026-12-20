from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("me", views.MyNotificationViewSet, basename="notifications-me")
router.register("admin/announcements", views.AnnouncementAdminViewSet, basename="admin-announcements")
router.register("admin/reminder-rules", views.ReminderRuleAdminViewSet, basename="admin-reminder-rules")
router.register("admin/reminder-logs", views.ReminderLogAdminViewSet, basename="admin-reminder-logs")

urlpatterns = [
    path("announcements/", views.MyAnnouncementsView.as_view(), name="announcements-me"),
    path("preferences/", views.MyNotificationPreferenceView.as_view(), name="notification-preferences"),
    path("", include(router.urls)),
]
