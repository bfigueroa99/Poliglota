"""La API de la racha con amigos: los dos aceptan, cada uno ve lo mínimo y nadie más ve ni toca nada."""

import re
from datetime import timedelta
from unittest import mock

from django.core.cache import cache
from django.db import connection
from django.test import Client, TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from friends import service
from friends.models import DailyStreak, FriendBlock, FriendInvite, FriendOptOut, Friendship

from .helpers import FRIENDS, FreshLimitsMixin, Player, ask, befriend, later

GHOST = "00000000-0000-4000-8000-000000000000"


class FriendsTestCase(FreshLimitsMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.ana, self.beto = Player("ana"), Player("beto")


class InvitationTests(FriendsTestCase):
    def test_nobody_shares_anything_until_they_ask_for_it(self):
        self.ana.streak(5)
        self.assertEqual(
            self.beto.friends(),
            {"friends": [], "requests": [], "sent": [], "invite": None, "blocked": [], "limit": service.MAX_FRIENDS, "sharing": True},
        )
        self.assertFalse(Friendship.objects.exists())

    def test_the_streak_is_shared_only_after_both_accept(self):
        self.ana.streak(5)
        self.beto.streak(3)
        ask(self.ana, self.beto)
        # Beto ya dijo que sí al usar el código; falta Ana. Ella ve quién pide, y nada de su racha.
        request = self.ana.friends()["requests"]
        self.assertEqual([set(r) for r in request], [{"id", "username"}])
        self.assertEqual(self.ana.friends()["friends"], [])
        self.assertEqual(self.beto.friends()["friends"], [])

        accepted = self.ana.post(f"{request[0]['id']}/accept/")
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(accepted.json()["friends"], [{"id": request[0]["id"], "username": "beto", "days": 0}])
        self.assertEqual(self.beto.friends()["friends"], [{"id": request[0]["id"], "username": "ana", "days": 0}])

    def test_the_guest_does_not_learn_whose_code_it_was_until_accepted(self):
        """Un código encontrado o adivinado no dice de quién es: ni al usarlo ni en la lista de solicitudes enviadas."""
        code = self.ana.code()
        response = self.beto.post("redeem/", {"code": code})
        self.assertEqual(response.status_code, 200)
        self.assertEqual([set(s) for s in response.json()["sent"]], [{"id", "on"}])
        self.assertNotContains(response, "ana")
        self.assertNotIn(b"ana", self.beto.get(FRIENDS).content)

    def test_a_friend_sees_the_name_and_the_shared_streak_and_nothing_else(self):
        self.ana.streak(40, xp=9_000)
        self.beto.streak(7)
        befriend(self.ana, self.beto)
        Friendship.objects.update(accepted_on=timezone.localdate() - timedelta(days=6))
        # Ni la racha propia de Ana (40), ni su XP, ni sus niveles, ni si jugó hoy: el objeto entero, clave por clave. De
        # los 7 días desde que aceptaron, cuentan 6: hasta ayer.
        friend = self.beto.friends()["friends"]
        self.assertEqual(friend, [{"id": friend[0]["id"], "username": "ana", "days": 6}])

    def test_a_code_works_once(self):
        code = self.ana.code()
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 200)
        self.assertIsNone(self.ana.friends()["invite"])
        self.assertEqual(Player("cami").post("redeem/", {"code": code}).status_code, 404)

    def test_sending_the_same_code_again_is_not_an_error(self):
        """La respuesta se perdió en el camino y Beto aprieta «Enviar» otra vez: su solicitud ya está."""
        code = self.ana.code()
        first = self.beto.post("redeem/", {"code": code})
        again = self.beto.post("redeem/", {"code": code})
        self.assertEqual((again.status_code, again.json()), (200, first.json()))
        self.assertEqual(Friendship.objects.count(), 1)
        # Aceptada, también; y si Ana la rechazó o Beto la retiró, su código usado ya no sirve.
        request = self.ana.friends()["requests"][0]["id"]
        self.ana.post(f"{request}/accept/")
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 200)
        self.beto.delete(f"{request}/")
        self.assertEqual(self.beto.post("redeem/", {"code": code}).json()["error"], service.BAD_CODE)

    def test_a_code_that_left_no_request_is_not_remembered(self):
        """Ya había una solicitud entre los dos: el segundo código se gasta sin dejar otra, y repetirlo es usar uno gastado."""
        ask(self.ana, self.beto)
        code = self.ana.code()
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 200)
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)
        self.assertEqual(len(self.beto.friends()["sent"]), 1)

    def test_the_request_that_filled_the_list_can_be_sent_again(self):
        for i in range(service.MAX_FRIENDS - 1):
            befriend(self.beto, Player(f"amigo{i}"))
        code = self.ana.code()
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 200)
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 200)

    def test_accepting_twice_is_the_same(self):
        ask(self.ana, self.beto)
        request = self.ana.friends()["requests"][0]["id"]
        self.ana.post(f"{request}/accept/")
        since = timezone.localdate() - timedelta(days=3)
        Friendship.objects.update(accepted_on=since)
        again = self.ana.post(f"{request}/accept/")
        self.assertEqual((again.status_code, [f["id"] for f in again.json()["friends"]]), (200, [request]))
        self.assertEqual(Friendship.objects.get().accepted_on, since)
        # Beto no la puede «aceptar» por mucho que ya sea su amistad.
        self.assertEqual(self.beto.post(f"{request}/accept/").status_code, 404)

    def test_a_code_is_read_as_people_type_it(self):
        code = self.ana.code()
        typed = f" {code[:5].lower()}-{code[5:].lower()} "
        self.assertEqual(self.beto.post("redeem/", {"code": typed}).status_code, 200)

    def test_a_new_code_replaces_the_old_one_and_it_can_be_cancelled(self):
        old = self.ana.code()
        new = self.ana.code()
        self.assertNotEqual(old, new)
        self.assertEqual(self.beto.post("redeem/", {"code": old}).status_code, 404)
        self.assertIsNone(self.ana.delete("invite/").json()["invite"])
        self.assertEqual(self.beto.post("redeem/", {"code": new}).status_code, 404)

    def test_an_expired_code_is_gone(self):
        code = self.ana.code()
        FriendInvite.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)
        self.assertIsNone(self.ana.friends()["invite"])

    def test_your_own_code_says_so(self):
        response = self.ana.post("redeem/", {"code": self.ana.code()})
        self.assertEqual(response.status_code, 409)
        self.assertIn("tuyo", response.json()["error"])
        self.assertFalse(Friendship.objects.exists())

    def test_crossed_codes_leave_one_request(self):
        ask(self.ana, self.beto)
        response = self.ana.post("redeem/", {"code": self.beto.code()})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Friendship.objects.count(), 1)
        self.assertEqual([r["username"] for r in response.json()["requests"]], ["beto"])

    def test_two_friends_cannot_become_friends_twice(self):
        befriend(self.ana, self.beto)
        self.assertEqual(self.ana.post("redeem/", {"code": self.beto.code()}).status_code, 409)
        self.assertEqual(Friendship.objects.count(), 1)

    def test_an_old_request_expires(self):
        ask(self.ana, self.beto)
        request = self.ana.friends()["requests"][0]["id"]
        Friendship.objects.update(created_at=timezone.now() - timedelta(days=service.REQUEST_DAYS, minutes=1))
        self.assertEqual(self.ana.friends()["requests"], [])
        self.assertEqual(self.beto.friends()["sent"], [])
        self.assertEqual(self.ana.post(f"{request}/accept/").status_code, 404)
        # Y no estorba para volver a pedirlo.
        ask(self.ana, self.beto)
        self.assertEqual(len(self.ana.friends()["requests"]), 1)


