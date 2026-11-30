"""GET y PUT /api/progress/: sesión obligatoria, validación estricta, límite de tamaño, XP ganada y sus topes."""

import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from progress.models import Progress, XpEvent
from progress.validation import validate_progress

from .helpers import ApiClient, sample_progress

User = get_user_model()
URL = "/api/progress/"


class ProgressApiTests(TestCase):
    def setUp(self):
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
            (sample_progress(levels={"vim/modos": {"stars": 1, "completions": 1, "firstAt": 5, "lastAt": ""}}), "«levels.vim/modos.firstAt» tiene que ser texto."),
            (sample_progress(levels={"vim/modos": {"stars": 1, "completions": 1, "firstAt": "", "lastAt": "", "best": 3}}), "Campo desconocido: «levels.vim/modos.best»."),
            (sample_progress(levels=[]), "«levels» tiene que ser un objeto."),
            (sample_progress(streak={"count": 1, "best": -1, "lastDay": None}), "«streak.best» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(streak={"count": 1, "best": 1, "lastDay": 20261129}), "«streak.lastDay» tiene que ser texto o null."),
            (sample_progress(daily={"day": None, "xp": 0}), "«daily.day» tiene que ser texto."),
            (sample_progress(daily={"day": "", "xp": -5}), "«daily.xp» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(dailyGoal=0), "«dailyGoal» tiene que ser un entero entre 1 y 1.000."),
            (sample_progress(dailyGoal=1001), "«dailyGoal» tiene que ser un entero entre 1 y 1.000."),
            (sample_progress(achievements={"jefe": True}), "«achievements.jefe» tiene que ser texto."),
            (sample_progress(stats={"perfectLevels": 0, "underPar": 0, "correct": 0}), "Falta el campo «stats.bosses»."),
            (sample_progress(stats={"perfectLevels": 0, "underPar": 0, "correct": 0, "bosses": -1}), "«stats.bosses» tiene que ser un entero mayor o igual a 0."),
            (sample_progress(lastTrack=3), "«lastTrack» tiene que ser texto o null."),
            ([sample_progress()], "El progreso tiene que ser un objeto."),
            (None, "El progreso tiene que ser un objeto."),
        ]
        for progress, expected in cases:
            with self.subTest(expected=expected, progress=progress if not isinstance(progress, dict) else None):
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
            freezes=2,
            onboarded=True,
        )
        progress["levels"]["vim/modos"]["skipped"] = True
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
                response = self.api.put(URL, {"progress": sample_progress(review=review)})
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        for changes, expected in [
            ({"freezes": 3}, "«freezes» tiene que ser un entero entre 0 y 2."),
            ({"onboarded": 1}, "«onboarded» tiene que ser true o false."),
        ]:
            with self.subTest(expected=expected):
                response = self.api.put(URL, {"progress": sample_progress(**changes)})
                self.assertIn(expected, " | ".join(response.json()["errors"]))
        progress = sample_progress()
        progress["levels"]["vim/modos"]["skipped"] = "sí"
        self.assertIn("«levels.vim/modos.skipped» tiene que ser true o false.", self.api.put(URL, {"progress": progress}).json()["errors"])
        self.assertFalse(Progress.objects.exists())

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

    def test_deeply_nested_json_is_400_not_500(self):
        # Cien mil corchetes pesan 100 KB, menos que el tope, y agotan la recursión de json.loads.
        for raw in ("[" * 100_000, '{"progress": ' + "[" * 100_000):
            with self.subTest(raw=raw[:15]):
                response = self.api.put(URL, None, raw=raw)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json(), {"errors": ["El cuerpo no es JSON válido."]})

    def test_body_over_512_kb_is_413(self):
        big = sample_progress(achievements={f"logro-{i}": "x" * 1000 for i in range(600)})
        response = self.api.put(URL, {"progress": big})
        self.assertEqual(response.status_code, 413)
        self.assertIn("512 KB", response.json()["error"])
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


class XpLimitTests(TestCase):
    """Los topes de XP ganada (progress/store.py): 3.000 por guardado, 6.000 por hora, 20.000 en la primera subida.
    Lo que pasa un tope no se rechaza: se guarda recortado, y el resto entra en los guardados siguientes."""

    def setUp(self):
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


class ValidatorTests(TestCase):
    def test_sample_is_valid(self):
        self.assertEqual(validate_progress(sample_progress()), [])

    def test_reports_everything_at_once_but_not_too_much(self):
        many = sample_progress(levels={f"MAL{i}": {} for i in range(50)})
        errors = validate_progress(many)
        self.assertEqual(len(errors), 21)
        self.assertTrue(errors[-1].startswith("…y "))

    def test_json_that_python_reads_but_javascript_never_sends(self):
        # NaN e Infinity los acepta json.loads de Python; nunca son un entero válido.
        progress = json.loads(json.dumps(sample_progress()).replace('"xp": 120', '"xp": NaN'))
        self.assertIn("«xp» tiene que ser un entero entre 0 y 10.000.000.", validate_progress(progress))
