"""`manage.py export_content`: escribe el contenido de la base en las semillas JSON."""

from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from content.sync import SeedError, default_dir, export_seeds


class Command(BaseCommand):
    help = (
        "Exporta el contenido a las semillas (un <pista>.json por pista y order.json), con la misma forma que la "
        "API. Borra de la carpeta las semillas de pistas que ya no existen; por eso no escribe en una carpeta que "
        "tiene .json pero no order.json."
    )

    def add_arguments(self, parser):
        parser.add_argument("--dir", type=Path, default=None, help="Carpeta de las semillas (por omisión, content/seeds).")

    def handle(self, *args, **options):
        directory = options["dir"] or default_dir()
        try:
            ids, removed = export_seeds(directory)
        except SeedError as exc:
            raise CommandError("\n".join(exc.errors)) from None
        self.stdout.write(self.style.SUCCESS(f"Exporté {len(ids)} pistas a {directory}."))
        for name in removed:
            self.stdout.write(f"Borré {name}: esa pista ya no está en la base.")
        self.stdout.write(
            "Si cambiaste retos de Vim, corre la puerta del frontend (npm run verificar): solo el motor de Vim en "
            "TypeScript puede ejecutar sus soluciones."
        )
