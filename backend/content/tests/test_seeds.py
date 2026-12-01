"""import_content y export_content: ida y vuelta byte a byte, y la importación como sincronización."""

import io
import json

from django.core.management import CommandError, call_command
from django.test import TestCase

from content.models import Exercise, Level, Track, World

from .helpers import FIXTURES, TempDirMixin, import_fixtures


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


class RoundTripTests(TempDirMixin, TestCase):
    def test_import_then_export_reproduces_the_seeds_byte_for_byte(self):
        import_fixtures()
        out = self.tmp / "exported"
        call_command("export_content", dir=out, stdout=io.StringIO())
        expected = sorted(p.name for p in FIXTURES.glob("*.json"))
        self.assertEqual(sorted(p.name for p in out.glob("*.json")), expected)
        for name in expected:
            with self.subTest(file=name):
                self.assertEqual((out / name).read_bytes(), (FIXTURES / name).read_bytes())

    def test_import_is_idempotent(self):
        import_fixtures()
        ids = sorted(Exercise.objects.values_list("id", flat=True))
        import_fixtures()
        self.assertEqual(sorted(Exercise.objects.values_list("id", flat=True)), ids)

    def test_export_removes_seeds_of_deleted_tracks(self):
        import_fixtures()
        out = self.copy_fixtures("out")
        Track.objects.filter(slug="rust").delete()
        stdout = io.StringIO()
        call_command("export_content", dir=out, stdout=stdout)
        self.assertFalse((out / "rust.json").exists())
        self.assertEqual(read(out / "order.json"), ["vim", "mecanografia"])
        self.assertIn("Borré rust.json", stdout.getvalue())

    def test_export_refuses_a_folder_with_json_but_no_order_file(self):
        # Un --dir equivocado (otra carpeta con sus .json) no se pisa ni se borra, ni a la primera ni a la segunda.
        import_fixtures()
        other = self.tmp / "otra-cosa"
        other.mkdir()
        write(other / "config.json", {"no": "es una semilla"})
        write(other / "vim.json", {"tampoco": True})
        for _ in range(2):
            with self.assertRaisesMessage(CommandError, "no parece una carpeta de semillas"):
                call_command("export_content", dir=other, stdout=io.StringIO())
        self.assertEqual(sorted(p.name for p in other.iterdir()), ["config.json", "vim.json"])
        self.assertEqual(read(other / "vim.json"), {"tampoco": True})

    def test_export_writes_into_a_folder_without_json(self):
        import_fixtures()
        folder = self.tmp / "nueva"
        folder.mkdir()
        (folder / ".gitkeep").write_text("")
        call_command("export_content", dir=folder, stdout=io.StringIO())
        self.assertEqual(read(folder / "order.json"), ["vim", "rust", "mecanografia"])
        self.assertTrue((folder / ".gitkeep").exists())


