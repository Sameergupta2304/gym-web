import logging

from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def api_exception_handler(exc, context):
    """Normalise DRF errors into a stable ``{detail, errors}`` envelope.

    Internal exception details are never leaked to the client.
    """
    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API exception", exc_info=exc)
        return None

    data = response.data
    detail = None
    errors = None
    if isinstance(data, dict):
        if "detail" in data and len(data) == 1:
            detail = str(data["detail"])
        else:
            errors = data
            detail = "Validation failed. Please check the submitted fields."
    elif isinstance(data, list):
        detail = " ".join(str(item) for item in data)
    else:
        detail = str(data)

    response.data = {"detail": detail, "errors": errors, "status": response.status_code}
    return response
