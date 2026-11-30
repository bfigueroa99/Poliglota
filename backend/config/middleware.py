"""Middleware propio del proyecto."""

from .views import HEALTH_PATH, health


class HealthCheckMiddleware:
    """Responde `/api/health/` antes que el resto de la cadena.

    Va primero en MIDDLEWARE: el chequeo de salud lo hace el orquestador desde adentro (`http://127.0.0.1:8000/…`),
    con un Host que no está en ALLOWED_HOSTS, y CommonMiddleware lo rechazaría con un 400. Esta ruta no lee el Host,
    ni la sesión, ni cookies: solo pregunta a la base si responde.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path == HEALTH_PATH:
            return health(request)
        return self.get_response(request)
