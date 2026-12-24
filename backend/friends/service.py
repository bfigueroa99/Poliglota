"""Las reglas de la racha con amigos: quién puede ver, aceptar, dejar y bloquear qué.

Políglota no pide la edad, así que puede haber menores jugando: ante la duda, lo más reservado.

- No hay búsqueda, sugerencias ni mensajes. Se invita con un código de un solo uso que se da fuera de la app, y un nombre
  de usuario no sirve para nada aquí.
- Aceptan los dos: uno al usar el código y el otro al ver quién lo usó. Quien usa un código no sabe de quién era hasta que
  lo aceptan.
- Cada uno ve del otro su nombre de usuario y la racha compartida. Nada más: ni XP, ni niveles, ni si hoy ya jugó. La
  cuenta llega hasta ayer, y la racha del otro se mira una sola vez por día (`DailyStreak`): mirar la lista a cada rato no
  dice a qué hora juega.
- Cualquiera de los dos la deja cuando quiera, o bloquea. Al otro no se le avisa, y un bloqueo no se distingue de un
  código malo.
- Lo de otros responde «no está», igual que lo que no existe.
- Quien no quiere compartir su racha con nadie lo dice una vez (`FriendOptOut`): se terminan sus amistades, sus
  solicitudes y su código, sin avisar, y mientras siga así no puede pedir ni recibir nada. Para los demás es lo mismo que
  si los hubiera dejado, y su código viejo dice lo mismo que uno mal escrito.
"""

import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.db.models.fields.json import KeyTransform
from django.utils import timezone
from django.utils.crypto import salted_hmac

from progress.certification import is_code, new_code
from progress.models import Progress

from .models import DailyStreak, FriendBlock, FriendInvite, FriendOptOut, Friendship
from .streak import Run, run_of, shared_days

# Pocos y cercanos: con cinco (los mismos de Duolingo) la lista se lee de una mirada y no se vuelve un ranking.
MAX_FRIENDS = 5
MAX_PENDING = 5
INVITE_DAYS = 7
REQUEST_DAYS = 14
# Usar un código: un jugador escribe uno o dos; esto frena a quien los prueba en serie (son ~50 bits: 31^10).
CODES_PER_WINDOW = 10
CODES_WINDOW_SECONDS = 10 * 60
# Crear códigos, aceptar, dejar, bloquear.
WRITES_PER_WINDOW = 30
WRITES_WINDOW_SECONDS = 60


@dataclass
class Refused(Exception):
    """Algo que no se puede hacer, con el mensaje para el jugador."""

    message: str
    status: int = 409


# El mismo mensaje para un código mal escrito, vencido, usado, de una cuenta desactivada o de alguien que te bloqueó (o a
# quien bloqueaste): distinguirlos diría algo de otra persona.
BAD_CODE = "Ese código no sirve: puede estar mal escrito, usado o vencido. Pide uno nuevo."
NOT_FOUND = "Eso ya no está. Puede que la otra persona lo haya quitado."
OWN_CODE = "Ese código es tuyo: dáselo a la persona con quien quieras compartir la racha."
ALREADY = "Ya compartes tu racha con quien te dio ese código."
FULL = f"Ya compartes tu racha con {MAX_FRIENDS} personas, el máximo. Deja una para sumar otra."
TOO_MANY_PENDING = "Responde primero las solicitudes que tienes esperando."
CANNOT_ACCEPT = "No se pudo aceptar esta solicitud ahora. Prueba más adelante."
OPTED_OUT = "Elegiste no compartir tu racha. Para invitar o usar un código, vuelve a compartirla."


def _requests_since() -> datetime:
    """Desde cuándo sigue vigente una solicitud: la de este momento o de antes ya venció."""
    return timezone.now() - timedelta(days=REQUEST_DAYS)


def _mine(user):
    """Las amistades en que `user` es parte: toda lectura o cambio parte de aquí, nunca de un id suelto. Las solicitudes
    viejas no cuentan, y lo de una cuenta desactivada no se ve."""
    return Friendship.objects.filter(
        Q(inviter=user) | Q(guest=user),
        Q(accepted_on__isnull=False) | Q(created_at__gt=_requests_since()),
        inviter__is_active=True,
        guest__is_active=True,
    )