class LeavingAndBlockingTests(FriendsTestCase):
    def test_either_one_can_leave_and_both_stop_seeing_each_other(self):
        for leaver in (self.ana, self.beto):
            with self.subTest(leaver=leaver.user.username):
                befriend(self.ana, self.beto)
                friendship = leaver.friends()["friends"][0]["id"]
                self.assertEqual(leaver.delete(f"{friendship}/").json()["friends"], [])
                self.assertEqual(self.ana.friends()["friends"], [])
                self.assertEqual(self.beto.friends()["friends"], [])

    def test_a_request_can_be_rejected_or_withdrawn(self):
        for player, listed in ((self.ana, "requests"), (self.beto, "sent")):
            with self.subTest(who=player.user.username):
                ask(self.ana, self.beto)
                self.assertEqual(player.delete(f"{player.friends()[listed][0]['id']}/").status_code, 200)
                self.assertFalse(Friendship.objects.exists())

    def test_blocking_ends_it_and_stops_new_requests_both_ways(self):
        befriend(self.ana, self.beto)
        response = self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([b["username"] for b in response.json()["blocked"]], ["beto"])
        self.assertEqual(self.beto.friends()["friends"], [])
        self.assertEqual(self.beto.post("redeem/", {"code": self.ana.code()}).status_code, 404)
        self.assertEqual(self.ana.post("redeem/", {"code": self.beto.code()}).status_code, 404)

    def test_the_blocked_person_cannot_tell(self):
        """Bloquear se ve, para el otro, igual que dejar de compartir; y el código de quien lo bloqueó, igual que uno
        que no existe."""
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        self.assertEqual(self.beto.friends()["blocked"], [])
        real = self.beto.post("redeem/", {"code": self.ana.code()})
        fake = self.beto.post("redeem/", {"code": "ZZZZZZZZZZ"})
        self.assertEqual((real.status_code, real.content), (fake.status_code, fake.content))

    def test_a_blocked_code_does_the_same_work_as_one_that_does_not_exist(self):
        """Para que el tiempo de la respuesta tampoco lo diga: las mismas consultas, en el mismo orden."""
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        code = self.ana.code()

        def queries(code):
            with CaptureQueriesContext(connection) as captured:
                self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)
            return [re.sub(r"'[^']*'|\d+", "?", q["sql"]) for q in captured]

        self.assertEqual(queries(code), queries("ZZZZZZZZZZ"))

    def test_a_blocked_try_does_not_burn_the_code(self):
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        code = self.ana.code()
        self.beto.post("redeem/", {"code": code})
        self.assertEqual(Player("cami").post("redeem/", {"code": code}).status_code, 200)

    def test_a_request_can_be_blocked_by_who_receives_it(self):
        ask(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['requests'][0]['id']}/block/")
        self.assertEqual(self.ana.friends()["requests"], [])
        self.assertEqual(FriendBlock.objects.get().blocked, self.beto.user)

    def test_whoever_sent_a_request_cannot_block_it_to_learn_the_name(self):
        """La lista de bloqueos dice nombres: si quien mandó la solicitud pudiera bloquear, sabría de quién era el
        código sin que esa persona lo aceptara."""
        ask(self.ana, self.beto)
        response = self.beto.post(f"{self.beto.friends()['sent'][0]['id']}/block/")
        self.assertEqual(response.status_code, 404)
        self.assertNotIn(b"ana", response.content)
        self.assertFalse(FriendBlock.objects.exists())

    def test_unblocking_lets_them_ask_again_but_does_not_bring_it_back(self):
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        block = self.ana.friends()["blocked"][0]["id"]
        response = self.ana.delete(f"blocks/{block}/")
        self.assertEqual((response.json()["blocked"], response.json()["friends"]), ([], []))
        befriend(self.ana, self.beto)


