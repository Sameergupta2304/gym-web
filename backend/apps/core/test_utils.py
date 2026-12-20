from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.members.models import MemberProfile
from apps.memberships.models import MemberSubscription, MembershipPlan, SubscriptionStatus

User = get_user_model()

DEFAULT_PASSWORD = "Str0ngPass!123"


def make_user(*, email, role="member", status="active", phone="", password=DEFAULT_PASSWORD, is_active=True):
    user = User.objects.create_user(
        email=email, password=password, role=role, status=status, phone=phone
    )
    user.is_active = is_active
    user.save(update_fields=["is_active"])
    return user


def make_member(*, email="member@example.com", status="active", phone="+919000000001"):
    user = make_user(email=email, role="member", status=status, phone=phone)
    profile = MemberProfile.objects.create(user=user)
    return user, profile


def make_admin(*, email="admin@example.com"):
    return make_user(email=email, role="admin", status="active", phone="+919000000002")


def make_receptionist(*, email="reception@example.com"):
    return make_user(email=email, role="receptionist", status="active", phone="+919000000003")


def make_plan(*, name="Monthly", days=30, price="1500.00", active=True):
    return MembershipPlan.objects.create(
        name=name, duration_days=days, price=price, is_active=active,
        benefits=["Gym access"],
    )


def make_subscription(*, member, plan, status=SubscriptionStatus.PENDING, start=None):
    start = start or timezone.localdate()
    return MemberSubscription.objects.create(
        member=member,
        plan=plan,
        status=status,
        start_date=start,
        end_date=start + timedelta(days=plan.duration_days),
        plan_name_snapshot=plan.name,
        price_snapshot=plan.price,
        duration_days_snapshot=plan.duration_days,
    )
