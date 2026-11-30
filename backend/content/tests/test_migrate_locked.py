"""`manage.py migrate_locked`: migrate bajo un candado de PostgreSQL, para que dos réplicas no migren a la vez."""

import io
from unittest import mock, skipUnless

from django.core.management import CommandError, call_command
from django.db import connection, connections
from django.test import TestCase, TransactionTestCase

from content.management.commands.migrate_locked import LOCK_ID

MIGRATE = "content.management.commands.migrate_locked.call_command"


class MigrateLockedTests(TestCase):
    def test_runs_migrate_without_asking(self):
        with mock.patch(MIGRATE) as migrate:
            call_command("migrate_locked", stdout=io.StringIO())
        migrate.assert_called_once()
        self.assertEqual(migrate.call_args.args, ("migrate",))
        self.assertIs(migrate.call_args.kwargs["interactive"], False)


@skipUnless(connection.vendor == "postgresql", "el candado es de PostgreSQL (POSTGRES_HOST=…)")
class MigrateLockedOnPostgresTests(TransactionTestCase):
    def other_session(self):
        """Otra conexión a la misma base, como la de otra réplica."""
        other = connections.create_connection("default")
        other.ensure_connection()
        self.addCleanup(other.close)
        return other

    def try_lock(self, session) -> bool:
        with session.cursor() as cursor:
            cursor.execute("SELECT pg_try_advisory_lock(%s)", [LOCK_ID])
            return cursor.fetchone()[0]

    def test_gives_up_if_another_replica_keeps_the_lock(self):
        self.assertTrue(self.try_lock(self.other_session()))
        out = io.StringIO()
        with mock.patch(MIGRATE) as migrate, self.assertRaisesMessage(CommandError, "otra réplica sigue migrando"):
            call_command("migrate_locked", wait=1, stdout=out)
        migrate.assert_not_called()
        self.assertIn("Otra réplica está migrando: espero a que termine.", out.getvalue())

    def test_migrates_holding_the_lock_and_without_the_statement_timeout(self):
        other = self.other_session()
        seen = {}

        def migrate(*args, **kwargs):
            seen["other_replica_could_lock"] = self.try_lock(other)
            with connection.cursor() as cursor:
                cursor.execute("SHOW statement_timeout")
                seen["statement_timeout"] = cursor.fetchone()[0]

        with mock.patch(MIGRATE, side_effect=migrate):
            call_command("migrate_locked", stdout=io.StringIO())
        self.assertEqual(seen, {"other_replica_could_lock": False, "statement_timeout": "0"})
        # Al terminar suelta el candado: la réplica siguiente lo toma sin esperar.
        self.assertTrue(self.try_lock(other))
