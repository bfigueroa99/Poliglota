"""Los talleres, los exámenes y los certificados en el servidor: la validación estricta de sus campos del progreso, las
constantes que comparten con el navegador (certificacion.json) y la emisión y comprobación de un certificado, que solo
sale si el progreso guardado lo respalda."""

import json
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone

from content.tests.helpers import make_level
from progress.certification import (
    CODE_ALPHABET,
    CODE_LENGTH,
    EXAM_PASS,
    EXAM_SIZE,
    LEVEL_SINCE,
    NAME_MAX,
    NAME_MIN,
    WORKSHOP_SINCE,
    WORKSHOPS,
    WORLD_SINCE,
)
from progress.models import Certificate, Progress
from progress.validation import validate_progress

from .helpers import ApiClient, sample_progress

User = get_user_model()
FIXTURE = Path(__file__).parent / "fixtures" / "certificacion.json"
NOW = "2026-12-01T10:00:00.000Z"
LATER = "2026-12-01T11:30:00.000Z"
ISSUE = "/api/certificates/"


def played() -> dict:
    return {"stars": 3, "completions": 1, "firstAt": NOW, "lastAt": NOW}


def instant(text: str | None) -> datetime | None:
    """Una fecha del fixture: `null` (todavía sin publicar) queda como None."""
    return None if text is None else datetime.fromisoformat(text)


DATED = datetime.fromisoformat("2026-12-10T00:00:00+00:00")


def passed_exam(**extra) -> dict:
    return {"best": 19, "total": 20, "lastDay": "2026-12-01", "passedAt": NOW, **extra}


class SharedConstantsTests(TestCase):
    """Lo que está escrito dos veces (aquí y en el navegador) tiene que ser lo mismo: el fixture lo ata."""

    def test_the_fixture_matches_the_server(self):
        data = json.loads(FIXTURE.read_text(encoding="utf-8"))
        self.assertEqual(data["exam"], {"size": EXAM_SIZE, "pass": EXAM_PASS})
        self.assertEqual(data["name"], {"min": NAME_MIN, "max": NAME_MAX})
        self.assertEqual({w["id"]: (w["track"], w["steps"]) for w in data["workshops"]}, WORKSHOPS)
        since = {w["id"]: instant(w["since"]) for w in data["workshops"] if "since" in w}
        self.assertEqual(since, WORKSHOP_SINCE)
        self.assertEqual({key: instant(at) for key, at in data["worlds"].items()}, WORLD_SINCE)
        self.assertEqual({key: instant(at) for key, at in data["levels"].items()}, LEVEL_SINCE)


