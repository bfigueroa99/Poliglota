"""Lo común a las vistas de la API: métodos permitidos y lectura del cuerpo JSON."""

import json
from functools import wraps

from django.core.cache import cache
from django.http import JsonResponse


class InvalidJSON(Exception):
    """El cuerpo de la petición no es JSON."""


def allow(*methods: str):
    """Como `require_http_methods`, pero responde 405 en JSON y con la cabecera Allow."""

    def decorator(view):
        @wraps(view)
        def wrapper(request, *args, **kwargs):
            if request.method not in methods:
                response = JsonResponse({"error": "Método no permitido."}, status=405)
                response["Allow"] = ", ".join(methods)
                return response
            return view(request, *args, **kwargs)

        return wrapper

    return decorator


def read_json(request):
    """El cuerpo de la petición como JSON. Lanza InvalidJSON si no lo es."""
    try:
        return json.loads(request.body or b"null")
    except (ValueError, RecursionError):
        # ValueError también cubre UnicodeDecodeError y los enteros de miles de dígitos que Python se niega a leer.
        # RecursionError es un `[[[[…` anidado miles de veces: cabe en pocos KB y sin esto sería un 500.
        raise InvalidJSON from None


def count_attempt(key: str, window_seconds: int) -> None:
    """Suma un intento en la caché. La ventana corre desde el primer intento: `add` solo crea la clave si no existe e
    `incr` no le cambia el vencimiento. Los contadores son de cada proceso (ver CACHES en settings.py)."""
    cache.add(key, 0, window_seconds)
    try:
        cache.incr(key)
    except ValueError:
        # Venció justo entre add e incr: este intento abre una ventana nueva.
        cache.set(key, 1, window_seconds)


def too_many(body: dict, retry_after: int) -> JsonResponse:
    """Un 429 con `Retry-After`, en segundos."""
    response = JsonResponse(body, status=429)
    response["Retry-After"] = str(retry_after)
    return response
