from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    """Wrap DRF validation and HTTP errors in a predictable structure."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        message = str(data["detail"])
        errors = None
    elif isinstance(data, dict):
        message = "Validation error." if response.status_code == 400 else "Request failed."
        errors = data
    elif isinstance(data, list):
        message = str(data[0]) if data else "Request failed."
        errors = data
    else:
        message = str(data)
        errors = None

    payload = {"detail": message, "status_code": response.status_code}
    if errors is not None:
        payload["errors"] = errors
    response.data = payload
    return response
