"""Razorpay gateway adapter.

All gateway specifics live here so another provider can be added later
without touching the payment views. Credentials are read from settings
(environment variables) and never leave the server.
"""
import hashlib
import hmac
from decimal import Decimal

from django.conf import settings


class GatewayNotConfigured(Exception):
    pass


class GatewayError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


def _client():
    if not is_configured():
        raise GatewayNotConfigured("Online payments are not configured on this server.")
    import razorpay

    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def create_order(*, amount: Decimal, currency: str, receipt: str, notes: dict | None = None) -> dict:
    client = _client()
    amount_paise = int((amount * 100).quantize(Decimal("1")))
    if amount_paise <= 0:
        raise GatewayError("Invalid payment amount.")
    try:
        return client.order.create(
            {
                "amount": amount_paise,
                "currency": currency or "INR",
                "receipt": receipt[:40],
                "notes": notes or {},
                "payment_capture": 1,
            }
        )
    except Exception as exc:  # noqa: BLE001 - gateway errors are opaque
        raise GatewayError("Could not start an online payment. Please try again.") from exc


def verify_payment_signature(*, order_id: str, payment_id: str, signature: str) -> bool:
    if not signature:
        return False
    secret = settings.RAZORPAY_KEY_SECRET
    if not secret:
        return False
    expected = hmac.new(
        secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def fetch_payment(payment_id: str) -> dict:
    client = _client()
    try:
        return client.payment.fetch(payment_id)
    except Exception as exc:  # noqa: BLE001
        raise GatewayError("Could not verify the payment with the gateway.") from exc


def verify_webhook_signature(*, body: bytes, signature: str) -> bool:
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def public_config() -> dict:
    """Only the publishable key id is ever sent to the browser."""
    return {"gateway": "razorpay", "enabled": is_configured(), "key_id": settings.RAZORPAY_KEY_ID or ""}
