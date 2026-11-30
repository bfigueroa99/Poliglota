"""La aplicación ASGI, por si algún día se sirve con un servidor ASGI. Hoy se usa la WSGI."""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

application = get_asgi_application()

from config.startup import require_secret_key  # noqa: E402  (necesita Django ya configurado)

require_secret_key()
