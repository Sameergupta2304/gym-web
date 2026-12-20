from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/plans", views.DietPlanAdminViewSet, basename="diet-plans")
router.register("admin/assignments", views.DietAssignmentAdminViewSet, basename="diet-assignments")

urlpatterns = [
    path("me/", views.MyDietView.as_view(), name="diet-me"),
    path("", include(router.urls)),
]
