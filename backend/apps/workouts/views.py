from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsMember, IsTrainerOrAdmin

from .models import WorkoutAssignment, WorkoutPlan
from .serializers import (
    MemberWorkoutSerializer,
    WorkoutAssignmentSerializer,
    WorkoutPlanSerializer,
)


class WorkoutPlanAdminViewSet(viewsets.ModelViewSet):
    queryset = WorkoutPlan.objects.select_related("trainer").prefetch_related("days__exercises")
    serializer_class = WorkoutPlanSerializer
    permission_classes = [IsTrainerOrAdmin]
    filterset_fields = ["is_active", "is_template", "trainer"]
    search_fields = ["name", "description"]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class WorkoutAssignmentAdminViewSet(viewsets.ModelViewSet):
    queryset = WorkoutAssignment.objects.select_related("member__user", "plan")
    serializer_class = WorkoutAssignmentSerializer
    permission_classes = [IsTrainerOrAdmin]
    filterset_fields = ["member", "plan"]
    search_fields = ["member__user__email", "member__user__first_name", "plan__name"]

    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)


class MyWorkoutsView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        today = timezone.localdate()
        assignments = WorkoutAssignment.objects.filter(
            member=request.user.member_profile
        ).select_related("plan__trainer").prefetch_related("plan__days__exercises")
        current = assignments.filter(start_date__lte=today).filter(
            Q(end_date__isnull=True) | Q(end_date__gte=today)
        )
        return Response(
            {
                "current": MemberWorkoutSerializer(current, many=True).data,
                "history": MemberWorkoutSerializer(assignments[:30], many=True).data,
            }
        )
