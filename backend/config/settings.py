"""Configuración de Django para el backend de Políglota.

Todo lo que cambia entre la máquina de desarrollo y el servidor sale de variables de entorno (ver README.md).
"""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "si", "sí", "on"}


def env_list(name: str) -> list[str]:
    return [item.strip() for item in os.environ.get(name, "").split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG", False)

# Sin DEBUG la clave es obligatoria (y larga, y no la de ejemplo), pero se exige al arrancar el servidor
# (config/startup.py, desde config/wsgi.py y config/asgi.py), no aquí: así `migrate`, `check` o `import_content`
# corren sin ella, y la imagen puede hacer `collectstatic` al construirse. Si algo intenta firmar con la clave vacía,
# Django mismo lo rechaza.
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY and DEBUG:
    SECRET_KEY = "django-insecure-poliglota-solo-para-desarrollo-local"

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
if DEBUG and not ALLOWED_HOSTS:
    ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]"]

CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "content.apps.ContentConfig",
    "accounts.apps.AccountsConfig",
    "progress.apps.ProgressConfig",
    "friends.apps.FriendsConfig",
]

MIDDLEWARE = [
    # Primero: /api/health/ se responde sin mirar el Host (ALLOWED_HOSTS), ni sesiones ni cookies.
    "config.middleware.HealthCheckMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # Justo después de SecurityMiddleware, como pide WhiteNoise: los archivos estáticos salen antes de tocar
    # sesiones o la base de datos.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

STATEMENT_TIMEOUT_MS = 10_000

# Con estos modos libpq cifra la conexión o no conecta; los demás (disable, allow, prefer) aceptan ir sin cifrar.
ENCRYPTED_SSLMODES = {"require", "verify-ca", "verify-full"}
# El pooler compartido de Supabase en modo transacción (ver «Con Supabase» en README.md).
SUPABASE_TRANSACTION_POOLER_PORT = "6543"

if os.environ.get("POSTGRES_HOST"):
    POSTGRES_HOST = os.environ["POSTGRES_HOST"].strip()
    POSTGRES_PORT = os.environ.get("POSTGRES_PORT", "5432").strip()
    POSTGRES_SSLMODE = os.environ.get("POSTGRES_SSLMODE", "").strip()
    POSTGRES_SSLROOTCERT = os.environ.get("POSTGRES_SSLROOTCERT", "").strip()

    POSTGRES_ON_SUPABASE = POSTGRES_HOST.lower().endswith((".supabase.com", ".supabase.co"))

    # Supabase está en internet, no en la red de Docker: sin cifrar, la contraseña y el progreso de los jugadores
    # viajarían a la vista. Como con la clave secreta, mejor no arrancar que arrancar abierto.
    if POSTGRES_ON_SUPABASE:
        if POSTGRES_SSLMODE not in ENCRYPTED_SSLMODES:
            raise ImproperlyConfigured(
                "PostgreSQL de Supabase sin cifrar: pon POSTGRES_SSLMODE=verify-full (con POSTGRES_SSLROOTCERT, el "
                "certificado de Supabase) o, al menos, POSTGRES_SSLMODE=require. Ver «Con Supabase» en "
                "backend/README.md."
            )
        # En modo transacción cada transacción puede ir por una conexión distinta de PostgreSQL. El candado de
        # `migrate_locked` y lo que fija para su sesión (sin tope por consulta) quedarían pegados a una conexión que
        # después usa otro cliente, y la siguiente consulta no los tendría. Este servidor vive mucho y abre pocas
        # conexiones: le corresponde el modo sesión, en el puerto 5432 del mismo host.
        if POSTGRES_PORT == SUPABASE_TRANSACTION_POOLER_PORT:
            raise ImproperlyConfigured(
                f"POSTGRES_PORT={SUPABASE_TRANSACTION_POOLER_PORT} es el pooler de Supabase en modo transacción, que "
                "no sirve para este backend: usa el modo sesión, POSTGRES_PORT=5432 en el mismo host."
            )

    POSTGRES_OPTIONS = {"connect_timeout": 5}
    # En Supabase el tope por consulta lo fija el rol (backend/supabase/crear.sql): su pooler no le pasa a PostgreSQL
    # las `options` de la conexión (en modo transacción las ignora), y no hace falta mandarle lo que no va a usar.
    if not POSTGRES_ON_SUPABASE:
        POSTGRES_OPTIONS["options"] = f"-c statement_timeout={STATEMENT_TIMEOUT_MS}"
    if POSTGRES_SSLMODE:
        POSTGRES_OPTIONS["sslmode"] = POSTGRES_SSLMODE
    if POSTGRES_SSLROOTCERT:
        POSTGRES_OPTIONS["sslrootcert"] = POSTGRES_SSLROOTCERT

    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "HOST": POSTGRES_HOST,
            "PORT": POSTGRES_PORT,
            "NAME": os.environ.get("POSTGRES_DB", "poliglota"),
            "USER": os.environ.get("POSTGRES_USER", "poliglota"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
            # Reusar la conexión entre peticiones ahorra el saludo con PostgreSQL en cada una; el chequeo evita
            # usar una conexión que la base cerró mientras tanto.
            "CONN_MAX_AGE": 60,
            "CONN_HEALTH_CHECKS": True,
            # Una base colgada no traba al worker hasta que gunicorn lo mate: conectar tiene 5 s y cada consulta
            # 10 s. Las migraciones largas (un índice sobre una tabla grande) pueden pasar de 10 s: `migrate_locked`
            # le quita el tope a su propia sesión.
            "OPTIONS": POSTGRES_OPTIONS,
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
            # SQLite no bloquea filas (select_for_update no hace nada): dos guardados a la vez leen, y el segundo en
            # escribir falla con «database is locked». Con IMMEDIATE cada transacción toma el candado de escritura al
            # empezar, así que la segunda espera a la primera (hasta 5 s) en vez de fallar.
            "OPTIONS": {"transaction_mode": "IMMEDIATE"},
        }
    }

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# La caché guarda los contadores de intentos (login por usuario, registros por IP, guardados del progreso por
# usuario), el ranking de los últimos 30 s y las respuestas del contenido (válidas mientras no cambie su versión, que
# vive en la base: ver content/version.py).
# Es memoria de cada proceso: con varios workers de gunicorn (WEB_CONCURRENCY) cada uno lleva su propia cuenta, así
# que el límite real es el de abajo multiplicado por los workers, y se pierde al reiniciar. Para un límite exacto
# habría que pasar a una caché compartida (Redis o la base de datos).
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "poliglota",
    }
}

