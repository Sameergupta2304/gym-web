from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin", views.TrainerAdminViewSet, basename="admin-trainers")

urlpatterns = [
    path("public/", views.PublicTrainerListView.as_view(), name="public-trainers"),
    path("", include(router.urls)),
]
