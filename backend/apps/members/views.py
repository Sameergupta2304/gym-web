from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsMember, IsReceptionOrAdmin
from apps.core.utils import log_audit

from .models import MemberProfile
from .serializers import (
    ApprovalActionSerializer,
    MemberAdminSerializer,
    MemberProfileSerializer,
    MemberReceptionSerializer,
)

User = get_user_model()


class MyProfileView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        profile = request.user.member_profile
        return Response(MemberProfileSerializer(profile, context={"request": request}).data)

    def patch(self, request):
        profile = request.user.member_profile
        serializer = MemberProfileSerializer(
            profile, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MemberOverviewView(APIView):
    """Compact overview for the member dashboard."""

    permission_classes = [IsMember]

    def get(self, request):
        from django.utils import timezone

        from apps.attendance.models import Attendance
        from apps.memberships.models import MemberSubscription
        from apps.memberships.serializers import MemberSubscriptionSerializer
        from apps.notifications.models import Announcement
        from apps.payments.models import Payment
        from apps.payments.serializers import PaymentSerializer
        from apps.workouts.models import WorkoutAssignment

        member = request.user.member_profile
        today = timezone.localdate()
        subscription = member.current_subscription
        latest_payment = Payment.objects.filter(member=member).order_by("-created_at").first()
        pending_payments = Payment.objects.filter(member=member, status="pending")
        attendance = Attendance.objects.filter(member=member)
        workout = (
            WorkoutAssignment.objects.filter(member=member, start_date__lte=today)
            .filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
            .select_related("plan")
            .first()
        )
        now = timezone.now()
        announcements = Announcement.objects.filter(
            is_active=True, audience__in=["all", "members"]
        ).filter(Q(publish_at__isnull=True) | Q(publish_at__lte=now)).filter(
            Q(expires_at__isnull=True) | Q(expires_at__gt=now)
        )[:5]

        return Response(
            {
                "greeting_name": request.user.display_name,
                "account_status": request.user.status,
                "membership": {
                    "status": subscription.status if subscription else "none",
                    "plan": subscription.plan_name_snapshot if subscription else None,
                    "end_date": subscription.end_date if subscription else None,
                    "days_remaining": subscription.days_remaining if subscription else None,
                    "detail": MemberSubscriptionSerializer(subscription).data if subscription else None,
                },
                "attendance": {
                    "total_visits": attendance.count(),
                    "visits_this_month": attendance.filter(check_in__date__gte=today.replace(day=1)).count(),
                    "last_visit": attendance.first().check_in if attendance.exists() else None,
                },
                "latest_payment": PaymentSerializer(latest_payment).data if latest_payment else None,
                "pending_dues": {
                    "count": pending_payments.count(),
                    "payments": PaymentSerializer(pending_payments[:5], many=True).data,
                },
                "next_workout": {
                    "id": workout.pk,
                    "plan": workout.plan.name,
                    "start_date": workout.start_date,
                }
                if workout
                else None,
                "announcements": [
                    {"id": a.pk, "title": a.title, "message": a.message, "created_at": a.created_at}
                    for a in announcements
                ],
            }
        )


class MemberAdminViewSet(viewsets.ReadOnlyModelViewSet):
    """Member directory for staff with administrator approval actions."""

    queryset = MemberProfile.objects.select_related("user", "approved_by").all()
    permission_classes = [IsReceptionOrAdmin]

    def get_permissions(self):
        if self.action in {"approve", "reject", "suspend", "reactivate", "update_notes"}:
            return [IsAdmin()]
        return super().get_permissions()

    def get_serializer_class(self):
        role = getattr(self.request.user, "role", None)
        if role == "receptionist" and self.action in {"list", "retrieve"}:
            return MemberReceptionSerializer
        return MemberAdminSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        account_status = params.get("status")
        if account_status:
            qs = qs.filter(user__status=account_status)
        membership = params.get("membership_status")
        if membership:
            qs = qs.filter(user__subscriptions__status=membership).distinct()
        q = params.get("q")
        if q:
            qs = qs.filter(
                Q(user__email__icontains=q)
                | Q(user__phone__icontains=q)
                | Q(user__first_name__icontains=q)
                | Q(user__last_name__icontains=q)
            )
        return qs

    def _notify(self, member, title, message, email_subject=None):
        from apps.notifications.services import notify_user

        notify_user(
            member.user,
            title=title,
            message=message,
            email_subject=email_subject or title,
        )

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        profile = self.get_object()
        if profile.user.status == "active":
            return Response({"detail": "This account is already active."}, status=400)
        profile.user.status = "active"
        profile.user.is_active = True
        profile.user.save(update_fields=["status", "is_active"])
        profile.approved_at = timezone.now()
        profile.approved_by = request.user
        profile.rejected_reason = ""
        profile.save(update_fields=["approved_at", "approved_by", "rejected_reason", "updated_at"])
        log_audit(request.user, "member.approve", profile.user, {"status": "active"}, request)
        self._notify(
            profile,
            "Your GROW UP account was approved",
            "Welcome! Your account is approved. A membership is required to access the gym.",
        )
        return Response(MemberAdminSerializer(profile).data)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        profile = self.get_object()
        serializer = ApprovalActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data.get("reason", "")
        profile.user.status = "rejected"
        profile.user.is_active = False
        profile.user.save(update_fields=["status", "is_active"])
        profile.rejected_reason = reason
        profile.save(update_fields=["rejected_reason", "updated_at"])
        log_audit(request.user, "member.reject", profile.user, {"reason": reason}, request)
        self._notify(
            profile,
            "Your GROW UP registration was not approved",
            reason or "Please contact the gym for more information.",
        )
        return Response(MemberAdminSerializer(profile).data)

    @action(detail=True, methods=["post"], url_path="suspend")
    def suspend(self, request, pk=None):
        profile = self.get_object()
        serializer = ApprovalActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile.user.status = "suspended"
        profile.user.is_active = False
        profile.user.save(update_fields=["status", "is_active"])
        log_audit(
            request.user, "member.suspend", profile.user,
            {"reason": serializer.validated_data.get("reason", "")}, request,
        )
        return Response(MemberAdminSerializer(profile).data)

    @action(detail=True, methods=["post"], url_path="reactivate")
    def reactivate(self, request, pk=None):
        profile = self.get_object()
        profile.user.status = "active"
        profile.user.is_active = True
        profile.user.save(update_fields=["status", "is_active"])
        log_audit(request.user, "member.reactivate", profile.user, {"status": "active"}, request)
        return Response(MemberAdminSerializer(profile).data)

    @action(detail=True, methods=["patch"], url_path="notes")
    def update_notes(self, request, pk=None):
        profile = self.get_object()
        notes = request.data.get("notes", "")
        profile.notes = notes
        profile.save(update_fields=["notes", "updated_at"])
        log_audit(request.user, "member.notes", profile.user, {}, request)
        return Response(MemberAdminSerializer(profile).data)
