from rest_framework import viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdmin

from .models import TrainerProfile
from .serializers import PublicTrainerSerializer, TrainerProfileSerializer


class PublicTrainerListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        trainers = TrainerProfile.objects.filter(is_active=True)
        return Response(
            PublicTrainerSerializer(trainers, many=True, context={"request": request}).data
        )


class TrainerAdminViewSet(viewsets.ModelViewSet):
    queryset = TrainerProfile.objects.select_related("user").all()
    serializer_class = TrainerProfileSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["is_active"]
    search_fields = ["full_name", "specialties"]
