"""Guardar el progreso de un jugador y anotar la XP que subió."""

from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.db.models.fields.json import KeyTransform
from django.utils import timezone

from .economy import content_index, featured_medal, keep_stored_purchases, new_purchases, validate_purchases
from .models import Progress, XpEvent

# Topes de XP ganada. El progreso lo arma el navegador, así que sin topes cualquiera podría subir su XP a mano y
# encabezar el ranking. Un nivel da a lo más ~150 XP (~300 con la XP doble de las misiones, 3 partidas por día con las
# tres cumplidas) y una sesión de repaso ~100, y la app guarda a los pocos segundos de cada cambio, así que jugando normal ni se acerca:
# - 3.000 entre dos guardados son unos 20 niveles sin que el guardado llegara al servidor (sin red un rato).
# - 6.000 en una hora (corrida, no de reloj) son unos 40 niveles: más de uno cada 2 minutos durante una hora.
# - 20.000 en la primera subida de una cuenta: quien jugó sin cuenta y después la crea trae todo de una vez. Esa
#   subida no cuenta para el tope por hora (XpEvent.initial).
MAX_GAIN_PER_SAVE = 3_000
MAX_GAIN_PER_HOUR = 6_000
MAX_FIRST_XP = 20_000
HOUR = timedelta(hours=1)


class PurchaseError(Exception):
    """Una compra nueva que no se puede guardar (sin saldo, o sin pagar el precio de hoy). `errors`, para el jugador."""

    def __init__(self, errors: list[str]):
        super().__init__(errors)
        self.errors = errors


def save_progress(user, data: dict) -> Progress:
    """Guarda el progreso (ya validado). El cliente es quien junta lo de sus dispositivos.

    Si la XP subió más de lo que permiten los topes, se guarda recortada: lo que sobra entra en los guardados
    siguientes, a medida que se libera el tope por hora. Recortar en vez de rechazar evita que alguien que jugó mucho
    sin conexión quede trabado (el navegador reenvía siempre su XP, que es la mayor), y el ranking sigue protegido.
    La fila se bloquea mientras tanto: dos dispositivos que guardan a la vez no pueden leer la misma XP vieja y anotar
    dos veces la misma subida, ni pasar juntos el tope por hora.

    También guarda la medalla que el jugador destaca (`look.medal`) con el grado que su progreso respalda según el
    contenido, para el ranking. Si no la respalda, la columna queda vacía: no se rechaza, porque el contenido puede
    cambiar y bajarla sin que el jugador haya hecho nada.

    Las compras se revisan aquí, con la fila bloqueada: de cada compra ya guardada queda el registro guardado (su
    fecha y su precio, `keep_stored_purchases`), y una compra nueva tiene que pagar el precio de hoy con monedas que
    alcancen; si no, lanza `PurchaseError` y no se guarda nada. Con el candado, lo que se revisa y lo que se escribe
    salen de la misma lectura: un guardado simultáneo no puede quitar una compra entre las dos y colar un precio
    reescrito como si fuera de una compra vieja.
    """
    now = timezone.now()
    # Antes de bloquear la fila: leer el contenido no necesita el candado. Sin medalla destacada, ni se lee.
    medal = featured_medal(data, content_index()) if (data.get("look") or {}).get("medal") else ""
    buying = bool(data.get("purchases"))
    with transaction.atomic():
        row = _locked_row(user, buying)
        if row is None:
            _check_purchases(data, None)
            created = _create_first(user, data, medal, now)
            if created is not None:
                return created
            # Otro dispositivo guardó el primer progreso de la cuenta entre nuestra lectura y nuestra escritura (no
            # había fila que bloquear). Su fila ya está confirmada: se bloquea y se sigue como un guardado más, así
            # que su subida no se anota dos veces y este dispositivo no recibe un error.
            row = _locked_row(user, buying)
        if buying:
            stored = {"purchases": row.stored_purchases} if row.stored_purchases else None
            data = keep_stored_purchases(data, stored)
            _check_purchases(data, stored)
        wanted = data["xp"] - row.xp
        gain = _allowed_gain(user, wanted, now) if wanted > 0 else wanted
        row.data = {**data, "xp": row.xp + gain}
        row.medal = medal
        if gain != 0:
            row.xp = row.data["xp"]
            row.xp_changed_at = now
        row.save()
        if gain > 0:
            XpEvent.objects.create(user=user, amount=gain, created_at=now)
    return row


def _locked_row(user, with_purchases: bool) -> Progress | None:
    # Sin el JSON guardado: se reemplaza entero, y leerlo sería traer y decodificar hasta 512 KB para nada. De él solo
    # las compras (en `stored_purchases`, sacadas en la base), y solo si el progreso nuevo trae compras.
    rows = Progress.objects.select_for_update().defer("data").filter(user=user)
    if with_purchases:
        rows = rows.annotate(stored_purchases=KeyTransform("purchases", "data"))
    return rows.first()


def _check_purchases(data: dict, stored: dict | None) -> None:
    """Lanza `PurchaseError` si una compra nueva no vale. Sin compras nuevas, ni se lee el contenido."""
    if new_purchases(data, stored):
        errors = validate_purchases(data, stored, content_index())
        if errors:
            raise PurchaseError(errors)


def _create_first(user, data: dict, medal: str, now) -> Progress | None:
    """El primer guardado de la cuenta, con su tope propio. None si otro guardado creó la fila antes."""
    gain = min(data["xp"], MAX_FIRST_XP)
    row = Progress(user=user, data={**data, "xp": gain}, xp=gain, xp_changed_at=now, medal=medal)
    try:
        # En su propio punto de guardado: si la fila ya existe, se deshace solo el INSERT, no lo que va de la
        # transacción (en PostgreSQL, después de un error la transacción entera queda inservible).
        with transaction.atomic():
            row.save(force_insert=True)
    except IntegrityError:
        if not Progress.objects.filter(user=user).exists():
            raise  # No era la fila repetida (por ejemplo, el usuario ya no existe): el error es otro.
        return None
    if gain > 0:
        XpEvent.objects.create(user=user, amount=gain, created_at=now, initial=True)
    return row


def _allowed_gain(user, wanted: int, now) -> int:
    """Cuánto de una subida de XP entra ahora: a lo más MAX_GAIN_PER_SAVE, y lo que quede del tope por hora."""
    last_hour = XpEvent.objects.filter(user=user, initial=False, created_at__gt=now - HOUR)
    recent = last_hour.aggregate(total=Sum("amount"))["total"] or 0
    return max(0, min(wanted, MAX_GAIN_PER_SAVE, MAX_GAIN_PER_HOUR - recent))
