"""Las migraciones de la racha con amigos solo suman tablas propias: se puede deshacer sin tocar las cuentas ni el progreso."""

from django.contrib.auth import get_user_model
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

from progress.models import Progress
from progress.tests.helpers import sample_progress

TABLES = {"friends_friendship", "friends_friendinvite", "friends_friendblock", "friends_dailystreak", "friends_friendoptout"}


class ReversibleMigrationTests(TransactionTestCase):
    def tearDown(self):
        MigrationExecutor(connection).migrate(MigrationExecutor(connection).loader.graph.leaf_nodes())

    def test_it_can_be_undone_and_redone(self):
        user = get_user_model().objects.create_user("ana", password="x")
        Progress.objects.create(user=user, data=sample_progress(), xp=120)
        self.assertLessEqual(TABLES, set(connection.introspection.table_names()))
        MigrationExecutor(connection).migrate([("friends", None)])
        self.assertFalse(TABLES & set(connection.introspection.table_names()))
        self.assertEqual(Progress.objects.get().data, sample_progress())
        MigrationExecutor(connection).migrate([("friends", "0002_opt_out")])
        self.assertLessEqual(TABLES, set(connection.introspection.table_names()))
