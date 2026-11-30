"""GET /api/tracks/ (todas, completas o en resumen) y /api/tracks/<id>/: la forma exacta de `Track`, en orden, y la
ETag."""

import json

from django.core.cache import cache
from django.test import TestCase

from content.models import Exercise, Track

from .helpers import FIXTURES, import_fixtures, make_level


def edit_track(slug: str, **fields) -> None:
    """Cambia una pista como el admin o la importación: con save(), que cambia la versión del contenido.

    `QuerySet.update()` no pasaría por save(): la API seguiría sirviendo lo guardado en la caché (content/version.py).
    """
    track = Track.objects.get(slug=slug)
    for name, value in fields.items():
        setattr(track, name, value)
    track.save()


class FreshCacheMixin:
    """Las respuestas del contenido se guardan en la caché del proceso, que sobrevive entre tests."""

    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)


class TracksApiTests(FreshCacheMixin, TestCase):
    url = "/api/tracks/"

    def test_empty(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"tracks": []})

    def test_shape_and_key_order_match_the_seeds(self):
        import_fixtures()
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        order = json.loads((FIXTURES / "order.json").read_text(encoding="utf-8"))
        expected = [json.loads((FIXTURES / f"{track_id}.json").read_text(encoding="utf-8")) for track_id in order]
        tracks = response.json()["tracks"]
        self.assertEqual(tracks, expected)
        # json.dumps conserva el orden de las claves: así se compara también el orden, no solo el contenido.
        self.assertEqual(json.dumps(tracks), json.dumps(expected))

    def test_optional_fields_are_omitted_when_empty(self):
        level = make_level()
        level.boss = False
        level.save()
        Exercise.objects.create(
            level=level, kind="input", prompt="P", explain="E", hint="",
            data={"caseSensitive": False, "placeholder": "", "code": "", "answers": ["a"]},
        )  # fmt: skip
        Exercise.objects.create(
            level=level, order=1, kind="vim", prompt="P", explain="E", hint="Mira la w",
            data={"solution": "w", "par": 1, "targetCursor": [0, 2], "start": "a b"},
        )  # fmt: skip
        level_json = self.client.get(self.url).json()["tracks"][0]["worlds"][0]["levels"][0]
        self.assertEqual(list(level_json), ["id", "title", "lesson", "exercises"])
        first, second = level_json["exercises"]
        self.assertEqual(first, {"kind": "input", "prompt": "P", "explain": "E", "answers": ["a"]})
        self.assertEqual(
            list(second), ["kind", "prompt", "explain", "hint", "start", "targetCursor", "par", "solution"]
        )

    def test_etag_and_not_modified(self):
        import_fixtures()
        first = self.client.get(self.url)
        etag = first["ETag"]
        self.assertTrue(etag.startswith('"') and etag.endswith('"'))
        self.assertEqual(first["Cache-Control"], "no-cache")

        cached = self.client.get(self.url, headers={"If-None-Match": etag})
        self.assertEqual(cached.status_code, 304)
        self.assertEqual(cached.content, b"")
        self.assertEqual(cached["ETag"], etag)

        edit_track("rust", name="Rust 2024")
        changed = self.client.get(self.url, headers={"If-None-Match": etag})
        self.assertEqual(changed.status_code, 200)
        self.assertNotEqual(changed["ETag"], etag)

    def test_only_get(self):
        response = self.client.post(self.url)
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "GET")
        self.assertIn("error", response.json())


def fixture_tracks() -> list[dict]:
    order = json.loads((FIXTURES / "order.json").read_text(encoding="utf-8"))
    return [json.loads((FIXTURES / f"{track_id}.json").read_text(encoding="utf-8")) for track_id in order]


def summarize(track: dict) -> dict:
    """Lo que tiene que dar el resumen, armado a mano desde la semilla."""
    out = {key: value for key, value in track.items() if key != "worlds"}
    out["worlds"] = []
    for world in track["worlds"]:
        levels = []
        for level in world["levels"]:
            item = {"id": level["id"], "title": level["title"]}
            if level.get("boss"):
                item["boss"] = True
            item["exerciseCount"] = len(level["exercises"])
            levels.append(item)
        out["worlds"].append({**{k: v for k, v in world.items() if k != "levels"}, "levels": levels})
    return out


