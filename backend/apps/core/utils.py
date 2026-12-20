import secrets

from django.utils import timezone

from .models import AuditLog


def get_client_ip(request) -> str | None:
    if request is None:
        return None
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit(actor, action: str, entity=None, changes: dict | None = None, request=None):
    """Record an administrative action. Never pass secrets or passwords here."""
    entity_type = ""
    entity_id = ""
    if entity is not None:
        entity_type = entity.__class__.__name__
        entity_id = str(getattr(entity, "pk", ""))
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        changes=changes or {},
        ip_address=get_client_ip(request),
    )


def generate_reference(prefix: str = "GU") -> str:
    """Human friendly but unguessable reference, e.g. GU-7K2M-9QX4."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    part = "".join(secrets.choice(alphabet) for _ in range(4))
    part2 = "".join(secrets.choice(alphabet) for _ in range(4))
    return f"{prefix}-{part}-{part2}"


def utcnow():
    return timezone.now()
