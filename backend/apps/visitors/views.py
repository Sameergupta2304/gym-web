from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsReceptionOrAdmin
from apps.core.utils import log_audit

from .models import VisitorBooking, VisitorEnquiry, WalkInVisit
from .serializers import (
    AdminBookingSerializer,
    AdminEnquirySerializer,
    ConvertVisitorSerializer,
    EnquirySerializer,
    PublicBookingResultSerializer,
    PublicTrialBookingSerializer,
    TrialBookingStatusSerializer,
    WalkInSerializer,
)
from .services import ConversionError, convert_visitor_to_member


class PublicTrialBookingView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_write"

    def post(self, request):
        serializer = PublicTrialBookingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = serializer.save(source="website")
        return Response(
            {
                "detail": "Trial booking received. Our team will confirm it shortly.",
                "booking": PublicBookingResultSerializer(booking).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicBookingStatusView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_write"

    def post(self, request):
        serializer = TrialBookingStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        booking = VisitorBooking.objects.filter(
            reference__iexact=data["reference"].strip(), phone=data["phone"].strip()
        ).first()
        if booking is None:
            return Response(
                {"detail": "No booking found for that reference and phone number."}, status=404
            )
        return Response(PublicBookingResultSerializer(booking).data)


class PublicEnquiryView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_write"

    def post(self, request):
        serializer = EnquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        enquiry = serializer.save(source="website")
        from apps.notifications.services import notify_admins

        notify_admins(
            title="New enquiry",
            message=f"{enquiry.full_name} ({enquiry.phone}) sent an enquiry.",
        )
        return Response({"detail": "Thank you. We will get back to you soon."}, status=201)


class BookingAdminViewSet(viewsets.ModelViewSet):
    queryset = VisitorBooking.objects.select_related("handled_by", "converted_member").all()
    serializer_class = AdminBookingSerializer
    permission_classes = [IsReceptionOrAdmin]
    filterset_fields = ["status", "source", "preferred_date"]
    search_fields = ["reference", "full_name", "phone", "email"]

    def get_permissions(self):
        if self.action in {"destroy", "convert"}:
            return [IsAdmin()]
        return super().get_permissions()

    def perform_update(self, serializer):
        serializer.save(handled_by=self.request.user)

    def _set_status(self, request, booking, new_status):
        old = booking.status
        booking.status = new_status
        booking.handled_by = request.user
        booking.save(update_fields=["status", "handled_by", "updated_at"])
        log_audit(request.user, f"booking.{new_status}", booking, {"from": old, "to": new_status}, request)
        return Response(AdminBookingSerializer(booking).data)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        return self._set_status(request, self.get_object(), "confirmed")

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._set_status(request, self.get_object(), "cancelled")

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        return self._set_status(request, self.get_object(), "completed")

    @action(detail=True, methods=["post"], url_path="no-show")
    def no_show(self, request, pk=None):
        return self._set_status(request, self.get_object(), "no_show")

    @action(detail=True, methods=["post"])
    def convert(self, request, pk=None):
        booking = self.get_object()
        serializer = ConvertVisitorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            profile, created = convert_visitor_to_member(
                full_name=booking.full_name,
                phone=booking.phone,
                email=serializer.validated_data.get("email") or booking.email,
                source="trial_booking",
                actor=request.user,
            )
        except ConversionError as exc:
            return Response({"detail": str(exc)}, status=400)
        booking.converted_member = profile
        booking.status = "completed"
        booking.save(update_fields=["converted_member", "status", "updated_at"])
        log_audit(request.user, "booking.convert", booking, {"member": profile.pk}, request)
        return Response(
            {
                "detail": "Visitor converted." + (" A pending member account was created." if created else " Linked to existing member."),
                "member_id": profile.pk,
                "created": created,
            }
        )


class WalkInAdminViewSet(viewsets.ModelViewSet):
    queryset = WalkInVisit.objects.select_related("assigned_staff", "converted_member").all()
    serializer_class = WalkInSerializer
    permission_classes = [IsReceptionOrAdmin]
    filterset_fields = ["follow_up_status", "visit_date"]
    search_fields = ["full_name", "phone"]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def convert(self, request, pk=None):
        if request.user.role != "admin" and not request.user.is_superuser:
            return Response({"detail": "Only an administrator can convert to members."}, status=403)
        visit = self.get_object()
        serializer = ConvertVisitorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            profile, created = convert_visitor_to_member(
                full_name=visit.full_name,
                phone=visit.phone,
                email=serializer.validated_data.get("email", ""),
                source="walk_in",
                actor=request.user,
            )
        except ConversionError as exc:
            return Response({"detail": str(exc)}, status=400)
        visit.converted_member = profile
        visit.follow_up_status = "converted"
        visit.save(update_fields=["converted_member", "follow_up_status", "updated_at"])
        log_audit(request.user, "walkin.convert", visit, {"member": profile.pk}, request)
        return Response({"detail": "Converted.", "member_id": profile.pk, "created": created})


class EnquiryAdminViewSet(viewsets.ModelViewSet):
    queryset = VisitorEnquiry.objects.select_related("assigned_staff").all()
    serializer_class = AdminEnquirySerializer
    permission_classes = [IsReceptionOrAdmin]
    http_method_names = ["get", "patch", "head", "options"]
    filterset_fields = ["follow_up_status", "source"]
    search_fields = ["full_name", "phone", "email"]


class ReceptionTodayView(APIView):
    permission_classes = [IsReceptionOrAdmin]

    def get(self, request):
        today = timezone.localdate()
        bookings = VisitorBooking.objects.filter(preferred_date=today).exclude(status="cancelled")
        walkins = WalkInVisit.objects.filter(visit_date=today)
        enquiries = VisitorEnquiry.objects.filter(follow_up_status="new")[:10]
        return Response(
            {
                "date": str(today),
                "trial_bookings": AdminBookingSerializer(bookings, many=True).data,
                "walk_ins": WalkInSerializer(walkins, many=True).data,
                "new_enquiries": AdminEnquirySerializer(enquiries, many=True).data,
            }
        )