class TrackSummaryApiTests(FreshCacheMixin, TestCase):
    url = "/api/tracks/?summary=1"

    def test_shape_and_order(self):
        import_fixtures()
        # La versión del contenido, y después pistas, mundos y niveles con su cuenta de ejercicios.
        with self.assertNumQueries(4):
            response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        tracks = response.json()["tracks"]
        expected = [summarize(track) for track in fixture_tracks()]
        self.assertEqual(json.dumps(tracks), json.dumps(expected))
        self.assertTrue(any(level.get("boss") for track in tracks for w in track["worlds"] for level in w["levels"]))
        self.assertNotIn(b'"lesson"', response.content)
        self.assertNotIn(b'"exercises"', response.content)

    def test_levels_keep_their_order_even_if_created_in_another(self):
        # Con el Count del resumen, Django ignora el orden de Meta: el orden tiene que pedirse explícito. Los
        # niveles se crean al revés de su campo `order`, para que el orden de inserción no lo tape.
        for position, slug in reversed(list(enumerate(["primero", "segundo", "tercero"]))):
            level = make_level(level_slug=slug)
            level.order = position
            level.save()
        levels = self.client.get(self.url).json()["tracks"][0]["worlds"][0]["levels"]
        self.assertEqual([level["id"] for level in levels], ["primero", "segundo", "tercero"])

    def test_own_etag_and_not_modified(self):
        import_fixtures()
        full = self.client.get("/api/tracks/")
        first = self.client.get(self.url)
        etag = first["ETag"]
        self.assertNotEqual(etag, full["ETag"])
        self.assertEqual(first["Cache-Control"], "no-cache")
        cached = self.client.get(self.url, headers={"If-None-Match": etag})
        self.assertEqual(cached.status_code, 304)
        self.assertEqual(cached.content, b"")
        Exercise.objects.filter(level__slug="modos").first().delete()
        self.assertEqual(self.client.get(self.url, headers={"If-None-Match": etag}).status_code, 200)

    def test_other_values_give_the_full_list(self):
        import_fixtures()
        full = self.client.get("/api/tracks/").content
        for value in ("0", "true", ""):
            with self.subTest(value=value):
                self.assertEqual(self.client.get("/api/tracks/", {"summary": value}).content, full)


class TrackDetailApiTests(FreshCacheMixin, TestCase):
    def test_one_track_exactly_as_in_the_list(self):
        import_fixtures()
        listed = {track["id"]: track for track in self.client.get("/api/tracks/").json()["tracks"]}
        for track in fixture_tracks():
            with self.subTest(track=track["id"]):
                response = self.client.get(f"/api/tracks/{track['id']}/")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response["Content-Type"], "application/json")
                body = response.json()
                self.assertEqual(json.dumps(body), json.dumps({"track": track}))
                self.assertEqual(body["track"], listed[track["id"]])

    def test_etag_and_not_modified(self):
        import_fixtures()
        url = "/api/tracks/vim/"
        etag = self.client.get(url)["ETag"]
        self.assertNotEqual(etag, self.client.get("/api/tracks/rust/")["ETag"])
        cached = self.client.get(url, headers={"If-None-Match": etag})
        self.assertEqual(cached.status_code, 304)
        self.assertEqual(cached.content, b"")
        # Cambiar otra pista no cambia la ETag de esta; cambiar esta, sí.
        edit_track("rust", name="Rust 2024")
        self.assertEqual(self.client.get(url, headers={"If-None-Match": etag}).status_code, 304)
        edit_track("vim", tagline="Otro lema")
        self.assertEqual(self.client.get(url, headers={"If-None-Match": etag}).status_code, 200)

    def test_unknown_track_is_404_in_json(self):
        import_fixtures()
        for track_id in ("go", "Vim", "vim!", "%C3%B1"):
            with self.subTest(track_id=track_id):
                response = self.client.get(f"/api/tracks/{track_id}/")
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json(), {"error": "No existe esa pista."})

    def test_only_get(self):
        response = self.client.post("/api/tracks/vim/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "GET")


class FeedbackApiTests(FreshCacheMixin, TestCase):
    def test_feedback_is_published_after_the_answer_and_omitted_when_empty(self):
        level = make_level()
        Exercise.objects.create(
            level=level, kind="choice", prompt="P", explain="E",
            data={"feedback": {"10": "diez", "2": "dos"}, "answer": 0, "options": [str(n) for n in range(11)]},
        )  # fmt: skip
        Exercise.objects.create(level=level, order=1, kind="bug", prompt="P", explain="E", data={"code": ["a", "b"], "answer": 1, "lineFeedback": {}})
        first, second = self.client.get("/api/tracks/").json()["tracks"][0]["worlds"][0]["levels"][0]["exercises"]
        self.assertEqual(list(first), ["kind", "prompt", "explain", "options", "answer", "feedback"])
        self.assertEqual(list(first["feedback"]), ["2", "10"])
        self.assertEqual(list(second), ["kind", "prompt", "explain", "code", "answer"])