class OptOutTests(FriendsTestCase):
    """«No quiero compartir mi racha»: la cuenta queda fuera, sin avisarle a nadie, hasta que vuelva a querer."""

    def test_it_ends_everything_the_account_shares_or_asked_for(self):
        befriend(self.ana, self.beto)
        eva, cami = Player("eva"), Player("cami")
        ask(self.ana, eva)  # Una que recibió.
        ask(cami, self.ana)  # Una que mandó.
        self.ana.code()
        self.beto.streak(3)
        self.ana.friends()  # Deja guardada la racha de beto como la ve ana hoy.
        self.ana.streak(3)
        self.beto.friends()
        response = self.ana.post("opt-out/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"friends": [], "requests": [], "sent": [], "invite": None, "blocked": [], "limit": service.MAX_FRIENDS, "sharing": False},
        )
        self.assertFalse(Friendship.objects.exists() or FriendInvite.objects.exists())
        self.assertFalse(DailyStreak.objects.filter(user=self.ana.user).exists())
        for other in (self.beto, eva, cami):
            with self.subTest(other=other.user.username):
                seen = other.friends()
                self.assertEqual((seen["friends"], seen["requests"], seen["sent"], seen["sharing"]), ([], [], [], True))

    def test_also_requests_that_already_expired(self):
        """No se ven ni sirven, pero dicen quién quiso compartir con quién."""
        ask(self.ana, self.beto)
        with later(service.REQUEST_DAYS + 1):
            self.ana.post("opt-out/")
        self.assertFalse(Friendship.objects.exists())

    def test_while_it_lasts_nobody_can_ask_and_it_cannot_ask(self):
        code = self.ana.code()
        self.ana.post("opt-out/")
        bad = self.beto.post("redeem/", {"code": code})
        fake = self.beto.post("redeem/", {"code": "ZZZZZZZZZZ"})
        self.assertEqual((bad.status_code, bad.content), (fake.status_code, fake.content))
        for response in (self.ana.post("invite/"), self.ana.post("redeem/", {"code": self.beto.code()})):
            self.assertEqual((response.status_code, response.json()["error"]), (409, service.OPTED_OUT))
        self.assertFalse(Friendship.objects.exists() or FriendInvite.objects.filter(user=self.ana.user).exists())

    def test_the_others_cannot_tell_it_from_leaving(self):
        eva = Player("eva")
        befriend(self.ana, self.beto)
        befriend(self.ana, eva)
        self.ana.delete(f"{self.ana.friends()['friends'][1]['id']}/")  # A eva la deja.
        self.ana.post("opt-out/")  # Y después ya no comparte con nadie.
        self.assertEqual(self.beto.friends(), eva.friends())

    def test_blocks_stay_and_still_protect_after_sharing_again(self):
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        self.ana.post("opt-out/")
        self.assertEqual([b["username"] for b in self.ana.friends()["blocked"]], ["beto"])
        response = self.ana.delete("opt-out/")
        self.assertEqual((response.status_code, response.json()["sharing"]), (200, True))
        self.assertEqual(self.beto.post("redeem/", {"code": self.ana.code()}).status_code, 404)

    def test_sharing_again_brings_nothing_back(self):
        befriend(self.ana, self.beto)
        self.ana.post("opt-out/")
        self.ana.delete("opt-out/")
        self.assertEqual(self.ana.friends()["friends"], [])
        befriend(self.ana, self.beto)
        self.assertEqual([f["username"] for f in self.ana.friends()["friends"]], ["beto"])

    def test_saying_it_twice_is_the_same(self):
        self.ana.post("opt-out/")
        self.assertEqual(self.ana.post("opt-out/").json()["sharing"], False)
        self.assertEqual(FriendOptOut.objects.count(), 1)
        self.ana.delete("opt-out/")
        self.assertEqual(self.ana.delete("opt-out/").json()["sharing"], True)

    def test_a_code_left_behind_does_not_work(self):
        """No debería quedar ninguno; si quedara, responde lo mismo que uno mal escrito y con las mismas consultas."""
        code = self.ana.code()
        FriendOptOut.objects.create(user=self.ana.user)

        def queries(code):
            with CaptureQueriesContext(connection) as captured:
                response = self.beto.post("redeem/", {"code": code})
            return response.status_code, response.content, [re.sub(r"'[^']*'|\d+", "?", q["sql"]) for q in captured]

        self.assertEqual(queries(code), queries("ZZZZZZZZZZ"))
        self.assertFalse(Friendship.objects.exists())

    def test_a_request_to_someone_who_just_left_cannot_be_accepted(self):
        """No debería quedar ninguna; si quedara, aceptar no la vuelve amistad, se vaya quien se vaya."""
        ask(self.ana, self.beto)
        request = self.ana.friends()["requests"][0]["id"]
        for who in (self.ana, self.beto):
            with self.subTest(who=who.user.username):
                out = FriendOptOut.objects.create(user=who.user)
                self.assertEqual(self.ana.post(f"{request}/accept/").status_code, 404)
                self.assertIsNone(Friendship.objects.get().accepted_on)
                out.delete()


