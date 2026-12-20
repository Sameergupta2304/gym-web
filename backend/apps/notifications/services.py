import logging
from datetime import timedelta

import requests
from django.conf import settings
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import (
    Notification,
    NotificationPreference,
    ReminderLog,
    ReminderRule,
)

logger = logging.getLogger(__name__)


def get_preferences(user) -> NotificationPreference:
    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    return prefs


def _send_email(user, subject, body) -> tuple[bool, str]:
    if not user.email:
        return False, "No email address on file."
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return True, ""
    except Exception as exc:  # noqa: BLE001
        logger.warning("Email to %s failed: %s", user.pk, exc.__class__.__name__)
        return False, "Email delivery failed."


def _normalise_whatsapp(number: str) -> str:
    return "".join(ch for ch in (number or "") if ch.isdigit())


def send_whatsapp(*, to: str, text: str | None = None, template_name: str = "",
                  language: str = "en", body_params: list | None = None) -> tuple[bool, str]:
    """Send through the official WhatsApp Business Cloud API.

    Returns (sent, error). Never raises. No unofficial automation is used.
    """
    if not settings.WHATSAPP_ENABLED:
        return False, "WhatsApp API is not configured."
    recipient = _normalise_whatsapp(to)
    if not recipient:
        return False, "No WhatsApp number on file."
    url = (
        f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/"
        f"{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    )
    headers = {
        "Authorization": f"Bearer {settings.WHATSAPP_API_TOKEN}",
        "Content-Type": "application/json",
    }
    if template_name:
        payload = {
            "messaging_product": "whatsapp",
            "to": recipient,
            "type": "template",
            "template": {
                "name": template_name,
                "language": {"code": language},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": str(p)} for p in (body_params or [])
                        ],
                    }
                ]
                if body_params
                else [],
            },
        }
    else:
        payload = {
            "messaging_product": "whatsapp",
            "to": recipient,
            "type": "text",
            "text": {"body": (text or "")[:1024]},
        }
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=10)
        if response.status_code >= 400:
            logger.warning("WhatsApp API error %s", response.status_code)
            return False, f"WhatsApp API error ({response.status_code})."
        return True, ""
    except requests.RequestException as exc:
        logger.warning("WhatsApp request failed: %s", exc.__class__.__name__)
        return False, "WhatsApp request failed."


def notify_user(user, *, title: str, message: str, email_subject: str = "",
                email_body: str = "", channels: list | None = None,
                related_type: str = "", related_id: str = "") -> list[Notification]:
    """Create notifications respecting the user's communication preferences."""
    prefs = get_preferences(user)
    requested = channels or ["in_app", "email"]
    created = []

    if "in_app" in requested and prefs.in_app:
        created.append(
            Notification.objects.create(
                recipient=user, channel="in_app", title=title, message=message,
                status="sent", related_type=related_type, related_id=related_id,
            )
        )
    if "email" in requested and prefs.email:
        sent, error = _send_email(user, email_subject or title, email_body or message)
        created.append(
            Notification.objects.create(
                recipient=user, channel="email", title=title, message=message,
                status="sent" if sent else "failed", error_message=error,
            )
        )
    if "whatsapp" in requested and prefs.whatsapp:
        if not settings.WHATSAPP_ENABLED:
            created.append(
                Notification.objects.create(
                    recipient=user, channel="whatsapp", title=title, message=message,
                    status="skipped", error_message="WhatsApp API not configured.",
                )
            )
        else:
            template = ""
            from apps.core.models import GymSettings

            template = (GymSettings.load().notification_settings or {}).get(
                "whatsapp_template_name", ""
            )
            sent, error = send_whatsapp(
                to=user.phone, text=message, template_name=template,
                body_params=[user.display_name, title] if template else None,
            )
            created.append(
                Notification.objects.create(
                    recipient=user, channel="whatsapp", title=title, message=message,
                    status="sent" if sent else "failed", error_message=error,
                )
            )
    return created


def notify_admins(*, title: str, message: str, email_subject: str = "",
                  email_body: str = "") -> None:
    from django.contrib.auth import get_user_model

    User = get_user_model()
    admins = User.objects.filter(role="admin", status="active", is_active=True)
    for admin_user in admins:
        notify_user(
            admin_user, title=title, message=message,
            email_subject=email_subject, email_body=email_body,
        )


def _render(template: str, context: dict) -> str:
    try:
        return template.format(**context)
    except (KeyError, IndexError):
        return template


