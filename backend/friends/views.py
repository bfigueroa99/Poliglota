"""La API de la racha con amigos. Todo pide sesión; las reglas están en friends/service.py. Cada cambio contesta la lista
entera al día, así la app no tiene que pedirla de nuevo."""

from functools import wraps

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse

from config.api import InvalidJSON, allow, count_attempt, read_json, too_many

from . import service

LOGIN_REQUIRED = "Inicia sesión para compartir tu racha."
TOO_MANY_CODES = "Demasiados códigos seguidos. Espera 10 minutos."
TOO_MANY_WRITES = "Demasiados cambios seguidos. Espera un minuto."
BAD_BODY = "El cuerpo tiene que ser un objeto JSON con «code»."
TURNED_OFF = "Este servidor no tiene la racha con amigos."


def _answers(view):
    """Mira que el servidor tenga la racha encendida, pide sesión, convierte lo que no se puede en su respuesta y contesta la lista al día. `view` devuelve el código HTTP
    de la respuesta, o una respuesta ya hecha."""

    @wraps(view)
    def wrapper(request, *args, **kwargs):
        # Antes que la sesión: quien abre un enlace sin haber entrado también tiene que saber que aquí no sirve.
        if not settings.FRIEND_STREAK:
            return JsonResponse({"error": TURNED_OFF}, status=404)
        if not request.user.is_authenticated:
            return JsonResponse({"error": LOGIN_REQUIRED}, status=401)
        try:
            result = view(request, *args, **kwargs)
        except service.Refused as refused:
            return JsonResponse({"error": refused.message}, status=refused.status)
        if not isinstance(result, int):
            return result
        return JsonResponse(service.overview(request.user), status=result)

    return wrapper


def _limited(request, name: str, most: int, window: int, message: str) -> JsonResponse | None:
    """El tope de intentos de cada jugador (en la caché del proceso, como los demás: config/api.py)."""
    key = f"friends-{name}:{request.user.pk}"
    if cache.get(key, 0) >= most:
        return too_many({"error": message}, window)
    count_attempt(key, window)
    return None


def _write(request) -> JsonResponse | None:
    return _limited(request, "writes", service.WRITES_PER_WINDOW, service.WRITES_WINDOW_SECONDS, TOO_MANY_WRITES)


@allow("GET")
@_answers
def friends(request):
    return 200


@allow("POST", "DELETE")
@_answers
def invite(request):
    if limited := _write(request):
        return limited
    if request.method == "DELETE":
        service.cancel_invite(request.user)
        return 200
    service.create_invite(request.user)
    return 201


@allow("POST")
@_answers
def redeem(request):
    if limited := _limited(request, "codes", service.CODES_PER_WINDOW, service.CODES_WINDOW_SECONDS, TOO_MANY_CODES):
        return limited
    try:
        body = read_json(request)
    except InvalidJSON:
        body = None
    code = body.get("code") if isinstance(body, dict) else None
    if not isinstance(code, str):
        return JsonResponse({"error": BAD_BODY}, status=400)
    service.redeem(request.user, code)
    return 200


@allow("POST", "DELETE")
@_answers
def opt_out(request):
    """POST: «No quiero compartir mi racha». DELETE: volver a compartirla."""
    if limited := _write(request):
        return limited
    if request.method == "DELETE":
        service.share_again(request.user)
    else:
        service.stop_sharing(request.user)
    return 200


@allow("POST")
@_answers
def accept(request, public_id):
    if limited := _write(request):
        return limited
    service.accept(request.user, public_id)
    return 200


@allow("POST")
@_answers
def block(request, public_id):
    if limited := _write(request):
        return limited
    service.block(request.user, public_id)
    return 200


@allow("DELETE")
@_answers
def friendship(request, public_id):
    if limited := _write(request):
        return limited
    service.remove(request.user, public_id)
    return 200


@allow("DELETE")
@_answers
def blocked(request, public_id):
    if limited := _write(request):
        return limited
    service.unblock(request.user, public_id)
    return 200
