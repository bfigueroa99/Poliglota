import copy
import json

from django.test import Client


def sample_progress(xp=120, **changes) -> dict:
    """Un progreso válido, como lo arma `applyOutcome` en el navegador."""
    progress = {
        "version": 1,
        "xp": xp,
        "levels": {
            "vim/modos": {"stars": 3, "completions": 2, "firstAt": "2026-11-28T14:00:00.000Z", "lastAt": "2026-11-29T10:00:00.000Z"},
            "rust/hola-mundo": {"stars": 1, "completions": 1, "firstAt": "2026-11-29T11:00:00.000Z", "lastAt": "2026-11-29T11:00:00.000Z"},
        },
        "streak": {"count": 2, "best": 5, "lastDay": "2026-11-29"},
        "daily": {"day": "2026-11-29", "xp": 40},
        "dailyGoal": 50,
        "achievements": {"primer-paso": "2026-11-28T14:00:00.000Z"},
        "stats": {"perfectLevels": 1, "underPar": 0, "correct": 12, "bosses": 0},
        "lastTrack": "rust",
    }
    progress.update(copy.deepcopy(changes))
    return progress


class ApiClient:
    """Cliente con CSRF exigido que manda el token de la cookie, como la app web."""

    def __init__(self, user=None):
        self.client = Client(enforce_csrf_checks=True)
        if user is not None:
            self.client.force_login(user)
        self.client.get("/api/csrf/")

    def get(self, url, **kwargs):
        return self.client.get(url, **kwargs)

    def put(self, url, body, raw=None, csrf=True):
        headers = {"X-CSRFToken": self.client.cookies["csrftoken"].value} if csrf else {}
        content = raw if raw is not None else json.dumps(body)
        return self.client.put(url, content, content_type="application/json", headers=headers)