class ValidationTests(TestCase):
    def test_workshops_exams_and_certificates_are_accepted(self):
        progress = sample_progress(
            workshops={
                "bitacora-de-a-bordo": {"steps": 3, "at": NOW},
                "ficha-de-tripulante": {"steps": 1, "at": NOW, "doneAt": NOW},
            },
            exams={"rust": passed_exam(), "go": {"best": 12, "total": 20, "lastDay": "2026-12-01"}},
            certificates={"rust": {"at": LATER, "name": "Ada Lovelace"}},
        )
        self.assertEqual(validate_progress(progress), [])

    def test_bad_workshops(self):
        cases = [
            ({"Bitacora": {"steps": 1, "at": NOW}}, "kebab-case"),
            ({"bitacora": {"steps": 0, "at": NOW}}, "workshops.bitacora.steps"),
            ({"bitacora": {"steps": 101, "at": NOW}}, "workshops.bitacora.steps"),
            ({"bitacora": {"steps": 1, "at": "ayer"}}, "workshops.bitacora.at"),
            ({"bitacora": {"steps": 1, "at": NOW, "extra": 1}}, "Campo desconocido"),
            ([], "«workshops» tiene que ser un objeto"),
        ]
        for workshops, expected in cases:
            with self.subTest(workshops=workshops):
                errors = validate_progress(sample_progress(workshops=workshops))
                self.assertTrue(any(expected in e for e in errors), errors)

    def test_bad_exams(self):
        cases = [
            ({"rust": {"best": 21, "total": 20, "lastDay": "2026-12-01"}}, "exams.rust.best"),
            ({"rust": {"best": 1, "total": 0, "lastDay": "2026-12-01"}}, "exams.rust.total"),
            ({"rust": {"best": 1, "total": 20, "lastDay": "2026-02-30"}}, "exams.rust.lastDay"),
            ({"rust": {"best": 1, "total": 20}}, "Falta el campo «exams.rust.lastDay»"),
            ({"rust": passed_exam(passedAt="hoy")}, "exams.rust.passedAt"),
        ]
        for exams, expected in cases:
            with self.subTest(exams=exams):
                errors = validate_progress(sample_progress(exams=exams))
                self.assertTrue(any(expected in e for e in errors), errors)

    def test_a_certificate_needs_its_exam_passed(self):
        failed = {"rust": {"best": 10, "total": 20, "lastDay": "2026-12-01"}}
        for exams in (None, failed):
            with self.subTest(exams=exams):
                changes = {"certificates": {"rust": {"at": NOW, "name": "Ada"}}}
                if exams is not None:
                    changes["exams"] = exams
                errors = validate_progress(sample_progress(**changes))
                self.assertTrue(any("pide el examen" in e for e in errors), errors)

    def test_certificate_names(self):
        # El largo va en caracteres: un emoji es uno (cleanName en el navegador cuenta igual, frontend/src/core/exams.ts).
        for name in ("A", "x" * 61, "🙂", "🙂" * 61, "Ada\ud800", " Ada", "Ada  Lovelace", "Ada\u0000", "Ada\nLovelace", 7, None):
            with self.subTest(name=name):
                progress = sample_progress(exams={"rust": passed_exam()}, certificates={"rust": {"at": NOW, "name": name}})
                errors = validate_progress(progress)
                self.assertTrue(any("certificates.rust.name" in e for e in errors), errors)
        for name in ("Al", "x" * 60, "María José Peña-Ñúñez", "𠮷田", "🙂" * 60):
            with self.subTest(name=name):
                progress = sample_progress(exams={"rust": passed_exam()}, certificates={"rust": {"at": NOW, "name": name}})
                self.assertEqual(validate_progress(progress), [])

    def test_the_progress_api_saves_them(self):
        user = User.objects.create_user("ada", password="clave-larga-de-prueba")
        api = ApiClient(user)
        progress = sample_progress(workshops={"turnos-de-guardia": {"steps": 1, "at": NOW, "doneAt": NOW}})
        res = api.put("/api/progress/", {"progress": progress})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()["progress"]["workshops"], progress["workshops"])


