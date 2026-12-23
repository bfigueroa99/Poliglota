"""`manage.py clear_expired_invites`: se va lo vencido y nada más, y repetirlo no cambia nada."""

from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from friends import service
from friends.models import DailyStreak, FriendInvite, Friendship

from .helpers import FreshLimitsMixin, Player, ask, befriend


def clear() -> str:
    out = StringIO()
    call_command("clear_expired_invites", stdout=out)
    return out.getvalue().strip()


class ClearExpiredTests(FreshLimitsMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.ana, self.beto = Player("ana"), Player("beto")

    def test_only_what_expired_goes_and_running_it_again_does_nothing(self):
        cami, dani = Player("cami"), Player("dani")
        long_ago = timezone.now() - timedelta(days=service.REQUEST_DAYS + 30)
        # Una amistad vieja y una solicitud vieja de Ana; una solicitud y dos códigos de hoy, uno ya vencido.
        befriend(self.ana, self.beto)
        ask(self.ana, cami)
        Friendship.objects.update(created_at=long_ago)
        ask(self.ana, dani)
        self.ana.code()
        self.beto.code()
        FriendInvite.objects.filter(user=self.beto.user).update(expires_at=timezone.now())

        self.assertEqual(clear(), "Borrados: códigos vencidos, 1; solicitudes vencidas, 1.")
        mine = self.ana.friends()
        self.assertEqual([f["username"] for f in mine["friends"]], ["beto"])
        self.assertEqual([r["username"] for r in mine["requests"]], ["dani"])
        self.assertIsNotNone(mine["invite"])
        self.assertEqual(Friendship.objects.count(), 2)
        self.assertEqual(FriendInvite.objects.count(), 1)

        self.assertEqual(clear(), "Borrados: códigos vencidos, 0; solicitudes vencidas, 0.")
        self.assertEqual(self.ana.friends(), mine)

    def test_what_is_still_shown_is_never_deleted(self):
        """El borde: en el mismo instante, o se ve o se borra, nunca las dos cosas ni ninguna."""
        ask(self.ana, self.beto)
        self.beto.code()
        made = Friendship.objects.get().created_at
        expires = FriendInvite.objects.get(user=self.beto.user).expires_at
        step = timedelta(microseconds=1)
        for now, kept in ((made + timedelta(days=service.REQUEST_DAYS) - step, 1), (made + timedelta(days=service.REQUEST_DAYS), 0)):
            with mock.patch("django.utils.timezone.now", return_value=now):
                self.assertEqual(len(service.overview(self.ana.user)["requests"]), kept)
                clear()
                self.assertEqual(Friendship.objects.count(), kept)
        FriendInvite.objects.create(user=self.ana.user, code="ABCDE23456", expires_at=expires)
        for now, kept in ((expires - step, True), (expires, False)):
            with mock.patch("django.utils.timezone.now", return_value=now):
                self.assertEqual(service.overview(self.ana.user)["invite"] is not None, kept)
                clear()
                self.assertEqual(FriendInvite.objects.filter(user=self.ana.user).exists(), kept)

    def test_the_streaks_of_past_days_go_too(self):
        """La de quien dejó de compartir queda si un amigo la pedía justo entonces, y nadie la vuelve a pedir."""
        today = timezone.localdate()
        DailyStreak.objects.create(user=self.ana.user, day=today - timedelta(days=1))
        DailyStreak.objects.create(user=self.beto.user, day=today)
        clear()
        self.assertEqual(list(DailyStreak.objects.values_list("user__username", flat=True)), ["beto"])
