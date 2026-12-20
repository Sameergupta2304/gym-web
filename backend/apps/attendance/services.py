from datetime import timedelta

from django.core import signing
from django.core.exceptions import ValidationError
from django.utils import timezone

from .models import Attendance

QR_SALT = "growup-attendance-qr"
QR_MAX_AGE_SECONDS = 60 * 60 * 24 * 90
DUPLICATE_WINDOW = timedelta(hours=6)


class CheckInError(Exception):
    pass


def make_qr_token(member) -> str:
    return signing.dumps({"member_id": member.pk}, salt=QR_SALT, compress=True)


def read_qr_token(token: str) -> int:
    try:
        data = signing.loads(token, salt=QR_SALT, max_age=QR_MAX_AGE_SECONDS)
    except signing.SignatureExpired:
        raise CheckInError("This QR code has expired. Please refresh it from your dashboard.")
    except signing.BadSignature:
        raise CheckInError("Invalid QR code.")
    return int(data["member_id"])


def check_in_member(*, member, source="manual", recorded_by=None, override=False, note="") -> Attendance:
    if member.user.status != "active":
        raise CheckInError("This member's account is not active.")
    subscription = member.current_subscription
    if subscription is None or not subscription.is_currently_valid:
        if not override:
            raise CheckInError("Membership is missing, expired or suspended. Please contact the front desk.")
        note = (note + " | Admin override").strip(" |")

    open_record = Attendance.objects.filter(
        member=member, check_out__isnull=True, check_in__gte=timezone.now() - DUPLICATE_WINDOW
    ).first()
    if open_record:
        raise CheckInError(
            f"Already checked in at {timezone.localtime(open_record.check_in):%H:%M}. Check out first."
        )
    recent = Attendance.objects.filter(
        member=member, check_in__gte=timezone.now() - timedelta(minutes=30)
    ).exists()
    if recent and not override:
        raise CheckInError("A check-in was recorded minutes ago. Duplicate check-in prevented.")

    return Attendance.objects.create(
        member=member, source=source, recorded_by=recorded_by, notes=note
    )


def check_out(attendance: Attendance) -> Attendance:
    if attendance.check_out is not None:
        raise CheckInError("This session is already checked out.")
    attendance.check_out = timezone.now()
    attendance.save(update_fields=["check_out"])
    return attendance
