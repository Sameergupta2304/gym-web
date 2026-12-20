from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/plans", views.WorkoutPlanAdminViewSet, basename="workout-plans")
router.register("admin/assignments", views.WorkoutAssignmentAdminViewSet, basename="workout-assignments")

urlpatterns = [
    path("me/", views.MyWorkoutsView.as_view(), name="workouts-me"),
    path("", include(router.urls)),
]
