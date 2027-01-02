"""GET y PUT /api/progress/: sesión obligatoria, validación estricta, límite de tamaño, XP ganada y sus topes."""

import json
import threading
import time
from datetime import date, timedelta
from pathlib import Path
from unittest import mock, skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection
from django.test import TestCase, TransactionTestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from progress.models import Progress, XpEvent
from progress.store import save_progress
from progress.validation import validate_progress

from .helpers import ApiClient, sample_progress

User = get_user_model()
URL = "/api/progress/"


class FreshCountersMixin:
    """El tope de guardados seguidos se cuenta en la caché del proceso, que sobrevive entre tests."""

    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)


class ProgressApiTests(FreshCountersMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)

    def test_anonymous_gets_401(self):
        anonymous = ApiClient()
        for response in (anonymous.get(URL), anonymous.put(URL, {"progress": sample_progress()})):
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.json(), {"error": "Inicia sesión para guardar tu progreso."})
        self.assertFalse(Progress.objects.exists())

    def test_get_without_progress(self):
        response = self.api.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"progress": None, "updated_at": None})

    def test_put_then_get(self):
        progress = sample_progress()
        response = self.api.put(URL, {"progress": progress})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["progress"], progress)
        self.assertIsNotNone(parse_datetime(body["updated_at"]))
        self.assertEqual(self.api.get(URL).json(), body)
        self.assertEqual(Progress.objects.get(user=self.user).xp, 120)

    def test_put_needs_the_csrf_header(self):
        response = self.api.put(URL, {"progress": sample_progress()}, csrf=False)
        self.assertEqual(response.status_code, 403)
        self.assertFalse(Progress.objects.exists())

    def test_invalid_payloads_are_rejected_in_spanish(self):
        cases = [
            (sample_progress(extra=1), "Campo desconocido: «extra»."),
            ({k: v for k, v in sample_progress().items() if k != "streak"}, "Falta el campo «streak»."),
            (sample_progress(version=2), "«version» tiene que ser 1."),
            (sample_progress(version=True), "«version» tiene que ser 1."),
            (sample_progress(xp=-1), "«xp» tiene que ser un entero entre 0 y 10.000.000."),
            (sample_progress(xp=10_000_001), "«xp» tiene que ser un entero entre 0 y 10.000.000."),
            (sample_progress(xp=1.5), "«xp» tiene que ser un entero"),
            (sample_progress(xp="120"), "«xp» tiene que ser un entero"),
            (sample_progress(levels={"Vim/modos": {"stars": 1, "completions": 1, "firstAt": "", "lastAt": ""}}), "no tiene la forma pista/nivel"),
            (sample_progress(levels={"vim--modos": {"stars": 1, "completions": 1, "firstAt": "", "lastAt": ""}}), "no tiene la forma pista/nivel"),
            (sample_progress(levels={"vim/modos": {"stars": 4, "completions": 1, "firstAt": "", "lastAt": ""}}), "«levels.vim/modos.stars» tiene que ser un entero entre 1 y 3."),
            (sample_progress(levels={"vim/modos": {"stars": 1, "completions": 0, "firstAt": "", "lastAt": ""}}), "«levels.vim/modos.completions» tiene que ser un entero mayor o igual a 1."),
            (sample_progress(levels={"vim/modos": {"stars": 1, "completions": 1, "firstAt": 5, "lastAt": ""}}), "«levels.vim/modos.firstAt» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z."),
            (sample_progress(levels={"vim/modos": {"stars": 1, "completions": 1, "firstAt": "", "lastAt": "", "best": 3}}), "Campo desconocido: «levels.vim/modos.best»."),
            (sample_progress(levels=[]), "«levels» tiene que ser un objeto."),
            (sample_progress(streak={"count": 1, "best": -1, "lastDay": None}), "«streak.best» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(streak={"count": 1, "best": 1, "lastDay": 20261129}), "«streak.lastDay» tiene que ser una fecha AAAA-MM-DD."),
            (sample_progress(daily={"day": None, "xp": 0}), "«daily.day» tiene que ser una fecha AAAA-MM-DD."),
            (sample_progress(daily={"day": "", "xp": -5}), "«daily.xp» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(dailyGoal=0), "«dailyGoal» tiene que ser un entero entre 1 y 1.000."),
            (sample_progress(dailyGoal=1001), "«dailyGoal» tiene que ser un entero entre 1 y 1.000."),
            (sample_progress(achievements={"jefe": True}), "«achievements.jefe» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z."),
            (sample_progress(stats={"perfectLevels": 0, "underPar": 0, "correct": 0}), "Falta el campo «stats.bosses»."),
            (sample_progress(stats={"perfectLevels": 0, "underPar": 0, "correct": 0, "bosses": -1}), "«stats.bosses» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(lastTrack=3), "«lastTrack» tiene que ser texto o null."),
            ([sample_progress()], "El progreso tiene que ser un objeto."),
            (None, "El progreso tiene que ser un objeto."),
        ]
        for progress, expected in cases:
            with self.subTest(expected=expected, progress=progress if not isinstance(progress, dict) else None):
                cache.clear()  # cada caso es un guardado aparte: el tope de guardados seguidos tiene sus pruebas
                response = self.api.put(URL, {"progress": progress})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        self.assertFalse(Progress.objects.exists())

    def test_optional_fields(self):
        progress = sample_progress(
            review={
                "vim/modos/0a1b2c3d": {"box": 1, "due": "2026-12-01", "misses": 2},
                "rust/hola-mundo/ffffffff": {"box": 5, "due": "2027-02-28", "misses": 0},
            },
            learned={"vim/modos/12345678": "2026-11-28"},
            freezes=2,
            onboarded=True,
            challengeDay="2026-11-29",
            codeDay="2026-11-29",
            codeDays=["2026-11-20", "2026-11-29"],
            quests={
                "day": "2026-11-29",
                "list": [{"metric": "xp", "target": 60}, {"metric": "combo", "target": 8}, {"metric": "time", "target": 300}],
                "counts": {"xp": 75, "combo": 4, "time": 120, "levels": 1},
                "done": ["xp"],
            },
            monthly={"2026-10": {"quests": 31, "badge": "2026-10-20T18:00:00.000Z"}, "2026-11": {"quests": 4}},
            boosts=3,
            history={"2026-11-28": 60, "2026-11-29": 40},
            frozenDays=["2026-11-20"],
            puzzles={
                "laberinto/primeros-pasos": {"stars": 3, "at": "2026-11-29T12:00:00.000Z"},
                "regex/dos-lenguajes": {"stars": 1, "at": "2026-11-29T12:05:30.250Z"},
                "tuberias/paginas-perdidas": {"stars": 2, "at": "2026-11-29T12:10:00Z"},
                "fantasma/haiku-del-bug": {"stars": 3, "at": "2026-11-29T09:10:00.000-03:00"},
                "invernadero/ruta-entre-pilares": {"stars": 2, "at": "2026-12-01T01:00:00.000Z"},
                "fabrica/linea-de-montaje": {"stars": 1, "at": "2026-12-01T02:00:00.000Z"},
                "banco/senal-mas-fuerte": {"stars": 3, "at": "2026-12-01T03:00:00.000Z"},
                "transmisiones/baterias": {"stars": 2, "at": "2026-12-01T05:00:00.000Z"},
                "ramas/primera-rama": {"stars": 2, "at": "2026-12-24T15:00:00.000Z"},
                "misterio/tanque-vacio": {"stars": 3, "at": "2026-12-23T15:00:00.000Z"},
                "automatas/termina-en-ab": {"stars": 2, "at": "2026-12-28T15:00:00.000Z"},
                "compuertas/sumador-completo": {"stars": 3, "at": "2026-12-28T16:00:00.000Z"},
                "maquetar/dos-filas": {"stars": 2, "at": "2027-01-02T16:00:00.000Z"},
                "permisos/solo-ops": {"stars": 2, "at": "2027-01-02T16:00:00.000Z"},
                "selectores/las-puntas": {"stars": 3, "at": "2027-01-02T16:00:00.000Z"},
                "subredes/dos-oficinas": {"stars": 2, "at": "2027-01-02T16:00:00.000Z"},
                "planificador/el-convoy": {"stars": 3, "at": "2027-01-02T16:00:00.000Z"},
                "registros/la-copia": {"stars": 3, "at": "2027-01-02T16:00:00.000Z"},
            },
        )
        progress["levels"]["vim/modos"]["skipped"] = True
        progress["levels"]["rust/hola-mundo"]["legendary"] = True
        response = self.api.put(URL, {"progress": progress})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.api.get(URL).json()["progress"], progress)

    def test_bad_optional_fields(self):
        item = {"box": 1, "due": "2026-12-01", "misses": 0}
        cases = [
            ({"vim/modos/0a1b2c3d": {**item, "box": 6}}, "«review.vim/modos/0a1b2c3d.box» tiene que ser un entero entre 1 y 5."),
            ({"vim/modos/0a1b2c3d": {**item, "due": "2026-13-01"}}, "«review.vim/modos/0a1b2c3d.due» tiene que ser una fecha AAAA-MM-DD."),
            ({"vim/modos/0a1b2c3d": {**item, "due": "1/12/2026"}}, "«review.vim/modos/0a1b2c3d.due» tiene que ser una fecha AAAA-MM-DD."),
            ({"vim/modos/0a1b2c3d": {**item, "misses": -1}}, "«review.vim/modos/0a1b2c3d.misses» tiene que ser un entero mayor o igual a 0."),
            ({"vim/modos/0a1b2c3d": {"box": 1, "due": "2026-12-01"}}, "Falta el campo «review.vim/modos/0a1b2c3d.misses»."),
            ({"vim/modos/0A1B2C3D": item}, "no tiene la forma pista/nivel/hash"),
            ({"vim/modos": item}, "no tiene la forma pista/nivel/hash"),
            ({f"vim/{'a' * 200}/0a1b2c3d": item}, "no tiene la forma pista/nivel/hash"),
            ({f"vim/n{i}/0a1b2c3d": item for i in range(5001)}, "«review» tiene 5.001 entradas y el máximo es 5.000."),
            ([], "«review» tiene que ser un objeto."),
        ]
        for review, expected in cases:
            with self.subTest(expected=expected):
                cache.clear()  # cada caso es un guardado aparte: el tope de guardados seguidos tiene sus pruebas
                response = self.api.put(URL, {"progress": sample_progress(review=review)})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        for learned, expected in [
            ({"vim/modos/0A1B2C3D": "2026-12-01"}, "no tiene la forma pista/nivel/hash"),
            ({"vim/modos": "2026-12-01"}, "no tiene la forma pista/nivel/hash"),
            ({"vim/modos/0a1b2c3d": "1/12/2026"}, "«learned.vim/modos/0a1b2c3d» tiene que ser una fecha AAAA-MM-DD."),
            ({"vim/modos/0a1b2c3d": None}, "«learned.vim/modos/0a1b2c3d» tiene que ser una fecha AAAA-MM-DD."),
            ({f"vim/n{i}/0a1b2c3d": "2026-12-01" for i in range(5001)}, "«learned» tiene 5.001 entradas y el máximo es 5.000."),
            (["vim/modos/0a1b2c3d"], "«learned» tiene que ser un objeto."),
        ]:
            with self.subTest(expected=expected):
                cache.clear()
                response = self.api.put(URL, {"progress": sample_progress(learned=learned)})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        for changes, expected in [
            ({"freezes": 3}, "«freezes» tiene que ser un entero entre 0 y 2."),
            ({"onboarded": 1}, "«onboarded» tiene que ser true o false."),
            ({"challengeDay": "30/11/2026"}, "«challengeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"challengeDay": "2026-02-30"}, "«challengeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"challengeDay": None}, "«challengeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"challengeDay": 20261130}, "«challengeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"codeDay": "2026-02-30"}, "«codeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"codeDay": None}, "«codeDay» tiene que ser una fecha AAAA-MM-DD."),
            ({"codeDays": "2026-11-20"}, "«codeDays» tiene que ser una lista de fechas."),
            ({"codeDays": ["2026-11-31"]}, "«codeDays.0» tiene que ser una fecha AAAA-MM-DD."),
            ({"codeDays": ["2026-11-20"] * 441}, "«codeDays» tiene 441 fechas y el máximo es 440."),
        ]:
            with self.subTest(expected=expected):
                response = self.api.put(URL, {"progress": sample_progress(**changes)})
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        progress = sample_progress()
        progress["levels"]["vim/modos"]["skipped"] = "sí"
        self.assertIn("«levels.vim/modos.skipped» tiene que ser true o false.", self.api.put(URL, {"progress": progress}).json()["errors"])
        progress = sample_progress()
        progress["levels"]["vim/modos"]["legendary"] = 1
        self.assertIn("«levels.vim/modos.legendary» tiene que ser true o false.", self.api.put(URL, {"progress": progress}).json()["errors"])
        self.assertFalse(Progress.objects.exists())

    def test_bad_quests_months_and_history(self):
        quests = {"day": "2026-11-29", "list": [{"metric": "xp", "target": 60}], "counts": {"xp": 10}, "done": []}
        cases = [
            ({"quests": {**quests, "day": "ayer"}}, "«quests.day» tiene que ser una fecha AAAA-MM-DD."),
            ({"quests": {**quests, "list": [{"metric": "gemas", "target": 5}]}}, "«quests.list.0.metric» tiene que ser una de:"),
            ({"quests": {**quests, "list": [{"metric": "xp", "target": 0}]}}, "«quests.list.0.target» tiene que ser un entero entre 1"),
            ({"quests": {**quests, "list": [{"metric": "xp", "target": 5}] * 4}}, "«quests.list» tiene que ser una lista de hasta 3 misiones."),
            ({"quests": {**quests, "counts": {"gemas": 5}}}, "Campo desconocido: «quests.counts.gemas»."),
            ({"quests": {**quests, "counts": {"xp": -1}}}, "«quests.counts.xp» tiene que ser un entero entre 0"),
            ({"quests": {**quests, "done": ["xp", "nada"]}}, "«quests.done.1» tiene que ser una de:"),
            ({"quests": {"day": "2026-11-29", "list": []}}, "Falta el campo «quests.counts»."),
            ({"monthly": {"2026-13": {"quests": 1}}}, "La clave «2026-13» de «monthly» tiene que ser un mes AAAA-MM."),
            ({"monthly": {"2026-11": {"quests": 94}}}, "«monthly.2026-11.quests» tiene que ser un entero entre 0 y 93."),
            ({"monthly": {"2026-11": {"quests": 3, "badge": True}}}, "«monthly.2026-11.badge» tiene que ser texto."),
            ({"monthly": {"2026-11": {"quests": 3, "gemas": 5}}}, "Campo desconocido: «monthly.2026-11.gemas»."),
            ({"boosts": 31}, "«boosts» tiene que ser un entero entre 0 y 30."),
            ({"boosts": "3"}, "«boosts» tiene que ser un entero entre 0 y 30."),
            ({"history": {"2026-02-30": 10}}, "«history.2026-02-30» tiene que ser una fecha AAAA-MM-DD."),
            ({"history": {"2026-11-29": -5}}, "«history.2026-11-29» tiene que ser un entero entre 0"),
            ({"frozenDays": "2026-11-20"}, "«frozenDays» tiene que ser una lista de fechas."),
            ({"frozenDays": ["2026-11-31"]}, "«frozenDays.0» tiene que ser una fecha AAAA-MM-DD."),
        ]
        for changes, expected in cases:
            with self.subTest(expected=expected):
                cache.clear()
                response = self.api.put(URL, {"progress": sample_progress(**changes)})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        cache.clear()
        # Más de un año de días: el navegador guarda solo el último (src/core/history.ts).
        too_long = {f"20{y:02d}-01-{d:02d}": 1 for y in range(10, 27) for d in range(1, 29)}
        response = self.api.put(URL, {"progress": sample_progress(history=too_long)})
        self.assertIn("«history» tiene 476 días y el máximo es 440.", response.json()["errors"])
        self.assertFalse(Progress.objects.exists())

    def test_counts_se_valida(self):
        self.assertEqual(validate_progress(sample_progress(counts={"review": 3, "bugs": 0})), [])
        self.assertTrue(validate_progress(sample_progress(counts={"review": -1, "bugs": 0})))
        self.assertTrue(validate_progress(sample_progress(counts={"review": 1})))  # falta bugs
        self.assertTrue(validate_progress(sample_progress(counts={"review": 1, "bugs": 0, "x": 1})))
        self.assertTrue(validate_progress(sample_progress(counts={"review": 1_000_001, "bugs": 0})))

    def test_bad_puzzles(self):
        record = {"stars": 3, "at": "2026-11-29T12:00:00.000Z"}
        cases = [
            ({"laberinto/primeros-pasos": {**record, "stars": 0}}, "«puzzles.laberinto/primeros-pasos.stars» tiene que ser un entero entre 1 y 3."),
            ({"laberinto/primeros-pasos": {**record, "stars": 4}}, "«puzzles.laberinto/primeros-pasos.stars» tiene que ser un entero entre 1 y 3."),
            ({"laberinto/primeros-pasos": {**record, "stars": True}}, "«puzzles.laberinto/primeros-pasos.stars» tiene que ser un entero entre 1 y 3."),
            ({"regex/ecos": {**record, "at": "2026-11-29"}}, "«puzzles.regex/ecos.at» tiene que ser una fecha y hora ISO"),
            ({"regex/ecos": {**record, "at": "2026-02-30T12:00:00Z"}}, "«puzzles.regex/ecos.at» tiene que ser una fecha y hora ISO"),
            ({"regex/ecos": {**record, "at": None}}, "«puzzles.regex/ecos.at» tiene que ser una fecha y hora ISO"),
            ({"regex/ecos": {"stars": 2}}, "Falta el campo «puzzles.regex/ecos.at»."),
            ({"regex/ecos": {**record, "tiempo": 30}}, "Campo desconocido: «puzzles.regex/ecos.tiempo»."),
            ({"sudoku/uno": record}, "La clave «sudoku/uno» de «puzzles» no tiene la forma tipo/id"),
            ({"laberinto": record}, "La clave «laberinto» de «puzzles» no tiene la forma tipo/id"),
            ({"laberinto/Primeros_Pasos": record}, "no tiene la forma tipo/id"),
            ({f"laberinto/{'a' * 100}": record}, "no tiene la forma tipo/id"),
            ({f"laberinto/p{i}": record for i in range(501)}, "«puzzles» tiene 501 entradas y el máximo es 500."),
            ([], "«puzzles» tiene que ser un objeto."),
        ]
        for puzzles, expected in cases:
            with self.subTest(expected=expected):
                cache.clear()  # cada caso es un guardado aparte: el tope de guardados seguidos tiene sus pruebas
                response = self.api.put(URL, {"progress": sample_progress(puzzles=puzzles)})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        self.assertFalse(Progress.objects.exists())
        # Justo en el tope, vale.
        cache.clear()
        at_cap = {f"laberinto/p{i}": record for i in range(500)}
        self.assertEqual(self.api.put(URL, {"progress": sample_progress(puzzles=at_cap)}).status_code, 200)

    def test_null_last_values_are_valid(self):
        progress = sample_progress(lastTrack=None, streak={"count": 0, "best": 0, "lastDay": None}, daily={"day": "", "xp": 0})
        self.assertEqual(self.api.put(URL, {"progress": progress}).status_code, 200)

    def test_bad_bodies(self):
        response = self.api.put(URL, None, raw="{no es json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"errors": ["El cuerpo no es JSON válido."]})
        response = self.api.put(URL, sample_progress())  # sin el sobre {"progress": …}
        self.assertEqual(response.status_code, 400)
        self.assertIn("«progress»", response.json()["errors"][0])

    def test_a_null_character_or_lone_surrogate_is_400_not_500(self):
        # Tal como llegan en el cuerpo: escapes JSON, que json.loads convierte en el carácter.
        for escape in ("\\u0000", "\\ud800"):
            with self.subTest(escape=escape):
                raw = json.dumps({"progress": sample_progress(lastTrack="XX")}).replace('"XX"', f'"a{escape}b"')
                response = self.api.put(URL, None, raw=raw)
                self.assertEqual(response.status_code, 400, response.content)
                self.assertTrue(any("no se puede guardar" in e for e in response.json()["errors"]), response.json())
        self.assertFalse(Progress.objects.exists())

    def test_deeply_nested_json_is_400_not_500(self):
        # Cien mil corchetes pesan 100 KB, menos que el tope, y agotan la recursión de json.loads.
        for raw in ("[" * 100_000, '{"progress": ' + "[" * 100_000):
            with self.subTest(raw=raw[:15]):
                response = self.api.put(URL, None, raw=raw)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json(), {"errors": ["El cuerpo no es JSON válido."]})

    def test_body_over_640_kb_is_413(self):
        big = sample_progress(achievements={f"logro-{i}": "x" * 1000 for i in range(700)})
        response = self.api.put(URL, {"progress": big})
        self.assertEqual(response.status_code, 413)
        self.assertIn("640 KB", response.json()["error"])
        self.assertFalse(Progress.objects.exists())

    def test_xp_events_only_when_xp_goes_up(self):
        for xp in (100, 100, 150, 120, 130):
            self.assertEqual(self.api.put(URL, {"progress": sample_progress(xp=xp)}).status_code, 200)
        self.assertEqual(sorted(XpEvent.objects.values_list("amount", flat=True)), [10, 50, 100])
        self.assertEqual(Progress.objects.get(user=self.user).xp, 130)

    def test_first_save_with_zero_xp_records_nothing(self):
        self.api.put(URL, {"progress": sample_progress(xp=0)})
        self.assertFalse(XpEvent.objects.exists())

    def test_xp_reached_at_moves_only_when_xp_changes(self):
        self.api.put(URL, {"progress": sample_progress(xp=100)})
        reached = Progress.objects.get().xp_changed_at
        self.api.put(URL, {"progress": sample_progress(xp=100, dailyGoal=80)})
        row = Progress.objects.get()
        self.assertEqual(row.xp_changed_at, reached)
        self.assertEqual(row.data["dailyGoal"], 80)
        self.api.put(URL, {"progress": sample_progress(xp=101)})
        self.assertGreater(Progress.objects.get().xp_changed_at, reached)


class XpLimitTests(FreshCountersMixin, TestCase):
    """Los topes de XP ganada (progress/store.py): 3.000 por guardado, 6.000 por hora, 20.000 en la primera subida.
    Lo que pasa un tope no se rechaza: se guarda recortado, y el resto entra en los guardados siguientes."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)

    def put(self, xp):
        return self.api.put(URL, {"progress": sample_progress(xp=xp)})

    def assertStored(self, response, xp):
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["xp"], xp)
        row = Progress.objects.get()
        self.assertEqual((row.xp, row.data["xp"]), (xp, xp))

    def test_first_upload_is_capped_at_20000(self):
        self.assertStored(self.put(25_000), 20_000)
        event = XpEvent.objects.get()
        self.assertEqual((event.amount, event.initial), (20_000, True))

    def test_at_most_3000_between_two_saves(self):
        self.assertStored(self.put(1_000), 1_000)
        self.assertStored(self.put(4_500), 4_000)
        # El navegador vuelve a mandar su XP (la mayor): entra lo que faltaba.
        self.assertStored(self.put(4_500), 4_500)
        self.assertEqual(sorted(XpEvent.objects.values_list("amount", flat=True)), [500, 1_000, 3_000])

    def test_at_most_6000_per_rolling_hour(self):
        self.assertStored(self.put(0), 0)
        self.assertStored(self.put(3_000), 3_000)
        self.assertStored(self.put(6_000), 6_000)
        self.assertStored(self.put(6_001), 6_000)
        # Bajar la XP no es ganar: se guarda igual.
        self.assertStored(self.put(5_900), 5_900)

    def test_gains_older_than_one_hour_do_not_count(self):
        Progress.objects.create(user=self.user, data=sample_progress(xp=5_000), xp=5_000)
        XpEvent.objects.create(user=self.user, amount=5_000, created_at=timezone.now() - timedelta(minutes=61))
        XpEvent.objects.create(user=self.user, amount=1_000, created_at=timezone.now() - timedelta(minutes=59))
        self.assertStored(self.put(8_000), 8_000)
        self.assertStored(self.put(10_000), 10_000)
        self.assertStored(self.put(10_001), 10_000)

    def test_the_first_upload_does_not_use_up_the_hour(self):
        # Quien llega con lo jugado sin cuenta sigue jugando y guardando como cualquiera.
        self.assertStored(self.put(15_000), 15_000)
        self.assertStored(self.put(18_000), 18_000)
        self.assertStored(self.put(21_000), 21_000)
        self.assertStored(self.put(21_001), 21_000)

    def test_a_long_offline_session_is_never_stuck(self):
        # 8.000 XP de diferencia: entra por partes, sin errores, a medida que se libera el tope por hora.
        Progress.objects.create(user=self.user, data=sample_progress(xp=1_000), xp=1_000)
        self.assertStored(self.put(9_000), 4_000)
        self.assertStored(self.put(9_000), 7_000)
        self.assertStored(self.put(9_000), 7_000)
        XpEvent.objects.update(created_at=timezone.now() - timedelta(minutes=61))
        self.assertStored(self.put(9_000), 9_000)


class SaveRateTests(FreshCountersMixin, TestCase):
    """El tope de guardados seguidos (progress/views.py): 20 PUT cada 10 s por jugador."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)
        # La caché en memoria mira time.time() para saber si una clave venció: este reloj lo maneja la prueba.
        self.now = time.time()
        clock = mock.patch("django.core.cache.backends.locmem.time.time", side_effect=lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)

    def put(self, **changes):
        return self.api.put(URL, {"progress": sample_progress(**changes)})

    def test_the_21st_save_in_10_seconds_is_429_and_saves_nothing(self):
        for _ in range(20):
            self.assertEqual(self.put().status_code, 200)
        response = self.put(dailyGoal=80)
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json(), {"error": "Demasiados guardados seguidos. Espera unos segundos."})
        self.assertEqual(response["Retry-After"], "10")
        self.assertEqual(Progress.objects.get().data["dailyGoal"], 50)
        # Pasada la ventana, vuelve a guardar.
        self.now += 10.5
        self.assertEqual(self.put(dailyGoal=80).status_code, 200)
        self.assertEqual(Progress.objects.get().data["dailyGoal"], 80)

    def test_the_app_saving_every_800_ms_for_a_minute_is_never_limited(self):
        # El ritmo más rápido de la app: sube 800 ms después de cada cambio (frontend/src/state.tsx).
        for i in range(75):
            with self.subTest(save=i):
                self.assertEqual(self.put(xp=120 + i).status_code, 200)
            self.now += 0.8

    def test_each_player_has_their_own_count(self):
        for _ in range(20):
            self.put()
        self.assertEqual(self.put().status_code, 429)
        other = ApiClient(User.objects.create_user("bruno", password="x"))
        self.assertEqual(other.put(URL, {"progress": sample_progress()}).status_code, 200)


