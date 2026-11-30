"""Ajustes de Django para las pruebas e2e: los de siempre, con la base SQLite en una carpeta temporal.

Los usa `e2e/servidores/django.mjs`, que crea esa carpeta, carga el contenido y la borra al terminar: las e2e no
tocan `backend/db.sqlite3` ni ninguna otra base de verdad.
"""

import os

from config.settings import *  # noqa: F401,F403 (los ajustes del backend, tal cual)

# Los mismos ajustes de SQLite que el backend (con sus OPTIONS), en otro archivo. django.mjs quita POSTGRES_HOST
# del entorno, así que aquí siempre llega la configuración de SQLite.
if DATABASES["default"]["ENGINE"] != "django.db.backends.sqlite3":  # noqa: F405
    raise RuntimeError("Las e2e corren con SQLite: quita POSTGRES_HOST del entorno")
DATABASES = {"default": {**DATABASES["default"], "NAME": os.environ["POLIGLOTA_E2E_DB"]}}  # noqa: F405

# El log de cada petición de runserver ensucia la salida de Playwright: solo se muestran las que fallan (4xx y 5xx).
LOGGING = {
    **LOGGING,  # noqa: F405
    "loggers": {
        **LOGGING["loggers"],  # noqa: F405
        "django.server": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}
