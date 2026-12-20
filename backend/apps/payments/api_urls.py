from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin", views.PaymentAdminViewSet, basename="admin-payments")

urlpatterns = [
    path("me/", views.MyPaymentsView.as_view(), name="payments-me"),
    path("me/<int:pk>/", views.MyPaymentDetailView.as_view(), name="payments-me-detail"),
    path("config/", views.PaymentConfigView.as_view(), name="payments-config"),
    path("create-order/", views.CreateOrderView.as_view(), name="payments-create-order"),
    path("verify/", views.VerifyPaymentView.as_view(), name="payments-verify"),
    path("webhook/", views.RazorpayWebhookView.as_view(), name="payments-webhook"),
    path("manual/", views.ManualPaymentView.as_view(), name="payments-manual"),
    path("member-lookup/", views.MemberPaymentLookupView.as_view(), name="payments-member-lookup"),
    path("", include(router.urls)),
]