def _friends_count(user) -> int:
    return _mine(user).filter(accepted_on__isnull=False).count()


def _lock(*user_ids) -> None:
    """Bloquea a las personas de la operación, siempre en el mismo orden (si no, dos operaciones cruzadas se esperarían la
    una a la otra). Con eso los topes, los bloqueos y las parejas repetidas se revisan y se escriben sin que otra pestaña
    se cuele entremedio. `no_key`: no frena los guardados del progreso, que solo apuntan a la fila del usuario."""
    users = get_user_model().objects.select_for_update(no_key=True).filter(pk__in=user_ids)
    list(users.order_by("pk").values_list("pk", flat=True))


def _between(user_id: int, other_id: int):
    """Lo que hay entre dos personas, la haya empezado quien la haya empezado."""
    return Friendship.objects.filter(Q(inviter=user_id, guest=other_id) | Q(inviter=other_id, guest=user_id))


def _blocked(user_id: int, other_id: int) -> bool:
    """Si alguno de los dos bloqueó al otro."""
    return FriendBlock.objects.filter(Q(blocker=user_id, blocked=other_id) | Q(blocker=other_id, blocked=user_id)).exists()


def _opted_out(user_id: int) -> bool:
    return FriendOptOut.objects.filter(user=user_id).exists()


def overview(user) -> dict:
    """Todo lo que `user` puede ver. Los campos se nombran uno por uno: nada del otro sale sin decidirlo aquí."""
    # El día del servidor, y no uno que mande el navegador: pedir la lista «de mañana» diría si el otro ya jugó hoy.
    today = timezone.localdate()
    rows = list(_mine(user).select_related("inviter", "guest").order_by("created_at", "pk"))
    friends = [(row, row.guest if row.inviter_id == user.pk else row.inviter) for row in rows if row.accepted_on]
    mine = _runs([user.pk], today).get(user.pk) if friends else None
    theirs = _runs_of_the_day([other.pk for _, other in friends], today) if friends else {}
    invite = FriendInvite.objects.filter(user=user, expires_at__gt=timezone.now()).first()
    blocks = FriendBlock.objects.filter(blocker=user).select_related("blocked").order_by("created_at", "pk")
    pending = [row for row in rows if not row.accepted_on]
    return {
        "friends": [
            {
                "id": row.public_id,
                "username": other.username,
                "days": shared_days(mine, theirs.get(other.pk), row.accepted_on, today),
            }
            for row, other in friends
        ],
        "requests": [{"id": row.public_id, "username": row.guest.username} for row in pending if row.inviter_id == user.pk],
        # Sin nombre: quien creó el código todavía no acepta.
        "sent": [{"id": row.public_id, "on": timezone.localdate(row.created_at)} for row in pending if row.guest_id == user.pk],
        "invite": {"code": invite.code, "expiresAt": invite.expires_at} if invite else None,
        "blocked": [{"id": block.public_id, "username": block.blocked.username} for block in blocks],
        "limit": MAX_FRIENDS,
        "sharing": not _opted_out(user.pk),
    }


def _runs(user_ids: list[int], today: date) -> dict[int, Run | None]:
    """La racha de cada uno en este momento. La base saca solo `streak` y `freezes`: el resto del progreso ni se lee."""
    rows = Progress.objects.filter(user__in=user_ids).annotate(
        streak=KeyTransform("streak", "data"), freezes=KeyTransform("freezes", "data")
    )
    return {user_id: run_of(streak, freezes, today) for user_id, streak, freezes in rows.values_list("user_id", "streak", "freezes")}


def _runs_of_the_day(user_ids: list[int], today: date) -> dict[int, Run | None]:
    """La racha de cada uno como la ven los demás hoy: la de la primera vez que alguien preguntó en el día."""

    def saved():
        rows = DailyStreak.objects.filter(user__in=user_ids, day=today)
        return {row.user_id: (row.first, row.last) if row.first else None for row in rows}

    runs = saved()
    missing = [user_id for user_id in user_ids if user_id not in runs]
    if not missing:
        return runs
    now = _runs(missing, today)
    rows = []
    for user_id in missing:
        first, last = now.get(user_id) or (None, None)
        rows.append(DailyStreak(user_id=user_id, day=today, first=first, last=last))
    # Si otra petición la guardó primero, vale la suya: por eso se vuelve a leer.
    DailyStreak.objects.bulk_create(rows, ignore_conflicts=True)
    DailyStreak.objects.filter(user__in=missing, day__lt=today).delete()
    return saved()