class IssueTests(TestCase):
    def setUp(self):
        cache.clear()
        # Rust con dos niveles; JavaScript con uno (y sus cuatro proyectos).
        make_level("rust", "mundo", "hola")
        make_level("rust", "mundo", "adios")
        make_level("javascript", "mundo", "let")
        self.user = User.objects.create_user("ada", password="clave-larga-de-prueba")
        self.api = ApiClient(self.user)

    def save(self, **changes):
        Progress.objects.update_or_create(user=self.user, defaults={"data": sample_progress(**changes)})

    def issue(self, track="rust", api=None):
        client = (api or self.api).client
        return client.post(ISSUE, json.dumps({"track": track}), content_type="application/json", headers={"X-CSRFToken": client.cookies["csrftoken"].value})

    def complete_rust(self, **more):
        self.save(
            levels={"rust/hola": played(), "rust/adios": {**played(), "skipped": True}},
            exams={"rust": passed_exam()},
            certificates={"rust": {"at": LATER, "name": "Ada Lovelace"}},
            **more,
        )

    def test_anonymous_gets_401(self):
        self.assertEqual(self.issue(api=ApiClient()).status_code, 401)

    def test_needs_csrf(self):
        res = self.api.client.post(ISSUE, json.dumps({"track": "rust"}), content_type="application/json")
        self.assertEqual(res.status_code, 403)

    def test_bad_bodies_and_unknown_tracks(self):
        client = self.api.client
        headers = {"X-CSRFToken": client.cookies["csrftoken"].value}
        self.assertEqual(client.post(ISSUE, "{", content_type="application/json", headers=headers).status_code, 400)
        self.assertEqual(client.post(ISSUE, json.dumps({"track": 3}), content_type="application/json", headers=headers).status_code, 400)
        self.assertEqual(self.issue("klingon").status_code, 404)
        self.assertEqual(self.api.get(ISSUE).status_code, 405)

    def test_issues_when_the_saved_progress_backs_it(self):
        self.complete_rust()
        res = self.issue()
        self.assertEqual(res.status_code, 201, res.content)
        cert = res.json()["certificate"]
        self.assertEqual((cert["name"], cert["track"], cert["trackName"]), ("Ada Lovelace", "rust", "Rust"))
        self.assertEqual(len(cert["code"]), CODE_LENGTH)
        self.assertTrue(all(ch in CODE_ALPHABET for ch in cert["code"]))
        # La fecha es la del reclamo en el navegador, no la de la emisión.
        self.assertTrue(cert["issuedAt"].startswith("2026-12-01T11:30:00"))
        # Pedirlo otra vez devuelve el mismo, sin emitir otro.
        again = self.issue()
        self.assertEqual(again.status_code, 200)
        self.assertEqual(again.json()["certificate"]["code"], cert["code"])
        self.assertEqual(Certificate.objects.count(), 1)

    def test_the_browser_cannot_skip_the_requirements(self):
        """Un progreso que se dice certificado sin los niveles, sin el examen o sin reclamarlo no recibe certificado."""
        cases = [
            ({"levels": {"rust/hola": played()}, "exams": {"rust": passed_exam()}, "certificates": {"rust": {"at": NOW, "name": "Ada"}}}, "nivel"),
            ({"levels": {"rust/hola": played(), "rust/adios": played()}, "exams": {"rust": passed_exam()}}, "reclamado"),
            (
                {
                    "levels": {"rust/hola": played(), "rust/adios": played()},
                    "exams": {"rust": {"best": 10, "total": 20, "lastDay": "2026-12-01"}},
                    "certificates": {"rust": {"at": NOW, "name": "Ada"}},
                },
                "examen",
            ),
        ]
        for changes, expected in cases:
            with self.subTest(expected=expected):
                self.save(**changes)
                res = self.issue()
                self.assertEqual(res.status_code, 409, res.content)
                self.assertTrue(any(expected in e for e in res.json()["errors"]), res.json())
        self.assertEqual(Certificate.objects.count(), 0)

    def test_an_exam_marked_passed_needs_a_passing_grade(self):
        """`passedAt` solo no basta: la nota guardada tiene que aprobar (el 90 % de `total`, como passMark en exams.ts)."""
        levels = {"rust/hola": played(), "rust/adios": played()}
        claim = {"rust": {"at": LATER, "name": "Ada"}}
        for best, total in ((0, 20), (17, 20), (4, 5)):
            with self.subTest(best=best, total=total):
                self.save(levels=levels, exams={"rust": passed_exam(best=best, total=total)}, certificates=claim)
                res = self.issue()
                self.assertEqual(res.status_code, 409, res.content)
                self.assertIn("Falta aprobar el examen.", res.json()["errors"])
        self.assertEqual(Certificate.objects.count(), 0)
        # Un examen más corto (la pista de Mecanografía lleva a lo más 5 textos) aprueba con su propio 90 %.
        self.save(levels=levels, exams={"rust": passed_exam(best=5, total=5)}, certificates=claim)
        self.assertEqual(self.issue().status_code, 201)

    def test_the_date_is_the_claim_only_if_it_could_have_happened(self):
        """Un reclamo anterior a que existiera la certificación o posterior a ahora no fecha el certificado: va la de hoy.
        En PostgreSQL, el año 9999 con un huso de -14:00 ni siquiera se puede guardar (pasa del año 10000 en UTC)."""
        for at in ("2000-01-01T00:00:00Z", "9999-12-31T23:59:59-14:00", "0001-01-01T00:00:00+14:00", "2999-01-01T00:00:00Z"):
            with self.subTest(at=at):
                Certificate.objects.all().delete()
                self.save(
                    levels={"rust/hola": played(), "rust/adios": played()},
                    exams={"rust": passed_exam()},
                    certificates={"rust": {"at": at, "name": "Ada Lovelace"}},
                )
                before = timezone.now()
                res = self.issue()
                self.assertEqual(res.status_code, 201, res.content)
                issued = Certificate.objects.get().issued_at
                self.assertTrue(before <= issued <= timezone.now(), issued)

    def test_without_a_saved_progress_it_waits(self):
        self.assertEqual(self.issue().status_code, 409)

    def test_javascript_also_needs_its_workshops(self):
        base = {
            "levels": {"javascript/let": played()},
            "exams": {"javascript": passed_exam()},
            "certificates": {"javascript": {"at": NOW, "name": "Ada"}},
        }
        done = {wid: {"steps": steps, "at": NOW, "doneAt": NOW} for wid, (track, steps) in WORKSHOPS.items() if track == "javascript"}
        half = {**done, "inventario-de-la-bodega": {"steps": 9, "at": NOW}}
        self.save(**base, workshops=half)
        res = self.issue("javascript")
        self.assertEqual(res.status_code, 409)
        self.assertTrue(any("taller" in e for e in res.json()["errors"]))
        self.save(**base, workshops=done)
        self.assertEqual(self.issue("javascript").status_code, 201)

    def test_a_workshop_added_after_the_exam_is_not_asked(self):
        """Un taller con fecha en `WORKSHOP_SINCE` llegó después de la certificación de Python: quien aprobó el examen
        antes no lo necesita para su código; quien aprueba después, sí."""
        make_level("python", "mundo", "print")
        old = {"calculadora-de-combustible": 9, "turnos-de-guardia": 1}
        done = {wid: {"steps": steps, "at": NOW, "doneAt": NOW} for wid, steps in old.items()}
        claim = {"python": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        levels = {"python/print": played()}
        dated = dict.fromkeys(WORKSHOP_SINCE, DATED)
        with patch.dict(WORKSHOP_SINCE, dated):
            self.save(levels=levels, workshops=done, exams={"python": passed_exam(passedAt="2026-12-09T23:59:59.000Z")}, certificates=claim)
            self.assertEqual(self.issue("python").status_code, 201)
            Certificate.objects.all().delete()
            self.save(levels=levels, workshops=done, exams={"python": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            res = self.issue("python")
            self.assertEqual(res.status_code, 409, res.content)
            new = [wid for wid in dated if WORKSHOPS[wid][0] == "python"]
            self.assertIn(f"Faltan {len(new)} taller(es) o lab(s).", res.json()["errors"])

    def test_the_html_css_projects_are_asked_only_after_they_arrive(self):
        """HTML y CSS certificaba sin proyectos; su taller y su lab (#497) llegan después. Sin fecha (solo en dev) no se
        le piden a nadie; con la fecha que les pone `fechar`, quien aprobó antes saca su código sin ellos y quien aprueba
        después, no, hasta que los termina."""
        new = {wid: steps for wid, (track, steps) in WORKSHOPS.items() if track == "html-css"}
        self.assertEqual(new, {"ficha-de-la-nave": 8, "tablero-de-la-bahia": 1})
        self.assertEqual({wid: WORKSHOP_SINCE[wid] for wid in new}, dict.fromkeys(new))
        make_level("html-css", "html", "etiquetas")
        levels = {"html-css/etiquetas": played()}
        claim = {"html-css": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        self.save(levels=levels, exams={"html-css": passed_exam(passedAt="2026-12-10T10:00:00.000Z")}, certificates=claim)
        self.assertEqual(self.issue("html-css").status_code, 201)
        Certificate.objects.all().delete()
        with patch.dict(WORKSHOP_SINCE, dict.fromkeys(new, DATED)):
            self.save(levels=levels, exams={"html-css": passed_exam(passedAt="2026-12-09T23:59:59.000Z")}, certificates=claim)
            self.assertEqual(self.issue("html-css").status_code, 201)
            Certificate.objects.all().delete()
            self.save(levels=levels, exams={"html-css": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            res = self.issue("html-css")
            self.assertEqual(res.status_code, 409, res.content)
            self.assertIn("Faltan 2 taller(es) o lab(s).", res.json()["errors"])
            done = {wid: {"steps": steps, "at": NOW, "doneAt": NOW} for wid, steps in new.items()}
            self.save(levels=levels, workshops=done, exams={"html-css": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            self.assertEqual(self.issue("html-css").status_code, 201)

    def test_the_react_projects_are_asked_only_after_they_arrive(self):
        """React certificaba sin proyectos; su taller y su lab (#525) llegan después. Sin fecha (solo en dev) no se le
        piden a nadie; con la fecha de `fechar`, quien aprueba desde ese día los tiene que terminar."""
        new = {wid: steps for wid, (track, steps) in WORKSHOPS.items() if track == "react"}
        self.assertEqual(new, {"panel-de-la-tripulacion": 8, "botiquin-de-a-bordo": 1})
        self.assertEqual({wid: WORKSHOP_SINCE[wid] for wid in new}, dict.fromkeys(new))
        make_level("react", "componentes", "jsx")
        levels = {"react/jsx": played()}
        claim = {"react": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        self.save(levels=levels, exams={"react": passed_exam(passedAt="2026-12-10T10:00:00.000Z")}, certificates=claim)
        self.assertEqual(self.issue("react").status_code, 201)
        Certificate.objects.all().delete()
        with patch.dict(WORKSHOP_SINCE, dict.fromkeys(new, DATED)):
            self.save(levels=levels, exams={"react": passed_exam(passedAt="2026-12-09T23:59:59.000Z")}, certificates=claim)
            self.assertEqual(self.issue("react").status_code, 201)
            Certificate.objects.all().delete()
            self.save(levels=levels, exams={"react": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            res = self.issue("react")
            self.assertEqual(res.status_code, 409, res.content)
            self.assertIn("Faltan 2 taller(es) o lab(s).", res.json()["errors"])
            done = {wid: {"steps": steps, "at": NOW, "doneAt": NOW} for wid, steps in new.items()}
            self.save(levels=levels, workshops=done, exams={"react": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            self.assertEqual(self.issue("react").status_code, 201)

    def test_what_is_not_published_yet_is_asked_of_nobody(self):
        """Lo que está solo en dev lleva `None` (lo fecha `loop.py fechar` al promover): no se le pide a nadie, apruebe
        cuando apruebe. Si la promoción llega tarde, el error es no pedirlo, nunca un 409 (#254)."""
        self.assertTrue(WORLD_SINCE)
        self.assertIn("bash/texto-y-procesos", WORLD_SINCE)
        make_level("bash", "la-terminal", "moverse")
        make_level("bash", "texto-y-procesos", "sed-y-awk")
        claim = {"bash": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        with patch.dict(WORLD_SINCE, {"bash/texto-y-procesos": None}):
            self.save(levels={"bash/moverse": played()}, exams={"bash": passed_exam(passedAt="2026-12-10T10:00:00.000Z")}, certificates=claim)
            self.assertEqual(self.issue("bash").status_code, 201)
        make_level("python", "mundo", "print")
        done = {wid: {"steps": steps, "at": NOW, "doneAt": NOW} for wid, steps in {"calculadora-de-combustible": 9, "turnos-de-guardia": 1}.items()}
        with patch.dict(WORKSHOP_SINCE, dict.fromkeys(WORKSHOP_SINCE)):
            self.save(levels={"python/print": played()}, workshops=done, exams={"python": passed_exam(passedAt="2026-12-10T10:00:00.000Z")}, certificates={"python": claim["bash"]})
            self.assertEqual(self.issue("python").status_code, 201)

    def test_a_world_added_after_the_exam_is_not_asked(self):
        """Un mundo con fecha en `WORLD_SINCE` (como quedan los de los Loops 132 a 135 al promover): quien aprobó el
        examen antes no lo necesita para su código; quien aprueba después, sí (#254)."""
        make_level("bash", "la-terminal", "moverse")
        make_level("bash", "texto-y-procesos", "sed-y-awk")
        make_level("bash", "texto-y-procesos", "codigos-de-salida")
        claim = {"bash": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        levels = {"bash/moverse": played()}
        with patch.dict(WORLD_SINCE, {"bash/texto-y-procesos": DATED}):
            self.save(levels=levels, exams={"bash": passed_exam(passedAt="2026-12-09T23:59:59.000Z")}, certificates=claim)
            self.assertEqual(self.issue("bash").status_code, 201)
            Certificate.objects.all().delete()
            self.save(levels=levels, exams={"bash": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            res = self.issue("bash")
            self.assertEqual(res.status_code, 409, res.content)
            self.assertIn("Faltan 2 nivel(es) de la pista.", res.json()["errors"])
            done = {**levels, "bash/sed-y-awk": played(), "bash/codigos-de-salida": played()}
            self.save(levels=done, exams={"bash": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            self.assertEqual(self.issue("bash").status_code, 201)

    def test_a_level_added_after_the_exam_is_not_asked(self):
        """Un nivel suelto que llegó a un mundo que ya estaba (`LEVEL_SINCE`), igual que un mundo entero."""
        claim = {"rust": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        levels = {"rust/hola": played()}
        with patch.dict(LEVEL_SINCE, {"rust/adios": DATED}):
            self.save(levels=levels, exams={"rust": passed_exam(passedAt="2026-12-09T23:59:59.000Z")}, certificates=claim)
            self.assertEqual(self.issue("rust").status_code, 201)
            Certificate.objects.all().delete()
            self.save(levels=levels, exams={"rust": passed_exam(passedAt="2026-12-10T00:00:00.000Z")}, certificates=claim)
            res = self.issue("rust")
            self.assertEqual(res.status_code, 409, res.content)
            self.assertIn("Faltan 1 nivel(es) de la pista.", res.json()["errors"])

    def test_a_future_exam_date_does_not_exempt(self):
        """Un `passedAt` que todavía no ocurrió no sirve para saltarse lo nuevo: se pide todo, como sin fecha."""
        claim = {"rust": {"at": "2026-12-10T12:00:00.000Z", "name": "Ada"}}
        with patch.dict(LEVEL_SINCE, {"rust/adios": timezone.now() + timedelta(days=400)}):
            future = (timezone.now() + timedelta(days=1)).isoformat()
            self.save(levels={"rust/hola": played()}, exams={"rust": passed_exam(passedAt=future)}, certificates=claim)
            res = self.issue("rust")
            self.assertEqual(res.status_code, 409, res.content)
            self.assertIn("Faltan 1 nivel(es) de la pista.", res.json()["errors"])

    def test_rate_limited(self):
        for _ in range(30):
            self.issue("klingon")
        self.assertEqual(self.issue("klingon").status_code, 429)


class VerifyTests(TestCase):
    def setUp(self):
        make_level("rust", "mundo", "hola")
        self.user = User.objects.create_user("ada", password="clave-larga-de-prueba")
        self.cert = Certificate.objects.create(user=self.user, track_id="rust", code="ABCDEFGHJK", name="Ada Lovelace", issued_at=NOW)

    def test_anyone_can_verify_by_code(self):
        res = ApiClient().get("/api/certificates/ABCDEFGHJK/")
        self.assertEqual(res.status_code, 200)
        cert = res.json()["certificate"]
        self.assertEqual((cert["code"], cert["name"], cert["track"], cert["trackName"]), ("ABCDEFGHJK", "Ada Lovelace", "rust", "Rust"))
        # Solo eso: ni el usuario ni el progreso.
        self.assertEqual(set(cert), {"code", "name", "track", "trackName", "issuedAt"})

    def test_unknown_or_malformed_codes_are_404(self):
        for code in ("ABCDEFGHJ2", "abcdefghjk", "ABC", "ABCDEFGHJK0", "ABCDEFGHI1"):
            with self.subTest(code=code):
                self.assertEqual(ApiClient().get(f"/api/certificates/{code}/").status_code, 404)

    def test_only_get(self):
        client = ApiClient(self.user).client
        res = client.post("/api/certificates/ABCDEFGHJK/", "{}", content_type="application/json", headers={"X-CSRFToken": client.cookies["csrftoken"].value})
        self.assertEqual(res.status_code, 405)
