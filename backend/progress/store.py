"""Guardar el progreso de un jugador y anotar la XP que subió."""

from datetime import timedelta

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from .models import Progress, XpEvent

# Topes de XP ganada. El progreso lo arma el navegador, así que sin topes cualquiera podría subir su XP a mano y
# encabezar el ranking. Un nivel da a lo más ~150 XP y una sesión de repaso ~100, y la app guarda a los pocos segundos
# de cada cambio, así que jugando normal ni se acerca:
# - 3.000 entre dos guardados son unos 20 niveles sin que el guardado llegara al servidor (sin red un rato).
# - 6.000 en una hora (corrida, no de reloj) son unos 40 niveles: más de uno cada 2 minutos durante una hora.
# - 20.000 en la primera subida de una cuenta: quien jugó sin cuenta y después la crea trae todo de una vez. Esa
#   subida no cuenta para el tope por hora (XpEvent.initial).
MAX_GAIN_PER_SAVE = 3_000
MAX_GAIN_PER_HOUR = 6_000
MAX_FIRST_XP = 20_000
HOUR = timedelta(hours=1)


def save_progress(user, data: dict) -> Progress:
    """Guarda el progreso (ya validado). El cliente es quien junta lo de sus dispositivos.

    Si la XP subió más de lo que permiten los topes, se guarda recortada: lo que sobra entra en los guardados
    siguientes, a medida que se libera el tope por hora. Recortar en vez de rechazar evita que alguien que jugó mucho
    sin conexión quede trabado (el navegador reenvía siempre su XP, que es la mayor), y el ranking sigue protegido.
    La fila se bloquea mientras tanto: dos dispositivos que guardan a la vez no pueden leer la misma XP vieja y anotar
    dos veces la misma subida, ni pasar juntos el tope por hora.
    """
    now = timezone.now()
    with transaction.atomic():
        row = Progress.objects.select_for_update().filter(user=user).first()
        created = row is None
        if created:
            gain = min(data["xp"], MAX_FIRST_XP)
            row = Progress(user=user, xp=0, xp_changed_at=now)
        else:
            wanted = data["xp"] - row.xp
            gain = _allowed_gain(user, wanted, now) if wanted > 0 else wanted
        stored = {**data, "xp": row.xp + gain if not created else gain}
        row.data = stored
        if gain != 0 or created:
            row.xp = stored["xp"]
            row.xp_changed_at = now
        row.save()
        if gain > 0:
            XpEvent.objects.create(user=user, amount=gain, created_at=now, initial=created)
    return row


def _allowed_gain(user, wanted: int, now) -> int:
    """Cuánto de una subida de XP entra ahora: a lo más MAX_GAIN_PER_SAVE, y lo que quede del tope por hora."""
    last_hour = XpEvent.objects.filter(user=user, initial=False, created_at__gt=now - HOUR)
    recent = last_hour.aggregate(total=Sum("amount"))["total"] or 0
    return max(0, min(wanted, MAX_GAIN_PER_SAVE, MAX_GAIN_PER_HOUR - recent))
