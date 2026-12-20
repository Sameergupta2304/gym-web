from django.db.models import Prefetch
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Facility, GalleryImage, GymSettings, Testimonial
from .permissions import IsAdmin, IsReceptionOrAdmin
from .serializers import (
    FacilitySerializer,
    GalleryImageSerializer,
    GymSettingsAdminSerializer,
    PublicSettingsSerializer,
    TestimonialSerializer,
)


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "growup-api"})


class PublicSettingsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(PublicSettingsSerializer(GymSettings.load(), context={"request": request}).data)


class PublicFacilityListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        facilities = Facility.objects.filter(is_active=True)
        return Response(FacilitySerializer(facilities, many=True, context={"request": request}).data)


class PublicGalleryListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        images = GalleryImage.objects.filter(is_active=True)
        return Response(GalleryImageSerializer(images, many=True, context={"request": request}).data)


class PublicTestimonialListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        items = Testimonial.objects.filter(is_active=True)
        return Response(TestimonialSerializer(items, many=True).data)


class AdminSettingsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response(GymSettingsAdminSerializer(GymSettings.load()).data)

    def patch(self, request):
        instance = GymSettings.load()
        serializer = GymSettingsAdminSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class FacilityAdminViewSet(viewsets.ModelViewSet):
    queryset = Facility.objects.all()
    serializer_class = FacilitySerializer
    permission_classes = [IsAdmin]
    pagination_class = None


class GalleryAdminViewSet(viewsets.ModelViewSet):
    queryset = GalleryImage.objects.all()
    serializer_class = GalleryImageSerializer
    permission_classes = [IsAdmin]


class TestimonialAdminViewSet(viewsets.ModelViewSet):
    queryset = Testimonial.objects.all()
    serializer_class = TestimonialSerializer
    permission_classes = [IsAdmin]


class AdminDashboardView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        from datetime import timedelta

        from django.db.models import Count, Sum
        from django.db.models.functions import TruncMonth
        from django.utils import timezone

        from apps.attendance.models import Attendance
        from apps.members.models import MemberProfile
        from apps.memberships.models import MemberSubscription
        from apps.memberships.services import expire_overdue_subscriptions
        from apps.payments.models import Payment, PaymentStatus
        from apps.visitors.models import VisitorBooking, WalkInVisit
        from .models import AuditLog

        expire_overdue_subscriptions()
        today = timezone.localdate()
        month_start = today.replace(day=1)
        active_subs = MemberSubscription.objects.filter(
            status="active", end_date__gte=today
        )

        payments = Payment.objects.filter(status=PaymentStatus.SUCCESS)
        revenue_month = payments.filter(paid_at__date__gte=month_start).aggregate(
            total=Sum("amount")
        )["total"] or 0
        pending = Payment.objects.filter(status=PaymentStatus.PENDING)
        upcoming = active_subs.filter(end_date__lte=today + timedelta(days=7)).select_related(
            "member__user"
        )[:10]

        revenue_by_month = (
            payments.annotate(month=TruncMonth("paid_at"))
            .values("month")
            .annotate(total=Sum("amount"))
            .order_by("month")[:12]
        )
        membership_distribution = list(
            MemberSubscription.objects.values("status").annotate(count=Count("id"))
        )
        recent_activity = [
            {
                "id": log.pk,
                "action": log.action,
                "actor": getattr(log.actor, "display_name", "System"),
                "entity_type": log.entity_type,
                "created_at": log.created_at,
            }
            for log in AuditLog.objects.select_related("actor")[:10]
        ]

        return Response(
            {
                "cards": {
                    "total_members": MemberProfile.objects.count(),
                    "active_members": active_subs.count(),
                    "pending_approvals": MemberProfile.objects.filter(user__status="pending").count(),
                    "expired_memberships": MemberSubscription.objects.filter(
                        status="expired"
                    ).count(),
                    "todays_attendance": Attendance.objects.filter(check_in__date=today).count(),
                    "todays_visitors": VisitorBooking.objects.filter(
                        preferred_date=today
                    ).exclude(status="cancelled").count()
                    + WalkInVisit.objects.filter(visit_date=today).count(),
                    "monthly_revenue": revenue_month,
                    "pending_payments": pending.count(),
                    "pending_payment_amount": pending.aggregate(total=Sum("amount"))["total"] or 0,
                },
                "upcoming_expiries": [
                    {
                        "id": sub.pk,
                        "member": sub.member.user.display_name,
                        "plan": sub.plan_name_snapshot,
                        "end_date": sub.end_date,
                    }
                    for sub in upcoming
                ],
                "revenue_by_month": [
                    {"month": row["month"].strftime("%Y-%m") if row["month"] else "", "total": row["total"]}
                    for row in revenue_by_month
                ],
                "membership_distribution": membership_distribution,
                "recent_activity": recent_activity,
            }
        )


class ReceptionDashboardView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def get(self, request):
        from datetime import timedelta

        from django.utils import timezone

        from apps.attendance.models import Attendance
        from apps.memberships.models import MemberSubscription
        from apps.visitors.models import VisitorBooking, VisitorEnquiry, WalkInVisit

        today = timezone.localdate()
        bookings = VisitorBooking.objects.filter(preferred_date=today).exclude(status="cancelled")
        return Response(
            {
                "date": str(today),
                "cards": {
                    "today_checkins": Attendance.objects.filter(check_in__date=today).count(),
                    "currently_in_gym": Attendance.objects.filter(
                        check_in__date=today, check_out__isnull=True
                    ).count(),
                    "expected_trial_visitors": bookings.filter(
                        status__in=["pending", "confirmed"]
                    ).count(),
                    "walk_in_visitors": WalkInVisit.objects.filter(visit_date=today).count(),
                    "pending_enquiries": VisitorEnquiry.objects.filter(
                        follow_up_status="new"
                    ).count(),
                    "memberships_expiring": MemberSubscription.objects.filter(
                        status="active", end_date__gte=today, end_date__lte=today + timedelta(days=7)
                    ).count(),
                },
            }
        )
