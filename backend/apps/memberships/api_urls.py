from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/plans", views.PlanAdminViewSet, basename="admin-plans")
router.register("admin/subscriptions", views.SubscriptionAdminViewSet, basename="admin-subscriptions")

urlpatterns = [
    path("public/plans/", views.PublicPlanListView.as_view(), name="public-plans"),
    path("me/", views.MyMembershipView.as_view(), name="membership-me"),
    path("subscribe/", views.SubscribeView.as_view(), name="membership-subscribe"),
    path("admin/assign/", views.AssignMembershipView.as_view(), name="membership-assign"),
    path("lookup/", views.MembershipLookupView.as_view(), name="membership-lookup"),
    path("", include(router.urls)),
]
