from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .models import MemberSubscription, MembershipHistory, SubscriptionStatus


def record_history(subscription, action, from_status="", to_status="", actor=None, note=""):
    return MembershipHistory.objects.create(
        subscription=subscription,
        action=action,
        from_status=from_status or "",
        to_status=to_status or "",
        actor=actor,
        note=note,
    )


def expire_overdue_subscriptions():
    """Mark active subscriptions whose end date has passed as expired."""
    today = timezone.localdate()
    overdue = MemberSubscription.objects.filter(
        status=SubscriptionStatus.ACTIVE, end_date__lt=today
    )
    count = 0
    for subscription in overdue:
        subscription.status = SubscriptionStatus.EXPIRED
        subscription.save(update_fields=["status", "updated_at"])
        record_history(subscription, "expired", "active", "expired", note="Automatic expiry")
        count += 1
    return count


@transaction.atomic
def activate_subscription(subscription: MemberSubscription, actor=None, allow_overlap=False):
    """Activate a subscription, enforcing the no-overlap business rule."""
    today = timezone.localdate()
    if subscription.status == SubscriptionStatus.ACTIVE:
        return subscription

    overlap = MemberSubscription.objects.select_for_update().filter(
        member=subscription.member,
        status=SubscriptionStatus.ACTIVE,
        start_date__lte=subscription.end_date,
        end_date__gte=subscription.start_date,
    ).exclude(pk=subscription.pk)
    if overlap.exists() and not allow_overlap:
        raise ValidationError(
            "This member already has an active membership overlapping these dates."
        )

    from_status = subscription.status
    subscription.status = SubscriptionStatus.ACTIVE
    if subscription.start_date < today:
        if subscription.end_date < today:
            # Renewing an already-expired plan starts a fresh period from today.
            subscription.start_date = today
            subscription.end_date = today + timedelta(days=subscription.duration_days_snapshot)
        # A still-running period keeps its original dates.
    subscription.activated_at = timezone.now()
    subscription.save(update_fields=["status", "start_date", "end_date", "activated_at", "updated_at"])
    record_history(subscription, "activated", from_status, "active", actor=actor)
    return subscription


@transaction.atomic
def suspend_subscription(subscription, actor=None, note=""):
    from_status = subscription.status
    if from_status != SubscriptionStatus.ACTIVE:
        raise ValidationError("Only active memberships can be suspended.")
    subscription.status = SubscriptionStatus.SUSPENDED
    subscription.save(update_fields=["status", "updated_at"])
    record_history(subscription, "suspended", from_status, "suspended", actor=actor, note=note)
    return subscription


@transaction.atomic
def cancel_subscription(subscription, actor=None, note=""):
    from_status = subscription.status
    subscription.status = SubscriptionStatus.CANCELLED
    subscription.save(update_fields=["status", "updated_at"])
    record_history(subscription, "cancelled", from_status, "cancelled", actor=actor, note=note)
    return subscription


@transaction.atomic
def renew_subscription(plan, member, start_date=None, actor=None, price=None):
    """Create a new pending subscription for renewal; history is never overwritten."""
    today = timezone.localdate()
    previous = (
        member.subscriptions.filter(status=SubscriptionStatus.ACTIVE).order_by("-end_date").first()
    )
    start = start_date or today
    if previous and previous.end_date >= start and previous.status == SubscriptionStatus.ACTIVE:
        # Renewal continues after the current period ends.
        start = previous.end_date + timedelta(days=1)
    return MemberSubscription.objects.create(
        member=member,
        plan=plan,
        start_date=start,
        end_date=start + timedelta(days=plan.duration_days),
        plan_name_snapshot=plan.name,
        price_snapshot=price if price is not None else plan.price,
        duration_days_snapshot=plan.duration_days,
        created_by=actor,
        notes="Renewal",
    )
