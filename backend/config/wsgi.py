"""La aplicación WSGI que corre gunicorn (`gunicorn config.wsgi`)."""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

application = get_wsgi_application()

from config.startup import require_secret_key  # noqa: E402  (necesita Django ya configurado)

require_secret_key()
