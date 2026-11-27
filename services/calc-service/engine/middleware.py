"""
Middleware: require x-internal-key header on all requests except GET /health.
"""
from django.conf import settings
from django.http import JsonResponse


class InternalApiKeyMiddleware:
    """Reject requests without a valid x-internal-key header.

    GET /health is exempt so load-balancers / monitoring can probe it.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Allow health endpoint without key
        if request.path.rstrip("/") == "/health" and request.method == "GET":
            return self.get_response(request)

        expected = settings.INTERNAL_API_KEY
        provided = request.headers.get("x-internal-key", "")

        if not expected or provided != expected:
            return JsonResponse(
                {"error": {"code": "UNAUTHORIZED", "message": "Invalid or missing x-internal-key header"}},
                status=401,
            )

        return self.get_response(request)