# Lo más grande que sube la app es el progreso, con tope de 512 KB (progress/views.py, que responde 413 en JSON).
# Por encima de esto Django ni lee el cuerpo: el login o el registro no tienen por qué cargar megas en memoria.
DATA_UPLOAD_MAX_MEMORY_SIZE = 600 * 1024

# El login no distingue mayúsculas en el nombre, como el registro (accounts/backends.py). ModelBackend sigue en la
# lista para que valgan las sesiones abiertas con él: Django descarta la de un backend que ya no está.
AUTHENTICATION_BACKENDS = [
    "accounts.backends.CaseInsensitiveModelBackend",
    "django.contrib.auth.backends.ModelBackend",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "es"
TIME_ZONE = os.environ.get("DJANGO_TIME_ZONE", "America/Santiago")
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    # Nombres con hash y versiones comprimidas: WhiteNoise los sirve con caché larga sin riesgo de servir uno viejo.
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# Solo sesiones de Django, sin tokens: la app web y la API están en el mismo dominio detrás de nginx.
# Una sesión dura 60 días para no pedirle al jugador que vuelva a entrar cada dos semanas.
SESSION_COOKIE_AGE = 60 * 60 * 24 * 60
SECURE_COOKIES = env_bool("DJANGO_SECURE_COOKIES", not DEBUG)
SESSION_COOKIE_SECURE = SECURE_COOKIES
CSRF_COOKIE_SECURE = SECURE_COOKIES
# La app web lee la cookie csrftoken con JavaScript para mandarla en la cabecera X-CSRFToken.
CSRF_COOKIE_HTTPONLY = False
# Un fallo de CSRF en /api/ responde JSON, para que la app pueda mostrar el mensaje; en el admin, la página de Django.
CSRF_FAILURE_VIEW = "config.views.csrf_failure"

# Cabeceras de seguridad de las respuestas de Django (la API y el admin). Algunas ya son el valor por omisión, pero
# quedan escritas para que no cambien si Django cambia el suyo.
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
# Con cookies seguras el sitio se sirve por HTTPS: HSTS le dice al navegador que no vuelva a entrar por http durante
# un año. Django la manda solo en respuestas a peticiones HTTPS; detrás de un proxy, ver DJANGO_BEHIND_HTTPS_PROXY.
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365 if SECURE_COOKIES else 0
# Detrás de un proxy que termina el TLS, a Django le llega http: con esto cree en X-Forwarded-Proto para saber que el
# jugador entró por HTTPS (HSTS, URLs absolutas, chequeo de CSRF). Solo se enciende a mano y solo si el proxy pisa
# siempre esa cabecera: si deja pasar la del cliente, cualquiera podría decir que su petición vino por https.
if env_bool("DJANGO_BEHIND_HTTPS_PROXY", False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    # Con nivel y logger en cada línea: en `docker compose logs backend` se filtra por ERROR o por django.security
    # sin adivinar de dónde salió cada mensaje.
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s: %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
    # Los 4xx ya quedan en el log de acceso de nginx; aquí solo los errores del servidor, con su traza.
    "loggers": {"django.request": {"level": "ERROR"}},
}

TEST_RUNNER = "config.testing.TestRunner"

# La IP del cliente para los límites de registro. Detrás de nginx, REMOTE_ADDR es siempre la de nginx: con esta
# opción se usa X-Real-IP, que el nginx de este repo sobrescribe con la IP de la conexión. Solo es seguro si al
# backend no se llega sin pasar por ese nginx (en compose.yaml no tiene puerto publicado).
TRUST_X_REAL_IP = os.environ.get("DJANGO_TRUST_X_REAL_IP", "0") == "1"

# La racha con amigos (friends/). Apagada (`DJANGO_FRIEND_STREAK=0`, por ejemplo en una instalación escolar), todas sus
# rutas responden 404 y la app no la muestra; lo guardado no se borra, y al encenderla vuelve como estaba.
FRIEND_STREAK = env_bool("DJANGO_FRIEND_STREAK", True)
