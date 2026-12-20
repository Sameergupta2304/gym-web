from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("", views.MemberAdminViewSet, basename="members")

urlpatterns = [
    path("me/", views.MyProfileView.as_view(), name="member-me"),
    path("me/overview/", views.MemberOverviewView.as_view(), name="member-overview"),
    path("", include(router.urls)),
]
