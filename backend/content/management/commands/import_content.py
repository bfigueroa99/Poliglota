"""`manage.py import_content`: deja la base igual a las semillas JSON (crea, actualiza y borra)."""

from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from content.models import Track
from content.sync import ORDER_FILE, SeedError, default_dir, import_seeds


class Command(BaseCommand):
    help = (
        "Importa el contenido desde las semillas (un <pista>.json por pista y order.json). Es una sincronización: "
        "borra las pistas, mundos, niveles y ejercicios que ya no están en las semillas."
    )

    def add_arguments(self, parser):
        parser.add_argument("--dir", type=Path, default=None, help="Carpeta de las semillas (por omisión, content/seeds).")
        parser.add_argument(
            "--if-empty",
            action="store_true",
            help="No hace nada si ya hay alguna pista: para el arranque del contenedor, que no pisa lo editado en el admin.",
        )

    def handle(self, *args, **options):
        directory = options["dir"] or default_dir()
        if options["if_empty"]:
            if Track.objects.exists():
                self.stdout.write("Ya hay contenido en la base: no importo nada (--if-empty).")
                return
            if not (directory / ORDER_FILE).is_file():
                # Sin semillas el servidor puede arrancar igual (la API devuelve cero pistas): no es motivo para que
                # el contenedor no levante.
                self.stderr.write(self.style.WARNING(f"No hay semillas en {directory}: la base queda sin contenido."))
                return
        try:
            summary = import_seeds(directory)
        except SeedError as exc:
            raise CommandError(
                f"No importé nada: las semillas tienen {len(exc.errors)} problema(s).\n" + "\n".join(exc.errors)
            ) from None
        seen, deleted = summary.seen, summary.deleted
        self.stdout.write(
            self.style.SUCCESS(
                f"Importé {seen['tracks']} pistas, {seen['worlds']} mundos, {seen['levels']} niveles y "
                f"{seen['exercises']} ejercicios desde {directory}."
            )
        )
        if any(deleted.values()):
            self.stdout.write(
                f"Borré lo que ya no estaba en las semillas: {deleted['tracks']} pistas, {deleted['worlds']} mundos, "
                f"{deleted['levels']} niveles y {deleted['exercises']} ejercicios."
            )