class SimultaneousSavesTests(FreshCountersMixin, TestCase):
    """Dos dispositivos que guardan a la vez el primer progreso de una cuenta (todavía sin fila que bloquear)."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)

    def test_the_other_device_commits_the_first_row_between_our_read_and_our_write(self):
        # La carrera, sin hilos: justo después de que este guardado busca la fila (y no la encuentra), el otro
        # dispositivo confirma la suya y su primera subida, como pasaría con dos peticiones en paralelo.
        pending = [True]

        def other_device_saves_first(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if pending and sql.startswith("SELECT") and 'FROM "progress_progress"' in sql:
                pending.clear()
                Progress.objects.create(user=self.user, data=sample_progress(xp=500), xp=500)
                XpEvent.objects.create(user=self.user, amount=500, initial=True)
            return result

        with connection.execute_wrapper(other_device_saves_first):
            response = self.api.put(URL, {"progress": sample_progress(xp=500, dailyGoal=80)})
        self.assertFalse(pending, "la prueba no llegó a simular al otro dispositivo")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["progress"]["dailyGoal"], 80)
        # La misma XP de los dos dispositivos se anota una sola vez.
        self.assertEqual(list(XpEvent.objects.values_list("amount", "initial")), [(500, True)])
        row = Progress.objects.get()
        self.assertEqual((row.xp, row.data["xp"], row.data["dailyGoal"]), (500, 500, 80))

    def test_a_save_reads_the_row_without_its_json(self):
        # El progreso guardado se reemplaza entero: leer su JSON (hasta 640 KB) en cada PUT no sirve de nada.
        Progress.objects.create(user=self.user, data=sample_progress(xp=100), xp=100)
        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(self.api.put(URL, {"progress": sample_progress(xp=150)}).status_code, 200)
        reads = [q["sql"] for q in queries if q["sql"].startswith("SELECT") and 'FROM "progress_progress"' in q["sql"]]
        self.assertEqual(len(reads), 1)
        self.assertNotIn('"progress_progress"."data"', reads[0])
        self.assertEqual(Progress.objects.get().data, sample_progress(xp=150))


@skipUnless(connection.vendor == "postgresql", "necesita PostgreSQL: SQLite no bloquea filas (POSTGRES_HOST=…)")
class SimultaneousSavesOnPostgresTests(TransactionTestCase):
    """Lo mismo con hilos y conexiones de verdad. Corre con `POSTGRES_HOST` apuntando a un PostgreSQL."""

    def save_at_once(self, user, *xps):
        barrier, errors = threading.Barrier(len(xps)), []

        def widen_the_window(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if sql.startswith("SELECT") and 'FROM "progress_progress"' in sql:
                time.sleep(0.2)  # entre leer la fila y escribirla, para que los dos lleguen a leer
            return result

        def device(xp):
            try:
                barrier.wait()
                with connection.execute_wrapper(widen_the_window):
                    save_progress(user, sample_progress(xp=xp))
            except Exception as exc:  # noqa: BLE001 - se informa abajo
                errors.append(repr(exc))
            finally:
                connection.close()

        threads = [threading.Thread(target=device, args=(xp,)) for xp in xps]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(errors, [])

    def test_two_first_saves_at_once(self):
        user = User.objects.create_user("ana", password="x")
        self.save_at_once(user, 500, 500)
        self.assertEqual(list(XpEvent.objects.values_list("amount", "initial")), [(500, True)])
        self.assertEqual(Progress.objects.get().xp, 500)

    def test_two_saves_at_once_do_not_count_the_same_gain_twice(self):
        user = User.objects.create_user("ana", password="x")
        Progress.objects.create(user=user, data=sample_progress(xp=100), xp=100)
        self.save_at_once(user, 600, 600)
        self.assertEqual(list(XpEvent.objects.values_list("amount", flat=True)), [500])
        self.assertEqual(Progress.objects.get().xp, 600)


class ValidatorTests(TestCase):
    def test_sample_is_valid(self):
        self.assertEqual(validate_progress(sample_progress()), [])

    def test_reports_everything_at_once_but_not_too_much(self):
        many = sample_progress(levels={f"MAL{i}": {} for i in range(50)})
        errors = validate_progress(many)
        self.assertEqual(len(errors), 21)
        self.assertTrue(errors[-1].startswith("…y "))

    def test_text_that_postgresql_cannot_store_is_rejected_anywhere(self):
        """El carácter nulo y un sustituto suelto (U+D800 a U+DFFF): PostgreSQL no los guarda en un jsonb, en ningún
        lugar del documento, y el guardado daba 500 cada vez que la app reenviaba ese progreso. SQLite sí los guarda."""
        cases = [
            (sample_progress(lastTrack="a\x00b"), "«lastTrack»"),
            (sample_progress(lastTrack="\ud800"), "«lastTrack»"),
            (sample_progress(achievements={"primer-paso": "2026-11-28T14:00:00.000Z\x00"}), "«achievements.primer-paso»"),
            (sample_progress(achievements={"logro\udfff": "2026-11-28T14:00:00.000Z"}), "«achievements.logro\ufffd»"),
            (sample_progress(levels={"vim/modos": {"stars": 3, "completions": 1, "firstAt": "\x00", "lastAt": "x"}}), "«levels.vim/modos.firstAt»"),
        ]
        for progress, where in cases:
            with self.subTest(where=where):
                errors = validate_progress(progress)
                self.assertTrue(any(where in e and "no se puede guardar" in e for e in errors), errors)
        # Lo que sí se puede guardar, aunque no sea ASCII, pasa.
        self.assertEqual(validate_progress(sample_progress(achievements={"primer-paso": "2026-11-28T14:00:00.000Z"}, lastTrack="ñandú-🦜")), [])

    def test_dates_that_the_merge_compares_as_text_are_checked(self):
        """La app fusiona dos dispositivos comparando estas fechas como texto (`mergeProgress` en core/game.ts): un
        «zzzz» guardado ganaría siempre a cualquier fecha de verdad, y la racha y la XP del día se tomarían de él."""
        level = {"stars": 3, "completions": 1, "firstAt": "2026-11-28T14:00:00.000Z", "lastAt": "2026-11-29T10:00:00.000Z"}
        cases = [
            (sample_progress(streak={"count": 2, "best": 5, "lastDay": "zzzz"}), "«streak.lastDay» tiene que ser una fecha AAAA-MM-DD."),
            (sample_progress(streak={"count": 2, "best": 5, "lastDay": "2026-02-30"}), "«streak.lastDay» tiene que ser una fecha AAAA-MM-DD."),
            (sample_progress(daily={"day": "9999-99-99", "xp": 30}), "«daily.day» tiene que ser una fecha AAAA-MM-DD."),
            (sample_progress(levels={"vim/modos": {**level, "lastAt": "zzzz"}}), "«levels.vim/modos.lastAt» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z."),
            (sample_progress(levels={"vim/modos": {**level, "firstAt": "ayer"}}), "«levels.vim/modos.firstAt» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z."),
            (sample_progress(achievements={"primer-paso": "pronto"}), "«achievements.primer-paso» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z."),
        ]
        for progress, error in cases:
            with self.subTest(error=error):
                self.assertIn(error, validate_progress(progress))
        # Lo que la app sí escribe pasa: sin racha (`null`), sin XP del día (`""`) y las fechas de `dayOf` y `toISOString`.
        self.assertEqual(validate_progress(sample_progress(streak={"count": 0, "best": 0, "lastDay": None}, daily={"day": "", "xp": 0})), [])
        self.assertEqual(validate_progress(sample_progress(daily={"day": "2026-12-22", "xp": 40})), [])

    def test_json_that_python_reads_but_javascript_never_sends(self):
        # NaN e Infinity los acepta json.loads de Python; nunca son un entero válido.
        progress = json.loads(json.dumps(sample_progress()).replace('"xp": 120', '"xp": NaN'))
        self.assertIn("«xp» tiene que ser un entero entre 0 y 10.000.000.", validate_progress(progress))


class MasteryAndAbilityTests(FreshCountersMixin, TestCase):
    """El dominio de cada nivel (`mastery`, de las rondas) y la habilidad por pista (`ability`): src/core/game.ts y
    src/core/ability.ts."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="clave-larga-123")
        self.api = ApiClient(self.user)

    def test_dominio_y_habilidad_validos_ida_y_vuelta(self):
        progress = sample_progress(ability={"vim": {"rating": 1.25, "answers": 40}, "rust": {"rating": -0.5, "answers": 0}, "sql": {"rating": 4, "answers": 3}})
        progress["levels"]["vim/modos"]["mastery"] = 3
        progress["levels"]["rust/hola-mundo"]["mastery"] = 1
        progress["levels"]["vim/modos"]["unlockedAt"] = "2026-11-30T14:05:00.000Z"
        self.assertEqual(validate_progress(progress), [])
        response = self.api.put(URL, {"progress": progress})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.api.get(URL).json()["progress"], progress)

    def test_historial_de_un_bisiesto_entero_al_31_de_enero(self):
        # HISTORY_DAYS (src/core/history.ts): del 1 de enero de 2024 al 31 de enero de 2025, 397 días, para «Tu año».
        start = date(2024, 1, 1)
        days = [(start + timedelta(days=i)).isoformat() for i in range(397)]
        self.assertEqual(days[-1], "2025-01-31")
        progress = sample_progress(history={d: 10 for d in days}, frozenDays=days)
        self.assertEqual(validate_progress(progress), [])

    def test_jugado_desde_valido_y_mal_formado(self):
        progress = sample_progress()
        progress["levels"]["vim/modos"]["playedAt"] = "2026-11-30T14:05:00.000Z"
        self.assertEqual(validate_progress(progress), [])
        for value in (None, 1, "ayer", "2026-02-30T10:00:00Z", []):
            with self.subTest(value=value):
                progress["levels"]["vim/modos"]["playedAt"] = value
                self.assertIn(
                    "«levels.vim/modos.playedAt» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z.",
                    validate_progress(progress),
                )

    def test_apertura_mal_formada(self):
        for value in (None, 1, True, []):
            with self.subTest(value=value):
                progress = sample_progress()
                progress["levels"]["vim/modos"]["unlockedAt"] = value
                self.assertIn("«levels.vim/modos.unlockedAt» tiene que ser texto.", validate_progress(progress))

    def test_un_entero_es_un_rating_valido(self):
        self.assertEqual(validate_progress(sample_progress(ability={"vim": {"rating": 0, "answers": 1}})), [])

    def test_dominio_mal_formado(self):
        for value in (0, 4, 1.5, True, "2", None):
            with self.subTest(value=value):
                progress = sample_progress()
                progress["levels"]["vim/modos"]["mastery"] = value
                self.assertIn("«levels.vim/modos.mastery» tiene que ser un entero entre 1 y 3.", validate_progress(progress))

    def test_habilidad_mal_formada(self):
        cases = [
            ([], "«ability» tiene que ser un objeto."),
            ({"No Kebab": {"rating": 0, "answers": 1}}, "La clave «No Kebab» de «ability» no es el id de una pista."),
            ({"vim": {"rating": 4.01, "answers": 1}}, "«ability.vim.rating» tiene que ser un número entre -4 y 4."),
            ({"vim": {"rating": True, "answers": 1}}, "«ability.vim.rating» tiene que ser un número entre -4 y 4."),
            ({"vim": {"rating": "1", "answers": 1}}, "«ability.vim.rating» tiene que ser un número entre -4 y 4."),
            ({"vim": {"rating": 0, "answers": -1}}, "«ability.vim.answers» tiene que ser un entero entre 0 y 1.000.000."),
            ({"vim": {"rating": 0, "answers": 1.5}}, "«ability.vim.answers» tiene que ser un entero entre 0 y 1.000.000."),
            ({"vim": {"rating": 0}}, "Falta el campo «ability.vim.answers»."),
            ({"vim": {"rating": 0, "answers": 1, "extra": 1}}, "Campo desconocido: «ability.vim.extra»."),
            ({f"p{i}": {"rating": 0, "answers": 1} for i in range(201)}, "«ability» tiene 201 entradas y el máximo es 200."),
        ]
        for ability, expected in cases:
            with self.subTest(expected=expected):
                self.assertIn(expected, " | ".join(validate_progress(sample_progress(ability=ability))))

    def test_nan_e_infinito_no_son_un_rating(self):
        raw = json.dumps(sample_progress(ability={"vim": {"rating": 1.5, "answers": 1}})).replace('"rating": 1.5', '"rating": NaN')
        self.assertIn("«ability.vim.rating» tiene que ser un número entre -4 y 4.", validate_progress(json.loads(raw)))
        raw = raw.replace("NaN", "Infinity")
        self.assertIn("«ability.vim.rating» tiene que ser un número entre -4 y 4.", validate_progress(json.loads(raw)))


