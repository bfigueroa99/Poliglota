"""`import_content --if-changed`: lo que corre el contenedor al arrancar.

Con un `git pull` y un `docker compose up -d --build`, el contenido nuevo tiene que llegar solo: el arranque importa
las semillas cuando cambiaron desde la última importación. Si no cambiaron, no toca nada (lo editado en el admin
sobrevive a los reinicios). Y si al importar pisa algo que no estaba en las semillas, lo deja guardado.
"""

import io

from django.core.management import call_command
from django.test import TestCase

from content.models import ContentImport, Level, Track
from content.sync import KEEP_IMPORTS, content_fingerprint, seeds_fingerprint

from .helpers import FIXTURES, TempDirMixin, import_fixtures
from .test_seeds import read, write


def start(directory) -> str:
    """El arranque del contenedor: lo que escribe import_content --if-changed."""
    out, err = io.StringIO(), io.StringIO()
    call_command("import_content", dir=directory, if_changed=True, stdout=out, stderr=err)
    return out.getvalue() + err.getvalue()


class AutoImportTests(TempDirMixin, TestCase):
    def test_an_empty_database_gets_the_seeds(self):
        message = start(FIXTURES)
        self.assertIn("Importé 3 pistas", message)
        self.assertEqual(Track.objects.count(), 3)
        self.assertEqual(ContentImport.objects.get().seeds_hash, seeds_fingerprint(FIXTURES))

    def test_the_same_seeds_change_nothing_and_admin_edits_survive_a_restart(self):
        start(FIXTURES)
        Track.objects.filter(slug="rust").update(tagline="Editado en el admin")
        message = start(FIXTURES)
        self.assertIn("no cambiaron", message)
        self.assertEqual(Track.objects.get(slug="rust").tagline, "Editado en el admin")
        self.assertEqual(ContentImport.objects.count(), 1)

    def test_new_seeds_arrive_on_the_next_start(self):
        start(FIXTURES)
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["tagline"] = "Un lema nuevo, del repo"
        write(seeds / "rust.json", rust)
        message = start(seeds)
        self.assertIn("Importé 3 pistas", message)
        self.assertEqual(Track.objects.get(slug="rust").tagline, "Un lema nuevo, del repo")
        latest = ContentImport.objects.first()
        self.assertEqual(latest.seeds_hash, seeds_fingerprint(seeds))
        # La base era igual a las semillas de la importación anterior (que están en git): no hay nada que guardar.
        self.assertEqual(latest.previous, "")
        self.assertNotIn("respaldo", message)

    def test_what_the_new_seeds_replace_from_the_admin_is_kept_and_can_be_exported(self):
        start(FIXTURES)
        level = Level.objects.get(slug="modos", world__track__slug="vim")
        level.title = "Editado en el admin"
        level.save()
        edited = self.tmp / "editado"
        call_command("export_content", dir=edited, stdout=io.StringIO())

        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["tagline"] = "Un lema nuevo, del repo"
        write(seeds / "rust.json", rust)
        message = start(seeds)

        latest = ContentImport.objects.first()
        self.assertNotEqual(latest.previous, "")
        self.assertIn(f"--from-import {latest.pk}", message)
        original = read(FIXTURES / "vim.json")["worlds"][0]["levels"][0]["title"]
        self.assertEqual(Level.objects.get(slug="modos", world__track__slug="vim").title, original)

        # Lo guardado vuelve a ser semillas idénticas, byte a byte, a lo que había en la base.
        recovered = self.tmp / "recuperado"
        call_command("export_content", dir=recovered, from_import=latest.pk, stdout=io.StringIO())
        names = sorted(p.name for p in edited.glob("*.json"))
        self.assertEqual(sorted(p.name for p in recovered.glob("*.json")), names)
        for name in names:
            with self.subTest(file=name):
                self.assertEqual((recovered / name).read_bytes(), (edited / name).read_bytes())

    def test_a_database_imported_before_this_version_is_not_imported_again_if_it_is_already_equal(self):
        # Una base cargada a mano con estas mismas semillas, antes de que existiera el registro de importaciones.
        import_fixtures()
        ContentImport.objects.all().delete()
        self.assertEqual(content_fingerprint(), seeds_fingerprint(FIXTURES))
        message = start(FIXTURES)
        self.assertIn("ya estaba al día", message)
        self.assertEqual(ContentImport.objects.get().previous, "")

    def test_a_database_with_unknown_edits_is_kept_before_the_first_automatic_import(self):
        import_fixtures()
        ContentImport.objects.all().delete()
        Track.objects.filter(slug="rust").update(tagline="Sin registro de dónde salió")
        message = start(FIXTURES)
        latest = ContentImport.objects.get()
        self.assertIn("Sin registro de dónde salió", latest.previous)
        self.assertIn(f"--from-import {latest.pk}", message)
        self.assertNotEqual(Track.objects.get(slug="rust").tagline, "Sin registro de dónde salió")

    def test_the_log_keeps_only_the_last_imports(self):
        seeds = self.copy_fixtures()
        for n in range(KEEP_IMPORTS + 3):
            rust = read(seeds / "rust.json")
            rust["tagline"] = f"Versión {n}"
            write(seeds / "rust.json", rust)
            start(seeds)
        self.assertEqual(ContentImport.objects.count(), KEEP_IMPORTS)
        self.assertEqual(ContentImport.objects.first().seeds_hash, seeds_fingerprint(seeds))

    def test_without_seeds_the_server_still_starts(self):
        message = start(self.tmp)
        self.assertIn("No hay semillas", message)
        self.assertFalse(Track.objects.exists())

    def test_bad_seeds_stop_the_start_and_change_nothing(self):
        start(FIXTURES)
        seeds = self.copy_fixtures()
        rust = read(seeds / "rust.json")
        rust["area"] = "cocina"
        write(seeds / "rust.json", rust)
        with self.assertRaisesMessage(Exception, "rust.json › area"):
            start(seeds)
        self.assertEqual(ContentImport.objects.count(), 1)
        self.assertEqual(Track.objects.get(slug="rust").area, "languages")

    def test_a_manual_import_is_logged_too(self):
        import_fixtures()
        self.assertEqual(ContentImport.objects.get().seeds_hash, seeds_fingerprint(FIXTURES))
