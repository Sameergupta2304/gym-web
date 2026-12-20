from django.urls import path

from . import views

urlpatterns = [
    path("settings/", views.AdminSettingsView.as_view(), name="admin-settings-alias"),
    path("dashboard/", views.AdminDashboardView.as_view(), name="admin-dashboard"),
]
