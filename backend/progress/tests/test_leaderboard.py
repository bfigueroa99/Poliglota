"""GET /api/leaderboard/: la semana contra siempre, desempates, quién queda fuera, el puesto propio y la caché."""

import time
from datetime import datetime, timedelta, timezone as dt_timezone
from unittest import mock, skipUnless
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection
from django.db.models import Sum
from django.test import TestCase, override_settings
from django.utils import timezone

from progress.leaderboard import PERIODS, week_start
from progress.models import Progress, XpEvent

from .helpers import sample_progress

User = get_user_model()
URL = "/api/leaderboard/"


def player(username, xp=0, reached=None, week=(), before_week=(), active=True, medal=""):
    """Un jugador con su XP total (`xp`, alcanzada en `reached`), sus subidas de esta semana y de antes, y la medalla
    que destaca (`"pista:grado"`, como la deja `save_progress`)."""
    user = User.objects.create_user(username, password="x", is_active=active)
    if xp:
        Progress.objects.create(
            user=user, data=sample_progress(xp=xp), xp=xp, xp_changed_at=reached or timezone.now(), medal=medal
        )
    start = week_start()
    for minutes, amount in week:
        XpEvent.objects.create(user=user, amount=amount, created_at=start + timedelta(minutes=minutes))
    for minutes, amount in before_week:
        XpEvent.objects.create(user=user, amount=amount, created_at=start - timedelta(minutes=minutes))
    return user


