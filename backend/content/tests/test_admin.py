"""El admin del contenido: las páginas abren, valida como el importador y los ids de nivel no se repiten en la pista."""

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from content.models import ContentImport, Exercise, Level, Track, World

from .helpers import import_fixtures, make_level


class AdminPagesTests(TestCase):
    def setUp(self):
        import_fixtures()
        admin = get_user_model().objects.create_superuser("admin", password="x")
        self.client.force_login(admin)

    def test_pages_open(self):
        level = Level.objects.get(slug="modos", world__track__slug="vim")
        pages = [
            "/admin/",
            "/admin/content/track/",
            f"/admin/content/track/{Track.objects.get(slug='vim').pk}/change/",
            "/admin/content/world/",
            f"/admin/content/world/{level.world.pk}/change/",
            "/admin/content/level/",
            f"/admin/content/level/{level.pk}/change/",
            "/admin/content/level/add/",
            "/admin/content/exercise/",
            f"/admin/content/exercise/{level.exercises.first().pk}/change/",
            "/admin/content/contentimport/",
            f"/admin/content/contentimport/{ContentImport.objects.first().pk}/change/",
            "/admin/progress/progress/",
            "/admin/progress/xpevent/",
        ]
        for url in pages:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_exercise_data_is_shown_indented_in_api_order(self):
        exercise = Exercise.objects.get(kind="choice", data__answer=0, level__slug="modos")
        exercise.data = {"answer": 0, "options": ["a", "b"]}
        exercise.save()
        page = self.client.get(f"/admin/content/exercise/{exercise.pk}/change/").content.decode()
        self.assertIn("{\n  &quot;options&quot;: [\n    &quot;a&quot;,", page)

    def test_saving_an_invalid_vim_challenge_shows_the_error(self):
        level = Level.objects.get(slug="modos", world__track__slug="vim")
        response = self.client.post(
            "/admin/content/exercise/add/",
            {
                "level": level.pk,
                "order": 9,
                "kind": "vim",
                "prompt": "Cambia la palabra.",
                "explain": "ciw cambia la palabra entera.",
                "hint": "",
                "data": '{"start": "hola", "target": "chao", "par": 3, "solution": "ciwchao<Esc>"}',
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "La solución usa 8 teclas y el par es 3.")
        self.assertFalse(level.exercises.filter(order=9).exists())

    def test_level_inline_rejects_repeated_ids_in_one_save(self):
        world = World.objects.get(slug="insertar")
        lesson = "Una lección suficientemente larga para pasar la revisión."
        data = {
            "track": world.track.pk,
            "order": world.order,
            "slug": world.slug,
            "title": world.title,
            "description": world.description,
            "levels-TOTAL_FORMS": "3",
            "levels-INITIAL_FORMS": "1",
            "levels-MIN_NUM_FORMS": "0",
            "levels-MAX_NUM_FORMS": "1000",
        }
        existing = world.levels.get()
        data.update({"levels-0-id": existing.pk, "levels-0-world": world.pk, "levels-0-order": 0})
        data.update({"levels-0-slug": existing.slug, "levels-0-title": existing.title, "levels-0-lesson": existing.lesson})
        for i in (1, 2):
            data.update({f"levels-{i}-world": world.pk, f"levels-{i}-order": i, f"levels-{i}-slug": "nuevo"})
            data.update({f"levels-{i}-title": "Nuevo", f"levels-{i}-lesson": lesson})
        response = self.client.post(f"/admin/content/world/{world.pk}/change/", data)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "El id de nivel «nuevo» está repetido")
        self.assertFalse(Level.objects.filter(slug="nuevo").exists())

        # Y uno que ya existe en otro mundo de la pista también se rechaza.
        data["levels-TOTAL_FORMS"] = "2"
        data["levels-1-slug"] = "modos"
        response = self.client.post(f"/admin/content/world/{world.pk}/change/", data)
        self.assertContains(response, "Ya hay un nivel «modos» en esta pista")


class LevelUniquenessTests(TestCase):
    def test_level_ids_are_unique_within_a_track_not_across_tracks(self):
        make_level("vim", "uno", "repetido")
        other_world = World.objects.create(track=Track.objects.get(slug="vim"), slug="dos", title="Dos", description="D")
        clash = Level(world=other_world, slug="repetido", title="Otro", lesson="Una lección " * 5)
        with self.assertRaises(ValidationError) as ctx:
            clash.full_clean()
        self.assertIn("Ya hay un nivel «repetido» en esta pista", ctx.exception.message_dict["slug"][0])

        make_level("rust", "uno", "repetido")  # otra pista: vale

    def test_short_lesson(self):
        level = make_level()
        level.lesson = "corta"
        with self.assertRaisesMessage(ValidationError, "La lección es demasiado corta"):
            level.full_clean()


class AdminQueryCountTests(TestCase):
    """Las páginas de una pista o un mundo no hacen una consulta más por cada mundo o nivel de sus tablas."""

    def setUp(self):
        self.client.force_login(get_user_model().objects.create_superuser("admin", password="x"))
        self.level = make_level()
        self.world = self.level.world

    def queries(self, url) -> int:
        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(self.client.get(url).status_code, 200)
        return len(queries)

    def test_the_page_of_a_track_does_not_grow_with_its_worlds(self):
        url = f"/admin/content/track/{self.world.track_id}/change/"
        before = self.queries(url)
        for i in range(3):
            World.objects.create(track=self.world.track, slug=f"otro-{i}", title="Otro", description="D", order=i + 1)
        self.assertEqual(self.queries(url), before)

    def test_the_page_of_a_world_does_not_grow_with_its_levels(self):
        url = f"/admin/content/world/{self.world.pk}/change/"
        before = self.queries(url)
        for i in range(3):
            make_level(level_slug=f"otro-{i}")
        self.assertEqual(self.queries(url), before)
