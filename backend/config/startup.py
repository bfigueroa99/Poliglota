"""Chequeos al arrancar el servidor web (wsgi y asgi).

Viven aquí y no en settings.py a propósito: `migrate`, `check`, `import_content` o el `collectstatic` de la imagen
tienen que poder correr sin la clave de verdad; lo que no puede arrancar sin ella es el servidor que firma sesiones.
"""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

# Lo que da `secrets.token_urlsafe(50)` son 67 caracteres; 50 es lo que pide `manage.py check --deploy`.
MIN_SECRET_KEY_LENGTH = 50
# El comienzo de las claves de ejemplo («cambia-esto…»): quien copió el .env de ejemplo sin cambiarla.
PLACEHOLDER_PREFIX = "cambia"
HOW_TO = "Genera una larga y al azar, por ejemplo con `python -c 'import secrets; print(secrets.token_urlsafe(50))'`."


def require_secret_key() -> None:
    """Sin DEBUG, el servidor no arranca con una clave vacía, corta o de ejemplo.

    Con una clave así cualquiera podría falsificar la cookie de sesión de otro jugador (o la del admin): mejor que
    el servidor no levante a que quede abierto sin que nadie se entere.
    """
    try:
        key = settings.SECRET_KEY
    except ImproperlyConfigured:
        raise ImproperlyConfigured(
            f"Falta DJANGO_SECRET_KEY. Es obligatoria cuando DJANGO_DEBUG no es 1. {HOW_TO}"
        ) from None
    if settings.DEBUG:
        return
    # El mensaje no repite la clave: los errores de arranque terminan en los logs.
    if key.strip().lower().startswith(PLACEHOLDER_PREFIX):
        raise ImproperlyConfigured(
            f"DJANGO_SECRET_KEY es la clave de ejemplo (empieza con «{PLACEHOLDER_PREFIX}»): cámbiala. {HOW_TO}"
        )
    if len(key) < MIN_SECRET_KEY_LENGTH:
        raise ImproperlyConfigured(
            f"DJANGO_SECRET_KEY es demasiado corta ({len(key)} caracteres; hacen falta al menos "
            f"{MIN_SECRET_KEY_LENGTH}). {HOW_TO}"
        )
