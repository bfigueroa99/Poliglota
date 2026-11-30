"""`manage.py migrate_locked`: `migrate`, sin que dos réplicas del backend migren a la vez.

Vive en `content` porque es la app con los comandos del arranque (`import_content --if-empty`), pero migra todo.
"""

import zlib

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import OperationalError, connection

# El número del candado: el mismo en todas las réplicas, y sin relación con ningún otro que use la base.
LOCK_ID = zlib.crc32(b"poliglota:migrate")


class Command(BaseCommand):
    help = (
        "Corre migrate. En PostgreSQL, primero toma un candado de la base (pg_advisory_lock): si varias réplicas "
        "arrancan juntas, migra una y las demás esperan y después no tienen nada que aplicar. En SQLite es un "
        "migrate normal."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--wait",
            type=int,
            default=600,
            help="Segundos que espera a que otra réplica termine de migrar antes de rendirse (0: sin límite).",
        )

    def handle(self, *args, **options):
        if connection.vendor != "postgresql":
            # Una base SQLite es un archivo de una sola máquina: no hay réplicas que coordinar.
            self._migrate(options)
            return
        if options["wait"] < 0:
            raise CommandError("--wait tiene que ser 0 (sin límite) o más segundos.")
        with connection.cursor() as cursor:
            # Para esta sesión: sin el tope de 10 s por consulta de settings.py (crear un índice sobre una tabla
            # grande tarda más), y esperando el candado a lo más --wait segundos.
            cursor.execute(
                "SELECT set_config('statement_timeout', '0', false), set_config('lock_timeout', %s, false)",
                [str(options["wait"] * 1000)],
            )
            cursor.execute("SELECT pg_try_advisory_lock(%s)", [LOCK_ID])
            if not cursor.fetchone()[0]:
                self.stdout.write("Otra réplica está migrando: espero a que termine.")
                try:
                    cursor.execute("SELECT pg_advisory_lock(%s)", [LOCK_ID])
                except OperationalError:
                    raise CommandError(
                        f"Pasaron {options['wait']} s y otra réplica sigue migrando (o quedó colgada con el "
                        "candado): no migré. Revisa los procesos de la base (pg_stat_activity)."
                    ) from None
            cursor.execute("SELECT set_config('lock_timeout', '0', false)")
        # El candado es de la sesión: si este proceso muere a la mitad, la base lo suelta al cerrarse la conexión.
        try:
            self._migrate(options)
        finally:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_unlock(%s)", [LOCK_ID])

    def _migrate(self, options):
        call_command(
            "migrate", interactive=False, verbosity=options["verbosity"], stdout=self.stdout, stderr=self.stderr
        )
