"""Lo de config/: el chequeo de la clave al arrancar, la lectura del JSON y los ajustes que salen del entorno."""

import base64
import hashlib
import hmac
import io
import os
import re
import runpy
import subprocess
import sys
from unittest import mock

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import OperationalError
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings

from config.api import InvalidJSON, read_json
from config.startup import require_secret_key
from config.views import server_error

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

    def test_sqlite_transactions_take_the_write_lock_when_they_start(self):
        # Sin esto, dos PUT /api/progress/ a la vez en desarrollo dan un 500 «database is locked» en vez de esperar.
        sqlite = self.load(DJANGO_DEBUG="1")["DATABASES"]["default"]
        self.assertEqual(sqlite["ENGINE"], "django.db.backends.sqlite3")
        self.assertEqual(sqlite["OPTIONS"]["transaction_mode"], "IMMEDIATE")
        postgres = self.load(POSTGRES_HOST="db")["DATABASES"]["default"]
        self.assertNotIn("transaction_mode", postgres["OPTIONS"])

    def test_postgres_connections_and_queries_have_a_timeout(self):
        # Sin topes, una base colgada traba al worker de gunicorn hasta que este lo mate.
        options = self.load(POSTGRES_HOST="db")["DATABASES"]["default"]["OPTIONS"]
        self.assertEqual(options["connect_timeout"], 5)
        self.assertEqual(options["options"], "-c statement_timeout=10000")

    def test_ssl_settings_reach_libpq(self):
        # El PostgreSQL de compose está en la red de Docker: sin variables, libpq decide como siempre.
        options = self.load(POSTGRES_HOST="db")["DATABASES"]["default"]["OPTIONS"]
        self.assertNotIn("sslmode", options)
        self.assertNotIn("sslrootcert", options)
        loaded = self.load(
            POSTGRES_HOST="db.example",
            POSTGRES_SSLMODE="verify-full",
            POSTGRES_SSLROOTCERT="/app/supabase/prod-ca-2021.crt",
        )
        options = loaded["DATABASES"]["default"]["OPTIONS"]
        self.assertEqual(options["sslmode"], "verify-full")
        self.assertEqual(options["sslrootcert"], "/app/supabase/prod-ca-2021.crt")

    def test_supabase_needs_an_encrypted_session_connection(self):
        pooler = {"POSTGRES_HOST": "aws-1-us-east-1.pooler.supabase.com", "POSTGRES_USER": "poliglota.ref"}
        for sslmode in ("", "disable", "allow", "prefer"):
            with self.subTest(sslmode=sslmode):
                with self.assertRaisesMessage(ImproperlyConfigured, "PostgreSQL de Supabase sin cifrar"):
                    self.load(**pooler, POSTGRES_SSLMODE=sslmode)
        with self.assertRaisesMessage(ImproperlyConfigured, "PostgreSQL de Supabase sin cifrar"):
            self.load(POSTGRES_HOST="db.abcdefghijklmnopqrst.supabase.co")  # La conexión directa también.
        # El pooler en modo transacción le pasaría a otro cliente el candado de migrate_locked.
        with self.assertRaisesMessage(ImproperlyConfigured, "modo transacción"):
            self.load(**pooler, POSTGRES_SSLMODE="require", POSTGRES_PORT="6543")
        for sslmode in ("require", "verify-ca", "verify-full"):
            with self.subTest(sslmode=sslmode):
                database = self.load(**pooler, POSTGRES_SSLMODE=sslmode)["DATABASES"]["default"]
                self.assertEqual(database["PORT"], "5432")
                self.assertEqual(database["OPTIONS"]["sslmode"], sslmode)

    def test_on_supabase_the_role_sets_the_query_timeout(self):
        # El pooler de Supabase no le pasa a PostgreSQL las `options` de la conexión: el tope de 10 s lo fija el rol
        # (backend/supabase/crear.sql), y la conexión no manda algo que el pooler podría rechazar.
        supabase = {"POSTGRES_HOST": "aws-1-us-east-1.pooler.supabase.com", "POSTGRES_SSLMODE": "verify-full"}
        options = self.load(**supabase)["DATABASES"]["default"]["OPTIONS"]
        self.assertNotIn("options", options)
        self.assertEqual(options["connect_timeout"], 5)
        sql = (settings.BASE_DIR / "supabase" / "crear.sql").read_text()
        self.assertIn("alter role poliglota set statement_timeout = '10s';", sql)
        compose = self.load(POSTGRES_HOST="db")["DATABASES"]["default"]["OPTIONS"]
        self.assertEqual(compose["options"], "-c statement_timeout=10000")

    def test_each_log_line_says_its_level_and_logger(self):
        logging_config = self.load()["LOGGING"]
        formatter = logging_config["handlers"]["console"]["formatter"]
        line_format = logging_config["formatters"][formatter]["format"]
        self.assertIn("%(levelname)s", line_format)
        self.assertIn("%(name)s", line_format)

    def test_security_headers_caches_and_upload_limit(self):
        loaded = self.load()
        self.assertIs(loaded["SECURE_CONTENT_TYPE_NOSNIFF"], True)
        self.assertEqual(loaded["X_FRAME_OPTIONS"], "DENY")
        self.assertEqual(loaded["SECURE_REFERRER_POLICY"], "strict-origin-when-cross-origin")
        self.assertEqual(loaded["CACHES"]["default"]["BACKEND"], "django.core.cache.backends.locmem.LocMemCache")
        self.assertEqual(loaded["DATA_UPLOAD_MAX_MEMORY_SIZE"], 750 * 1024)


