"""Vistas que no son de ninguna app en particular."""

import logging

from django.db import Error as DatabaseError
from django.db import connection
from django.http import JsonResponse
from django.views import csrf, defaults

from .api import allow

logger = logging.getLogger(__name__)
HEALTH_PATH = "/api/health/"


def csrf_failure(request, reason=""):
    """Un fallo de CSRF en la API responde JSON; en el admin, la página de siempre de Django."""
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"error": "Falta el token de seguridad (CSRF) o venció. Recarga la página e inténtalo de nuevo."},
            status=403,
        )
    return csrf.csrf_failure(request, reason=reason)


def not_found(request, exception):
    """Una ruta de la API que no existe responde JSON; las demás, la página de siempre de Django.

    Pasa cuando la app y el servidor no son de la misma versión. Con la página HTML, el cliente decía «sin conexión» con
    el servidor funcionando.
    """
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"error": "El servidor no conoce esta dirección. Recarga la página para tener la última versión."}, status=404
        )
    return defaults.page_not_found(request, exception)


def bad_request(request, exception):
    """Una petición que Django rechaza antes de la vista (demasiado grande, con un Host ajeno): JSON en la API.

    No dice por qué: el detalle queda en el log (`django.security`).
    """
    if request.path.startswith("/api/"):
        return JsonResponse({"error": "El servidor no aceptó esta petición."}, status=400)
    return defaults.bad_request(request, exception)


def server_error(request):
    """Un error sin atrapar en la API responde JSON; en el admin, la página de siempre de Django.

    Sin esto, el cliente (`frontend/src/api.ts`) leía la página HTML del 500 como «no hay servidor» y la app decía «sin
    conexión» cuando el servidor sí estaba y falló. No toca la base ni plantillas: puede ser lo que se rompió. El detalle
    del error queda en el log (`django.request`), no en la respuesta.
    """
    if request.path.startswith("/api/"):
        response = JsonResponse(
            {"error": "El servidor tuvo un problema y no pudo responder. Prueba de nuevo en un rato."}, status=500
        )
        response["Cache-Control"] = "no-store"
        return response
    return defaults.server_error(request)


@allow("GET", "HEAD")
def health(request):
    """200 si la base responde a un `SELECT 1`; 503 si no. Para el chequeo de salud del contenedor o del balanceador."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError as exc:
        # Sin la traza: el chequeo se repite cada pocos segundos y la llenaría de lo mismo. Basta saber qué pasó.
        logger.warning("Chequeo de salud: la base no responde (%s: %s).", type(exc).__name__, exc)
        response = JsonResponse({"ok": False, "error": "La base de datos no responde."}, status=503)
    else:
        response = JsonResponse({"ok": True})
    response["Cache-Control"] = "no-store"
    return response
