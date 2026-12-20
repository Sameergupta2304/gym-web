import logging
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.memberships.services import activate_subscription

from .models import Payment, PaymentStatus

logger = logging.getLogger(__name__)


@transaction.atomic
def finalize_payment(*, payment_id: int, transaction_reference: str, gateway_payment_id: str = "") -> tuple[Payment, bool]:
    """Mark a payment successful exactly once and activate its membership.

    Returns (payment, changed). Safe to call repeatedly from webhooks or the
    verification endpoint: a payment that is already successful is untouched.
    """
    payment = Payment.objects.select_for_update().get(pk=payment_id)
    if payment.status == PaymentStatus.SUCCESS:
        return payment, False
    if payment.status == PaymentStatus.REFUNDED:
        return payment, False

    payment.mark_success(transaction_reference=transaction_reference)

    if payment.subscription_id:
        subscription = payment.subscription
        try:
            activate_subscription(subscription, actor=None)
        except ValidationError:
            logger.info(
                "Payment %s succeeded; membership %s awaits current period expiry.",
                payment.invoice_number,
                subscription.pk,
            )
        except Exception:  # pragma: no cover - defensive
            logger.exception("Membership activation failed after payment %s", payment.invoice_number)
    return payment, True


def amount_matches(expected: Decimal, gateway_amount: int | str) -> bool:
    try:
        return int((expected * 100).quantize(Decimal("1"))) == int(gateway_amount)
    except (TypeError, ValueError):
        return False