def _deliver_reminder(*, rule, member, channel, title, message, subscription=None, payment=None) -> ReminderLog | None:
    dedupe = f"rule{rule.pk}:member{member.pk}:"
    if subscription:
        dedupe += f"sub{subscription.pk}:"
    if payment:
        dedupe += f"pay{payment.pk}:"
    dedupe += channel
    if ReminderLog.objects.filter(dedupe_key=dedupe).exists():
        return None
    try:
        with transaction.atomic():
            log = ReminderLog.objects.create(
                rule=rule, member=member, subscription=subscription, payment=payment,
                channel=channel, dedupe_key=dedupe, status="pending",
            )
    except IntegrityError:
        return None

    user = member.user
    if channel == "in_app":
        Notification.objects.create(
            recipient=user, channel="in_app", title=title, message=message, status="sent"
        )
        log.status = "sent"
    elif channel == "email":
        sent, error = _send_email(user, title, message)
        log.status = "sent" if sent else "failed"
        log.error_message = error
    elif channel == "whatsapp":
        if not settings.WHATSAPP_ENABLED:
            log.status = "skipped"
            log.error_message = "WhatsApp API not configured."
        else:
            from apps.core.models import GymSettings

            template = (GymSettings.load().notification_settings or {}).get(
                "whatsapp_template_name", ""
            )
            sent, error = send_whatsapp(
                to=user.phone,
                text=message,
                template_name=template,
                body_params=[user.display_name, title] if template else None,
            )
            log.status = "sent" if sent else "failed"
            log.error_message = error
    log.save(update_fields=["status", "error_message", "updated_at"])
    return log


def send_reminders(*, dry_run: bool = False) -> dict:
    """Evaluate active reminder rules and deliver due reminders.

    Intended to run from a scheduled job (cron on Render, Windows Task
    Scheduler locally). Safe to run repeatedly thanks to dedupe keys.
    """
    from apps.memberships.models import MemberSubscription, SubscriptionStatus
    from apps.memberships.services import expire_overdue_subscriptions
    from apps.payments.models import Payment, PaymentStatus

    expired_count = 0 if dry_run else expire_overdue_subscriptions()
    today = timezone.localdate()
    results = {"expired_memberships": expired_count, "sent": 0, "skipped": 0, "rules": 0}

    for rule in ReminderRule.objects.filter(is_active=True):
        results["rules"] += 1
        targets = []  # (member, subscription, payment, context)
        if rule.trigger == "expiry_before":
            subs = MemberSubscription.objects.filter(
                status=SubscriptionStatus.ACTIVE, end_date=today + timedelta(days=rule.days_offset)
            ).select_related("member__user", "plan")
            targets = [(s.member, s, None, {
                "member_name": s.member.user.display_name, "plan_name": s.plan_name_snapshot,
                "end_date": s.end_date,
            }) for s in subs]
        elif rule.trigger == "expired":
            subs = MemberSubscription.objects.filter(
                status__in=[SubscriptionStatus.EXPIRED, SubscriptionStatus.ACTIVE],
                end_date__lt=today,
            ).select_related("member__user", "plan")
            targets = [(s.member, s, None, {
                "member_name": s.member.user.display_name, "plan_name": s.plan_name_snapshot,
                "end_date": s.end_date,
            }) for s in subs]
        elif rule.trigger in {"due_before", "overdue"}:
            cutoff = today - timedelta(days=rule.days_offset)
            qs = Payment.objects.filter(status=PaymentStatus.PENDING).select_related(
                "member__user", "subscription"
            )
            if rule.trigger == "overdue":
                qs = qs.filter(created_at__date__lte=cutoff)
            else:
                qs = qs.filter(created_at__date=cutoff)
            targets = [(p.member, p.subscription, p, {
                "member_name": p.member.user.display_name,
                "plan_name": p.subscription.plan_name_snapshot if p.subscription else "",
                "end_date": p.subscription.end_date if p.subscription else "",
                "amount": p.amount, "invoice_number": p.invoice_number,
            }) for p in qs]

        for member, subscription, payment, context in targets:
            title = _render(rule.template_title, context)
            message = _render(rule.template_message, context)
            for channel in rule.channels or []:
                if dry_run:
                    results["skipped"] += 1
                    continue
                log = _deliver_reminder(
                    rule=rule, member=member, channel=channel, title=title,
                    message=message, subscription=subscription, payment=payment,
                )
                if log is None:
                    results["skipped"] += 1
                else:
                    results["sent"] += 1
    return results