class ReadingTests(TestCase):
    """Los ajustes de lectura (#237): tamaño del texto y reducir movimiento, con cuándo se eligieron."""

    NOW = "2026-12-23T12:00:00.000Z"

    def reading(self, **changes):
        return {"size": "normal", "motion": "auto", "at": self.NOW, **changes}

    def test_ajustes_validos(self):
        for size in ("normal", "large", "xlarge"):
            for motion in ("auto", "reduce", "full"):
                with self.subTest(size=size, motion=motion):
                    self.assertEqual(validate_progress(sample_progress(reading=self.reading(size=size, motion=motion))), [])

    def test_contraste_opcional(self):
        for contrast in ("auto", "more", "normal"):
            with self.subTest(contrast=contrast):
                self.assertEqual(validate_progress(sample_progress(reading=self.reading(contrast=contrast))), [])

    def test_ajustes_mal_formados(self):
        cases = [
            (self.reading(contrast="alto"), "«reading.contrast» tiene que ser uno de: auto, more, normal."),
            (self.reading(contrast=None), "«reading.contrast» tiene que ser uno de"),
            ({"size": "large", "motion": "auto"}, "Falta el campo «reading.at»."),
            (self.reading(extra=1), "Campo desconocido: «reading.extra»."),
            (self.reading(size="enorme"), "«reading.size» tiene que ser uno de: normal, large, xlarge."),
            (self.reading(size=2), "«reading.size» tiene que ser uno de"),
            (self.reading(motion="si"), "«reading.motion» tiene que ser uno de: auto, reduce, full."),
            (self.reading(motion=True), "«reading.motion» tiene que ser uno de"),
            (self.reading(motion=[]), "«reading.motion» tiene que ser uno de"),
            (self.reading(at="ayer"), "«reading.at» tiene que ser una fecha y hora ISO"),
            (self.reading(at=self.NOW + "0" * 100), "«reading.at» tiene que ser una fecha y hora ISO de hasta 40 caracteres."),
            ("large", "«reading» tiene que ser un objeto."),
        ]
        for reading, expected in cases:
            with self.subTest(reading=reading):
                errors = validate_progress(sample_progress(reading=reading))
                self.assertTrue(any(e.startswith(expected) for e in errors), errors)


