"""Dos personas a la vez, con hilos y conexiones de verdad. Corre con `POSTGRES_HOST` apuntando a un PostgreSQL."""

import threading
import time
from datetime import timedelta
from unittest import mock, skipUnless

from django.core.cache import cache
from django.db import connection
from django.test import TransactionTestCase
from django.utils import timezone

from friends import service
from friends.models import DailyStreak, FriendBlock, FriendInvite, FriendOptOut, Friendship

from .helpers import FreshLimitsMixin, Player, ask, befriend


@skipUnless(connection.vendor == "postgresql", "necesita PostgreSQL: SQLite no bloquea filas (POSTGRES_HOST=…)")
class AtOnceTests(FreshLimitsMixin, TransactionTestCase):
    def at_once(self, *actions) -> list[str]:
        """Corre las acciones a la vez y devuelve qué pasó con cada una: `ok` o el mensaje con que se negó."""
        barrier, results = threading.Barrier(len(actions)), [""] * len(actions)

        def widen_the_window(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if sql.startswith("SELECT") and 'FROM "friends_' in sql:
                time.sleep(0.1)  # entre leer y escribir, para que las dos lleguen a leer
            return result

        def run(i, action):
            try:
                barrier.wait()
                with connection.execute_wrapper(widen_the_window):
                    action()
                results[i] = "ok"
            except service.Refused as refused:
                results[i] = refused.message
            except Exception as exc:  # noqa: BLE001 - se compara abajo
                results[i] = repr(exc)
            finally:
                connection.close()

        threads = [threading.Thread(target=run, args=(i, action)) for i, action in enumerate(actions)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        return results

    def test_one_code_used_by_two_at_once_works_for_one(self):
        ana, beto, cami = Player("ana"), Player("beto"), Player("cami")
        code = ana.code()
        results = self.at_once(lambda: service.redeem(beto.user, code), lambda: service.redeem(cami.user, code))
        self.assertEqual(sorted(results), sorted(["ok", service.BAD_CODE]))
        self.assertEqual(Friendship.objects.count(), 1)

    def test_the_same_person_sending_a_code_twice_at_once_is_not_an_error(self):
        """Un doble clic: el segundo envío espera el candado y encuentra la solicitud que dejó el primero."""
        ana, beto = Player("ana"), Player("beto")
        code = ana.code()
        self.assertEqual(self.at_once(lambda: service.redeem(beto.user, code), lambda: service.redeem(beto.user, code)), ["ok", "ok"])
        self.assertEqual(Friendship.objects.count(), 1)

    def test_crossed_codes_at_once_leave_one_request(self):
        ana, beto = Player("ana"), Player("beto")
        hers, his = ana.code(), beto.code()
        results = self.at_once(lambda: service.redeem(beto.user, hers), lambda: service.redeem(ana.user, his))
        self.assertEqual(results, ["ok", "ok"])
        self.assertEqual(Friendship.objects.count(), 1)

    def test_two_accepts_at_once_do_not_pass_the_limit(self):
        ana = Player("ana")
        for i in range(service.MAX_FRIENDS - 1):
            befriend(ana, Player(f"p{i}"))
            cache.clear()
        ask(ana, Player("beto"))
        ask(ana, Player("cami"))
        first, second = (r["id"] for r in ana.friends()["requests"])
        results = self.at_once(lambda: service.accept(ana.user, first), lambda: service.accept(ana.user, second))
        self.assertEqual(sorted(results), sorted(["ok", service.FULL]))
        self.assertEqual(len(ana.friends()["friends"]), service.MAX_FRIENDS)

    def test_blocking_while_the_other_asks_again_never_leaves_both(self):
        ana, beto = Player("ana"), Player("beto")
        befriend(ana, beto)
        friendship = ana.friends()["friends"][0]["id"]
        code = ana.code()

        def leave_and_ask():
            service.remove(beto.user, friendship)
            service.redeem(beto.user, code)

        self.at_once(lambda: service.block(ana.user, friendship), leave_and_ask)
        self.assertFalse(FriendBlock.objects.exists() and Friendship.objects.exists())

    def in_the_middle_of(self, first, second) -> list[str]:
        """`first` lee y, antes de su candado, `second` corre entera en otra conexión: el orden que al azar sale a veces."""
        read, done, lock = threading.Event(), threading.Event(), service._lock
        waiting = threading.local()

        def wait_for_the_other(*ids):
            if getattr(waiting, "here", False):
                read.set()
                done.wait(10)
            lock(*ids)

        def run_first():
            waiting.here = True
            first()

        def run_second():
            read.wait(10)
            try:
                second()
            finally:
                done.set()

        with mock.patch.object(service, "_lock", wait_for_the_other):
            return self.at_once(run_first, run_second)

    def test_blocking_also_reaches_what_was_asked_while_it_waited(self):
        ana, beto = Player("ana"), Player("beto")
        befriend(ana, beto)
        friendship = ana.friends()["friends"][0]["id"]
        code = ana.code()

        def leave_and_ask():
            service.remove(beto.user, friendship)
            service.redeem(beto.user, code)

        self.assertEqual(self.in_the_middle_of(lambda: service.block(ana.user, friendship), leave_and_ask), ["ok", "ok"])
        self.assertTrue(FriendBlock.objects.exists())
        self.assertFalse(Friendship.objects.exists())

    def test_accepting_while_the_other_withdraws_is_never_an_error(self):
        ana, beto = Player("ana"), Player("beto")
        for _ in range(4):
            ask(ana, beto)
            request = ana.friends()["requests"][0]["id"]
            accepted, withdrawn = self.at_once(lambda: service.accept(ana.user, request), lambda: service.remove(beto.user, request))
            self.assertIn(accepted, ("ok", service.NOT_FOUND))
            self.assertEqual(withdrawn, "ok")
            self.assertFalse(Friendship.objects.exists())

    def test_two_friends_who_look_at_once_see_the_same(self):
        ana, beto, cami = Player("ana"), Player("beto"), Player("cami")
        for player in (ana, beto, cami):
            player.streak(9, days_ago=1)
        befriend(ana, beto)
        befriend(cami, beto)
        Friendship.objects.update(accepted_on=timezone.localdate() - timedelta(days=20))
        DailyStreak.objects.all().delete()
        seen = {}

        def look(player):
            seen[player.user.username] = [f["days"] for f in service.overview(player.user)["friends"]]

        self.assertEqual(self.at_once(lambda: look(ana), lambda: look(cami)), ["ok", "ok"])
        self.assertEqual(seen, {"ana": [9], "cami": [9]})
        self.assertEqual(DailyStreak.objects.filter(user=beto.user).count(), 1)

    def after_the_checks_of(self, first, at, second) -> list[str]:
        """`first` pasa sus revisiones y, justo antes de escribir (al llamar a `service.<at>`), `second` intenta correr
        entera en otra conexión. Si `second` respeta el candado de `first`, espera; `first` sigue después de un segundo."""
        checked, done, real = threading.Event(), threading.Event(), getattr(service, at)
        waiting = threading.local()

        def pause(*args, **kwargs):
            if getattr(waiting, "here", False):
                checked.set()
                done.wait(1)
            return real(*args, **kwargs)

        def run_first():
            waiting.here = True
            first()

        def run_second():
            checked.wait(10)
            try:
                second()
            finally:
                done.set()

        with mock.patch.object(service, at, pause):
            return self.at_once(run_first, run_second)

    def test_leaving_while_someone_uses_the_code_leaves_nothing_shared(self):
        ana, beto = Player("ana"), Player("beto")
        code = ana.code()
        results = self.after_the_checks_of(lambda: service.redeem(beto.user, code), "_between", lambda: service.stop_sharing(ana.user))
        self.assertEqual(results, ["ok", "ok"])
        self.assertTrue(FriendOptOut.objects.filter(user=ana.user).exists())
        self.assertFalse(Friendship.objects.exists())

    def test_leaving_while_accepting_a_request_leaves_nothing_shared(self):
        ana, beto = Player("ana"), Player("beto")
        ask(ana, beto)
        request = ana.friends()["requests"][0]["id"]
        for leaving in (ana, beto):
            with self.subTest(leaving=leaving.user.username):
                results = self.after_the_checks_of(
                    lambda: service.accept(ana.user, request), "_friends_count", lambda: service.stop_sharing(leaving.user)
                )
                self.assertIn(results[0], ("ok", service.NOT_FOUND))
                self.assertEqual(results[1], "ok")
                self.assertFalse(Friendship.objects.exists())
                service.share_again(leaving.user)
                cache.clear()
                ask(ana, beto)
                request = ana.friends()["requests"][0]["id"]

    def test_leaving_while_creating_a_code_leaves_no_code(self):
        ana = Player("ana")
        results = self.after_the_checks_of(lambda: service.create_invite(ana.user), "new_code", lambda: service.stop_sharing(ana.user))
        self.assertEqual(results, ["ok", "ok"])
        self.assertFalse(FriendInvite.objects.exists())