class ForeignAccessTests(FriendsTestCase):
    """Lo que intenta quien no es parte: siempre 404, igual que con un id que no existe, y nada cambia."""

    def setUp(self):
        super().setUp()
        self.eva = Player("eva")

    def assertLooksMissing(self, response, method, suffix=""):
        ghost = getattr(self.eva, method)(suffix.format(id=GHOST))
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.content, ghost.content)

    def test_a_third_person_cannot_see_accept_leave_or_block(self):
        ask(self.ana, self.beto)
        pending = self.ana.friends()["requests"][0]["id"]
        self.assertLooksMissing(self.eva.post(f"{pending}/accept/"), "post", "{id}/accept/")
        self.assertLooksMissing(self.eva.post(f"{pending}/block/"), "post", "{id}/block/")
        self.assertLooksMissing(self.eva.delete(f"{pending}/"), "delete", "{id}/")
        self.assertIsNone(Friendship.objects.get().accepted_on)

        self.ana.post(f"{pending}/accept/")
        self.assertLooksMissing(self.eva.delete(f"{pending}/"), "delete", "{id}/")
        self.assertLooksMissing(self.eva.post(f"{pending}/block/"), "post", "{id}/block/")
        self.assertEqual(Friendship.objects.count(), 1)
        self.assertEqual(self.eva.friends()["friends"], [])
        self.assertNotIn(b"beto", self.eva.get(FRIENDS).content)

    def test_the_guest_cannot_accept_for_the_other(self):
        """Usar el código no alcanza: la segunda aceptación es de quien lo creó."""
        ask(self.ana, self.beto)
        sent = self.beto.friends()["sent"][0]["id"]
        self.assertEqual(self.beto.post(f"{sent}/accept/").status_code, 404)
        self.assertIsNone(Friendship.objects.get().accepted_on)

    def test_nobody_else_can_undo_a_block(self):
        befriend(self.ana, self.beto)
        self.ana.post(f"{self.ana.friends()['friends'][0]['id']}/block/")
        block = self.ana.friends()["blocked"][0]["id"]
        for intruder in (self.beto, self.eva):
            with self.subTest(intruder=intruder.user.username):
                self.assertEqual(intruder.delete(f"blocks/{block}/").status_code, 404)
        self.assertEqual(FriendBlock.objects.count(), 1)

    def test_without_a_session_there_is_nothing(self):
        ask(self.ana, self.beto)
        pending = self.ana.friends()["requests"][0]["id"]
        anonymous = Client()
        for method, path in (
            ("get", ""),
            ("post", "invite/"),
            ("delete", "invite/"),
            ("post", "redeem/"),
            ("post", "opt-out/"),
            ("delete", "opt-out/"),
            ("post", f"{pending}/accept/"),
            ("post", f"{pending}/block/"),
            ("delete", f"{pending}/"),
            ("delete", f"blocks/{GHOST}/"),
        ):
            with self.subTest(method=method, path=path):
                response = getattr(anonymous, method)(FRIENDS + path)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(set(response.json()), {"error"})
        self.assertIsNone(Friendship.objects.get().accepted_on)

    def test_a_forged_form_from_another_site_is_rejected(self):
        ask(self.ana, self.beto)
        pending = self.ana.friends()["requests"][0]["id"]
        self.assertEqual(self.ana.client.post(f"{FRIENDS}{pending}/accept/").status_code, 403)

    def test_usernames_open_nothing(self):
        """No hay búsqueda: un nombre no sirve de código ni de id, exista o no, y la respuesta es la misma."""
        real = self.eva.post("redeem/", {"code": "ana"})
        fake = self.eva.post("redeem/", {"code": "nadie"})
        self.assertEqual((real.status_code, real.content), (404, fake.content))
        self.assertEqual(self.eva.get(f"{FRIENDS}ana/").status_code, 404)
        self.assertNotIn(b"ana", self.eva.get(f"{FRIENDS}?username=ana").content)

    def test_a_deactivated_account_disappears(self):
        befriend(self.ana, self.beto)
        self.ana.user.is_active = False
        self.ana.user.save()
        self.assertEqual(self.beto.friends()["friends"], [])

    def test_the_code_of_a_deactivated_account_does_not_work(self):
        code = self.ana.code()
        self.ana.user.is_active = False
        self.ana.user.save()
        self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)

    def test_deleting_the_account_deletes_everything(self):
        befriend(self.ana, self.beto)
        self.ana.code()
        ask(self.ana, self.eva)
        self.ana.post(f"{self.ana.friends()['requests'][0]['id']}/block/")
        self.ana.post("opt-out/")
        self.ana.user.delete()
        self.assertFalse(
            Friendship.objects.exists() or FriendBlock.objects.exists() or FriendInvite.objects.exists() or FriendOptOut.objects.exists()
        )


