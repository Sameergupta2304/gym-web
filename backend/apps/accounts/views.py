from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.core.mail import send_mail
from django.utils import timezone
from datetime import timedelta
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.models import OneTimeToken
from apps.core.permissions import IsAdmin
from apps.core.utils import log_audit

from .models import AccountStatus, Role
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    MeSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    StaffCreateSerializer,
    StaffSerializer,
    TokenPairSerializer,
    UserSummarySerializer,
)

User = get_user_model()


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Notify administrators about the pending application (in-app + email).
        from apps.notifications.services import notify_admins

        notify_admins(
            title="New member registration",
            message=f"{user.display_name} ({user.email}) has requested a member account.",
            email_subject="New GROW UP registration awaiting approval",
            email_body=(
                f"A new registration is awaiting review:\n\n"
                f"Name: {user.display_name}\nEmail: {user.email}\nPhone: {user.phone}\n\n"
                f"Review it in the admin dashboard."
            ),
        )
        return Response(
            {
                "detail": "Registration submitted. Your account is pending administrator approval.",
                "status": AccountStatus.PENDING,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"].strip()
        password = serializer.validated_data["password"]
        user = authenticate(request, username=identifier, password=password)
        if user is None:
            # Generic message: do not reveal whether the account exists.
            return Response(
                {"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED
            )
        if user.status in {AccountStatus.REJECTED, AccountStatus.SUSPENDED}:
            return Response(
                {"detail": "This account is not available. Please contact the gym."},
                status=status.HTTP_403_FORBIDDEN,
            )
        tokens = TokenPairSerializer.for_user(user)
        return Response(
            {
                "access": tokens["access"],
                "refresh": tokens["refresh"],
                "user": MeSerializer(user, context={"request": request}).data,
            }
        )


class RefreshView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        token = request.data.get("refresh")
        if not token:
            return Response({"detail": "Refresh token required."}, status=400)
        try:
            refresh = RefreshToken(token)
            access = str(refresh.access_token)
            response = {"access": access}
            if settings.SIMPLE_JWT.get("ROTATE_REFRESH_TOKENS"):
                refresh.set_jti()
                refresh.set_exp()
                if settings.SIMPLE_JWT.get("BLACKLIST_AFTER_ROTATION"):
                    try:
                        refresh.blacklist()
                    except AttributeError:
                        pass
                response["refresh"] = str(refresh)
            return Response(response)
        except TokenError:
            return Response({"detail": "Invalid or expired refresh token."}, status=401)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get("refresh")
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass
        return Response({"detail": "Logged out."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(MeSerializer(request.user, context={"request": request}).data)

    def patch(self, request):
        allowed = {"first_name", "last_name", "phone"}
        data = {k: v for k, v in request.data.items() if k in allowed}
        serializer = UserSummarySerializer(request.user, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(MeSerializer(request.user, context={"request": request}).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"user": request.user}
        )
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["current_password"]):
            return Response({"detail": "Current password is incorrect."}, status=400)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.last_password_change = timezone.now()
        request.user.save(update_fields=["password", "last_password_change"])
        return Response({"detail": "Password updated."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower().strip()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            token = OneTimeToken.objects.create(
                user=user,
                expires_at=timezone.now() + timedelta(minutes=30),
            )
            reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token.token}"
            try:
                send_mail(
                    subject="Reset your GROW UP password",
                    message=(
                        "We received a request to reset your password.\n\n"
                        f"Open this link within 30 minutes: {reset_url}\n\n"
                        "If you did not request this, you can ignore this email."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=True,
                )
            except Exception:
                pass
        # Always the same response to avoid account enumeration.
        return Response({"detail": "If an account exists, a reset link has been sent."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = OneTimeToken.objects.filter(
            token=serializer.validated_data["token"], purpose=OneTimeToken.PURPOSE_PASSWORD_RESET
        ).select_related("user").first()
        if token is None or not token.is_valid():
            return Response({"detail": "This reset link is invalid or has expired."}, status=400)
        user = token.user
        user.set_password(serializer.validated_data["password"])
        user.last_password_change = timezone.now()
        user.save(update_fields=["password", "last_password_change"])
        token.used_at = timezone.now()
        token.save(update_fields=["used_at"])
        return Response({"detail": "Password reset successfully. You can now sign in."})


class StaffViewSet(viewsets.ModelViewSet):
    """Admin-only staff directory. Members are managed through members APIs."""

    permission_classes = [IsAdmin]
    serializer_class = StaffSerializer
    queryset = User.objects.exclude(role=Role.MEMBER)

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.request.query_params.get("role")
        if role:
            qs = qs.filter(role=role)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = StaffCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_audit(request.user, "staff.create", user, {"role": user.role}, request)
        return Response(StaffSerializer(user).data, status=201)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if instance == request.user and request.data.get("role") not in (None, Role.ADMIN):
            return Response({"detail": "You cannot remove your own administrator role."}, status=400)
        serializer.save()
        log_audit(request.user, "staff.update", instance, {"role": instance.role, "status": instance.status}, request)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance == request.user:
            return Response({"detail": "You cannot delete your own account."}, status=400)
        log_audit(request.user, "staff.delete", instance, {"email": instance.email}, request)
        return super().destroy(request, *args, **kwargs)
