"""El progreso de cada jugador (el `Progress` de `src/core/game.ts`, tal cual), la XP ganada, para el ranking, y los
certificados emitidos, con su código público (progress/certification.py)."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class Progress(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="progress", verbose_name="usuario"
    )
    data = models.JSONField("progreso", help_text="El JSON que guarda el navegador, ya validado.")
    # Copia de data["xp"] en una columna: el ranking ordena por ella sin leer el JSON de nadie.
    xp = models.PositiveIntegerField("XP", default=0)
    # Cuándo llegó a la XP actual: desempata el ranking (gana quien llegó primero). No cambia si la XP no cambia.
    xp_changed_at = models.DateTimeField("XP alcanzada", default=timezone.now)
    # La medalla que el jugador destaca (data["look"]["medal"]) con el grado que su progreso respalda, como
    # "pista:grado", o vacía. Se calcula al guardar (progress/economy.py): el ranking la muestra sin leer el JSON de
    # nadie ni el contenido.
    medal = models.CharField(
        "medalla destacada",
        max_length=60,
        blank=True,
        help_text="«pista:grado» (bronce, plata, oro o epica), o vacía si no destaca ninguna o no la respalda.",
    )
    updated_at = models.DateTimeField("actualizado", auto_now=True)

    class Meta:
        verbose_name = "progreso"
        verbose_name_plural = "progresos"
        indexes = [models.Index(fields=["-xp", "xp_changed_at"], name="progress_ranking_idx")]

    def __str__(self):
        return f"{self.user} · {self.xp} XP"


class XpEvent(models.Model):
    """Una subida de XP. El ranking semanal suma las de la semana."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="xp_events",
        verbose_name="usuario",
        # Sin índice propio: xpevent_user_time_idx empieza por user_id y sirve igual para buscar por usuario.
        db_index=False,
    )
    amount = models.PositiveIntegerField("XP ganada")
    created_at = models.DateTimeField("cuándo", default=timezone.now)
    # La primera subida de una cuenta puede traer de golpe lo jugado antes sin cuenta: tiene su propio tope y no
    # cuenta para el de cada hora (progress/store.py), o quien llega con mucha XP no podría guardar durante una hora.
    initial = models.BooleanField(
        "primera subida",
        default=False,
        help_text=(
            "La XP con que llegó el progreso a la cuenta (lo jugado antes sin cuenta). "
            "No cuenta para el tope por hora."
        ),
    )

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "XP ganada"
        verbose_name_plural = "XP ganada"
        indexes = [
            # Las subidas de un jugador en un rango de tiempo: el tope por hora de cada guardado
            # (progress/store.py) y su total de la semana (`me` del ranking). Con solo user_id se leían todas las
            # subidas de su historia para quedarse con las de la última hora.
            models.Index(fields=["user", "created_at"], name="xpevent_user_time_idx"),
            # El ranking semanal suma por jugador las subidas desde el lunes: con user_id y amount en el índice, la
            # suma sale del índice sin ir a la tabla (en PostgreSQL, ~40 % menos con una semana de ~100.000 subidas).
            models.Index(fields=["created_at", "user", "amount"], name="xpevent_week_idx"),
        ]

    def __str__(self):
        return f"{self.user} +{self.amount} XP"


class Certificate(models.Model):
    """Un certificado emitido: el de una pista, a nombre de quien lo reclamó. Se comprueba por su código, que es público."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="certificates", verbose_name="usuario"
    )
    track_id = models.CharField("pista", max_length=50)
    code = models.CharField("código", max_length=12, unique=True)
    name = models.CharField("nombre en el certificado", max_length=60)
    # La fecha del certificado: cuándo lo reclamó en el navegador (la que anotó el progreso), no cuándo llegó aquí.
    issued_at = models.DateTimeField("reclamado")
    created_at = models.DateTimeField("emitido", auto_now_add=True)

    class Meta:
        ordering = ["-issued_at", "-id"]
        verbose_name = "certificado"
        verbose_name_plural = "certificados"
        constraints = [models.UniqueConstraint(fields=["user", "track_id"], name="certificate_one_per_track")]

    def __str__(self):
        return f"{self.name} · {self.track_id} · {self.code}"