class WhenTheyPlayTests(FriendsTestCase):
    """Quien consulta la lista a cada rato no puede saber a qué hora juega el otro: durante un día entero ve lo mismo,
    haga lo que haga la otra persona. La app no pide la edad, y saber a qué hora se conecta alguien es de lo que más
    conviene cuidar."""

    def setUp(self):
        super().setUp()
        self.ana.streak(30, days_ago=0)
        befriend(self.ana, self.beto)
        # Como si hubieran aceptado hace 20 días y hoy todavía no mirara nadie.
        Friendship.objects.update(accepted_on=timezone.localdate() - timedelta(days=20))
        DailyStreak.objects.all().delete()

    def assertHidden(self, days: int, before: dict, after: dict):
        """Ana mira y ve `days`, Beto pasa de `before` a `after` y Ana vuelve a mirar: la respuesta es la misma, byte por
        byte."""
        self.beto.streak(**before)
        self.assertEqual(self.ana.friends()["friends"][0]["days"], days)
        seen = self.ana.get(FRIENDS).content
        self.beto.streak(**after)
        for query in ("", "?day=" + (timezone.localdate() + timedelta(days=1)).isoformat()):
            self.assertEqual(self.ana.get(FRIENDS + query).content, seen)

    def test_playing_today(self):
        self.assertHidden(9, {"count": 9, "days_ago": 1}, {"count": 10})

    def test_coming_back_after_losing_it(self):
        self.assertHidden(0, {"count": 9, "days_ago": 5}, {"count": 1})

    def test_spending_a_freeze(self):
        self.assertHidden(9, {"count": 9, "days_ago": 2, "freezes": 1}, {"count": 10, "freezes": 0})

    def test_recovering_it_by_playing(self):
        self.assertHidden(0, {"count": 9, "days_ago": 3}, {"count": 10})

    def test_connecting_after_playing_offline(self):
        self.assertHidden(0, {"count": 9, "days_ago": 4}, {"count": 12, "days_ago": 1})

    def test_erasing_the_progress(self):
        self.assertHidden(9, {"count": 9, "days_ago": 1}, {"count": 1, "days_ago": 300})

    def test_the_next_day_it_is_up_to_date(self):
        self.beto.streak(9, days_ago=1)
        self.assertEqual(self.ana.friends()["friends"][0]["days"], 9)
        self.beto.streak(10)
        with later(days=1):
            self.assertEqual(self.ana.friends()["friends"][0]["days"], 10)

    def test_your_own_streak_is_always_yours_to_see(self):
        """Lo propio no se congela: quien jugó sin conexión y sube tarde ve su cuenta al día."""
        self.beto.streak(9, days_ago=1)
        self.ana.streak(3, days_ago=1)
        self.assertEqual(self.ana.friends()["friends"][0]["days"], 3)
        self.ana.streak(8, days_ago=1)
        self.assertEqual(self.ana.friends()["friends"][0]["days"], 8)