class KeyboardTests(TestCase):
    """La distribución del teclado de la mecanografía (#238), con cuándo se eligió."""

    NOW = "2026-12-23T12:00:00.000Z"

    def keyboard(self, **changes):
        return {"layout": "es", "at": self.NOW, **changes}

    def test_distribuciones_validas(self):
        for layout in ("latam", "es"):
            with self.subTest(layout=layout):
                self.assertEqual(validate_progress(sample_progress(keyboard=self.keyboard(layout=layout))), [])

    def test_distribucion_mal_formada(self):
        cases = [
            ({"layout": "es"}, "Falta el campo «keyboard.at»."),
            (self.keyboard(extra=1), "Campo desconocido: «keyboard.extra»."),
            (self.keyboard(layout="us"), "«keyboard.layout» tiene que ser uno de: latam, es."),
            (self.keyboard(layout=1), "«keyboard.layout» tiene que ser uno de"),
            (self.keyboard(layout=["es"]), "«keyboard.layout» tiene que ser uno de"),
            (self.keyboard(at="ayer"), "«keyboard.at» tiene que ser una fecha y hora ISO"),
            ("es", "«keyboard» tiene que ser un objeto."),
        ]
        for keyboard, expected in cases:
            with self.subTest(keyboard=keyboard):
                errors = validate_progress(sample_progress(keyboard=keyboard))
                self.assertTrue(any(e.startswith(expected) for e in errors), errors)


