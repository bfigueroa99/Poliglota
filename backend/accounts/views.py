"""La API de cuentas: sesión de Django con cookie, sin tokens. La app web pide /api/csrf/ antes de su primer POST."""

import hashlib

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie

from config.api import InvalidJSON, allow, count_attempt, read_json, too_many

from progress.leaderboard import forget_in_leaderboard

from .forms import MAX_PASSWORD_LENGTH, USERNAME_TAKEN, RegisterForm

BAD_CREDENTIALS = "Usuario o contraseña incorrectos."
BAD_BODY = "El cuerpo tiene que ser un objeto JSON con «username» y «password»."

# Adivinar contraseñas: 8 fallos seguidos para un mismo nombre bloquean ese nombre 10 minutos, vengan de la IP que
# vengan (nginx ya limita por IP; esto frena a quien reparte los intentos entre muchas). La ventana corre desde el
# primer fallo y un login correcto la borra.
LOGIN_MAX_FAILURES = 8
LOGIN_WINDOW_SECONDS = 10 * 60
TOO_MANY_LOGINS = "Demasiados intentos. Espera 10 minutos."
# Cuentas en masa: hasta 10 registros por hora desde una misma IP (REMOTE_ADDR, que pone nginx). Solo cuentan los
# registros que crean una cuenta: equivocarse de contraseña al registrarse no gasta cupo.
REGISTER_MAX_PER_IP = 10
REGISTER_WINDOW_SECONDS = 60 * 60
TOO_MANY_REGISTRATIONS = "Demasiados registros desde esta conexión. Prueba más tarde."
# Borrar la cuenta (#181) pide la contraseña: una sesión abierta en un computador compartido, o robada, no alcanza para
# borrar lo de otro. Los fallos cuentan en el mismo contador del login de ese nombre: si no, quien tiene la sesión
# podría probar contraseñas sin el tope de 8, y lo que aprendiera le serviría para entrar desde otro lado.
DELETE_LOGIN_REQUIRED = "Inicia sesión para borrar tu cuenta."
WRONG_PASSWORD = "La contraseña no es correcta."
STAFF_DELETE = "Una cuenta del admin se borra desde el admin."
# Los contadores viven en la caché del proceso (ver CACHES en settings.py): con varios workers, cada uno cuenta aparte.


def user_payload(user) -> dict:
    return {"user": {"username": user.username} if user.is_authenticated else None}


def _credentials(request) -> dict | None:
    """Los campos de texto del cuerpo; None si el cuerpo no es un objeto JSON."""
    try:
        body = read_json(request)
    except InvalidJSON:
        return None
    if not isinstance(body, dict):
        return None
    # Lo que no es texto cuenta como ausente: así el error es «este campo es obligatorio» y no un str() de una lista.
    return {key: body[key] for key in ("username", "password") if isinstance(body.get(key), str)}


def _fold(char: str) -> str:
    """Un carácter a mayúscula y de vuelta a minúscula, carácter por carácter como el UPPER de PostgreSQL: lo que en
    Python cambia de largo («ß» → «SS», «ᾀ» → «ἈΙ») se queda en minúscula: la base no junta «straße» con «strasse»,
    pero sí «ᾀ» con «ᾈ»."""
    upper = char.upper()
    if len(upper) != 1:
        lower = char.lower()
        return lower if len(lower) == 1 else char
    lower = upper.lower()
    return lower if len(lower) == 1 else upper


def _login_key(username: str) -> str:
    # «Ana» y «ana» son el mismo jugador (el registro no deja crear las dos), así que comparten contador. El nombre
    # lo escribe cualquiera: se recorta al largo máximo de un usuario y se usa su hash, porque la clave de la caché
    # tiene que ser corta y sin espacios ni caracteres de control. Se pliega como `iexact` en PostgreSQL (UPPER de los
    # dos lados): «ſara» y «ırıs» entran a «sara» e «iris», y `lower()` solo los dejaría con contadores propios.
    normalized = "".join(_fold(char) for char in username)[:150]
    return "login-failures:" + hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def client_ip(request) -> str:
    """La IP de quien hace el pedido: X-Real-IP si el despliegue la marca como confiable (ver settings), si no
    REMOTE_ADDR."""
    if settings.TRUST_X_REAL_IP and request.META.get("HTTP_X_REAL_IP"):
        return request.META["HTTP_X_REAL_IP"]
    return request.META.get("REMOTE_ADDR", "")


def _register_key(request) -> str:
    return "registrations:" + client_ip(request)


def _too_many(message: str, retry_after: int) -> JsonResponse:
    return too_many({"errors": {"__all__": [message]}}, retry_after)


