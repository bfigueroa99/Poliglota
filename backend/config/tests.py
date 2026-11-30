"""Lo de config/: el chequeo de la clave al arrancar, la lectura del JSON y los ajustes que salen del entorno."""

import os
import runpy
import subprocess
import sys
from unittest import mock

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.test import RequestFactory, SimpleTestCase, override_settings

from config.api import InvalidJSON, read_json
from config.startup import require_secret_key

GOOD_KEY = "clave-de-prueba-larga-y-al-azar-" + "0123456789abcdef" * 2


def clean_environ(**env) -> dict:
    """El entorno de este proceso sin las variables del proyecto, más las que se pidan."""
    base = {k: v for k, v in os.environ.items() if not k.startswith(("DJANGO_", "POSTGRES_"))}
    return {**base, **env}


class SecretKeyAtStartUpTests(SimpleTestCase):
    def assertRefused(self, key, expected):
        with override_settings(DEBUG=False, SECRET_KEY=key):
            with self.assertRaises(ImproperlyConfigured) as ctx:
                require_secret_key()
        message = str(ctx.exception)
        self.assertIn(expected, message)
        self.assertIn("secrets.token_urlsafe", message)
        if key:
            self.assertNotIn(key, message)  # La clave no termina en los logs.

    def test_missing_short_and_placeholder_keys_are_refused(self):
        self.assertRefused("", "Falta DJANGO_SECRET_KEY")
        self.assertRefused("x" * 49, "demasiado corta (49 caracteres; hacen falta al menos 50)")
        self.assertRefused("cambia-esto-por-una-clave-larga-y-al-azar-de-verdad-123", "es la clave de ejemplo")
        self.assertRefused("  Cambia_Esto" + "x" * 60, "es la clave de ejemplo")

    def test_a_long_random_key_is_accepted(self):
        with override_settings(DEBUG=False, SECRET_KEY=GOOD_KEY):
            require_secret_key()
        with override_settings(DEBUG=False, SECRET_KEY="x" * 50):
            require_secret_key()

    def test_debug_accepts_any_key(self):
        with override_settings(DEBUG=True, SECRET_KEY="cambia"):
            require_secret_key()

    def test_the_server_refuses_to_start_but_commands_still_run(self):
        # En procesos aparte, con el entorno de producción y la clave del .env de ejemplo sin cambiar.
        env = clean_environ(DJANGO_DEBUG="0", DJANGO_SECRET_KEY="cambia-esto", PYTHONDONTWRITEBYTECODE="1")
        server = subprocess.run(
            [sys.executable, "-c", "import config.wsgi"],
            cwd=settings.BASE_DIR, env=env, capture_output=True, text=True, timeout=60,
        )  # fmt: skip
        self.assertNotEqual(server.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY es la clave de ejemplo", server.stderr)
        command = subprocess.run(
            [sys.executable, "manage.py", "check"],
            cwd=settings.BASE_DIR, env=env, capture_output=True, text=True, timeout=60,
        )  # fmt: skip
        self.assertEqual(command.returncode, 0, command.stderr)


class ReadJsonTests(SimpleTestCase):
    def read(self, body: bytes):
        return read_json(RequestFactory().post("/", body, content_type="application/json"))

    def test_valid_json(self):
        self.assertEqual(self.read(b'{"a": [1, 2]}'), {"a": [1, 2]})
        self.assertIsNone(self.read(b""))

    def test_deep_nesting_and_garbage_are_invalid_json(self):
        for body in (b"[" * 100_000, b'{"a": ' * 50_000, b"no es json", b"\xff\xfe", b"1" * 5000):
            with self.subTest(body=body[:10]):
                with self.assertRaises(InvalidJSON):
                    self.read(body)


class EnvironmentSettingsTests(SimpleTestCase):
    """config/settings.py leído de nuevo con otras variables de entorno, sin tocar los ajustes de este proceso."""

    def load(self, **env):
        with mock.patch.dict(os.environ, clean_environ(**env), clear=True):
            return runpy.run_path(str(settings.BASE_DIR / "config" / "settings.py"))

    def test_hsts_only_with_secure_cookies(self):
        self.assertEqual(self.load()["SECURE_HSTS_SECONDS"], 31_536_000)  # Sin DEBUG, cookies seguras por omisión.
        self.assertEqual(self.load(DJANGO_SECURE_COOKIES="1")["SECURE_HSTS_SECONDS"], 31_536_000)
        self.assertEqual(self.load(DJANGO_SECURE_COOKIES="0")["SECURE_HSTS_SECONDS"], 0)
        self.assertEqual(self.load(DJANGO_DEBUG="1")["SECURE_HSTS_SECONDS"], 0)

    def test_proxy_ssl_header_is_opt_in(self):
        self.assertNotIn("SECURE_PROXY_SSL_HEADER", self.load(DJANGO_SECURE_COOKIES="1"))
        self.assertNotIn("SECURE_PROXY_SSL_HEADER", self.load(DJANGO_BEHIND_HTTPS_PROXY="0"))
        loaded = self.load(DJANGO_BEHIND_HTTPS_PROXY="1")
        self.assertEqual(loaded["SECURE_PROXY_SSL_HEADER"], ("HTTP_X_FORWARDED_PROTO", "https"))

    def test_security_headers_caches_and_upload_limit(self):
        loaded = self.load()
        self.assertIs(loaded["SECURE_CONTENT_TYPE_NOSNIFF"], True)
        self.assertEqual(loaded["X_FRAME_OPTIONS"], "DENY")
        self.assertEqual(loaded["SECURE_REFERRER_POLICY"], "strict-origin-when-cross-origin")
        self.assertEqual(loaded["CACHES"]["default"]["BACKEND"], "django.core.cache.backends.locmem.LocMemCache")
        self.assertEqual(loaded["DATA_UPLOAD_MAX_MEMORY_SIZE"], 600 * 1024)