class GoalTimesTests(TestCase):
    """Cuándo se eligieron las metas (`goalsAt`, src/core/goalTimes.ts): cada fecha es opcional."""

    NOW = "2026-12-25T12:00:00.000Z"

    def test_validas(self):
        for goals_at in ({}, {"daily": self.NOW}, {"streak": self.NOW}, {"daily": self.NOW, "streak": self.NOW}):
            with self.subTest(goals_at=goals_at):
                self.assertEqual(validate_progress(sample_progress(goalsAt=goals_at)), [])

    def test_mal_formadas(self):
        cases = [
            ([], "«goalsAt» tiene que ser un objeto."),
            ({"weekly": self.NOW}, "Campo desconocido: «goalsAt.weekly»."),
            ({"daily": "ayer"}, "«goalsAt.daily» tiene que ser una fecha y hora ISO"),
            ({"streak": None}, "«goalsAt.streak» tiene que ser una fecha y hora ISO"),
        ]
        for goals_at, expected in cases:
            with self.subTest(goals_at=goals_at):
                errors = validate_progress(sample_progress(goalsAt=goals_at))
                self.assertTrue(any(e.startswith(expected) for e in errors), errors)


class LookAndPurchasesTests(TestCase):
    NOW = "2026-12-01T12:00:00.000Z"

    def look(self, **changes):
        return {"theme": "atlas", "mascot": "peuco", "medal": None, **changes}

    def test_look_valido(self):
        self.assertEqual(validate_progress(sample_progress(look=self.look(medal="vim"))), [])

    def test_look_con_la_hora_de_la_eleccion(self):
        # `at`, opcional: cuándo se eligió, para que al fusionar dos dispositivos gane la elección más nueva.
        self.assertEqual(validate_progress(sample_progress(look=self.look(at=self.NOW))), [])

    def test_look_con_algo_que_no_se_tiene_vale_por_su_forma(self):
        # Que lo tenga se revisa al guardar, después de las compras: se cambia por lo de entrada (test_economy.py).
        self.assertEqual(validate_progress(sample_progress(look=self.look(accessory="corona"))), [])

    def test_look_con_un_tema_de_antes_vale_por_su_forma(self):
        # Quedó solo Atlas, pero un progreso guardado con uno de los temas de antes no se rechaza: al guardar, se cambia
        # por Atlas (test_economy.py).
        for theme in ("cristal", "papel", "holograma", "mision"):
            with self.subTest(theme=theme):
                self.assertEqual(validate_progress(sample_progress(look=self.look(theme=theme))), [])

    def test_look_con_una_mascota_de_antes_de_peuco_vale_por_su_forma(self):
        # Las doce de antes se quitaron, pero un progreso guardado con una de ellas no se rechaza: al guardar, se cambia
        # por Peuco (test_economy.py).
        for mascot in ("prisma", "cursi", "termi", "tilde", "patito", "bichi", "michi", "rulo", "pulpi", "moka", "axo", "semi"):
            with self.subTest(mascot=mascot):
                self.assertEqual(validate_progress(sample_progress(look=self.look(mascot=mascot))), [])

    def test_look_con_lo_ganado_y_lo_comprado(self):
        p = sample_progress(
            achievements={"mundo": self.NOW},
            purchases={"corona": {"at": self.NOW, "price": 120}},
            look=self.look(accessory="corona", medal="vim"),
        )
        self.assertEqual(validate_progress(p), [])

    def test_look_con_un_accesorio_o_sin_el(self):
        # `accessory`, opcional: lo que la mascota lleva encima, o null. Un look de antes de los accesorios no lo trae.
        for accessory in (None, "lentes", "bufanda", "gorro", "corona"):
            with self.subTest(accessory=accessory):
                p = sample_progress(purchases={"gorro": {"at": self.NOW, "price": 60}}, look=self.look(accessory=accessory))
                self.assertEqual(validate_progress(p), [])

    def test_look_mal_formado(self):
        cases = [
            ({"theme": "atlas", "mascot": "peuco"}, "Falta el campo «look.medal»."),
            (self.look(extra=1), "Campo desconocido: «look.extra»."),
            (self.look(theme="neon"), "«look.theme» tiene que ser uno de: atlas."),
            (self.look(mascot="perro"), "«look.mascot» tiene que ser uno de: peuco."),
            (self.look(theme=None), "«look.theme» tiene que ser uno de"),
            (self.look(medal="Vim Mal"), "«look.medal» tiene que ser null o el id de una pista"),
            (self.look(medal=3), "«look.medal» tiene que ser null o el id de una pista"),
            (self.look(at="ayer"), "«look.at» tiene que ser una fecha y hora ISO"),
            (self.look(at=None), "«look.at» tiene que ser una fecha y hora ISO"),
            (self.look(at=self.NOW + "0" * 100), "«look.at» tiene que ser una fecha y hora ISO de hasta 40 caracteres."),
            (self.look(accessory="sombrero"), "«look.accessory» tiene que ser null o uno de: lentes, bufanda, gorro, corona."),
            (self.look(accessory=3), "«look.accessory» tiene que ser null o uno de"),
            (self.look(accessory=[]), "«look.accessory» tiene que ser null o uno de"),
            ([], "«look» tiene que ser un objeto."),
        ]
        for look, expected in cases:
            with self.subTest(look=look):
                errors = validate_progress(sample_progress(look=look))
                self.assertTrue(any(e.startswith(expected) for e in errors), errors)

    def test_compras_desconocidas_o_mal_formadas(self):
        ok = {"at": self.NOW, "price": 120}
        cases = [
            ({"oro": {"at": self.NOW, "price": 1}}, "La clave «oro» de «purchases» no es un artículo de la tienda"),
            ({"corona": {"at": self.NOW}}, "Falta el campo «purchases.corona.price»."),
            ({"corona": {"at": self.NOW, "price": -5}}, "«purchases.corona.price» tiene que ser un entero entre 0 y 100.000."),
            ({"corona": {"at": self.NOW, "price": 100_001}}, "«purchases.corona.price» tiene que ser un entero entre 0 y 100.000."),
            ({"corona": {**ok, "at": "ayer"}}, "«purchases.corona.at» tiene que ser una fecha y hora ISO"),
            ({"corona": {**ok, "extra": 1}}, "Campo desconocido: «purchases.corona.extra»."),
            ([], "«purchases» tiene que ser un objeto."),
        ]
        for purchases, expected in cases:
            with self.subTest(purchases=purchases):
                errors = validate_progress(sample_progress(purchases=purchases))
                self.assertTrue(any(e.startswith(expected) for e in errors), errors)

    def test_compra_valida(self):
        self.assertEqual(validate_progress(sample_progress(purchases={"corona": {"at": self.NOW, "price": 120}})), [])

    def test_la_compra_de_lo_que_ya_no_se_vende_vale_por_su_forma(self):
        # El tema Holograma se compraba en la tienda. Esa compra guardada no se rechaza: queda, sin contar como gastada
        # y sin volver a venderse (test_economy.py).
        self.assertEqual(validate_progress(sample_progress(purchases={"holograma": {"at": self.NOW, "price": 150}})), [])