class HealthCheckTests(TestCase):
    url = "/api/health/"

    def test_ok_with_one_query_and_no_cache(self):
        with self.assertNumQueries(1):  # SELECT 1; ni sesión ni usuario
            response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"ok": True})
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(self.client.head(self.url).status_code, 200)

    @override_settings(ALLOWED_HOSTS=["poliglota.example"])
    def test_answers_the_internal_check_whatever_the_host(self):
        # El orquestador pregunta desde adentro del contenedor, con un Host que no es el del sitio.
        self.assertEqual(self.client.get(self.url, HTTP_HOST="127.0.0.1:8000").status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/", HTTP_HOST="127.0.0.1:8000").status_code, 400)

    def test_503_when_the_database_does_not_answer(self):
        broken = mock.patch("config.views.connection.cursor", side_effect=OperationalError("sin conexión"))
        with broken, self.assertLogs("config.views", "WARNING") as logs:
            response = self.client.get(self.url)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"ok": False, "error": "La base de datos no responde."})
        self.assertIn("OperationalError: sin conexión", logs.output[0])

    def test_only_get(self):
        response = self.client.post(self.url)
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "GET, HEAD")


class ServerErrorTests(TestCase):
    """Un error sin atrapar en una vista. Sin DEBUG, Django responde su página HTML de 500, y el cliente (`api.ts`) lee
    cualquier respuesta que no es JSON como «no hay servidor»: un fallo del servidor no se confundía con estar sin red."""

    def broken_client(self):
        self.client.raise_request_exception = False
        return mock.patch("content.views.version.current", side_effect=RuntimeError("se rompió"))

    def test_api_answers_json(self):
        with self.broken_client(), self.assertLogs("django.request", "ERROR") as logs:
            response = self.client.get("/api/tracks/")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertEqual(response["Cache-Control"], "no-store")
        body = response.json()
        self.assertEqual(set(body), {"error"})
        self.assertIn("El servidor tuvo un problema", body["error"])
        self.assertNotIn("se rompió", body["error"])  # El detalle queda en el log, no en la respuesta.
        self.assertIn("se rompió", "\n".join(logs.output))

    def test_outside_the_api_the_usual_page(self):
        request = RequestFactory().get("/admin/")
        response = server_error(request)
        self.assertEqual(response.status_code, 500)
        self.assertTrue(response["Content-Type"].startswith("text/html"))


class RejectedBeforeTheViewTests(TestCase):
    """Lo que Django contesta sin llegar a una vista: en la API, también en JSON."""

    def test_unknown_api_path_answers_json(self):
        for path in ("/api/no-existe/", "/api/tracks/vim/nada/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response["Content-Type"], "application/json")
                self.assertIn("última versión", response.json()["error"])

    def test_unknown_path_elsewhere_keeps_the_django_page(self):
        response = self.client.get("/nada/")
        self.assertEqual(response.status_code, 404)
        self.assertTrue(response["Content-Type"].startswith("text/html"))

    @override_settings(ALLOWED_HOSTS=["poliglota.example"])
    def test_foreign_host_answers_json_without_the_reason(self):
        with self.assertLogs("django.security.DisallowedHost", "ERROR"):
            response = self.client.get("/api/tracks/", HTTP_HOST="otro.example")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertNotIn("otro.example", response.content.decode())
        with self.assertLogs("django.security.DisallowedHost", "ERROR"):
            page = self.client.get("/admin/login/", HTTP_HOST="otro.example")
        self.assertEqual(page.status_code, 400)
        self.assertTrue(page["Content-Type"].startswith("text/html"))


class SupabasePasswordTests(SimpleTestCase):
    """backend/supabase/clave.py: el verificador que se pega en Supabase en vez de la contraseña."""

    def setUp(self):
        self.script = runpy.run_path(str(settings.BASE_DIR / "supabase" / "clave.py"))

    def test_the_verifier_answers_the_rfc_7677_exchange(self):
        # El ejemplo del RFC 7677 (SCRAM-SHA-256): con lo que guarda el verificador, el servidor acepta la prueba
        # que manda el cliente que sabe la contraseña y firma la respuesta que el cliente espera.
        salt = base64.b64decode("W22ZaJ0SNY7soEsUEjb6gQ==")
        verifier = self.script["scram_sha256_verifier"]("pencil", salt, 4096)
        self.assertTrue(verifier.startswith("SCRAM-SHA-256$4096:W22ZaJ0SNY7soEsUEjb6gQ==$"))
        stored_key, server_key = (base64.b64decode(key) for key in verifier.split("$")[2].split(":"))
        nonce = "rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0"
        auth_message = f"n=user,r=rOprNGfwEbeRWgbNEkqO,r={nonce},s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096,c=biws,r={nonce}"
        client_proof = base64.b64decode("dHzbZapWIk4jUhN+Ute9ytag9zjfMHgsqmmiz7AndVQ=")
        client_signature = hmac.new(stored_key, auth_message.encode(), "sha256").digest()
        client_key = bytes(a ^ b for a, b in zip(client_proof, client_signature))
        self.assertEqual(hashlib.sha256(client_key).digest(), stored_key)
        server_signature = hmac.new(server_key, auth_message.encode(), "sha256").digest()
        self.assertEqual(base64.b64encode(server_signature).decode(), "6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=")

    def test_the_sql_line_carries_the_verifier_and_never_the_password(self):
        with mock.patch("sys.stdout", new_callable=io.StringIO) as out:
            self.script["main"]()
        printed = out.getvalue()
        password = re.search(r"POSTGRES_PASSWORD=(\S+)", printed).group(1)
        self.assertRegex(password, r"^[A-Za-z0-9_-]{43}$")  # Sin nada que escapar en .env ni en una URL.
        sql = next(line.strip() for line in printed.splitlines() if "alter role" in line)
        self.assertRegex(sql, r"^alter role poliglota password 'SCRAM-SHA-256\$4096:[^']+';$")
        self.assertNotIn(password, sql)
