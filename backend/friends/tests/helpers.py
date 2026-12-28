import json
from datetime import date, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone

from progress.models import Progress
from progress.tests.helpers import ApiClient, sample_progress

User = get_user_model()
FRIENDS = "/api/friends/"


class Player(ApiClient):
    """Un jugador con su sesión, que habla con la API como la app (con CSRF)."""

    def __init__(self, username):
        self.user = User.objects.create_user(username, password="x")
        super().__init__(self.user)

    def _send(self, method, path, body=None):
        headers = {"X-CSRFToken": self.client.cookies["csrftoken"].value}
        return getattr(self.client, method)(FRIENDS + path, json.dumps(body), content_type="application/json", headers=headers)

    def post(self, path, body=None):
        return self._send("post", path, body)

    def delete(self, path):
        return self._send("delete", path)

    def friends(self) -> dict:
        response = self.get(FRIENDS)
        assert response.status_code == 200, response.content
        return response.json()

    def code(self) -> str:
        response = self.post("invite/")
        assert response.status_code == 201, response.content
        return response.json()["invite"]["code"]

    def streak(self, count, days_ago=0, **changes) -> None:
        """Deja guardada una racha de `count` días que terminó hace `days_ago`."""
        last = timezone.localdate() - timedelta(days=days_ago)
        data = sample_progress(streak={"count": count, "best": count, "lastDay": last.isoformat()}, **changes)
        Progress.objects.update_or_create(user=self.user, defaults={"data": data, "xp": data["xp"]})


def ask(host: Player, guest: Player) -> None:
    """`guest` usa un código de `host`: queda la solicitud, sin aceptar."""
    response = guest.post("redeem/", {"code": host.code()})
    assert response.status_code == 200, response.content


def befriend(host: Player, guest: Player) -> None:
    """Los dos aceptan: `guest` usa el código de `host` y `host` acepta su solicitud."""
    ask(host, guest)
    request = next(r for r in host.friends()["requests"] if r["username"] == guest.user.username)
    response = host.post(f"{request['id']}/accept/")
    assert response.status_code == 200, response.content


def later(days: int):
    """Como si hubieran pasado `days` días."""
    return mock.patch("django.utils.timezone.now", return_value=timezone.now() + timedelta(days=days))


def day(text: str) -> date:
    return date.fromisoformat(text)


class FreshLimitsMixin:
    """Los contadores de intentos viven en la caché: cada prueba empieza de cero."""

    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
