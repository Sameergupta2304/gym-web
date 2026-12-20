from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsMember, IsReceptionOrAdmin
from apps.core.utils import log_audit
from apps.members.models import MemberProfile

from .models import MemberSubscription, MembershipHistory, MembershipPlan, SubscriptionStatus
from .serializers import (
    AdminSubscriptionSerializer,
    AssignMembershipSerializer,
    ExtendMembershipSerializer,
    MemberSubscriptionSerializer,
    MembershipHistorySerializer,
    MembershipPlanSerializer,
    PublicMembershipPlanSerializer,
    SubscribeSerializer,
)
from .services import (
    activate_subscription,
    cancel_subscription,
    record_history,
    renew_subscription,
    suspend_subscription,
)


class PublicPlanListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        plans = MembershipPlan.objects.filter(is_active=True)
        return Response(PublicMembershipPlanSerializer(plans, many=True).data)


class MyMembershipView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = request.user.member_profile
        subscriptions = member.subscriptions.select_related("plan").prefetch_related("payments")
        active = subscriptions.filter(status="active").order_by("-start_date").first()
        latest = subscriptions.first()
        history = (
            MembershipHistory.objects.filter(subscription__member=member)
            .select_related("actor")[:50]
        )
        return Response(
            {
                "current": MemberSubscriptionSerializer(active).data if active else None,
                "latest": MemberSubscriptionSerializer(latest).data if latest else None,
                "subscriptions": MemberSubscriptionSerializer(subscriptions[:20], many=True).data,
                "history": MembershipHistorySerializer(history, many=True).data,
            }
        )


class SubscribeView(APIView):
    permission_classes = [IsMember]

    def post(self, request):
        serializer = SubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = MembershipPlan.objects.get(pk=serializer.validated_data["plan_id"])
        member = request.user.member_profile
        start = serializer.validated_data.get("start_date") or timezone.localdate()
        active = member.subscriptions.filter(status="active").order_by("-end_date").first()
        if active and active.end_date >= start:
            start = active.end_date + timedelta(days=1)
        subscription = MemberSubscription.objects.create(
            member=member,
            plan=plan,
            start_date=start,
            end_date=start + timedelta(days=plan.duration_days),
            plan_name_snapshot=plan.name,
            price_snapshot=plan.price,
            duration_days_snapshot=plan.duration_days,
            notes="Member requested plan",
        )
        record_history(subscription, "requested", "", "pending", actor=request.user)
        return Response(MemberSubscriptionSerializer(subscription).data, status=201)


class PlanAdminViewSet(viewsets.ModelViewSet):
    queryset = MembershipPlan.objects.all()
    serializer_class = MembershipPlanSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["is_active"]
    search_fields = ["name", "description"]


class SubscriptionAdminViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MemberSubscription.objects.select_related("member__user", "plan").all()
    serializer_class = AdminSubscriptionSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["status", "plan"]
    search_fields = ["member__user__email", "member__user__first_name", "member__user__last_name"]

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        subscription = self.get_object()
        allow_overlap = request.data.get("allow_overlap", False)
        try:
            activate_subscription(subscription, actor=request.user, allow_overlap=allow_overlap)
        except DjangoValidationError as exc:
            raise ValidationError(exc.messages[0] if hasattr(exc, "messages") else str(exc))
        log_audit(request.user, "membership.activate", subscription, {"status": "active"}, request)
        from apps.notifications.services import notify_user

        notify_user(
            subscription.member.user,
            title="Membership activated",
            message=f"Your {subscription.plan_name_snapshot} membership is active until {subscription.end_date}.",
        )
        return Response(AdminSubscriptionSerializer(subscription).data)

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        subscription = self.get_object()
        try:
            suspend_subscription(subscription, actor=request.user, note=request.data.get("note", ""))
        except DjangoValidationError as exc:
            raise ValidationError(str(exc))
        log_audit(request.user, "membership.suspend", subscription, {}, request)
        return Response(AdminSubscriptionSerializer(subscription).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        subscription = self.get_object()
        cancel_subscription(subscription, actor=request.user, note=request.data.get("note", ""))
        log_audit(request.user, "membership.cancel", subscription, {}, request)
        return Response(AdminSubscriptionSerializer(subscription).data)

    @action(detail=True, methods=["post"])
    def extend(self, request, pk=None):
        subscription = self.get_object()
        serializer = ExtendMembershipSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        days = serializer.validated_data["days"]
        subscription.end_date = subscription.end_date + timedelta(days=days)
        subscription.save(update_fields=["end_date", "updated_at"])
        record_history(
            subscription, "extended", subscription.status, subscription.status,
            actor=request.user, note=serializer.validated_data.get("note", "") or f"+{days} days",
        )
        log_audit(request.user, "membership.extend", subscription, {"days": days}, request)
        return Response(AdminSubscriptionSerializer(subscription).data)

    @action(detail=True, methods=["post"])
    def renew(self, request, pk=None):
        subscription = self.get_object()
        new_sub = renew_subscription(
            subscription.plan, subscription.member, actor=request.user
        )
        log_audit(request.user, "membership.renew", new_sub, {}, request)
        return Response(AdminSubscriptionSerializer(new_sub).data, status=201)


class AssignMembershipView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = AssignMembershipSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = MemberProfile.objects.get(pk=data["member_id"])
        plan = MembershipPlan.objects.get(pk=data["plan_id"])
        start = data.get("start_date") or timezone.localdate()
        price = data.get("price") or plan.price
        subscription = MemberSubscription.objects.create(
            member=member,
            plan=plan,
            start_date=start,
            end_date=start + timedelta(days=plan.duration_days),
            plan_name_snapshot=plan.name,
            price_snapshot=price,
            duration_days_snapshot=plan.duration_days,
            created_by=request.user,
            notes=data.get("notes", ""),
        )
        record_history(subscription, "assigned", "", "pending", actor=request.user)
        if data.get("activate"):
            try:
                activate_subscription(subscription, actor=request.user)
            except DjangoValidationError as exc:
                raise ValidationError(str(exc))
        log_audit(request.user, "membership.assign", subscription, {"member": member.pk}, request)
        return Response(AdminSubscriptionSerializer(subscription).data, status=201)


class MembershipLookupView(APIView):
    """Front desk membership validity check."""

    permission_classes = [IsReceptionOrAdmin]

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        if not q:
            return Response({"detail": "Search query required."}, status=400)
        member = (
            MemberProfile.objects.select_related("user")
            .filter(
                Q(user__email__iexact=q)
                | Q(user__phone=q)
                | Q(user__first_name__icontains=q)
                | Q(user__last_name__icontains=q)
            )
            .first()
        )
        if member is None:
            return Response({"detail": "Member not found."}, status=404)
        subscription = member.current_subscription
        return Response(
            {
                "member": {
                    "id": member.pk,
                    "name": member.user.display_name,
                    "email": member.user.email,
                    "phone": member.user.phone,
                    "account_status": member.user.status,
                },
                "membership": MemberSubscriptionSerializer(subscription).data if subscription else None,
                "valid": bool(subscription and subscription.is_currently_valid),
            }
        )