class RacingTests(FriendsTestCase):
    """Lo que hace la otra persona justo entre que una operación lee y escribe. Con más de un proceso pasa de verdad
    (test_concurrency.py lo prueba con dos conexiones); aquí se provoca siempre en el mismo punto."""

    def meanwhile(self, name, action):
        """La próxima llamada a `service.<name>` corre antes `action`, como si otro proceso se hubiera adelantado."""
        real, pending = getattr(service, name), [action]

        def others_go_first(*args):
            if pending:
                pending.pop()()
            return real(*args)

        return mock.patch.object(service, name, others_go_first)

    def test_blocking_reaches_the_request_made_while_it_waited(self):
        befriend(self.ana, self.beto)
        friendship = self.ana.friends()["friends"][0]["id"]
        code = self.ana.code()

        def leave_and_ask_again():
            service.remove(self.beto.user, friendship)
            service.redeem(self.beto.user, code)

        with self.meanwhile("_lock", leave_and_ask_again):
            service.block(self.ana.user, friendship)
        self.assertEqual(FriendBlock.objects.count(), 1)
        self.assertFalse(Friendship.objects.exists())
        self.assertEqual(self.ana.friends()["requests"], [])

    def test_a_request_from_someone_blocked_cannot_be_accepted(self):
        """No debería quedar ninguna; si quedara, aceptar no puede pasar por encima del bloqueo, sea de quien sea."""
        ask(self.ana, self.beto)
        request = self.ana.friends()["requests"][0]["id"]
        for blocker, blocked in ((self.ana, self.beto), (self.beto, self.ana)):
            with self.subTest(blocker=blocker.user.username):
                block = FriendBlock.objects.create(blocker=blocker.user, blocked=blocked.user)
                self.assertEqual(self.ana.post(f"{request}/accept/").status_code, 404)
                self.assertIsNone(Friendship.objects.get().accepted_on)
                block.delete()

    def test_accepting_what_was_just_withdrawn_is_not_an_error(self):
        ask(self.ana, self.beto)
        request = self.ana.friends()["requests"][0]["id"]
        with self.meanwhile("_friends_count", lambda: service.remove(self.beto.user, request)):
            response = self.ana.post(f"{request}/accept/")
        self.assertEqual((response.status_code, response.json()["error"]), (404, service.NOT_FOUND))
        self.assertFalse(Friendship.objects.filter(accepted_on__isnull=False).exists())


