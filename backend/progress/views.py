"""La API del progreso, del ranking y de los certificados."""

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import RequestDataTooBig
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone

from config.api import InvalidJSON, allow, count_attempt, read_json, too_many
from content.models import Track

from .certification import claimed_at, is_code, missing_for, new_code, public
from .leaderboard import PERIODS, leaderboard
from .models import Certificate, Progress
from .store import save_progress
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
    # Las compras nuevas (saldo y precio de hoy) y lo puesto que no se tiene se revisan al guardar, con la fila
    # bloqueada (progress/store.py): lo que no vale se limpia, sin rechazar el resto, y la respuesta trae lo guardado.
    try:
        row = save_progress(request.user, body["progress"])
    except IntegrityError:
        # La cuenta se borró (#181, desde otra pestaña u otro dispositivo) después de que este pedido leyó la sesión: la
        # llave foránea falla al guardar o al confirmar. Es lo mismo que llegar sin sesión, no un error del servidor.
        if get_user_model().objects.filter(pk=request.user.pk).exists():
            raise
        return JsonResponse({"error": LOGIN_REQUIRED}, status=401)
    return JsonResponse(_payload(row))


@allow("GET")
def leaderboard_view(request):
    period = request.GET.get("period", "week")
    if period not in PERIODS:
        return JsonResponse({"error": "El periodo tiene que ser «week» o «all»."}, status=400)
    return JsonResponse(leaderboard(period, request.user))


# Pedidos de certificados seguidos de un jugador. La pantalla del certificado pide uno al abrirse y otra vez después de
# cada subida del progreso: 30 en un minuto sobra, y frena a un script.
ISSUES_PER_WINDOW = 30
ISSUE_WINDOW_SECONDS = 60
NO_TRACK = "No hay una pista con ese id."


@allow("POST")
def certificates(request):
    """Emite el certificado de una pista (o devuelve el que ya tiene), si el progreso guardado lo respalda."""
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Inicia sesión para obtener el código de tu certificado."}, status=401)
    key = f"certificate-issues:{request.user.pk}"
    if cache.get(key, 0) >= ISSUES_PER_WINDOW:
        return too_many({"error": "Demasiados pedidos seguidos. Espera un minuto."}, ISSUE_WINDOW_SECONDS)
    count_attempt(key, ISSUE_WINDOW_SECONDS)
    try:
        body = read_json(request)
    except InvalidJSON:
        return JsonResponse({"errors": ["El cuerpo no es JSON válido."]}, status=400)
    track_id = body.get("track") if isinstance(body, dict) else None
    if not isinstance(track_id, str):
        return JsonResponse({"errors": ["El cuerpo tiene que ser un objeto JSON con «track»."]}, status=400)
    track = Track.objects.filter(slug=track_id).first()
    if track is None:
        return JsonResponse({"error": NO_TRACK}, status=404)
    existing = Certificate.objects.filter(user=request.user, track_id=track_id).first()
    if existing:
        return JsonResponse({"certificate": public(existing)})
    row = Progress.objects.filter(user=request.user).first()
    data = row.data if row else {}
    problems = missing_for(track, data)
    if problems:
        # 409: lo que tiene el servidor todavía no respalda el certificado (o el progreso no terminó de subir).
        return JsonResponse({"errors": problems}, status=409)
    cert_data = data["certificates"][track_id]
    now = timezone.now()
    issued = claimed_at(data, track_id, now) or now
    for _ in range(5):
        code = new_code()
        try:
            with transaction.atomic():
                cert, created = Certificate.objects.get_or_create(
                    user=request.user,
                    track_id=track_id,
                    defaults={"code": code, "name": cert_data["name"], "issued_at": issued},
                )
            return JsonResponse({"certificate": public(cert)}, status=201 if created else 200)
        except IntegrityError:
            # Dos pestañas a la vez (gana la primera) o, casi imposible, un código repetido: se intenta de nuevo.
            existing = Certificate.objects.filter(user=request.user, track_id=track_id).first()
            if existing:
                return JsonResponse({"certificate": public(existing)})
    return JsonResponse({"error": "No pude emitir el certificado. Prueba de nuevo."}, status=500)


@allow("GET")
def certificate_detail(request, code: str):
    """Comprueba un certificado por su código. Es público: lo ve cualquiera con el enlace."""
    cert = Certificate.objects.filter(code=code).first() if is_code(code) else None
    if cert is None:
        return JsonResponse({"error": "No hay un certificado con ese código."}, status=404)
    return JsonResponse({"certificate": public(cert)})
