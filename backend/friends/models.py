"""Las relaciones entre cuentas para la racha con amigos: quiénes la comparten, el código para invitar, los bloqueos y la
racha de cada uno como la ven los demás durante un día.

La racha compartida no se guarda: se calcula al mirarla con la que cada progreso ya tiene (friends/streak.py). Los ids que
salen por la API no se adivinan (`public_id`): con uno correlativo, cualquiera sabría
cuántas amistades hay y podría ir probando los de otros.
"""

import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Greatest, Least


class Friendship(models.Model):
    """Dos personas que comparten la racha, o que están por hacerlo. Quien usa el código (`guest`) acepta al usarlo; quien
    lo creó (`inviter`), después, viendo quién es. Hasta entonces `accepted_on` está vacío y no se comparte nada."""

    public_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    inviter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="creó el código")
    guest = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="usó el código")
    created_at = models.DateTimeField("solicitada", auto_now_add=True)
    # La racha compartida cuenta desde este día: lo que cada uno jugó antes no era compartido.
    accepted_on = models.DateField("aceptada", null=True, blank=True)

    class Meta:
        verbose_name = "racha compartida"
        verbose_name_plural = "rachas compartidas"
        constraints = [
            models.CheckConstraint(condition=~Q(inviter=F("guest")), name="friendship_two_people"),
            # Una por pareja, la haya empezado quien la haya empezado: dos códigos cruzados a la vez no dejan dos.
            models.UniqueConstraint(Least("inviter", "guest"), Greatest("inviter", "guest"), name="friendship_one_per_pair"),
        ]

    def __str__(self):
        return f"{self.inviter} · {self.guest}"


class FriendInvite(models.Model):
    """El código vigente de una persona: uno a la vez, sirve una vez y vence solo."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="usuario")
    # Tal cual y no su hash: quien lo creó puede volver a leerlo para dárselo a su amigo. Solo sirve para pedir una
    # solicitud que esa misma persona tiene que aceptar.
    code = models.CharField("código", max_length=12, unique=True)
    expires_at = models.DateTimeField("vence")

    class Meta:
        verbose_name = "código para compartir la racha"
        verbose_name_plural = "códigos para compartir la racha"

    def __str__(self):
        return f"Código de {self.user}"


class FriendBlock(models.Model):
    """`blocker` no quiere que `blocked` le vuelva a pedir nada. Corta en los dos sentidos y no se le avisa a nadie."""

    public_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    blocker = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="bloqueó", db_index=False)
    blocked = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="bloqueado")
    created_at = models.DateTimeField("cuándo", auto_now_add=True)

    class Meta:
        verbose_name = "bloqueo"
        verbose_name_plural = "bloqueos"
        constraints = [
            models.CheckConstraint(condition=~Q(blocker=F("blocked")), name="friendblock_two_people"),
            # Empieza por `blocker`: también sirve para listar los suyos, por eso esa clave no lleva índice propio.
            models.UniqueConstraint(fields=["blocker", "blocked"], name="friendblock_once"),
        ]

    def __str__(self):
        return f"{self.blocker} bloqueó a {self.blocked}"


class DailyStreak(models.Model):
    """La racha de una persona como la ven sus amigos durante un día entero: se mira una vez, la primera que alguien
    pregunta, y no cambia hasta el día siguiente. Con la del momento, quien consultara la lista a cada rato sabría a qué hora
    juega el otro. Queda solo la del último día."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="usuario", db_index=False)
    day = models.DateField("día en que se ve")
    # El primer y el último día de la racha; vacíos, sin racha.
    first = models.DateField("desde", null=True)
    last = models.DateField("hasta", null=True)

    class Meta:
        verbose_name = "racha del día"
        verbose_name_plural = "rachas del día"
        # La primera mirada gana: si dos amigos preguntan a la vez, los dos ven la misma.
        constraints = [models.UniqueConstraint(fields=["user", "day"], name="dailystreak_once_a_day")]

    def __str__(self):
        return f"{self.user} · {self.day}"


class FriendOptOut(models.Model):
    """`user` no quiere compartir su racha con nadie: mientras exista esta fila no tiene amistades, solicitudes ni código, y
    nadie le puede pedir nada. Se borra cuando vuelve a querer."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+", verbose_name="usuario")
    created_at = models.DateTimeField("desde", auto_now_add=True)

    class Meta:
        verbose_name = "cuenta que no comparte su racha"
        verbose_name_plural = "cuentas que no comparten su racha"

    def __str__(self):
        return f"{self.user} no comparte su racha"