class LimitTests(FriendsTestCase):
    def fill(self, player, count=service.MAX_FRIENDS):
        for i in range(count):
            befriend(player, Player(f"{player.user.username}{i}"))
            cache.clear()

    def test_five_friends_at_most_for_the_one_who_accepts(self):
        ask(self.ana, self.beto)
        self.fill(self.ana)
        pending = self.ana.friends()["requests"][0]["id"]
        self.assertEqual(self.ana.post(f"{pending}/accept/").status_code, 409)
        self.assertEqual(self.ana.post("invite/").status_code, 409)
        self.assertEqual(len(self.ana.friends()["friends"]), service.MAX_FRIENDS)

    def test_five_friends_at_most_for_the_one_who_asks(self):
        ask(self.ana, self.beto)
        self.fill(self.beto)
        # La solicitud se mandó cuando había lugar; ya no lo hay. A Ana no se le dice por qué.
        response = self.ana.post(f"{self.ana.friends()['requests'][0]['id']}/accept/")
        self.assertEqual(response.status_code, 409)
        self.assertNotIn("5", response.json()["error"])
        # Y a Beto, lleno, se le dice sin mirar el código: la respuesta no puede depender de si existe.
        self.assertEqual(self.beto.post("redeem/", {"code": "ZZZZZZZZZZ"}).status_code, 409)

    def test_unanswered_requests_stop_new_codes(self):
        for i in range(service.MAX_PENDING):
            ask(self.ana, Player(f"p{i}"))
        response = self.ana.post("invite/")
        self.assertEqual(response.status_code, 409)
        self.assertIn("Responde", response.json()["error"])

    def test_guessing_codes_is_slowed_down(self):
        for _ in range(service.CODES_PER_WINDOW):
            self.assertEqual(self.beto.post("redeem/", {"code": "ZZZZZZZZZZ"}).status_code, 404)
        # Pasado el tope ni se mira el código, aunque sea bueno; y el tope es de cada jugador.
        code = self.ana.code()
        response = self.beto.post("redeem/", {"code": code})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response["Retry-After"], str(service.CODES_WINDOW_SECONDS))
        self.assertEqual(Player("cami").post("redeem/", {"code": code}).status_code, 200)

    def test_changes_are_slowed_down(self):
        for _ in range(service.WRITES_PER_WINDOW):
            self.ana.post("invite/")
        self.assertEqual(self.ana.post("invite/").status_code, 429)
        self.assertEqual(self.ana.get(FRIENDS).status_code, 200)


