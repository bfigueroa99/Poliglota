"""El contenido como lo ve el frontend: cada pista con la forma exacta de `Track` en `src/core/types.ts`.

Lo usan la API (`GET /api/tracks/` y `GET /api/tracks/<id>/`) y `export_content`, así que las semillas y la API tienen
siempre la misma forma y el mismo orden de claves. El resumen (`GET /api/tracks/?summary=1`) es la misma pista con
cada nivel reducido a lo que necesita el mapa, sin lecciones ni ejercicios.
"""

from django.db.models import Count, Prefetch, QuerySet

from . import demo_rules, exercise_rules
from .models import Exercise, Level, Track, World


def all_tracks() -> QuerySet[Track]:
    """Todas las pistas en orden, con su contenido traído en cuatro consultas (una por tabla)."""
    return Track.objects.prefetch_related("worlds__levels__exercises")


def summary_tracks() -> QuerySet[Track]:
    """Todas las pistas en orden para el resumen, en tres consultas: los ejercicios solo se cuentan, y las lecciones y
    sus animaciones (lo que más pesa junto con los ejercicios) ni se leen."""
    # Con un Count, Django ya no aplica el orden de Meta (la consulta lleva GROUP BY): hay que pedirlo. Sin esto,
    # PostgreSQL devuelve los niveles en cualquier orden (SQLite, por casualidad, en el de inserción).
    levels = Level.objects.annotate(exercise_count=Count("exercises")).defer("lesson", "demo").order_by("order", "id")
    return Track.objects.prefetch_related("worlds", Prefetch("worlds__levels", queryset=levels))


def exercise_to_dict(exercise: Exercise) -> dict:
    out = {"kind": exercise.kind, "prompt": exercise.prompt, "explain": exercise.explain}
    if exercise.hint:
        out["hint"] = exercise.hint
    data = exercise.data if isinstance(exercise.data, dict) else {}
    out.update(exercise_rules.ordered(exercise.kind, data))
    return out


def level_to_dict(level: Level) -> dict:
    out = {"id": level.slug, "title": level.title, "lesson": level.lesson}
    if level.demo is not None:
        # En el orden de la API: PostgreSQL (jsonb) no guarda el orden de las claves.
        out["demo"] = demo_rules.ordered(level.demo)
    if level.boss:
        out["boss"] = True
    out["exercises"] = [exercise_to_dict(e) for e in level.exercises.all()]
    return out


def world_to_dict(world: World) -> dict:
    return {
        "id": world.slug,
        "title": world.title,
        "description": world.description,
        "levels": [level_to_dict(level) for level in world.levels.all()],
    }


def _track_fields(track: Track) -> dict:
    """Los datos de la pista sin sus mundos; `worlds` va después, como en el tipo `Track`."""
    return {
        "id": track.slug,
        "name": track.name,
        "glyph": track.glyph,
        "color": track.color,
        "tagline": track.tagline,
        "syntax": track.syntax,
        "area": track.area,
    }


def track_to_dict(track: Track) -> dict:
    return {**_track_fields(track), "worlds": [world_to_dict(world) for world in track.worlds.all()]}


def level_summary_to_dict(level: Level) -> dict:
    """`{id, title, boss?, exerciseCount}`. Necesita el `exercise_count` que anota `summary_tracks`."""
    out = {"id": level.slug, "title": level.title}
    if level.boss:
        out["boss"] = True
    out["exerciseCount"] = level.exercise_count
    return out


def track_summary_to_dict(track: Track) -> dict:
    """La pista como en `track_to_dict`, en el mismo orden de claves, con los niveles resumidos."""
    out = _track_fields(track)
    out["worlds"] = [
        {
            "id": world.slug,
            "title": world.title,
            "description": world.description,
            "levels": [level_summary_to_dict(level) for level in world.levels.all()],
        }
        for world in track.worlds.all()
    ]
    return out
