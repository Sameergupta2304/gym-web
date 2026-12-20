import csv
from datetime import date

from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsMember, IsReceptionOrAdmin
from apps.core.utils import log_audit
from apps.members.models import MemberProfile
from apps.memberships.serializers import MemberSubscriptionSerializer
from apps.memberships.services import expire_overdue_subscriptions

from .models import Attendance
from .serializers import (
    AttendanceCorrectionSerializer,
    AttendanceSerializer,
    CheckOutSerializer,
    ManualCheckInSerializer,
    MyAttendanceSerializer,
    QrCheckInSerializer,
)
from .services import CheckInError, check_in_member, check_out, make_qr_token, read_qr_token


def _find_member(member_id=None, query=None):
    qs = MemberProfile.objects.select_related("user")
    if member_id:
        return qs.filter(pk=member_id).first()
    if query:
        return qs.filter(
            Q(user__email__iexact=query) | Q(user__phone=query)
            | Q(user__first_name__icontains=query) | Q(user__last_name__icontains=query)
        ).first()
    return None


def _check_in_response(member, attendance):
    subscription = member.current_subscription
    return {
        "detail": f"{member.user.display_name} checked in.",
        "attendance": AttendanceSerializer(attendance).data,
        "membership": MemberSubscriptionSerializer(subscription).data if subscription else None,
        "member": {
            "id": member.pk,
            "name": member.user.display_name,
            "email": member.user.email,
            "phone": member.user.phone,
        },
    }


class MyAttendanceView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        records = Attendance.objects.filter(member=request.user.member_profile)
        today = timezone.localdate()
        month_start = today.replace(day=1)
        monthly = (
            records.filter(check_in__date__gte=month_start)
            .annotate(day=TruncDate("check_in"))
            .values("day")
            .annotate(count=Count("id"))
            .order_by("day")
        )
        return Response(
            {
                "total_visits": records.count(),
                "visits_this_month": records.filter(check_in__date__gte=month_start).count(),
                "recent": MyAttendanceSerializer(records[:30], many=True).data,
                "calendar": [
                    {"date": str(row["day"]), "count": row["count"]} for row in monthly
                ],
            }
        )


class QrTokenView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        token = make_qr_token(request.user.member_profile)
        return Response({"token": token, "max_age_days": 90})


class CheckInView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def post(self, request):
        serializer = ManualCheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = _find_member(data.get("member_id"), data.get("query"))
        if member is None:
            return Response({"detail": "Member not found."}, status=404)
        override = data.get("override", False)
        if override and request.user.role != "admin" and not request.user.is_superuser:
            return Response({"detail": "Only an administrator can override membership checks."}, status=403)
        expire_overdue_subscriptions()
        try:
            attendance = check_in_member(
                member=member, source="manual", recorded_by=request.user,
                override=override, note=data.get("note", ""),
            )
        except CheckInError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_check_in_response(member, attendance), status=201)


class QrCheckInView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def post(self, request):
        serializer = QrCheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            member_id = read_qr_token(serializer.validated_data["token"])
        except CheckInError as exc:
            return Response({"detail": str(exc)}, status=400)
        member = _find_member(member_id=member_id)
        if member is None:
            return Response({"detail": "Member not found."}, status=404)
        try:
            attendance = check_in_member(member=member, source="qr", recorded_by=request.user)
        except CheckInError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_check_in_response(member, attendance), status=201)


class CheckOutView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def post(self, request):
        serializer = CheckOutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        attendance = Attendance.objects.filter(
            pk=serializer.validated_data["attendance_id"]
        ).first()
        if attendance is None:
            return Response({"detail": "Attendance record not found."}, status=404)
        try:
            check_out(attendance)
        except CheckInError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(AttendanceSerializer(attendance).data)


class TodayAttendanceView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def get(self, request):
        today = timezone.localdate()
        records = Attendance.objects.filter(check_in__date=today).select_related("member__user")
        return Response(
            {
                "date": str(today),
                "count": records.count(),
                "currently_in": records.filter(check_out__isnull=True).count(),
                "records": AttendanceSerializer(records, many=True).data,
            }
        )


class AttendanceAdminViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Attendance.objects.select_related("member__user", "recorded_by").all()
    serializer_class = AttendanceSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["source"]

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get("date"):
            qs = qs.filter(check_in__date=params["date"])
        if params.get("date_from"):
            qs = qs.filter(check_in__date__gte=params["date_from"])
        if params.get("date_to"):
            qs = qs.filter(check_in__date__lte=params["date_to"])
        if params.get("member"):
            qs = qs.filter(member_id=params["member"])
        if params.get("q"):
            q = params["q"]
            qs = qs.filter(
                Q(member__user__email__icontains=q)
                | Q(member__user__phone__icontains=q)
                | Q(member__user__first_name__icontains=q)
                | Q(member__user__last_name__icontains=q)
            )
        return qs

    @action(detail=True, methods=["post"])
    def correct(self, request, pk=None):
        attendance = self.get_object()
        serializer = AttendanceCorrectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        before = {"check_in": str(attendance.check_in), "check_out": str(attendance.check_out)}
        for field in ("check_in", "check_out"):
            if field in serializer.validated_data:
                setattr(attendance, field, serializer.validated_data[field])
        if attendance.check_out and attendance.check_out < attendance.check_in:
            raise ValidationError({"check_out": "Check-out must be after check-in."})
        attendance.save()
        log_audit(
            request.user, "attendance.correct", attendance,
            {"before": before, "reason": serializer.validated_data["reason"]}, request,
        )
        return Response(AttendanceSerializer(attendance).data)

    @action(detail=False, methods=["get"])
    def export(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="attendance.csv"'
        writer = csv.writer(response)
        writer.writerow(["id", "member_email", "member_name", "check_in", "check_out", "source"])
        for record in queryset.iterator():
            writer.writerow([
                record.pk, record.member.user.email, record.member.user.display_name,
                timezone.localtime(record.check_in).isoformat(),
                timezone.localtime(record.check_out).isoformat() if record.check_out else "",
                record.source,
            ])
        return response