class SyncTests(TempDirMixin, TestCase):
    def test_import_removes_what_is_gone_and_keeps_moved_levels(self):
        import_fixtures()
        moved_pk = Level.objects.get(slug="al-final").pk

        seeds = self.copy_fixtures()
        (seeds / "rust.json").unlink()
        write(seeds / "order.json", ["mecanografia", "vim"])
        vim = read(seeds / "vim.json")
        primeros, insertar = vim["worlds"]
        primeros["levels"].append(insertar["levels"][0])  # «al-final» cambia de mundo
        vim["worlds"] = [primeros]  # y el mundo «insertar» desaparece
        primeros["levels"][0]["exercises"].pop()  # «modos» pierde su último ejercicio
        write(seeds / "vim.json", vim)

        stdout = io.StringIO()
        call_command("import_content", dir=seeds, stdout=stdout)

        self.assertEqual(list(Track.objects.values_list("slug", flat=True)), ["mecanografia", "vim"])
        self.assertFalse(World.objects.filter(slug="insertar").exists())
        self.assertFalse(Level.objects.filter(world__track__slug="rust").exists())
        moved = Level.objects.get(slug="al-final")
        self.assertEqual(moved.pk, moved_pk)
        self.assertEqual(moved.world.slug, "primeros-pasos")
        self.assertEqual(moved.order, 2)
        self.assertEqual(Level.objects.get(slug="modos", world__track__slug="vim").exercises.count(), 3)
        self.assertIn("Borré lo que ya no estaba", stdout.getvalue())

        # Y lo que queda en la base es exactamente lo de las semillas nuevas.
        out = self.tmp / "out"
        call_command("export_content", dir=out, stdout=io.StringIO())
        for name in ("order.json", "vim.json", "mecanografia.json"):
            self.assertEqual((out / name).read_bytes(), (seeds / name).read_bytes())

    def test_invalid_seeds_change_nothing(self):
        import_fixtures()
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["name"] = "Óxido"
        write(seeds / "rust.json", rust)
        vim = read(seeds / "vim.json")
        vim["worlds"][0]["levels"][0]["exercises"][2]["par"] = 6  # «ihola <Esc>» son 7 teclas
        write(seeds / "vim.json", vim)

        with self.assertRaises(CommandError) as ctx:
            call_command("import_content", dir=seeds, stdout=io.StringIO())
        message = str(ctx.exception)
        self.assertIn("vim.json › mundo «primeros-pasos» › nivel «modos» › ejercicio 3 › data", message)
        self.assertIn("La solución usa 7 teclas y el par es 6.", message)
        self.assertEqual(Track.objects.get(slug="rust").name, "Rust")

    def test_shape_errors_are_reported_before_touching_the_database(self):
        seeds = self.copy_fixtures()
        vim = read(seeds / "vim.json")
        vim["worlds"][1]["levels"][0]["id"] = "modos"  # repetido en la pista, aunque en otro mundo
        vim["worlds"][0]["levels"][0]["extra"] = 1
        write(seeds / "vim.json", vim)
        write(seeds / "viejo.json", {"id": "viejo"})
        write(seeds / "order.json", ["vim", "rust", "mecanografia", "go"])

        with self.assertRaises(CommandError) as ctx:
            call_command("import_content", dir=seeds, stdout=io.StringIO())
        message = str(ctx.exception)
        self.assertIn("nivel «modos»: id de nivel repetido en la pista", message)
        self.assertIn("campo desconocido «extra»", message)
        self.assertIn("viejo.json: la pista no está en order.json", message)
        self.assertIn("falta el archivo go.json", message)
        self.assertFalse(Track.objects.exists())

    def test_bad_feedback_is_reported_with_its_place(self):
        seeds = self.copy_fixtures()
        vim = read(seeds / "vim.json")
        choice = vim["worlds"][0]["levels"][0]["exercises"][0]
        choice["feedback"] = {"0": "Es la correcta.", "7": "No existe."}
        write(seeds / "vim.json", vim)
        with self.assertRaises(CommandError) as ctx:
            call_command("import_content", dir=seeds, stdout=io.StringIO())
        message = str(ctx.exception)
        where = "vim.json › mundo «primeros-pasos» › nivel «modos» › ejercicio 1 › data"
        self.assertIn(f"{where}: «feedback»: la opción 0 es la respuesta correcta", message)
        self.assertIn(f"{where}: «feedback»: la opción 7 no existe (van de 0 a 2).", message)
        self.assertFalse(Track.objects.exists())

    def test_track_id_must_match_file_name(self):
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["id"] = "oxido"
        write(seeds / "rust.json", rust)
        with self.assertRaisesMessage(CommandError, "tendría que ser «rust»"):
            call_command("import_content", dir=seeds, stdout=io.StringIO())

    def test_area_must_be_a_section_of_the_home(self):
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["area"] = "cocina"
        write(seeds / "rust.json", rust)
        with self.assertRaisesMessage(CommandError, "rust.json › area"):
            call_command("import_content", dir=seeds, stdout=io.StringIO())
        self.assertFalse(Track.objects.exists())

    def test_a_seed_without_area_is_reported(self):
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        del rust["area"]
        write(seeds / "rust.json", rust)
        with self.assertRaisesMessage(CommandError, "rust.json: falta «area»"):
            call_command("import_content", dir=seeds, stdout=io.StringIO())

    def test_missing_order_file(self):
        with self.assertRaisesMessage(CommandError, "No encuentro"):
            call_command("import_content", dir=self.tmp, stdout=io.StringIO())


