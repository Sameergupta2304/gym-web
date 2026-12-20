from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.db.models import Q


class EmailOrPhoneBackend(ModelBackend):
    """Authenticate with either the account email or the phone number."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        User = get_user_model()
        identifier = username or kwargs.get("email") or kwargs.get("phone")
        if not identifier or password is None:
            return None
        try:
            user = User.objects.get(
                Q(email__iexact=identifier.strip())
                | Q(phone=identifier.strip())
                | Q(username__iexact=identifier.strip())
            )
        except (User.DoesNotExist, User.MultipleObjectsReturned):
            # Run the hasher once to keep timing consistent.
            User().set_password(password)
            return None
        if user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None
