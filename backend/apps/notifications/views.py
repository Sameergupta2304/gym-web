from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin, IsMember
from apps.core.utils import log_audit

from .models import Announcement, Notification, NotificationPreference, ReminderLog, ReminderRule
from .serializers import (
    AnnouncementSerializer,
    NotificationPreferenceSerializer,
    NotificationSerializer,
    ReminderLogSerializer,
    ReminderRuleSerializer,
)
from .services import send_reminders


class MyAnnouncementsView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        now = timezone.now()
        announcements = Announcement.objects.filter(
            is_active=True,
            audience__in=["all", "members"],
        ).filter(Q(publish_at__isnull=True) | Q(publish_at__lte=now)).filter(
            Q(expires_at__isnull=True) | Q(expires_at__gt=now)
        )
        return Response(AnnouncementSerializer(announcements, many=True).data)


class MyNotificationViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    permission_classes = [IsMember]
    serializer_class = NotificationSerializer
    queryset = Notification.objects.none()

    def get_queryset(self):
        return Notification.objects.filter(
            recipient=self.request.user, channel="in_app"
        )

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        count = self.get_queryset().filter(read_at__isnull=True).count()
        return Response({"unread": count})

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notification = self.get_object()
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at", "updated_at"])
        return Response(NotificationSerializer(notification).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(read_at__isnull=True).update(read_at=timezone.now())
        return Response({"updated": updated})


class MyNotificationPreferenceView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        prefs, _ = NotificationPreference.objects.get_or_create(user=request.user)
        return Response(NotificationPreferenceSerializer(prefs).data)

    def patch(self, request):
        prefs, _ = NotificationPreference.objects.get_or_create(user=request.user)
        serializer = NotificationPreferenceSerializer(prefs, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AnnouncementAdminViewSet(viewsets.ModelViewSet):
    queryset = Announcement.objects.select_related("created_by").all()
    serializer_class = AnnouncementSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["audience", "is_active"]
    search_fields = ["title", "message"]

    def perform_create(self, serializer):
        announcement = serializer.save(created_by=self.request.user)
        log_audit(self.request.user, "announcement.create", announcement, {}, self.request)


class ReminderRuleAdminViewSet(viewsets.ModelViewSet):
    queryset = ReminderRule.objects.all()
    serializer_class = ReminderRuleSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["trigger", "is_active"]

    @action(detail=False, methods=["post"], url_path="run-now")
    def run_now(self, request):
        result = send_reminders()
        log_audit(request.user, "reminders.run", None, result, request)
        return Response(result)


class ReminderLogAdminViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ReminderLog.objects.select_related("member__user", "rule").all()
    serializer_class = ReminderLogSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["channel", "status"]
