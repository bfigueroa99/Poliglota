"""Cuentas: registro, inicio y cierre de sesión con la cookie de sesión y el token CSRF, como lo hará la app web."""

import json
import time
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection
from django.test import Client, TestCase
from django.utils import timezone

from accounts.forms import PASSWORD_TOO_SIMILAR, USERNAME_INVALID
from accounts.views import _login_key

User = get_user_model()
GOOD_PASSWORD = "caracol-azul-1987"
LOGIN = "/api/auth/login/"
REGISTER = "/api/auth/register/"


def seconds_later(seconds):
    """Adelanta el reloj de la caché en memoria, que mira time.time() para saber si una clave venció."""
    return mock.patch("django.core.cache.backends.locmem.time.time", return_value=time.time() + seconds)


class ApiClient:
    """Un cliente que exige CSRF y, como la app web, lee el token de la cookie antes de cada petición."""

    def __init__(self, **defaults):
        # defaults van a cada petición, como REMOTE_ADDR para hacerse pasar por otra conexión.
        self.client = Client(enforce_csrf_checks=True, **defaults)

    def get(self, url):
        return self.client.get(url)

    def post(self, url, body=None, csrf=True, raw=None):
        headers = {}
        if csrf and "csrftoken" in self.client.cookies:
            headers["X-CSRFToken"] = self.client.cookies["csrftoken"].value
        content = raw if raw is not None else json.dumps(body or {})
        return self.client.post(url, content, content_type="application/json", headers=headers)


class CacheIsolationMixin:
    """Los contadores de intentos viven en la caché del proceso, que sobrevive entre tests: cada test empieza de cero."""

    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)