def create_invite(user) -> None:
    """Un código nuevo; el anterior, si había, deja de servir."""
    with transaction.atomic():
        _lock(user.pk)
        if _opted_out(user.pk):
            raise Refused(OPTED_OUT)
        if _friends_count(user) >= MAX_FRIENDS:
            raise Refused(FULL)
        if _mine(user).filter(inviter=user, accepted_on__isnull=True).count() >= MAX_PENDING:
            raise Refused(TOO_MANY_PENDING)
        expires = timezone.now() + timedelta(days=INVITE_DAYS)
        for attempt in range(5):
            try:
                with transaction.atomic():
                    FriendInvite.objects.update_or_create(user=user, defaults={"code": new_code(), "expires_at": expires})
                return
            except IntegrityError:  # Un código repetido, casi imposible: se prueba otro.
                if attempt == 4:
                    raise


def cancel_invite(user) -> None:
    FriendInvite.objects.filter(user=user).delete()


def _request_id(code: str) -> uuid.UUID:
    """El id de la solicitud que deja un código: siempre el mismo, para reconocer al que la repite, y tan imposible de
    adivinar como uno al azar (lleva la clave del servidor)."""
    return uuid.UUID(bytes=salted_hmac("friends.request", code, algorithm="sha256").digest()[:16], version=4)


def redeem(user, typed: str) -> None:
    """`user` usa el código que alguien le dio: queda la solicitud, que esa persona tiene que aceptar. Repetirlo
    deja lo mismo: si la respuesta se perdió en el camino, quien vuelve a mandar su código ya usado no recibe un error
    (salvo que ya hubiera otra solicitud entre los dos: ese código no dejó ninguna que lo recuerde)."""
    code = "".join(typed.split()).replace("-", "").upper()
    if not is_code(code):
        raise Refused(BAD_CODE, 404)
    with transaction.atomic():
        # Sin dueño, el 0, que no es de nadie: un código que no existe hace las mismas consultas que uno de alguien que te
        # bloqueó, y el tiempo de la respuesta tampoco los distingue.
        owner = FriendInvite.objects.filter(code=code).values_list("user_id", flat=True).first() or 0
        _lock(user.pk, owner)
        if _opted_out(user.pk):
            raise Refused(OPTED_OUT)
        # La misma persona con el código que ya usó. Va antes del tope: esa solicitud puede ser la que lo llenó.
        if _mine(user).filter(guest=user, public_id=_request_id(code)).exists():
            return
        # Lo que ocupa lugar a quien pide: sus amistades y lo que ya pidió. Va antes de mirar el código: así la
        # respuesta depende solo de él.
        if _mine(user).filter(Q(accepted_on__isnull=False) | Q(guest=user)).count() >= MAX_FRIENDS:
            raise Refused(FULL)
        # Con las dos personas bloqueadas se vuelve a mirar: otra pudo usarlo mientras tanto.
        invite = FriendInvite.objects.filter(code=code, user_id=owner, user__is_active=True, expires_at__gt=timezone.now()).first()
        blocked = _blocked(user.pk, owner)
        # Quien dejó de compartir ya no tiene código: esto es por si acaso, y responde lo mismo que uno mal escrito. Las dos
        # consultas van siempre, para que el tiempo tampoco los distinga.
        left = _opted_out(owner)
        if invite is None or blocked or left:
            raise Refused(BAD_CODE, 404)
        if owner == user.pk:
            raise Refused(OWN_CODE)
        both = _between(user.pk, owner)
        current = _mine(user).filter(pk__in=both).first()
        if current and current.accepted_on:
            raise Refused(ALREADY)
        if current is None:
            # Una solicitud vencida entre los dos ocuparía el lugar de la pareja.
            both.delete()
            Friendship.objects.create(public_id=_request_id(code), inviter_id=owner, guest=user)
        invite.delete()


def _find(rows, public_id) -> Friendship:
    row = rows.filter(public_id=public_id).first()
    if row is None:
        raise Refused(NOT_FOUND, 404)
    return row


