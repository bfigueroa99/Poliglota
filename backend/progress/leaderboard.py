"""El ranking: la XP de siempre (la del progreso guardado) o la de esta semana (la suma de las subidas de XP).

Se ordena por XP y, a igual XP, gana quien llegó primero; si aun así empatan, el usuario más antiguo. El puesto es la
posición en ese orden. Quien tiene 0 XP en el periodo no aparece, y los usuarios desactivados en el admin tampoco.
Cada jugador va con la medalla que destaca, si su progreso la respalda (`Progress.medal`, que calcula el guardado).

Los 20 primeros de cada periodo se guardan 30 s en la caché: es la consulta cara (la semanal suma las subidas de
todos) y la pide cualquiera, con sesión o sin ella. El puesto propio (`me`) se calcula siempre en el momento: el
jugador que acaba de ganar XP ve su puesto al día, aunque la lista tarde hasta 30 s en alcanzarlo.
"""

from datetime import datetime, time, timedelta

from django.core.cache import cache
from django.db.models import Max, Q, Sum
from django.utils import timezone

from .models import Progress, XpEvent

TOP = 20
PERIODS = ("week", "all")
CACHE_SECONDS = 30


def week_start(now: datetime | None = None) -> datetime:
    """El lunes a las 00:00 de esta semana, en la zona horaria configurada (DJANGO_TIME_ZONE)."""
    local = timezone.localtime(now or timezone.now())
    monday = local.date() - timedelta(days=local.weekday())
    return datetime.combine(monday, time.min, tzinfo=local.tzinfo)


def leaderboard(period: str, user=None) -> dict:
    """`{"period", "entries": [{"rank", "username", "xp", "medal"}], "me": {"rank", "xp", "medal"} | None}`.

    `medal` es `{"track", "grade"}` o None.
    """
    logged_in = user is not None and user.is_authenticated
    if period == "all":
        entries = cache.get_or_set("leaderboard:all", _all_time_entries, CACHE_SECONDS)
        me = _all_time_me(user) if logged_in else None
    else:
        start = week_start()
        # La semana va en la clave: el lunes a las 00:00 no se sirve la lista de la semana que terminó.
        key = f"leaderboard:week:{start.isoformat()}"
        entries = cache.get_or_set(key, lambda: _week_entries(start), CACHE_SECONDS)
        me = _week_me(start, user) if logged_in else None
    return {"period": period, "entries": entries, "me": me}


def forget_in_leaderboard() -> None:
    """Vacía las listas en caché: una cuenta borrada no tiene que seguir 30 s en el ranking con su nombre."""
    cache.delete_many(["leaderboard:all", f"leaderboard:week:{week_start().isoformat()}"])


def _medal(value: str | None) -> dict | None:
    """`"pista:grado"` → `{"track", "grade"}`. Vacía (o sin progreso guardado, en la semana) → None."""
    if not value:
        return None
    track, _, grade = value.partition(":")
    return {"track": track, "grade": grade}


def _all_time_rows():
    return Progress.objects.filter(xp__gt=0, user__is_active=True)


def _all_time_entries() -> list[dict]:
    # .values(): el JSON del progreso puede pesar cientos de KB por jugador y aquí no hace falta.
    top = _all_time_rows().order_by("-xp", "xp_changed_at", "user_id").values("user__username", "xp", "medal")[:TOP]
    return [
        {"rank": i + 1, "username": row["user__username"], "xp": row["xp"], "medal": _medal(row["medal"])}
        for i, row in enumerate(top)
    ]


def _all_time_me(user) -> dict | None:
    rows = _all_time_rows()
    mine = rows.filter(user=user).values("xp", "xp_changed_at", "user_id", "medal").first()
    if mine is None:
        return None
    ahead = rows.filter(
        Q(xp__gt=mine["xp"])
        | Q(xp=mine["xp"], xp_changed_at__lt=mine["xp_changed_at"])
        | Q(xp=mine["xp"], xp_changed_at=mine["xp_changed_at"], user_id__lt=mine["user_id"])
    ).count()
    return {"rank": ahead + 1, "xp": mine["xp"], "medal": _medal(mine["medal"])}


def _week_totals(start: datetime):
    # La medalla va en la misma consulta que el nombre: cada usuario tiene a lo más un progreso, así que no cambia los
    # grupos de la suma.
    return (
        XpEvent.objects.filter(created_at__gte=start, user__is_active=True)
        .values("user_id", "user__username", "user__progress__medal")
        .annotate(total=Sum("amount"), last=Max("created_at"))
        .filter(total__gt=0)
    )


def _week_entries(start: datetime) -> list[dict]:
    # A igual XP en la semana, gana quien llegó primero: el de la última subida más temprana.
    top = _week_totals(start).order_by("-total", "last", "user_id")[:TOP]
    return [
        {
            "rank": i + 1,
            "username": row["user__username"],
            "xp": row["total"],
            "medal": _medal(row["user__progress__medal"]),
        }
        for i, row in enumerate(top)
    ]


def _week_me(start: datetime, user) -> dict | None:
    totals = _week_totals(start)
    mine = totals.filter(user_id=user.id).order_by("user_id").first()
    if mine is None:
        return None
    ahead = totals.filter(
        Q(total__gt=mine["total"])
        | Q(total=mine["total"], last__lt=mine["last"])
        | Q(total=mine["total"], last=mine["last"], user_id__lt=mine["user_id"])
    ).count()
    return {"rank": ahead + 1, "xp": mine["total"], "medal": _medal(mine["user__progress__medal"])}