@allow("GET")
@ensure_csrf_cookie
def csrf(request):
    return HttpResponse(status=204)


@allow("GET")
def me(request):
    return JsonResponse(user_payload(request.user))


@allow("POST")
def register(request):
    key = _register_key(request)
    if cache.get(key, 0) >= REGISTER_MAX_PER_IP:
        return _too_many(TOO_MANY_REGISTRATIONS, REGISTER_WINDOW_SECONDS)
    data = _credentials(request)
    if data is None:
        return JsonResponse({"errors": {"__all__": [BAD_BODY]}}, status=400)
    form = RegisterForm(data=data)
    if not form.is_valid():
        errors = {name: [e["message"] for e in errs] for name, errs in form.errors.get_json_data().items()}
        return JsonResponse({"errors": errors}, status=400)
    try:
        # En su propio punto de guardado: si falla, la conexión sigue usable (en PostgreSQL, un error deja inservible
        # la transacción en curso).
        with transaction.atomic():
            user = form.save()
    except IntegrityError:
        # Otro registro con el mismo nombre se guardó entre la revisión del formulario y este INSERT: la base lo frena
        # (username es único) y se responde lo mismo que si la revisión lo hubiera visto, no un 500.
        return JsonResponse({"errors": {"username": [USERNAME_TAKEN]}}, status=400)
    count_attempt(key, REGISTER_WINDOW_SECONDS)
    # Hay dos backends en la lista (settings.py): la sesión nueva queda con el primero, el que no mira mayúsculas.
    login(request, user, backend=settings.AUTHENTICATION_BACKENDS[0])
    return JsonResponse(user_payload(user), status=201)


@allow("POST")
def login_view(request):
    data = _credentials(request)
    if data is None:
        return JsonResponse({"errors": {"__all__": [BAD_BODY]}}, status=400)
    if "username" not in data or "password" not in data:
        return JsonResponse({"errors": {"__all__": [BAD_CREDENTIALS]}}, status=400)
    key = _login_key(data["username"])
    # Bloqueado: ni se mira la contraseña, aunque sea la correcta. Si no, el bloqueo no frenaría nada.
    if cache.get(key, 0) >= LOGIN_MAX_FAILURES:
        return _too_many(TOO_MANY_LOGINS, LOGIN_WINDOW_SECONDS)
    user = None
    # El registro no acepta contraseñas más largas que el tope: una así no se hashea, cuenta como un fallo más.
    if len(data["password"]) <= MAX_PASSWORD_LENGTH:
        user = authenticate(request, username=data["username"], password=data["password"])
    if user is None:
        count_attempt(key, LOGIN_WINDOW_SECONDS)
        return JsonResponse({"errors": {"__all__": [BAD_CREDENTIALS]}}, status=400)
    cache.delete(key)
    login(request, user)
    return JsonResponse(user_payload(user))


@allow("POST")
def logout_view(request):
    logout(request)
    return JsonResponse({"user": None})


@allow("POST")
def delete_account(request):
    """Borra la cuenta de la sesión y todo lo suyo (progreso, XP del ranking, certificados, racha con amigos: todo cuelga
    del usuario con CASCADE) y cierra la sesión. Las sesiones de otros dispositivos quedan sin usuario y Django las
    trata como anónimas."""
    user = request.user
    if not user.is_authenticated:
        return JsonResponse({"error": DELETE_LOGIN_REQUIRED}, status=401)
    # Una cuenta del admin se borra desde el admin: desde la app, alguien podría dejar el sitio sin administrador.
    if user.is_staff or user.is_superuser:
        return JsonResponse({"error": STAFF_DELETE}, status=409)
    key = _login_key(user.username)
    if cache.get(key, 0) >= LOGIN_MAX_FAILURES:
        return _too_many(TOO_MANY_LOGINS, LOGIN_WINDOW_SECONDS)
    try:
        body = read_json(request)
    except InvalidJSON:
        body = None
    password = body.get("password") if isinstance(body, dict) else None
    # Como en el login: una contraseña más larga que el tope ni se hashea, y cuenta como un fallo.
    if not isinstance(password, str) or len(password) > MAX_PASSWORD_LENGTH or not user.check_password(password):
        count_attempt(key, LOGIN_WINDOW_SECONDS)
        return JsonResponse({"errors": {"password": [WRONG_PASSWORD]}}, status=400)
    with transaction.atomic():
        user.delete()
    cache.delete(key)
    logout(request)
    forget_in_leaderboard()
    return JsonResponse({"user": None})