class AuthFlowTests(CacheIsolationMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.api = ApiClient()

    def test_csrf_endpoint_sets_the_cookie(self):
        response = self.api.get("/api/csrf/")
        self.assertEqual(response.status_code, 204)
        self.assertIn("csrftoken", response.cookies)
        self.assertFalse(response.cookies["csrftoken"]["httponly"])

    def test_post_without_csrf_header_is_rejected(self):
        self.api.get("/api/csrf/")
        response = self.api.post("/api/auth/register/", {"username": "ana", "password": GOOD_PASSWORD}, csrf=False)
        self.assertEqual(response.status_code, 403)
        self.assertIn("CSRF", response.json()["error"])
        self.assertFalse(User.objects.exists())

    def test_post_without_csrf_cookie_is_rejected(self):
        response = self.api.post("/api/auth/login/", {"username": "ana", "password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 403)

    def test_register_me_logout_login(self):
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": None})
        self.api.get("/api/csrf/")

        response = self.api.post("/api/auth/register/", {"username": "ana", "password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json(), {"user": {"username": "ana"}})
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": {"username": "ana"}})

        # Iniciar sesión rota el token CSRF: el cliente lee el nuevo de la cookie (ApiClient lo hace solo).
        response = self.api.post("/api/auth/logout/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"user": None})
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": None})

        response = self.api.post("/api/auth/login/", {"username": "ana", "password": "otra-cosa-123"})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"errors": {"__all__": ["Usuario o contraseña incorrectos."]}})

        response = self.api.post("/api/auth/login/", {"username": "ana", "password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"user": {"username": "ana"}})
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": {"username": "ana"}})

    def test_login_ignores_the_case_of_the_name(self):
        # El registro no deja crear «Ana» si existe «ana»: el nombre es uno solo. El teclado del teléfono pone la
        # mayúscula inicial (o la quita), y eso no puede dejar fuera a nadie.
        User.objects.create_user("ana", password=GOOD_PASSWORD)
        User.objects.create_user("Bruno", password=GOOD_PASSWORD)
        for typed, stored in (("Ana", "ana"), ("ANA", "ana"), ("bruno", "Bruno"), ("Bruno", "Bruno")):
            with self.subTest(typed=typed):
                api = ApiClient()
                api.get("/api/csrf/")
                response = api.post(LOGIN, {"username": typed, "password": GOOD_PASSWORD})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {"user": {"username": stored}})
        api = ApiClient()
        api.get("/api/csrf/")
        self.assertEqual(api.post(LOGIN, {"username": "Ana", "password": "otra-cosa-123"}).status_code, 400)

    def test_a_session_opened_before_the_case_insensitive_login_stays_open(self):
        # Django guarda en la sesión qué backend hizo el login y la descarta si ese backend ya no está en la lista:
        # sin ModelBackend en AUTHENTICATION_BACKENDS, desplegar este cambio cerraría la sesión de todos.
        User.objects.create_user("ana", password=GOOD_PASSWORD)
        with self.settings(AUTHENTICATION_BACKENDS=["django.contrib.auth.backends.ModelBackend"]):
            self.api.get("/api/csrf/")
            self.assertEqual(self.api.post(LOGIN, {"username": "ana", "password": GOOD_PASSWORD}).status_code, 200)
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": {"username": "ana"}})

    def test_two_old_names_that_differ_only_in_case_still_log_in_exactly(self):
        # Cuentas de antes de que el registro mirara las mayúsculas: cada una entra con su nombre exacto.
        User.objects.create_user("ana", password=GOOD_PASSWORD)
        User.objects.create_user("Ana", password="Otra-Clave-987")
        for typed, password, stored in (("ana", GOOD_PASSWORD, "ana"), ("Ana", "Otra-Clave-987", "Ana")):
            with self.subTest(typed=typed):
                api = ApiClient()
                api.get("/api/csrf/")
                response = api.post(LOGIN, {"username": typed, "password": password})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {"user": {"username": stored}})
        api = ApiClient()
        api.get("/api/csrf/")
        self.assertEqual(api.post(LOGIN, {"username": "ANA", "password": GOOD_PASSWORD}).status_code, 400)

    def test_inactive_user_cannot_log_in(self):
        User.objects.create_user("ana", password=GOOD_PASSWORD, is_active=False)
        self.api.get("/api/csrf/")
        response = self.api.post("/api/auth/login/", {"username": "ana", "password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 400)

    def test_methods_and_bad_bodies(self):
        self.assertEqual(self.api.get("/api/auth/login/").status_code, 405)
        self.api.get("/api/csrf/")
        response = self.api.post("/api/auth/login/", raw="no es json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("__all__", response.json()["errors"])
        response = self.api.post("/api/auth/register/", raw="[1, 2]")
        self.assertEqual(response.status_code, 400)
        self.assertIn("__all__", response.json()["errors"])

    def test_deeply_nested_json_is_400_not_500(self):
        self.api.get("/api/csrf/")
        for url in (LOGIN, REGISTER):
            with self.subTest(url=url):
                response = self.api.post(url, raw="[" * 100_000)
                self.assertEqual(response.status_code, 400)
                self.assertIn("__all__", response.json()["errors"])

    def test_bodies_over_600_kb_are_not_read(self):
        # Un registro válido con relleno: con el tope por omisión de Django (2,5 MB) se crearía la cuenta.
        self.api.get("/api/csrf/")
        body = {"username": "ana", "password": GOOD_PASSWORD, "relleno": "x" * (600 * 1024)}
        with self.assertLogs("django.security.RequestDataTooBig", "ERROR"):
            response = self.api.post(REGISTER, body)
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.exists())


class RegisterValidationTests(CacheIsolationMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.api = ApiClient()
        self.api.get("/api/csrf/")

    def errors(self, body):
        response = self.api.post("/api/auth/register/", body)
        self.assertEqual(response.status_code, 400)
        return response.json()["errors"]

    def test_missing_fields(self):
        errors = self.errors({})
        self.assertEqual(errors["username"], ["Este campo es obligatorio."])
        self.assertEqual(errors["password"], ["Este campo es obligatorio."])
        errors = self.errors({"username": 5, "password": ["x"]})
        self.assertEqual(set(errors), {"username", "password"})

    def test_password_validators_in_spanish(self):
        errors = self.errors({"username": "ana", "password": "123"})
        self.assertEqual(list(errors), ["password"])
        text = " ".join(errors["password"])
        self.assertIn("demasiado corta", text)
        self.assertIn("completamente numérica", text)
        self.assertIn("demasiado común", " ".join(self.errors({"username": "ana", "password": "password"})["password"]))
        similar = self.errors({"username": "maradona10", "password": "maradona10"})["password"]
        self.assertIn("demasiado común", " ".join(similar))

    def test_password_similar_to_username(self):
        # La traducción de Django dice «demasiado similar a la de nombre de usuario»: el mensaje es propio, en el tú
        # de la app, y no deja de lado los demás que caen en el mismo envío.
        errors = self.errors({"username": "maradona10", "password": "maradona10"})
        self.assertEqual(list(errors), ["password"])
        self.assertEqual(errors["password"][0], PASSWORD_TOO_SIMILAR)
        self.assertIn("Esta contraseña es demasiado común.", errors["password"])
        self.assertNotIn("la de nombre de usuario", " ".join(errors["password"]))
        errors = self.errors({"username": "caracolazul", "password": "caracolazul1"})
        self.assertEqual(errors, {"password": [PASSWORD_TOO_SIMILAR]})

    def test_password_similar_even_if_username_fails(self):
        # Si el nombre no pasa la revisión del campo (tomado, en otras mayúsculas o en letras de ancho completo, o con
        # un carácter nulo), el formulario no lo copia al usuario: la contraseña se compara igual con lo que se
        # escribió. Si no, el jugador corrige el nombre y recién en el segundo envío se entera de la contraseña.
        User.objects.create_user("caracolazul", password="otra-clave-larga-9")
        for username in ("caracolazul", "Caracolazul", "\uff43\uff41\uff52\uff41\uff43\uff4f\uff4c\uff41\uff5a\uff55\uff4c", "caracol\x00azul"):
            with self.subTest(username=username):
                errors = self.errors({"username": username, "password": "caracolazul1"})
                self.assertEqual(set(errors), {"username", "password"})
                self.assertEqual(errors["password"], [PASSWORD_TOO_SIMILAR])
        # Más largo que el tope del nombre: no se compara (el validador no trabaja con textos enormes).
        errors = self.errors({"username": "caracolazul " * 20, "password": "caracolazul1"})
        self.assertEqual(list(errors), ["username"])
        # Un nombre que falta no tiene con qué compararse: solo sale su error.
        self.assertEqual(self.errors({"password": "caracolazul1"}), {"username": ["Este campo es obligatorio."]})

    def test_username_validators(self):
        # Los mensajes son los que lee el jugador bajo el formulario: en el tú de la app y sin la errata de la
        # traducción de Django («Introduza»), que además decía «menos de 150» cuando 150 sí vale.
        errors = self.errors({"username": "ana maría", "password": GOOD_PASSWORD})
        self.assertEqual(errors, {"username": [USERNAME_INVALID]})
        errors = self.errors({"username": "a" * 151, "password": GOOD_PASSWORD})
        self.assertEqual(errors, {"username": ["El nombre de usuario puede tener hasta 150 caracteres (tiene 151)."]})
        response = self.api.post(REGISTER, {"username": "a" * 150, "password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 201)

    def test_password_at_most_256_characters(self):
        errors = self.errors({"username": "ana", "password": "caracol-" + "x" * 249})
        self.assertEqual(errors, {"password": ["La contraseña puede tener hasta 256 caracteres (tiene 257)."]})
        response = self.api.post(REGISTER, {"username": "ana", "password": "caracol-" + "x" * 248})
        self.assertEqual(response.status_code, 201)

    def test_taken_usernames_ignoring_case(self):
        User.objects.create_user("Ana", password=GOOD_PASSWORD)
        for name in ("Ana", "ana", "ANA"):
            with self.subTest(name=name):
                self.assertEqual(
                    self.errors({"username": name, "password": GOOD_PASSWORD}),
                    {"username": ["Ya existe un usuario con ese nombre."]},
                )


class LoginLockoutTests(CacheIsolationMixin, TestCase):
    """8 fallos para un mismo nombre en 10 minutos lo bloquean: 429 sin siquiera mirar la contraseña."""

    TOO_MANY = {"errors": {"__all__": ["Demasiados intentos. Espera 10 minutos."]}}

    def setUp(self):
        super().setUp()
        User.objects.create_user("ana", password=GOOD_PASSWORD)
        User.objects.create_user("bruno", password=GOOD_PASSWORD)
        self.api = ApiClient()
        self.api.get("/api/csrf/")

    def login(self, username="ana", password="no-es-la-clave"):
        return self.api.post(LOGIN, {"username": username, "password": password})

    def fail_logins(self, times, username="ana"):
        for _ in range(times):
            self.assertEqual(self.login(username).status_code, 400)

    def test_eight_failures_lock_the_username_for_ten_minutes(self):
        self.fail_logins(8)
        with mock.patch("accounts.views.authenticate") as authenticate:
            response = self.login(password=GOOD_PASSWORD)
        authenticate.assert_not_called()
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json(), self.TOO_MANY)
        self.assertEqual(response["Retry-After"], "600")
        # Otro nombre no queda bloqueado.
        self.assertEqual(self.login("bruno", GOOD_PASSWORD).status_code, 200)
        with seconds_later(9 * 60):
            self.assertEqual(self.login(password=GOOD_PASSWORD).status_code, 429)
        with seconds_later(10 * 60 + 1):
            self.assertEqual(self.login(password=GOOD_PASSWORD).status_code, 200)

    def test_success_resets_the_count(self):
        self.fail_logins(7)
        self.assertEqual(self.login(password=GOOD_PASSWORD).status_code, 200)
        self.fail_logins(8)
        self.assertEqual(self.login(password=GOOD_PASSWORD).status_code, 429)

    def test_the_count_ignores_case_and_what_follows_150_characters(self):
        for username in ("ANA", "Ana", "aNa", "anA"):
            self.fail_logins(2, username)
        self.assertEqual(self.login(password=GOOD_PASSWORD).json(), self.TOO_MANY)
        long_name = "x" * 150
        for suffix in "abcdefgh":
            self.fail_logins(1, long_name + suffix)
        self.assertEqual(self.login(long_name.upper()).json(), self.TOO_MANY)

    def test_the_count_folds_like_the_database_does(self):
        # En PostgreSQL, `iexact` compara UPPER() de los dos lados, y UPPER('ſara') es 'SARA' (la s larga) y
        # UPPER('ırıs') es 'IRIS' (la i sin punto): «ſara» entra a la cuenta «sara». Si el contador solo pasara a
        # minúsculas, cada variante tendría sus propios 8 intentos para adivinar la misma contraseña.
        for account, variant in (("sara", "ſara"), ("iris", "ırıs"), ("ᾀna", "ᾈna")):
            with self.subTest(variant=variant):
                User.objects.create_user(account, password=GOOD_PASSWORD)
                self.fail_logins(4, account)
                self.fail_logins(4, variant)
                self.assertEqual(self.login(account, GOOD_PASSWORD).json(), self.TOO_MANY)

    def test_every_character_the_database_joins_shares_the_count(self):
        # El recorrido del Loop 35, contra la base con que corren las pruebas: cada carácter de U+0001 a U+2FFFF (sin
        # sustitutos) pasa por UPPER() de la base y por el contador, y dos que la base iguala tienen que dar la misma
        # clave. En SQLite solo pliega ASCII; con POSTGRES_HOST mide la base de verdad, que cambia con su libc: en
        # `postgres:18-alpine` (musl) UPPER('ß') es 'ẞ', y con glibc es 'ß'.
        chars = "".join(chr(code) for code in range(1, 0x30000) if not 0xD800 <= code <= 0xDFFF)
        with connection.cursor() as cursor:
            cursor.execute("SELECT UPPER(%s)", [chars])
            upper = cursor.fetchone()[0]
        # Si la base cambiara el largo (ß → SS, como ICU), el contador ya no podría plegar carácter por carácter.
        self.assertEqual(len(upper), len(chars), "UPPER() de la base cambia el largo de algún carácter")
        first = {}
        apart = []
        for char, folded in zip(chars, upper):
            other = first.setdefault(folded, char)
            if _login_key(other) != _login_key(char):
                apart.append(f"U+{ord(other):04X} y U+{ord(char):04X}")
        self.assertEqual(apart, [], "la base los iguala, pero el contador los cuenta aparte")

    def test_names_the_database_keeps_apart_do_not_share_the_count(self):
        # UPPER('ß') es 'ß' con glibc y 'ẞ' con musl; con libc, nunca 'SS': «straße» y «strasse» son dos cuentas, y los fallos
        # de una no bloquean a la otra. Tampoco se juntan dos nombres largos que solo cambian después de un tramo de «ß».
        for blocked, other in (("straße", "strasse"), ("ß" * 75 + "a", "ß" * 75 + "b")):
            with self.subTest(other=other):
                User.objects.create_user(other, password=GOOD_PASSWORD)
                self.fail_logins(8, blocked)
                self.assertEqual(self.login(blocked, GOOD_PASSWORD).json(), self.TOO_MANY)
                self.assertEqual(self.login(other, GOOD_PASSWORD).status_code, 200)

    def test_a_password_over_256_characters_is_not_hashed(self):
        with mock.patch("accounts.views.authenticate") as authenticate:
            response = self.login(password="x" * 257)
        authenticate.assert_not_called()
        self.assertEqual(response.json(), {"errors": {"__all__": ["Usuario o contraseña incorrectos."]}})


class RegisterLimitTests(CacheIsolationMixin, TestCase):
    """Hasta 10 cuentas por hora desde una misma IP (REMOTE_ADDR)."""

    TOO_MANY = {"errors": {"__all__": ["Demasiados registros desde esta conexión. Prueba más tarde."]}}

    def register(self, api, username):
        return api.post(REGISTER, {"username": username, "password": GOOD_PASSWORD})

    def test_ten_registrations_per_ip_per_hour(self):
        api = ApiClient(REMOTE_ADDR="203.0.113.7")
        api.get("/api/csrf/")
        for i in range(10):
            self.assertEqual(self.register(api, f"jugador{i}").status_code, 201)
        response = self.register(api, "jugador10")
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json(), self.TOO_MANY)
        self.assertFalse(User.objects.filter(username="jugador10").exists())
        # Otra conexión no comparte el cupo.
        other = ApiClient(REMOTE_ADDR="198.51.100.4")
        other.get("/api/csrf/")
        self.assertEqual(self.register(other, "jugador10").status_code, 201)
        with seconds_later(60 * 60 + 1):
            self.assertEqual(self.register(api, "jugador11").status_code, 201)

    def test_behind_nginx_the_limit_uses_x_real_ip_only_when_trusted(self):
        # Detrás de nginx todas las conexiones llegan desde la misma IP: sin confiar en X-Real-IP, el cupo sería
        # uno solo para todos. Confiar se activa explícitamente (DJANGO_TRUST_X_REAL_IP), porque es un encabezado.
        with self.settings(TRUST_X_REAL_IP=True):
            a = ApiClient(REMOTE_ADDR="172.18.0.5", HTTP_X_REAL_IP="203.0.113.7")
            a.get("/api/csrf/")
            for i in range(10):
                self.assertEqual(self.register(a, f"a{i}").status_code, 201)
            self.assertEqual(self.register(a, "a10").status_code, 429)
            b = ApiClient(REMOTE_ADDR="172.18.0.5", HTTP_X_REAL_IP="198.51.100.4")
            b.get("/api/csrf/")
            self.assertEqual(self.register(b, "b0").status_code, 201)
        with self.settings(TRUST_X_REAL_IP=False):
            # Sin la opción, el encabezado no cuenta: cualquiera podría inventarlo para saltarse el límite.
            c = ApiClient(REMOTE_ADDR="172.18.0.9", HTTP_X_REAL_IP="10.0.0.1")
            c.get("/api/csrf/")
            for i in range(10):
                self.assertEqual(self.register(c, f"c{i}").status_code, 201)
            d = ApiClient(REMOTE_ADDR="172.18.0.9", HTTP_X_REAL_IP="10.0.0.2")
            d.get("/api/csrf/")
            self.assertEqual(self.register(d, "d0").status_code, 429)

    def test_failed_registrations_do_not_count(self):
        api = ApiClient()
        api.get("/api/csrf/")
        for _ in range(12):
            self.assertEqual(api.post(REGISTER, {"username": "ana", "password": "123"}).status_code, 400)
        self.assertEqual(self.register(api, "ana").status_code, 201)


class QueryCountTests(CacheIsolationMixin, TestCase):
    """Cuántas consultas hace cada pedido de cuentas (casi todas son de la sesión de Django)."""

    def setUp(self):
        super().setUp()
        User.objects.create_user("ana", password=GOOD_PASSWORD)
        self.api = ApiClient()
        self.api.get("/api/csrf/")

    def test_csrf_and_me(self):
        with self.assertNumQueries(0):
            self.api.get("/api/csrf/")
        with self.assertNumQueries(0):  # sin cookie de sesión no hay nada que buscar
            self.api.get("/api/auth/me/")
        self.api.client.force_login(User.objects.get(username="ana"))
        with self.assertNumQueries(2):  # sesión y usuario
            self.api.get("/api/auth/me/")

    def test_register(self):
        # ¿existe el nombre, sin mirar mayúsculas?, ¿existe exacto? (la unicidad del modelo) e INSERT del usuario
        # en su punto de guardado; al iniciar la sesión: una clave libre, INSERT de la sesión (BEGIN y COMMIT),
        # last_login y UPDATE de la sesión (BEGIN y COMMIT)
        with self.assertNumQueries(13):
            self.assertEqual(self.api.post(REGISTER, {"username": "bruno", "password": GOOD_PASSWORD}).status_code, 201)

    def test_login_and_logout(self):
        # el usuario y, al iniciar la sesión, las mismas 8 del registro
        with self.assertNumQueries(9):
            self.assertEqual(self.api.post(LOGIN, {"username": "ana", "password": GOOD_PASSWORD}).status_code, 200)
        with self.assertNumQueries(4):  # sesión, usuario, la sesión otra vez al vaciarla y su DELETE
            self.assertEqual(self.api.post("/api/auth/logout/").status_code, 200)

    def test_a_failed_login(self):
        with self.assertNumQueries(1):  # el usuario: la contraseña no coincide
            self.assertEqual(self.api.post(LOGIN, {"username": "ana", "password": "otra"}).status_code, 400)


class SimultaneousRegistrationTests(CacheIsolationMixin, TestCase):
    def test_the_same_name_registered_at_once_is_a_400_not_a_500(self):
        # La carrera, sin hilos: justo después de que este registro revisa que «ana» está libre, otro registro con
        # el mismo nombre se guarda. La base lo frena (username es único); la respuesta tiene que ser la de siempre.
        pending = [True]

        def other_registration_wins(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if pending and sql.startswith("SELECT") and '"auth_user"."username" =' in sql:
                pending.clear()
                User.objects.create_user("ana", password=GOOD_PASSWORD)
            return result

        api = ApiClient()
        api.get("/api/csrf/")
        with connection.execute_wrapper(other_registration_wins):
            response = api.post(REGISTER, {"username": "ana", "password": GOOD_PASSWORD})
        self.assertFalse(pending, "la prueba no llegó a simular el otro registro")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"errors": {"username": ["Ya existe un usuario con ese nombre."]}})
        self.assertEqual(User.objects.filter(username="ana").count(), 1)
        self.assertEqual(api.get("/api/auth/me/").json(), {"user": None})


DELETE = "/api/auth/delete/"


class DeleteAccountTests(CacheIsolationMixin, TestCase):
    """Borrar la cuenta desde la app (#181): pide la contraseña, borra todo lo de la cuenta y cierra la sesión."""

    def setUp(self):
        super().setUp()
        self.ana = User.objects.create_user("ana", password=GOOD_PASSWORD)
        self.api = ApiClient()
        self.api.get("/api/csrf/")
        self.assertEqual(self.api.post(LOGIN, {"username": "ana", "password": GOOD_PASSWORD}).status_code, 200)

    def test_without_a_session_it_is_401(self):
        api = ApiClient()
        api.get("/api/csrf/")
        response = api.post(DELETE, {"password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"error": "Inicia sesión para borrar tu cuenta."})
        self.assertTrue(User.objects.filter(pk=self.ana.pk).exists())

    def test_without_csrf_it_is_403(self):
        self.assertEqual(self.api.post(DELETE, {"password": GOOD_PASSWORD}, csrf=False).status_code, 403)
        self.assertTrue(User.objects.filter(pk=self.ana.pk).exists())

    def test_only_post(self):
        response = self.api.get(DELETE)
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")

    def test_a_wrong_or_missing_password_keeps_the_account(self):
        for body in ({"password": "otra"}, {}, {"password": 123}, {"password": "x" * 257}):
            with self.subTest(body=body):
                response = self.api.post(DELETE, body)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json(), {"errors": {"password": ["La contraseña no es correcta."]}})
        response = self.api.post(DELETE, raw="no es json")
        self.assertEqual(response.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.ana.pk).exists())
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": {"username": "ana"}})

    def test_the_right_password_deletes_everything_and_closes_the_session(self):
        from friends.models import DailyStreak, FriendBlock, FriendInvite, FriendOptOut, Friendship
        from progress.models import Certificate, Progress, XpEvent

        bruno = User.objects.create_user("bruno", password=GOOD_PASSWORD)
        Progress.objects.create(user=self.ana, data={"version": 1}, xp=50)
        Progress.objects.create(user=bruno, data={"version": 1}, xp=10)
        XpEvent.objects.create(user=self.ana, amount=50)
        now = timezone.now()
        Certificate.objects.create(user=self.ana, code="ABCDEFGHJK", name="Ana", track_id="vim", issued_at=now)
        Friendship.objects.create(inviter=self.ana, guest=bruno, accepted_on=now.date())
        FriendBlock.objects.create(blocker=bruno, blocked=self.ana)
        FriendInvite.objects.create(user=self.ana, code="ZYXWVUTSRQ", expires_at=now)
        DailyStreak.objects.create(user=self.ana, day=now.date())
        carla = User.objects.create_user("carla", password=GOOD_PASSWORD)
        FriendOptOut.objects.create(user=carla)
        # Otra sesión de la misma cuenta, en otro dispositivo.
        other = ApiClient()
        other.client.force_login(self.ana)

        response = self.api.post(DELETE, {"password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"user": None})
        self.assertFalse(User.objects.filter(pk=self.ana.pk).exists())
        for model, field in (
            (Progress, "user"), (XpEvent, "user"), (Certificate, "user"), (Friendship, "inviter"),
            (FriendBlock, "blocked"), (FriendInvite, "user"), (DailyStreak, "user"),
        ):
            with self.subTest(model=model.__name__):
                self.assertFalse(model.objects.filter(**{f"{field}_id": self.ana.pk}).exists())
        # Lo de los demás queda.
        self.assertTrue(Progress.objects.filter(user=bruno).exists())
        self.assertTrue(FriendOptOut.objects.filter(user=carla).exists())
        self.assertEqual(self.api.get("/api/auth/me/").json(), {"user": None})
        self.assertEqual(other.get("/api/auth/me/").json(), {"user": None})
        self.assertEqual(self.api.get("/api/certificates/ABCDEFGHJK/").status_code, 404)
        # El nombre queda libre.
        self.assertEqual(self.api.post(REGISTER, {"username": "ana", "password": GOOD_PASSWORD}).status_code, 201)

    def test_the_session_is_flushed_and_its_cookie_changes(self):
        from django.contrib.sessions.models import Session

        before = self.api.client.cookies["sessionid"].value
        self.assertTrue(Session.objects.filter(session_key=before).exists())
        self.assertEqual(self.api.post(DELETE, {"password": GOOD_PASSWORD}).status_code, 200)
        self.assertFalse(Session.objects.filter(session_key=before).exists())
        self.assertNotEqual(self.api.client.cookies["sessionid"].value, before)

    def test_the_ranking_forgets_the_account_at_once(self):
        from progress.models import Progress, XpEvent

        Progress.objects.create(user=self.ana, data={"version": 1}, xp=50)
        XpEvent.objects.create(user=self.ana, amount=50)
        for period in ("week", "all"):
            names = [e["username"] for e in self.api.get(f"/api/leaderboard/?period={period}").json()["entries"]]
            self.assertEqual(names, ["ana"], period)  # quedó en la caché de 30 s
        self.assertEqual(self.api.post(DELETE, {"password": GOOD_PASSWORD}).status_code, 200)
        for period in ("week", "all"):
            with self.subTest(period=period):
                self.assertEqual(self.api.get(f"/api/leaderboard/?period={period}").json()["entries"], [])

    def test_wrong_passwords_share_the_login_lockout(self):
        for _ in range(8):
            self.assertEqual(self.api.post(DELETE, {"password": "otra"}).status_code, 400)
        response = self.api.post(DELETE, {"password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json(), {"errors": {"__all__": ["Demasiados intentos. Espera 10 minutos."]}})
        self.assertTrue(User.objects.filter(pk=self.ana.pk).exists())
        # Y al revés: tampoco se puede seguir probando desde el login.
        other = ApiClient()
        other.get("/api/csrf/")
        self.assertEqual(other.post(LOGIN, {"username": "Ana", "password": GOOD_PASSWORD}).status_code, 429)

    def test_an_admin_account_is_deleted_from_the_admin(self):
        self.ana.is_staff = True
        self.ana.save()
        response = self.api.post(DELETE, {"password": GOOD_PASSWORD})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json(), {"error": "Una cuenta del admin se borra desde el admin."})
        self.assertTrue(User.objects.filter(pk=self.ana.pk).exists())
