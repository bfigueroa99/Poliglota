"""`manage.py import_content`: deja la base igual a las semillas JSON (crea, actualiza y borra)."""

from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from content.models import Track
from content.sync import ORDER_FILE, SeedError, default_dir, import_if_changed, import_seeds


class Command(BaseCommand):
    help = (
        "Importa el contenido desde las semillas (un <pista>.json por pista y order.json). Es una sincronización: "
        "borra las pistas, mundos, niveles y ejercicios que ya no están en las semillas."
    )

    def add_arguments(self, parser):
        parser.add_argument("--dir", type=Path, default=None, help="Carpeta de las semillas (por omisión, content/seeds).")
        when = parser.add_mutually_exclusive_group()
        when.add_argument(
            "--if-empty",
            action="store_true",
            help="No hace nada si ya hay alguna pista.",
        )
        when.add_argument(
            "--if-changed",
            action="store_true",
            help="Importa solo si las semillas cambiaron desde la última importación: lo que corre el contenedor al "
            "arrancar. Un reinicio con las mismas semillas no pisa lo editado en el admin.",
        )

    def handle(self, *args, **options):
        directory = options["dir"] or default_dir()
        if options["if_empty"] or options["if_changed"]:
            if options["if_empty"] and Track.objects.exists():
                self.stdout.write("Ya hay contenido en la base: no importo nada (--if-empty).")
                return
            if not (directory / ORDER_FILE).is_file():
                # Sin semillas el servidor puede arrancar igual (la API devuelve cero pistas): no es motivo para que
                # el contenedor no levante.
                self.stderr.write(self.style.WARNING(f"No hay semillas en {directory}: la base queda sin contenido."))
                return
        try:
            if options["if_changed"]:
                done = import_if_changed(directory)
                if done.outcome == "unchanged":
                    self.stdout.write(
                        f"Las semillas no cambiaron desde la importación {done.record.pk} "
                        f"({done.record.imported_at:%Y-%m-%d %H:%M}): no importo nada (--if-changed)."
                    )
                    return
                if done.outcome == "same":
                    self.stdout.write(
                        f"El contenido de la base ya estaba al día con estas semillas: lo anoto (importación "
                        f"{done.record.pk}) y no importo nada."
                    )
                    return
                summary = done.summary
            else:
                summary = import_seeds(directory)
        except SeedError as exc:
            raise CommandError(
                f"No importé nada: las semillas tienen {len(exc.errors)} problema(s).\n" + "\n".join(exc.errors)
            ) from None
        self._report(directory, summary)

    def _report(self, directory, summary):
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
        record = summary.record
        if record is not None and record.previous:
            self.stderr.write(
                self.style.WARNING(
                    "La base tenía contenido que no estaba en las semillas (cambios del admin, o una base cargada "
                    f"antes de que existiera el registro de importaciones): lo guardé en la importación {record.pk}. "
                    f"Para recuperarlo: python manage.py export_content --from-import {record.pk} --dir /tmp/semillas"
                )
            )
