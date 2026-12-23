"""El ajuste del servidor que apaga la racha con amigos (`DJANGO_FRIEND_STREAK=0`), pensado para una instalación escolar:
ninguna ruta sirve, ni para quien ya compartía, y lo guardado no se borra (al encenderlo de nuevo vuelve como estaba)."""

import importlib
import os
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.test import Client, TestCase, override_settings

import config.settings
from config.settings import env_bool
from friends.models import FriendInvite, Friendship

from .helpers import FRIENDS, FreshLimitsMixin, Player, ask, befriend

GHOST = "00000000-0000-4000-8000-000000000000"
OFF = override_settings(FRIEND_STREAK=False)
# Cada ruta con el método que acepta: las mismas que friends/urls.py.
ROUTES = [
    ("get", ""),
    ("post", "invite/"),
    ("delete", "invite/"),
    ("post", "redeem/"),
    ("post", "opt-out/"),
    ("delete", "opt-out/"),
    ("post", f"{GHOST}/accept/"),
    ("post", f"{GHOST}/block/"),
    ("delete", f"{GHOST}/"),
    ("delete", f"blocks/{GHOST}/"),
]


class FriendStreakSwitchTests(FreshLimitsMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.ana, self.beto = Player("ana"), Player("beto")

    def call(self, player, method, path):
        if method == "get":
            return player.get(FRIENDS + path)
        if method == "delete":
            return player.delete(path)
        return player.post(path, {"code": "ABCDE12345"})

    def test_it_is_on_unless_the_server_turns_it_off(self):
        self.assertIs(settings.FRIEND_STREAK, True)
        for value, expected in [(None, True), ("", True), ("1", True), ("0", False), ("no", False), ("false", False)]:
            with mock.patch.dict(os.environ), self.subTest(value=value):
                os.environ.pop("DJANGO_FRIEND_STREAK", None)
                if value is not None:
                    os.environ["DJANGO_FRIEND_STREAK"] = value
                self.assertIs(env_bool("DJANGO_FRIEND_STREAK", True), expected)

    def test_the_settings_read_that_variable(self):
        """Con el nombre mal escrito en settings.py, la variable no apagaría nada."""
        try:
            with mock.patch.dict(os.environ, {"DJANGO_FRIEND_STREAK": "0"}):
                self.assertIs(importlib.reload(config.settings).FRIEND_STREAK, False)
        finally:
            importlib.reload(config.settings)
        self.assertIs(config.settings.FRIEND_STREAK, True)

    def test_docker_compose_lets_the_setting_reach_the_backend(self):
        """Lo que está en .env solo llega al contenedor si compose.yaml lo nombra."""
        compose = (Path(settings.BASE_DIR).parent / "compose.yaml").read_text(encoding="utf-8")
        self.assertIn("DJANGO_FRIEND_STREAK: ${DJANGO_FRIEND_STREAK:-1}", compose)

    @OFF
    def test_every_route_answers_that_this_server_does_not_have_it(self):
        for method, path in ROUTES:
            with self.subTest(method=method, path=path):
                response = self.call(self.ana, method, path)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json(), {"error": "Este servidor no tiene la racha con amigos."})

    @OFF
    def test_without_a_session_it_says_the_same_and_not_to_log_in(self):
        """La app lo pregunta también para quien abre un enlace sin haber entrado: tiene que poder decirle que aquí no sirve."""
        response = Client().get(FRIENDS)
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"error": "Este servidor no tiene la racha con amigos."})

    def test_nothing_is_shared_while_it_is_off_and_nothing_is_lost(self):
        befriend(self.ana, self.beto)
        cami = Player("cami")
        code = cami.code()
        with OFF:
            self.assertEqual(self.ana.get(FRIENDS).status_code, 404)
            # Ni un código que ya estaba dado sirve, ni se puede dejar o bloquear: no hay nada que tocar.
            self.assertEqual(self.beto.post("redeem/", {"code": code}).status_code, 404)
            friend = Friendship.objects.get()
            self.assertEqual(self.ana.delete(f"{friend.public_id}/").status_code, 404)
        self.assertEqual(Friendship.objects.count(), 1)
        self.assertTrue(FriendInvite.objects.filter(user=cami.user).exists())
        self.assertEqual([f["username"] for f in self.ana.friends()["friends"]], ["beto"])
        ask(cami, self.beto)
