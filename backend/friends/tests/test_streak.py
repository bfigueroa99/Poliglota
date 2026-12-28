"""La racha compartida: los días seguidos en que los dos mantuvieron la suya, desde que aceptaron y hasta ayer."""

from datetime import timedelta

from django.test import SimpleTestCase

from friends.streak import run_of, shared_days

from .helpers import day

TODAY = day("2026-12-22")
LONG_AGO = day("2026-01-01")


def streak(count, last="2026-12-22", freezes=0):
    return run_of({"count": count, "best": count, "lastDay": last}, freezes, TODAY)


class SharedStreakTests(SimpleTestCase):
    def check(self, mine, theirs, expected, since=LONG_AGO):
        """La cuenta no depende de quién mira."""
        self.assertEqual(shared_days(mine, theirs, since, TODAY), expected)
        self.assertEqual(shared_days(theirs, mine, since, TODAY), expected)

    def test_it_is_the_shorter_of_the_two_until_yesterday(self):
        self.check(streak(40), streak(4), 3)
        self.check(streak(40), streak(3, "2026-12-21"), 3)

    def test_playing_today_does_not_change_it(self):
        self.check(streak(10), streak(9, "2026-12-21"), 9)
        self.check(streak(10), streak(10), 9)

    def test_it_does_not_count_days_before_both_accepted(self):
        self.check(streak(40), streak(30), 0, since=TODAY)
        self.check(streak(40), streak(30), 3, since=TODAY - timedelta(days=3))

    def test_it_ends_when_either_one_loses_theirs(self):
        # Con un día de margen: en otro huso todavía puede ser ayer, y lo jugado sin conexión sube después.
        self.check(streak(10), streak(30, "2026-12-20"), 8)
        self.check(streak(10), streak(30, "2026-12-19"), 0)

    def test_freezes_keep_it(self):
        self.check(streak(10), streak(30, "2026-12-19", freezes=1), 7)
        self.check(streak(10), streak(30, "2026-12-18", freezes=1), 0)

    def test_after_a_break_it_starts_again(self):
        self.check(streak(1), streak(30, "2026-12-21"), 0)
        self.check(streak(2), streak(31), 1)

    def test_nothing_played_is_zero(self):
        self.assertIsNone(run_of({"count": 0, "best": 0, "lastDay": None}, 0, TODAY))
        self.assertIsNone(run_of(None, None, TODAY))
        self.check(None, streak(5), 0)

    def test_a_time_zone_ahead_counts_but_a_far_future_does_not(self):
        # Como la app (MAX_DAYS_AHEAD): entre husos hay hasta dos fechas; más adelante, no se puede creer.
        self.check(streak(5, "2026-12-23"), streak(5, "2026-12-23"), 3)
        self.check(streak(5, "2026-12-25"), streak(5), 0)

    def test_absurd_saved_numbers_do_not_break_it(self):
        # El progreso lo arma el navegador: una racha de mil millones de días no puede tirar la lista del amigo.
        self.check(streak(10**9), streak(10**9), 355)
        self.check(streak(3, "0001-01-01"), streak(3), 0)
