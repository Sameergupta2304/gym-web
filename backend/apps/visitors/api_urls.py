from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/bookings", views.BookingAdminViewSet, basename="admin-bookings")
router.register("admin/walk-ins", views.WalkInAdminViewSet, basename="admin-walk-ins")
router.register("admin/enquiries", views.EnquiryAdminViewSet, basename="admin-enquiries")

urlpatterns = [
    path("public/trial-bookings/", views.PublicTrialBookingView.as_view(), name="public-trial-bookings"),
    path("public/booking-status/", views.PublicBookingStatusView.as_view(), name="public-booking-status"),
    path("public/enquiries/", views.PublicEnquiryView.as_view(), name="public-enquiries"),
    path("reception/today/", views.ReceptionTodayView.as_view(), name="reception-today"),
    path("", include(router.urls)),
]
