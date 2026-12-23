"""La racha compartida: los días seguidos en que los dos mantuvieron la suya, desde que aceptaron y hasta ayer.

La racha de cada uno ya está en su progreso (`streak.count` días que terminan en `streak.lastDay`, src/core/game.ts). La
compartida es lo que esos dos tramos tienen en común. Así no hay un contador que se descuadre cuando alguien juega sin
conexión y sube tarde, ni cuando dos dispositivos se fusionan, y del progreso se leen solo dos campos. Los protectores y
la recuperación valen igual que en la racha propia.

Hasta ayer y no hasta hoy: contar el día en curso diría al otro si ya jugó.
"""

from datetime import date, timedelta

Run = tuple[date, date]

# Cuántas fechas adelante puede ir otro huso; más allá, el día guardado no se cree (MAX_DAYS_AHEAD en game.ts).
MAX_DAYS_AHEAD = 2
# La racha propia vive si se jugó hoy o ayer (`currentStreak`). Aquí, un día más: en un huso más atrasado todavía puede ser
# ayer, y lo jugado ayer sin conexión llega cuando el jugador se conecta. Sin el margen se vería cortada una que sigue.
ALIVE_DAYS = 2


def run_of(streak: dict | None, freezes: int | None, today: date) -> Run | None:
    """El primer y el último día de la racha de un progreso, o None si no tiene o ya se cortó. Se resta con números de día y
    no con fechas: la cuenta la manda el navegador, y restarle mil millones de días a una fecha lanza un error."""
    if not streak or not streak.get("lastDay") or streak.get("count", 0) < 1:
        return None
    last = date.fromisoformat(streak["lastDay"])
    gap = (today - last).days
    if gap < -MAX_DAYS_AHEAD or gap > ALIVE_DAYS + (freezes or 0):
        return None
    return date.fromordinal(max(1, last.toordinal() - streak["count"] + 1)), last


def shared_days(mine: Run | None, theirs: Run | None, since: date, today: date) -> int:
    """Los días que comparten dos rachas desde `since`, el día en que los dos aceptaron."""
    if mine is None or theirs is None:
        return 0
    start = max(since, mine[0], theirs[0])
    end = min(mine[1], theirs[1], today - timedelta(days=1))
    return max(0, (end - start).days + 1)
