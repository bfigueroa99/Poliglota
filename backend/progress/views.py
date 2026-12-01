"""La API del progreso y del ranking."""

from django.core.cache import cache
from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse

from config.api import InvalidJSON, allow, count_attempt, read_json, too_many

from .leaderboard import PERIODS, leaderboard
from .models import Progress
from .store import PurchaseError, save_progress
from .validation import validate_progress

MAX_BODY_BYTES = 512 * 1024
LOGIN_REQUIRED = "Inicia sesión para guardar tu progreso."
TOO_BIG = "El progreso pesa más de 512 KB: no se puede guardar."
# Guardados seguidos de un mismo jugador. La app sube 800 ms después del último cambio (frontend/src/state.tsx), así
# que una pestaña jugando sin parar hace a lo más unos 13 PUT en 10 s; y si uno falla no lo reintenta hasta el
# cambio siguiente, así que el tope no puede rozar ese ritmo. Deja 20 en 10 s (dos pestañas o dispositivos de sobra)
# y frena a un script que mande cientos: cada guardado lee y valida hasta 512 KB y escribe en la base.
SAVES_PER_WINDOW = 20
SAVE_WINDOW_SECONDS = 10
TOO_MANY_SAVES = "Demasiados guardados seguidos. Espera unos segundos."


def _payload(row: Progress | None) -> dict:
    if row is None:
        return {"progress": None, "updated_at": None}
    # JsonResponse escribe la fecha en ISO 8601 con Z (UTC), que `new Date()` entiende.
    return {"progress": row.data, "updated_at": row.updated_at}


def _too_big():
    return JsonResponse({"error": TOO_BIG}, status=413)


@allow("GET", "PUT")
def progress(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": LOGIN_REQUIRED}, status=401)
    if request.method == "GET":
        return JsonResponse(_payload(Progress.objects.filter(user=request.user).first()))

    # Antes de leer el cuerpo: pasado el tope, ni se lee. Cuentan todos los PUT, también los que no validan.
    key = f"progress-saves:{request.user.pk}"
    if cache.get(key, 0) >= SAVES_PER_WINDOW:
        return too_many({"error": TOO_MANY_SAVES}, SAVE_WINDOW_SECONDS)
    count_attempt(key, SAVE_WINDOW_SECONDS)

    # Se mira el largo declarado antes de leer el cuerpo; el largo real, después, por si no venía declarado.
    try:
        declared = int(request.META.get("CONTENT_LENGTH") or 0)
    except ValueError:
        declared = 0
    if declared > MAX_BODY_BYTES:
        return _too_big()
    try:
        if len(request.body) > MAX_BODY_BYTES:
            return _too_big()
        body = read_json(request)
    except RequestDataTooBig:
        return _too_big()
    except InvalidJSON:
        return JsonResponse({"errors": ["El cuerpo no es JSON válido."]}, status=400)
    if not isinstance(body, dict) or "progress" not in body:
        return JsonResponse({"errors": ["El cuerpo tiene que ser un objeto JSON con «progress»."]}, status=400)
    errors = validate_progress(body["progress"])
    if errors:
        return JsonResponse({"errors": errors}, status=400)
    try:
        # Las compras nuevas (saldo y precio de hoy) se revisan al guardar, con la fila bloqueada (progress/store.py).
        row = save_progress(request.user, body["progress"])
    except PurchaseError as error:
        return JsonResponse({"errors": error.errors}, status=400)
    return JsonResponse(_payload(row))


@allow("GET")
def leaderboard_view(request):
    period = request.GET.get("period", "week")
    if period not in PERIODS:
        return JsonResponse({"error": "El periodo tiene que ser «week» o «all»."}, status=400)
    return JsonResponse(leaderboard(period, request.user))