class BadInputTests(FriendsTestCase):
    def test_bodies_that_are_not_a_code(self):
        for body in (None, [], "x", {}, {"code": 5}, {"code": None}, {"code": ["ABCDE23456"]}):
            with self.subTest(body=body):
                self.assertEqual(self.beto.post("redeem/", body).status_code, 400)
        cache.clear()
        for code in ("", "ñ" * 10, "A" * 5_000, "ABCDE\x0023456", "\ud800" * 10):
            with self.subTest(code=code[:12]):
                self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)

    def test_wrong_methods(self):
        self.assertEqual(self.ana.post("").status_code, 405)
        self.assertEqual(self.ana.get(FRIENDS + "redeem/").status_code, 405)


class QueryTests(FriendsTestCase):
    def test_the_list_reads_only_the_streak_of_each_friend(self):
        """El progreso de un jugador pesa hasta 512 KB y es suyo: de la base salen solo la racha y los protectores, y la
        lista no hace más consultas con más amigos."""
        self.ana.streak(5)
        for i in range(3):
            friend = Player(f"p{i}")
            friend.streak(5)
            befriend(self.ana, friend)
        self.ana.friends()
        # La sesión, el usuario, las amistades, la racha propia, las de hoy de los demás, el código, los bloqueos y si
        # comparte.
        with self.assertNumQueries(8):
            data = self.ana.friends()
        self.assertEqual(len(data["friends"]), 3)

    def test_one_row_per_person_however_many_days_pass(self):
        self.beto.streak(5)
        befriend(self.ana, self.beto)
        for days in range(3):
            with later(days):
                self.ana.friends()
        self.assertEqual(DailyStreak.objects.filter(user=self.beto.user).count(), 1)
