from rest_framework.permissions import BasePermission, SAFE_METHODS


def _role(user):
    return getattr(user, "role", None)


class IsAdmin(BasePermission):
    message = "Administrator access required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or _role(user) == "admin")
        )


class IsStaffMember(BasePermission):
    """Admin, receptionist or trainer."""

    message = "Staff access required."
    allowed_roles = {"admin", "receptionist", "trainer"}

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or _role(user) in self.allowed_roles)
        )


class IsReceptionOrAdmin(BasePermission):
    message = "Reception or administrator access required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or _role(user) in {"admin", "receptionist"})
        )


class IsTrainerOrAdmin(BasePermission):
    message = "Trainer or administrator access required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or _role(user) in {"admin", "trainer"})
        )


class IsMember(BasePermission):
    """An approved, active member account.

    Pending registrations can authenticate and see their own account status
    but cannot reach member features until an admin approves them.
    """

    message = "An approved member account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and _role(user) == "member"
            and getattr(user, "status", None) == "active"
        )


class IsAdminOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or _role(user) == "admin")
        )