class LeaderboardTests(TestCase):
    def setUp(self):
        # La lista se guarda 30 s en la caché, que es del proceso y sobrevive entre tests.
        cache.clear()
        self.addCleanup(cache.clear)
        start = week_start()
        # Siempre: bruno 500, ana 300 (llegó antes que carla), carla 300, dora 50. Eva no tiene XP.
        self.ana = player("ana", 300, reached=start - timedelta(days=30), week=[(10, 20)], before_week=[(5, 280)])
        self.bruno = player("bruno", 500, week=[(30, 60), (40, 40)], before_week=[(60, 400)])
        self.carla = player("carla", 300, reached=start - timedelta(days=2), week=[(20, 100)], before_week=[(1, 200)])
        self.dora = player("dora", 50, before_week=[(1, 50)])
        self.eva = player("eva")
        player("baneado", 9000, week=[(1, 9000)], active=False)

    def get(self, period=None, user=None):
        if user is not None:
            self.client.force_login(user)
        params = {"period": period} if period else {}
        response = self.client.get(URL, params)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_all_time(self):
        body = self.get("all")
        self.assertEqual(body["period"], "all")
        self.assertEqual(
            body["entries"],
            [
                {"rank": 1, "username": "bruno", "xp": 500, "medal": None},
                {"rank": 2, "username": "ana", "xp": 300, "medal": None},
                {"rank": 3, "username": "carla", "xp": 300, "medal": None},
                {"rank": 4, "username": "dora", "xp": 50, "medal": None},
            ],
        )
        self.assertIsNone(body["me"])

    def test_week_is_the_default(self):
        body = self.get()
        self.assertEqual(body["period"], "week")
        # bruno 100 y carla 100 empatan: gana carla, cuya última subida (minuto 20) fue antes que la de bruno (40).
        self.assertEqual(
            body["entries"],
            [
                {"rank": 1, "username": "carla", "xp": 100, "medal": None},
                {"rank": 2, "username": "bruno", "xp": 100, "medal": None},
                {"rank": 3, "username": "ana", "xp": 20, "medal": None},
            ],
        )

    def test_me(self):
        self.assertEqual(self.get("all", user=self.carla)["me"], {"rank": 3, "xp": 300, "medal": None})
        self.assertEqual(self.get("week", user=self.carla)["me"], {"rank": 1, "xp": 100, "medal": None})
        # dora no ganó nada esta semana; eva no tiene XP nunca.
        self.assertIsNone(self.get("week", user=self.dora)["me"])
        self.assertEqual(self.get("all", user=self.dora)["me"], {"rank": 4, "xp": 50, "medal": None})
        self.assertIsNone(self.get("all", user=self.eva)["me"])

    def test_top_20_and_me_outside_it(self):
        for i in range(25):
            player(f"jugador{i:02}", 1000 + i, week=[(1, 1000 + i)])
        body = self.get("all", user=self.dora)
        self.assertEqual(len(body["entries"]), 20)
        self.assertEqual(body["entries"][0], {"rank": 1, "username": "jugador24", "xp": 1024, "medal": None})
        self.assertEqual(body["me"], {"rank": 29, "xp": 50, "medal": None})
        body = self.get("week", user=self.ana)
        self.assertEqual(len(body["entries"]), 20)
        self.assertEqual(body["me"], {"rank": 28, "xp": 20, "medal": None})

    def test_the_featured_medal(self):
        Progress.objects.filter(user=self.carla).update(medal="rust:oro")
        # Subidas sin progreso guardado (no pasa al guardar, pero la medalla no puede sacarlo del ranking).
        player("fede", week=[(50, 5)])
        oro = {"track": "rust", "grade": "oro"}
        week = self.get("week", user=self.carla)
        self.assertEqual(
            [(e["username"], e["medal"]) for e in week["entries"]],
            [("carla", oro), ("bruno", None), ("ana", None), ("fede", None)],
        )
        self.assertEqual(week["me"], {"rank": 1, "xp": 100, "medal": oro})
        everyone = self.get("all", user=self.carla)
        self.assertEqual(everyone["entries"][2], {"rank": 3, "username": "carla", "xp": 300, "medal": oro})
        self.assertEqual(everyone["me"], {"rank": 3, "xp": 300, "medal": oro})

    def test_bad_period(self):
        response = self.client.get(URL, {"period": "month"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.json())


class LeaderboardCacheTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.ana = player("ana", 300, week=[(10, 300)])

    def get(self, period):
        response = self.client.get(URL, {"period": period})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_anonymous_responses_are_cached_per_period_for_30_seconds(self):
        first = self.get("all")
        player("bruno", 500, week=[(20, 500)])
        # Sin sesión y con la lista en la caché, no se toca la base.
        with self.assertNumQueries(0):
            self.assertEqual(self.get("all"), first)
        # Cada periodo tiene su lista: la semana no estaba guardada y ya ve a bruno.
        self.assertEqual([e["username"] for e in self.get("week")["entries"]], ["bruno", "ana"])
        # La caché en memoria mira time.time() para saber si una clave venció.
        later = time.time() + 31
        with mock.patch("django.core.cache.backends.locmem.time.time", return_value=later):
            self.assertEqual([e["username"] for e in self.get("all")["entries"]], ["bruno", "ana"])

    def test_me_is_always_fresh_for_a_logged_in_player(self):
        bruno = player("bruno", 100, week=[(20, 100)])
        self.client.force_login(bruno)
        before = {period: self.get(period) for period in PERIODS}
        for body in before.values():
            self.assertEqual(body["me"], {"rank": 2, "xp": 100, "medal": None})
        # bruno gana 400 XP: la lista puede seguir en la caché (hasta 30 s), pero su puesto ya cuenta la XP nueva.
        Progress.objects.filter(user=bruno).update(xp=500)
        XpEvent.objects.create(user=bruno, amount=400)
        for period in PERIODS:
            with self.subTest(period=period):
                body = self.get(period)
                self.assertEqual(body["entries"], before[period]["entries"])
                self.assertEqual(body["me"], {"rank": 1, "xp": 500, "medal": None})


class LeaderboardQueryCountTests(TestCase):
    """Cuántas consultas hace el ranking: no crecen con los jugadores (25 aquí, más que el top 20)."""

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        for i in range(25):
            player(f"jugador{i:02}", 100 + i, week=[(1, 10 + i), (2, 5)], before_week=[(1, 90)])

    def get(self, period):
        self.assertEqual(self.client.get(URL, {"period": period}).status_code, 200)

    def test_without_a_session(self):
        for period in PERIODS:
            with self.subTest(period=period):
                with self.assertNumQueries(1):  # los 20 primeros, con su nombre en la misma consulta
                    self.get(period)
                with self.assertNumQueries(0):  # desde la caché
                    self.get(period)

    def test_with_a_session(self):
        self.client.force_login(User.objects.get(username="jugador03"))
        for period in PERIODS:
            with self.subTest(period=period):
                # sesión, usuario, los 20 primeros, mi XP y cuántos van delante
                with self.assertNumQueries(5):
                    self.get(period)
                with self.assertNumQueries(4):  # la lista sale de la caché; `me`, siempre de la base
                    self.get(period)


class XpEventIndexTests(TestCase):
    """Los índices que usan el ranking semanal y el tope por hora (progress/models.py, migración 0003)."""

    def test_the_indexes_cover_the_week_sum_and_the_per_player_time_range(self):
        with connection.cursor() as cursor:
            constraints = connection.introspection.get_constraints(cursor, XpEvent._meta.db_table)
        indexes = [c["columns"] for c in constraints.values() if c["index"] and not c["primary_key"]]
        self.assertIn(["user_id", "created_at"], indexes)
        self.assertIn(["created_at", "user_id", "amount"], indexes)
        # Los de una columna sobran: los compuestos empiezan por ellas, y cada índice cuesta en cada subida de XP.
        self.assertNotIn(["user_id"], indexes)
        self.assertNotIn(["created_at"], indexes)

    @skipUnless(connection.vendor == "sqlite", "el plan se lee con EXPLAIN QUERY PLAN de SQLite")
    def test_the_hourly_cap_reads_only_the_last_hour_of_the_player(self):
        user = User.objects.create_user("ana", password="x")
        since = timezone.now() - timedelta(hours=1)
        query = XpEvent.objects.filter(user=user, initial=False, created_at__gt=since).values("user")
        sql, params = query.annotate(total=Sum("amount")).query.sql_with_params()
        with connection.cursor() as cursor:
            cursor.execute("EXPLAIN QUERY PLAN " + sql, params)
            plan = " | ".join(row[-1] for row in cursor.fetchall())
        self.assertIn("xpevent_user_time_idx (user_id=? AND created_at>?)", plan)


class WeekStartTests(TestCase):
    @override_settings(TIME_ZONE="America/Santiago")
    def test_monday_midnight_in_the_configured_time_zone(self):
        santiago = ZoneInfo("America/Santiago")
        monday = datetime(2026, 11, 30, 0, 0, tzinfo=santiago)
        cases = [
            datetime(2026, 12, 2, 10, 0, tzinfo=santiago),  # miércoles
            datetime(2026, 11, 30, 0, 0, tzinfo=santiago),  # el lunes mismo, a medianoche
            datetime(2026, 12, 6, 23, 59, tzinfo=santiago),  # domingo en la noche
            datetime(2026, 11, 30, 4, 0, tzinfo=dt_timezone.utc),  # lunes 01:00 en Santiago
        ]
        for now in cases:
            with self.subTest(now=now):
                self.assertEqual(week_start(now), monday)
        # Lunes 02:00 UTC todavía es domingo 23:00 en Santiago: la semana es la anterior.
        self.assertEqual(week_start(datetime(2026, 11, 30, 2, 0, tzinfo=dt_timezone.utc)), monday - timedelta(days=7))
