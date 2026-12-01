"""`manage.py export_content`: escribe en las semillas JSON el contenido de la base (o lo que guardó una importación)."""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from content.models import ContentImport
from content.sync import SeedError, default_dir, export_seeds


class Command(BaseCommand):
    help = (
        "Exporta el contenido a las semillas (un <pista>.json por pista y order.json), con la misma forma que la "
        "API. Borra de la carpeta las semillas de pistas que ya no existen; por eso no escribe en una carpeta que "
        "tiene .json pero no order.json."
    )

    def add_arguments(self, parser):
        parser.add_argument("--dir", type=Path, default=None, help="Carpeta de las semillas (por omisión, content/seeds).")
        parser.add_argument(
            "--from-import",
            type=int,
            default=None,
            metavar="NÚMERO",
            help="En vez de la base, exporta lo que esa importación reemplazó y guardó (por ejemplo, cambios del "
            "admin que pisó un despliegue con semillas nuevas).",
        )

    def handle(self, *args, **options):
        directory = options["dir"] or default_dir()
        tracks = None
        if options["from_import"] is not None:
            record = ContentImport.objects.filter(pk=options["from_import"]).first()
            if record is None:
                kept = ", ".join(str(pk) for pk in ContentImport.objects.values_list("pk", flat=True)) or "ninguna"
                raise CommandError(f"No existe la importación {options['from_import']} (se guardan: {kept}).")
            if not record.previous:
                raise CommandError(
                    f"La importación {record.pk} no guardó nada: lo que reemplazó eran las semillas de la importación "
                    "anterior, que están en git."
                )
            tracks = json.loads(record.previous)
        try:
            ids, removed = export_seeds(directory, tracks)
        except SeedError as exc:
            raise CommandError("\n".join(exc.errors)) from None
        self.stdout.write(self.style.SUCCESS(f"Exporté {len(ids)} pistas a {directory}."))
        for name in removed:
            self.stdout.write(f"Borré {name}: esa pista ya no está en la base.")
        self.stdout.write(
            "Si cambiaste retos de Vim, corre la puerta del frontend (npm run verificar): solo el motor de Vim en "
            "TypeScript puede ejecutar sus soluciones."
        )
