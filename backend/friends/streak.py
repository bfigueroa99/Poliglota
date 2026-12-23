"""La racha compartida, sin guardar nada: los días seguidos en que los dos mantuvieron la suya, desde que aceptaron.

La racha de cada uno ya está en su progreso (`streak.count` días que terminan en `streak.lastDay`, src/core/game.ts). La
compartida es lo que esos dos tramos tienen en común. Así no hay un contador que se descuadre cuando alguien juega sin
conexión y sube tarde, ni cuando dos dispositivos se fusionan, y del progreso del amigo se leen solo dos campos. Los
protectores y la recuperación valen igual que en la racha propia: si alguien no la perdió, la compartida tampoco.
"""

from datetime import date
from typing import NamedTuple

# Cuántas fechas adelante puede ir otro huso; más allá, el día guardado no se cree (MAX_DAYS_AHEAD en game.ts).
MAX_DAYS_AHEAD = 2


class Shared(NamedTuple):
    days: int
    # Los dos ya jugaron hoy.
    today: bool


NONE = Shared(0, False)


def _run(streak: dict | None, freezes: int | None, today: int) -> tuple[int, int] | None:
    """El primer y el último día de la racha vigente, como números de día; None si no tiene. Con enteros y no con
    fechas: la cuenta la manda el navegador, y restarle mil millones de días a una fecha lanza un error."""
    if not streak or not streak.get("lastDay") or streak.get("count", 0) < 1:
        return None
    last = date.fromisoformat(streak["lastDay"]).toordinal()
    gap = today - last
    # La misma regla que `currentStreak`: vive si se jugó hoy o ayer, o si los protectores cubren los días que faltan.
    if gap < -MAX_DAYS_AHEAD or gap > 1 + (freezes or 0):
        return None
    return last - streak["count"] + 1, last


def shared_streak(mine: tuple, theirs: tuple, since: date, today: date) -> Shared:
    """`mine` y `theirs` son `(streak, freezes)` de cada progreso; `since`, el día en que los dos aceptaron."""
    now = today.toordinal()
    runs = [_run(*mine, now), _run(*theirs, now)]
    if None in runs:
        return NONE
    start = max(since.toordinal(), *(run[0] for run in runs))
    end = min(run[1] for run in runs)
    return Shared(end - start + 1, end >= now) if end >= start else NONE
