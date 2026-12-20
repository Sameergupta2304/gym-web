from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsMember, IsTrainerOrAdmin

from .models import DietAssignment, DietPlan
from .serializers import (
    DietAssignmentSerializer,
    DietPlanSerializer,
    MemberDietSerializer,
)


class DietPlanAdminViewSet(viewsets.ModelViewSet):
    queryset = DietPlan.objects.prefetch_related("meals__items")
    serializer_class = DietPlanSerializer
    permission_classes = [IsTrainerOrAdmin]
    filterset_fields = ["is_active", "is_template"]
    search_fields = ["name", "description"]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class DietAssignmentAdminViewSet(viewsets.ModelViewSet):
    queryset = DietAssignment.objects.select_related("member__user", "plan")
    serializer_class = DietAssignmentSerializer
    permission_classes = [IsTrainerOrAdmin]
    filterset_fields = ["member", "plan"]
    search_fields = ["member__user__email", "member__user__first_name", "plan__name"]

    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)


class MyDietView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        today = timezone.localdate()
        assignments = DietAssignment.objects.filter(
            member=request.user.member_profile
        ).select_related("plan").prefetch_related("plan__meals__items")
        current = assignments.filter(start_date__lte=today).filter(
            Q(end_date__isnull=True) | Q(end_date__gte=today)
        )
        return Response(
            {
                "current": MemberDietSerializer(current, many=True).data,
                "history": MemberDietSerializer(assignments[:30], many=True).data,
            }
        )