class IfEmptyTests(TempDirMixin, TestCase):
    def test_skips_when_there_is_content(self):
        import_fixtures()
        seeds = self.copy_fixtures()
        (seeds / "rust.json").unlink()
        write(seeds / "order.json", ["vim", "mecanografia"])
        stdout = io.StringIO()
        call_command("import_content", dir=seeds, if_empty=True, stdout=stdout)
        self.assertTrue(Track.objects.filter(slug="rust").exists())
        self.assertIn("no importo nada", stdout.getvalue())

    def test_imports_into_an_empty_database(self):
        call_command("import_content", dir=FIXTURES, if_empty=True, stdout=io.StringIO())
        self.assertEqual(Track.objects.count(), 3)

    def test_no_seeds_is_not_an_error_at_start_up(self):
        stderr = io.StringIO()
        call_command("import_content", dir=self.tmp, if_empty=True, stdout=io.StringIO(), stderr=stderr)
        self.assertIn("No hay semillas", stderr.getvalue())
        self.assertFalse(Track.objects.exists())


class RealSeedsTests(TempDirMixin, TestCase):
    """Las semillas del repo (content/seeds) son el contenido de la app: tienen que importarse sin errores y volver
    idénticas al exportarlas. Si alguien edita una a mano con otro formato, o el admin deja algo que no pasa la
    validación, la puerta lo dice aquí."""

    def test_the_repo_seeds_import_and_export_identical(self):
        from content.sync import default_dir

        seeds = default_dir()
        files = sorted(p.name for p in seeds.glob("*.json"))
        if not files:
            self.skipTest("Sin semillas en content/seeds.")
        call_command("import_content", dir=seeds, stdout=io.StringIO())
        out = self.tmp / "exported"
        call_command("export_content", dir=out, stdout=io.StringIO())
        self.assertEqual(sorted(p.name for p in out.glob("*.json")), files)
        for name in files:
            with self.subTest(file=name):
                self.assertEqual((out / name).read_bytes(), (seeds / name).read_bytes())


class ImportQueriesTests(TestCase):
    """Con la base lejos lo que cuesta son los viajes: en el mini PC de PantherIA, con Supabase en São Paulo, importar
    las semillas fila por fila (~8500 consultas: cada `full_clean` revisaba con otra consulta que el padre existiera)
    tardó ~12 min. Por lotes, el contenido entero se importa con unas pocas consultas por pista, y reimportarlo (todo
    existe: se actualiza) también."""

    MAX_POR_PISTA = 20

    def test_the_repo_seeds_import_in_a_few_queries_per_track(self):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext

        from content.sync import default_dir, import_seeds

        seeds = default_dir()
        if not list(seeds.glob("*.json")):
            self.skipTest("Sin semillas en content/seeds.")
        with CaptureQueriesContext(connection) as primera:
            import_seeds(seeds)
        pistas, ejercicios = Track.objects.count(), Exercise.objects.count()
        self.assertGreater(ejercicios, 1000)
        with CaptureQueriesContext(connection) as segunda:
            import_seeds(seeds)
        self.assertEqual((Track.objects.count(), Exercise.objects.count()), (pistas, ejercicios))
        for nombre, ctx in (("la primera", primera), ("la segunda", segunda)):
            with self.subTest(importacion=nombre):
                self.assertLessEqual(len(ctx), self.MAX_POR_PISTA * pistas,
                                     f"{nombre} importación hizo {len(ctx)} consultas para {pistas} pistas")