def accept(user, public_id) -> None:
    """La segunda aceptación: solo quien creó el código, y solo una solicitud vigente. Aceptar otra vez la que ya
    aceptó no cambia nada, ni el día desde el que cuentan."""
    received = _mine(user).filter(inviter=user)
    with transaction.atomic():
        row = _find(received, public_id)
        _lock(user.pk, row.guest_id)
        row = _find(received, public_id)  # Mientras esperaba, quien la mandó pudo retirarla.
        if row.accepted_on:
            return
        # Bloquear y dejar de compartir borran la solicitud, así que aquí no debería quedar ninguna: esto es por si acaso.
        if _blocked(user.pk, row.guest_id) or _opted_out(user.pk) or _opted_out(row.guest_id):
            raise Refused(NOT_FOUND, 404)
        if _friends_count(user) >= MAX_FRIENDS:
            raise Refused(FULL)
        if _friends_count(row.guest) >= MAX_FRIENDS:
            raise Refused(CANNOT_ACCEPT)
        # Retirarla no espera el candado: si alcanzó a borrarla, aquí no hay nada que aceptar.
        if not received.filter(pk=row.pk).update(accepted_on=timezone.localdate()):
            raise Refused(NOT_FOUND, 404)


def remove(user, public_id) -> None:
    """Dejar de compartir, rechazar una solicitud o retirar la propia. La borra: no queda registro de con quién se compartió."""
    _find(_mine(user), public_id).delete()


def block(user, public_id) -> None:
    """Corta y bloquea a la otra persona de una amistad o de una solicitud recibida. No de una enviada: quien la mandó
    todavía no sabe a quién, y la lista de bloqueos se lo diría."""
    known = _mine(user).filter(Q(accepted_on__isnull=False) | Q(inviter=user))
    with transaction.atomic():
        row = _find(known, public_id)
        other = row.guest_id if row.inviter_id == user.pk else row.inviter_id
        _lock(user.pk, other)
        FriendBlock.objects.get_or_create(blocker=user, blocked_id=other)
        # Todo lo que haya entre los dos, y no la fila leída antes del candado: mientras esperaba, la otra persona pudo
        # dejarla y pedir otra con un código nuevo.
        _between(user.pk, other).delete()


def stop_sharing(user) -> None:
    """«No quiero compartir mi racha»: termina todo lo que la cuenta comparte o pidió, vigente o vencido, y su código. No se
    le avisa a nadie. Los bloqueos quedan: siguen protegiendo si vuelve a compartir."""
    with transaction.atomic():
        _lock(user.pk)
        FriendOptOut.objects.get_or_create(user=user)
        Friendship.objects.filter(Q(inviter=user) | Q(guest=user)).delete()
        FriendInvite.objects.filter(user=user).delete()
        # Cómo la veían los demás hoy: ya nadie la ve. Si un amigo cargaba su lista en este momento, la de hoy puede volver
        # a guardarse (lo mismo pasa al dejar o bloquear); nadie la ve, y `clear_expired` la borra cuando pasa el día.
        DailyStreak.objects.filter(user=user).delete()


def share_again(user) -> None:
    """Vuelve a poder invitar y usar códigos. No regresa nada de antes: lo de antes se borró."""
    FriendOptOut.objects.filter(user=user).delete()


def unblock(user, public_id) -> None:
    deleted, _ = FriendBlock.objects.filter(blocker=user, public_id=public_id).delete()
    if not deleted:
        raise Refused(NOT_FOUND, 404)


def clear_expired() -> tuple[int, int]:
    """Borra lo vencido, que ya no se muestra ni sirve: cuántos códigos y cuántas solicitudes. Cada borrado es una sola
    consulta con su condición, así que un código que se renueva o una solicitud que se acepta en ese momento queda. También
    las rachas del día de días pasados: la de quien ya no tiene amigos nadie la vuelve a pedir, y no se borraría sola."""
    invites, _ = FriendInvite.objects.filter(expires_at__lte=timezone.now()).delete()
    requests, _ = Friendship.objects.filter(accepted_on__isnull=True, created_at__lte=_requests_since()).delete()
    DailyStreak.objects.filter(day__lt=timezone.localdate()).delete()
    return invites, requests