class ProgressQueryCountTests(FreshCountersMixin, TestCase):
    """Cuántas consultas hace cada pedido del progreso. Las dos primeras son siempre la sesión y el usuario."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="x")
        self.api = ApiClient(self.user)

    def test_get(self):
        with self.assertNumQueries(3):  # sesión, usuario y progreso
            self.api.get(URL)

    def test_first_save(self):
        # sesión, usuario, SAVEPOINT, buscar la fila, SAVEPOINT, INSERT, RELEASE, la primera subida y RELEASE
        with self.assertNumQueries(9):
            self.assertEqual(self.api.put(URL, {"progress": sample_progress(xp=120)}).status_code, 200)

    def test_save_with_more_xp(self):
        Progress.objects.create(user=self.user, data=sample_progress(xp=100), xp=100)
        # sesión, usuario, SAVEPOINT, bloquear la fila, XP de la última hora, UPDATE, la subida y RELEASE
        with self.assertNumQueries(8):
            self.assertEqual(self.api.put(URL, {"progress": sample_progress(xp=150)}).status_code, 200)

    def test_save_with_the_same_xp(self):
        Progress.objects.create(user=self.user, data=sample_progress(xp=100), xp=100)
        with self.assertNumQueries(6):  # sin subida: ni la XP de la última hora ni un XpEvent
            self.assertEqual(self.api.put(URL, {"progress": sample_progress(xp=100)}).status_code, 200)


class StreakGoalTests(FreshCountersMixin, TestCase):
    """La meta de racha (`streakGoal`, src/core/streakGoal.ts): una de las de la lista y, si se cumplió, el día."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="clave-larga-123")
        self.api = ApiClient(self.user)

    def test_meta_valida_ida_y_vuelta(self):
        for goal in ({"days": 7}, {"days": 365, "reached": "2026-11-29"}):
            with self.subTest(goal=goal):
                progress = sample_progress(streakGoal=goal)
                self.assertEqual(validate_progress(progress), [])
                response = self.api.put(URL, {"progress": progress})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(self.api.get(URL).json()["progress"], progress)

    def test_meta_mal_formada(self):
        cases = [
            ([], "«streakGoal» tiene que ser un objeto."),
            ({}, "Falta el campo «streakGoal.days»."),
            ({"days": 10}, "«streakGoal.days» tiene que ser 7, 14, 30, 50, 100 o 365."),
            ({"days": "7"}, "«streakGoal.days» tiene que ser 7, 14, 30, 50, 100 o 365."),
            ({"days": True}, "«streakGoal.days» tiene que ser 7, 14, 30, 50, 100 o 365."),
            ({"days": 7.0}, "«streakGoal.days» tiene que ser 7, 14, 30, 50, 100 o 365."),
            ({"days": 7, "reached": "2026-11-31"}, "«streakGoal.reached» tiene que ser una fecha AAAA-MM-DD."),
            ({"days": 7, "since": "2026-11-29"}, "Campo desconocido: «streakGoal.since»."),
        ]
        for goal, expected in cases:
            with self.subTest(expected=expected, goal=goal):
                self.assertIn(expected, " | ".join(validate_progress(sample_progress(streakGoal=goal))))


