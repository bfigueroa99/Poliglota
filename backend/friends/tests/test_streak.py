"""La racha compartida: los días seguidos en que los dos mantuvieron la suya, desde que aceptaron."""

from datetime import timedelta

from django.test import SimpleTestCase

from friends.streak import Shared, shared_streak

from .helpers import day

TODAY = day("2026-12-22")
LONG_AGO = day("2026-01-01")


def streak(count, last="2026-12-22", freezes=0):
    return {"count": count, "best": count, "lastDay": last}, freezes


class SharedStreakTests(SimpleTestCase):
    def check(self, mine, theirs, expected, since=LONG_AGO, today=TODAY):
        """La cuenta no depende de quién mira."""
        self.assertEqual(shared_streak(mine, theirs, since, today), Shared(*expected))
        self.assertEqual(shared_streak(theirs, mine, since, today), Shared(*expected))

    def test_it_is_the_shorter_of_the_two(self):
        self.check(streak(40), streak(3), (3, True))

    def test_it_does_not_count_days_before_both_accepted(self):
        self.check(streak(40), streak(30), (1, True), since=TODAY)
        self.check(streak(40), streak(30), (4, True), since=TODAY - timedelta(days=3))

    def test_today_counts_only_when_both_played(self):
        self.check(streak(10), streak(9, "2026-12-21"), (9, False))
        self.check(streak(10, "2026-12-21"), streak(10, "2026-12-21"), (10, False))

    def test_it_ends_when_either_one_loses_theirs(self):
        self.check(streak(10), streak(30, "2026-12-20"), (0, False))

    def test_a_freeze_that_still_covers_the_gap_keeps_it(self):
        # La racha propia sigue viva con un protector sin usar (currentStreak en core/game.ts): la compartida también.
        self.check(streak(10), streak(30, "2026-12-20", freezes=1), (8, False))
        self.check(streak(10), streak(30, "2026-12-19", freezes=1), (0, False))

    def test_after_a_break_it_starts_again_the_day_both_play(self):
        self.check(streak(1), streak(30, "2026-12-21"), (0, False))
        self.check(streak(1), streak(31), (1, True))

    def test_nothing_played_is_zero(self):
        self.check(({"count": 0, "best": 0, "lastDay": None}, 0), streak(5), (0, False))
        self.check((None, None), streak(5), (0, False))

    def test_a_time_zone_ahead_counts_but_a_far_future_does_not(self):
        # Como la app (MAX_DAYS_AHEAD): entre husos hay hasta dos fechas; más adelante, no se puede creer.
        self.check(streak(5, "2026-12-23"), streak(5, "2026-12-23"), (5, True))
        self.check(streak(5, "2026-12-25"), streak(5), (0, False))

    def test_absurd_saved_numbers_do_not_break_it(self):
        # El progreso lo arma el navegador: una racha de mil millones de días no puede tirar la lista del amigo.
        self.check(streak(10**9), streak(10**9), (356, True))
        self.check(streak(3, "0001-01-01"), streak(3), (0, False))
