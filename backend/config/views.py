"""Vistas que no son de ninguna app en particular."""

from django.http import JsonResponse
from django.views import csrf


def csrf_failure(request, reason=""):
    """Un fallo de CSRF en la API responde JSON; en el admin, la página de siempre de Django."""
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"error": "Falta el token de seguridad (CSRF) o venció. Recarga la página e inténtalo de nuevo."},
            status=403,
        )
    return csrf.csrf_failure(request, reason=reason)
