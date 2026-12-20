from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin", views.AttendanceAdminViewSet, basename="admin-attendance")

urlpatterns = [
    path("me/", views.MyAttendanceView.as_view(), name="attendance-me"),
    path("qr-token/", views.QrTokenView.as_view(), name="attendance-qr-token"),
    path("check-in/", views.CheckInView.as_view(), name="attendance-check-in"),
    path("check-out/", views.CheckOutView.as_view(), name="attendance-check-out"),
    path("qr-check-in/", views.QrCheckInView.as_view(), name="attendance-qr-check-in"),
    path("today/", views.TodayAttendanceView.as_view(), name="attendance-today"),
    path("", include(router.urls)),
]
