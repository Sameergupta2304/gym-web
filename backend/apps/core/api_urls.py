from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/facilities", views.FacilityAdminViewSet, basename="admin-facilities")
router.register("admin/gallery", views.GalleryAdminViewSet, basename="admin-gallery")
router.register("admin/testimonials", views.TestimonialAdminViewSet, basename="admin-testimonials")

urlpatterns = [
    path("health/", views.HealthCheckView.as_view(), name="health"),
    path("public/settings/", views.PublicSettingsView.as_view(), name="public-settings"),
    path("public/facilities/", views.PublicFacilityListView.as_view(), name="public-facilities"),
    path("public/gallery/", views.PublicGalleryListView.as_view(), name="public-gallery"),
    path("public/testimonials/", views.PublicTestimonialListView.as_view(), name="public-testimonials"),
    path("admin/settings/", views.AdminSettingsView.as_view(), name="admin-settings"),
    path("reception/dashboard/", views.ReceptionDashboardView.as_view(), name="reception-dashboard"),
    path("", include(router.urls)),
    path("auth/", include("apps.accounts.auth_urls")),
    path("accounts/", include("apps.accounts.api_urls")),
    path("members/", include("apps.members.api_urls")),
    path("memberships/", include("apps.memberships.api_urls")),
    path("payments/", include("apps.payments.api_urls")),
    path("attendance/", include("apps.attendance.api_urls")),
    path("visitors/", include("apps.visitors.api_urls")),
    path("trainers/", include("apps.trainers.api_urls")),
    path("workouts/", include("apps.workouts.api_urls")),
    path("nutrition/", include("apps.nutrition.api_urls")),
    path("notifications/", include("apps.notifications.api_urls")),
    path("admin/", include("apps.core.admin_api_urls")),
]