class StreakRepairTests(FreshCountersMixin, TestCase):
    """La racha que se recupera jugando (`streakRepair` y `repairedDays`, src/core/streakRepair.ts)."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="clave-larga-123")
        self.api = ApiClient(self.user)

    def test_oferta_y_dias_recuperados_ida_y_vuelta(self):
        progress = sample_progress(
            streakRepair={"day": "2026-12-03", "count": 12, "lastDay": "2026-11-30", "sessions": 2},
            repairedDays=["2026-11-20", "2026-11-21"],
        )
        self.assertEqual(validate_progress(progress), [])
        self.assertEqual(self.api.put(URL, {"progress": progress}).status_code, 200)
        self.assertEqual(self.api.get(URL).json()["progress"], progress)

    def test_oferta_mal_formada(self):
        good = {"day": "2026-12-03", "count": 12, "lastDay": "2026-11-30", "sessions": 1}
        cases = [
            ([], "«streakRepair» tiene que ser un objeto."),
            ({k: v for k, v in good.items() if k != "lastDay"}, "Falta el campo «streakRepair.lastDay»."),
            ({**good, "day": "2026-12-32"}, "«streakRepair.day» tiene que ser una fecha AAAA-MM-DD."),
            ({**good, "lastDay": None}, "«streakRepair.lastDay» tiene que ser una fecha AAAA-MM-DD."),
            ({**good, "count": 0}, "«streakRepair.count» tiene que ser un entero mayor o igual a 1."),
            ({**good, "count": True}, "«streakRepair.count» tiene que ser un entero mayor o igual a 1."),
            ({**good, "sessions": 4}, "«streakRepair.sessions» tiene que ser un entero entre 0 y 3."),
            ({**good, "sessions": 1.5}, "«streakRepair.sessions» tiene que ser un entero entre 0 y 3."),
            ({**good, "gems": 10}, "Campo desconocido: «streakRepair.gems»."),
        ]
        for repair, expected in cases:
            with self.subTest(expected=expected, repair=repair):
                self.assertIn(expected, " | ".join(validate_progress(sample_progress(streakRepair=repair))))

    def test_dias_recuperados_mal_formados(self):
        for days, expected in (
            ("2026-11-20", "«repairedDays» tiene que ser una lista de fechas."),
            (["2026-02-30"], "«repairedDays.0» tiene que ser una fecha AAAA-MM-DD."),
        ):
            with self.subTest(days=days):
                self.assertIn(expected, " | ".join(validate_progress(sample_progress(repairedDays=days))))


class OffStreakDaysTests(FreshCountersMixin, TestCase):
    """Los días que dieron XP sin sumar a la racha (`offStreakDays`, src/core/history.ts): el calendario no los marca."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("ana", password="clave-larga-123")
        self.api = ApiClient(self.user)

    def test_ida_y_vuelta(self):
        progress = sample_progress(history={"2026-11-02": 20}, offStreakDays=["2026-11-02"])
        self.assertEqual(validate_progress(progress), [])
        self.assertEqual(self.api.put(URL, {"progress": progress}).status_code, 200)
        self.assertEqual(self.api.get(URL).json()["progress"], progress)

    def test_mal_formados(self):
        for days, expected in (
            ("2026-11-02", "«offStreakDays» tiene que ser una lista de fechas."),
            (["2026-11-31"], "«offStreakDays.0» tiene que ser una fecha AAAA-MM-DD."),
        ):
            with self.subTest(days=days):
                self.assertIn(expected, " | ".join(validate_progress(sample_progress(offStreakDays=days))))


