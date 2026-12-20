from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import AccountStatus, Role
from apps.members.models import MemberProfile

User = get_user_model()


class ConversionError(Exception):
    pass


@transaction.atomic
def convert_visitor_to_member(*, full_name, phone, email, source, actor=None):
    """Link or create a member from a visitor without duplicating data.

    Returns (member_profile, created).
    """
    existing = MemberProfile.objects.select_related("user").filter(user__phone=phone).first()
    if existing:
        return existing, False
    if not email:
        raise ConversionError("An email address is required to create a member account.")
    user = User.objects.filter(email__iexact=email.strip()).first()
    if user is not None:
        profile, _ = MemberProfile.objects.get_or_create(user=user)
        if not user.phone:
            user.phone = phone
            user.save(update_fields=["phone"])
        return profile, False

    first_name, _, last_name = full_name.strip().partition(" ")
    user = User.objects.create_user(
        email=email.strip().lower(),
        password=None,
        phone=phone,
        first_name=first_name,
        last_name=last_name,
        role=Role.MEMBER,
        status=AccountStatus.PENDING,
    )
    user.set_unusable_password()
    user.save(update_fields=["password"])
    profile = MemberProfile.objects.create(
        user=user,
        source=source,
        notes=f"Converted from {source} by {getattr(actor, 'display_name', 'system')}.",
    )
    return profile, True
