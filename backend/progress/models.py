"""El progreso de cada jugador (el `Progress` de `src/core/game.ts`, tal cual) y la XP ganada, para el ranking."""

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
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="xp_events", verbose_name="usuario"
    )
    amount = models.PositiveIntegerField("XP ganada")
    created_at = models.DateTimeField("cuándo", default=timezone.now, db_index=True)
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

    def __str__(self):
        return f"{self.user} +{self.amount} XP"