FULL_PROGRESS = Path(__file__).parent / "fixtures" / "progreso-completo.json"


class FullProgressTests(FreshCountersMixin, TestCase):
    """El progreso con todos sus campos que usan las pruebas de ida y vuelta del frontend (issue #166).

    El frontend comprueba que este archivo sea su `fullProgress()`, tipado con todos los campos de `Progress`: un campo
    nuevo del progreso llega aquí, y si la validación no lo conoce, esta prueba falla.
    """

    def test_validates_and_comes_back_the_same(self):
        progress = json.loads(FULL_PROGRESS.read_text(encoding="utf-8"))
        self.assertEqual(validate_progress(progress), [])
        api = ApiClient(User.objects.create_user("ana", password="x"))
        response = api.put(URL, {"progress": progress})
        self.assertEqual(response.status_code, 200, response.content)
        # Lo único que cambia es la economía: sin contenido en esta base no hay monedas ganadas, así que la compra se
        # quita y el accesorio vuelve a ninguno (`save_progress`), como con cualquiera que no la alcanza.
        expected = {k: v for k, v in progress.items() if k != "purchases"}
        expected["look"] = {**progress["look"], "accessory": None}
        self.assertEqual(api.get(URL).json()["progress"], expected)


class SaveWhileTheAccountIsDeletedTests(FreshCountersMixin, TransactionTestCase):
    """Un guardado en vuelo cuando la cuenta se borra desde otra pestaña (#181): el pedido ya leyó la sesión, pero al
    guardar el usuario ya no está. En una transacción de verdad (TransactionTestCase), porque la llave foránea se revisa
    al confirmar: en PostgreSQL es DEFERRABLE. Tiene que ser un 401, como sin sesión, y no un 500."""

    def test_a_save_after_the_account_was_deleted_is_a_401(self):
        def deleted_first(user, data):
            User.objects.filter(pk=user.pk).delete()
            return save_progress(user, data)

        for with_row in (False, True):
            with self.subTest(with_row=with_row):
                user = User.objects.create_user(f"ana{int(with_row)}", password="x")
                api = ApiClient(user)
                if with_row:
                    self.assertEqual(api.put(URL, {"progress": sample_progress(xp=10)}).status_code, 200)
                with mock.patch("progress.views.save_progress", deleted_first):
                    response = api.put(URL, {"progress": sample_progress(xp=60)})
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.json(), {"error": "Inicia sesión para guardar tu progreso."})
                self.assertFalse(User.objects.filter(pk=user.pk).exists())
                self.assertFalse(Progress.objects.filter(user_id=user.pk).exists())
                self.assertFalse(XpEvent.objects.filter(user_id=user.pk).exists())
