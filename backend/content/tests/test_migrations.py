"""Las migraciones de datos del contenido, sobre una base que ya tenía pistas."""

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase


class TrackAreaMigrationTests(TransactionTestCase):
    """0005 suma el área. Una base con contenido no relee las semillas al arrancar, así que la migración tiene que
    dejar a Vim, Mecanografía e IA entre las herramientas, y al resto donde estaba: entre los lenguajes."""

    before = [("content", "0004_exercise_trap")]
    after = [("content", "0005_track_area")]

    def tearDown(self):
        MigrationExecutor(connection).migrate(MigrationExecutor(connection).loader.graph.leaf_nodes())

    def test_existing_tools_go_to_their_section(self):
        executor = MigrationExecutor(connection)
        executor.migrate(self.before)
        old = executor.loader.project_state(self.before).apps.get_model("content", "Track")
        for order, slug in enumerate(["vim", "rust", "mecanografia", "ia"]):
            fields = {"name": slug, "glyph": "X", "color": "#000000", "tagline": "t", "syntax": "plain"}
            old.objects.create(slug=slug, order=order, **fields)

        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(self.after)
        new = executor.loader.project_state(self.after).apps.get_model("content", "Track")
        areas = dict(new.objects.values_list("slug", "area"))
        self.assertEqual(areas, {"vim": "tools", "rust": "languages", "mecanografia": "tools", "ia": "tools"})
