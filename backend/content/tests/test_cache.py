"""La caché de la API del contenido: cuánto cuesta servir desde ella, y que nunca sirve algo que ya cambió (en el
admin, al importar o en otro proceso)."""

import json

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from content import version
from content.models import ContentVersion, Exercise, Level, Track
from content.sync import SeedError, import_seeds

from .helpers import TempDirMixin, import_fixtures

URLS = ("/api/tracks/", "/api/tracks/?summary=1", "/api/tracks/vim/")


class ContentCacheTests(TempDirMixin, TestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
        import_fixtures()

    def get(self, url, etag=None):
        headers = {"If-None-Match": etag} if etag else {}
        return self.client.get(url, headers=headers)

    def test_from_the_cache_each_response_costs_one_query(self):
        # Sin la caché: 4 consultas (3 el resumen) y armar el JSON entero, también para responder un 304.
        for url in URLS:
            with self.subTest(url=url):
                first = self.get(url)
                with self.assertNumQueries(1):  # solo la versión del contenido
                    again = self.get(url)
                self.assertEqual(again.content, first.content)
                self.assertEqual(again["ETag"], first["ETag"])
                with self.assertNumQueries(1):
                    self.assertEqual(self.get(url, etag=first["ETag"]).status_code, 304)

    def test_an_edit_in_the_admin_is_served_at_once(self):
        before = {url: self.get(url) for url in URLS}
        self.client.force_login(get_user_model().objects.create_superuser("admin", password="x"))
        exercise = Exercise.objects.filter(level__slug="modos", level__world__track__slug="vim").first()
        response = self.client.post(
            f"/admin/content/exercise/{exercise.pk}/change/",
            {
                "level": exercise.level_id,
                "order": exercise.order,
                "kind": exercise.kind,
                "prompt": "Consigna editada en el admin.",
                "explain": exercise.explain,
                "hint": exercise.hint,
                "data": json.dumps(exercise.data),
            },
        )
        self.assertEqual(response.status_code, 302)
        for url in ("/api/tracks/", "/api/tracks/vim/"):
            with self.subTest(url=url):
                changed = self.get(url, etag=before[url]["ETag"])
                self.assertEqual(changed.status_code, 200)
                self.assertIn("Consigna editada en el admin.", changed.content.decode())
        # El resumen no muestra consignas: su cuerpo no cambió, y su ETag tampoco.
        self.assertEqual(self.get("/api/tracks/?summary=1", etag=before[URLS[1]]["ETag"]).status_code, 304)

    def test_a_delete_in_the_admin_is_served_at_once(self):
        summary = self.get("/api/tracks/?summary=1")
        self.client.force_login(get_user_model().objects.create_superuser("admin", password="x"))
        level = Level.objects.get(slug="al-final")
        response = self.client.post(f"/admin/content/level/{level.pk}/delete/", {"post": "yes"})
        self.assertEqual(response.status_code, 302)
        # Borrar el nivel borra en cascada sus ejercicios: la versión cambia igual.
        changed = self.get("/api/tracks/?summary=1", etag=summary["ETag"])
        self.assertEqual(changed.status_code, 200)
        self.assertNotIn('"al-final"', changed.content.decode())

    def test_an_import_is_served_at_once(self):
        before = {url: self.get(url) for url in URLS}
        seeds = self.copy_fixtures()
        vim = json.loads((seeds / "vim.json").read_text(encoding="utf-8"))
        vim["name"] = "Vim, importado de nuevo"
        (seeds / "vim.json").write_text(json.dumps(vim, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        import_fixtures(seeds)
        for url in URLS:
            with self.subTest(url=url):
                changed = self.get(url, etag=before[url]["ETag"])
                self.assertEqual(changed.status_code, 200)
                self.assertIn("Vim, importado de nuevo", changed.content.decode())

    def test_a_change_made_by_another_process_is_served_at_once(self):
        # Otro worker de gunicorn (el que atendió el admin) o `import_content` cambian la base, no la caché de este
        # proceso: lo que este ve es la versión nueva en la base. Aquí, el cambio entra sin pasar por este proceso.
        before = self.get("/api/tracks/vim/")
        Track.objects.filter(slug="vim").update(name="Vim desde otro proceso")
        ContentVersion.objects.update(version="cambiada-en-otro-proceso")
        changed = self.get("/api/tracks/vim/", etag=before["ETag"])
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(changed.json()["track"]["name"], "Vim desde otro proceso")

    def test_an_import_changes_the_version_once_not_once_per_row(self):
        self.assertTrue(version.current())
        with CaptureQueriesContext(connection) as queries:
            import_fixtures()
        touching = [q["sql"] for q in queries if "content_contentversion" in q["sql"]]
        self.assertEqual(len(touching), 1, touching)

    def test_a_failed_import_keeps_the_version_and_the_cache(self):
        before = version.current()
        cached = self.get("/api/tracks/vim/")
        seeds = self.copy_fixtures()
        vim = json.loads((seeds / "vim.json").read_text(encoding="utf-8"))
        vim["color"] = "verde"
        (seeds / "vim.json").write_text(json.dumps(vim), encoding="utf-8")
        with self.assertRaises(SeedError):
            import_seeds(seeds)
        self.assertEqual(version.current(), before)
        with self.assertNumQueries(1):
            self.assertEqual(self.get("/api/tracks/vim/", etag=cached["ETag"]).status_code, 304)

    def test_building_a_response_takes_one_query_per_table(self):
        # Sin nada en la caché: la versión y una consulta por tabla, sin importar cuántas pistas, mundos, niveles o
        # ejercicios haya (los trae prefetch_related, no un bucle).
        for url, expected in (("/api/tracks/", 5), ("/api/tracks/?summary=1", 4), ("/api/tracks/vim/", 5)):
            with self.subTest(url=url):
                cache.clear()
                with self.assertNumQueries(expected):
                    self.assertEqual(self.get(url).status_code, 200)
