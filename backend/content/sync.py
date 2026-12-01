"""Las semillas: el contenido en archivos JSON, uno por pista, más `order.json` con el orden de las pistas.

`import_seeds` deja la base igual a las semillas (crea, actualiza y borra lo que ya no está) y `export_seeds` hace lo
inverso. `import_if_changed` es lo que corre el contenedor al arrancar: importa solo si las semillas cambiaron desde la
última importación (`ContentImport`), así un `git pull` con contenido nuevo llega solo y un reinicio no pisa el admin.
Importar y luego exportar reproduce los archivos byte a byte: tienen la forma y el orden de claves de la API, en
UTF-8, con sangría de 2 espacios y un salto de línea al final (lo mismo que `JSON.stringify(x, null, 2)`).
"""

import hashlib
import json
import zlib
from dataclasses import dataclass, field
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import connection, transaction

from . import version
from .models import ContentImport, Exercise, Level, Track, World
from .serializers import all_tracks, track_to_dict

ORDER_FILE = "order.json"
# Cuántas importaciones se recuerdan (con lo que cada una reemplazó, si guardó algo). Las más viejas se borran.
KEEP_IMPORTS = 10
# El candado de la importación al arrancar: con varias réplicas, importa una y las demás ven que ya está hecho.
IMPORT_LOCK_ID = zlib.crc32(b"poliglota:import-content")


def default_dir() -> Path:
    return Path(settings.BASE_DIR) / "content" / "seeds"


class SeedError(Exception):
    """Las semillas no se pueden importar. Lleva la lista de problemas, cada uno con dónde está."""

    def __init__(self, errors: list[str]):
        super().__init__("\n".join(errors))
        self.errors = errors


def dump(value) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


# ── Exportar ──────────────────────────────────────────────────────────────────


def export_seeds(directory: Path, tracks: list[dict] | None = None) -> tuple[list[str], list[str]]:
    """Escribe las semillas. Devuelve los ids de las pistas escritas y los archivos viejos que borró.

    Por omisión, las pistas de la base; con `tracks`, esas (por ejemplo, lo que reemplazó una importación).

    Exportar borra los .json de pistas que ya no existen, así que solo escribe en una carpeta nueva, vacía de .json o
    que ya tiene un order.json (una carpeta de semillas). Si no, lanza SeedError sin tocar nada: un --dir equivocado
    no puede pisar ni borrar los .json de otra cosa, tampoco al correrlo una segunda vez.
    """
    if directory.is_dir() and not (directory / ORDER_FILE).is_file():
        others = sorted(path.name for path in directory.glob("*.json"))
        if others:
            shown = ", ".join(others[:5]) + (f" y {len(others) - 5} más" if len(others) > 5 else "")
            raise SeedError(
                [
                    f"No exporto a {directory}: tiene archivos .json ({shown}) pero no {ORDER_FILE}, así que no parece "
                    "una carpeta de semillas y exportar los pisaría o borraría. Revisa --dir; si de verdad es la "
                    f"carpeta de las semillas, crea un {ORDER_FILE} con [] y vuelve a correrlo."
                ]
            )
    directory.mkdir(parents=True, exist_ok=True)
    files = _files(database_tracks() if tracks is None else tracks)
    ids = json.loads(files[ORDER_FILE])
    for name, text in files.items():
        _write(directory / name, text)
    # Una pista borrada en el admin tiene que desaparecer también de las semillas; si no, volvería al importar.
    removed = []
    for path in sorted(directory.glob("*.json")):
        if path.name != ORDER_FILE and path.stem not in ids:
            path.unlink()
            removed.append(path.name)
    return ids, removed


def database_tracks() -> list[dict]:
    """Las pistas de la base, en orden y con la forma de las semillas."""
    return [track_to_dict(track) for track in all_tracks()]


def _files(tracks: list[dict]) -> dict[str, str]:
    """Las semillas de estas pistas: nombre de archivo → texto, tal como las escribe `export_seeds`."""
    files = {f"{track['id']}.json": dump(track) for track in tracks}
    files[ORDER_FILE] = dump([track["id"] for track in tracks])
    return files


# ── Huellas ───────────────────────────────────────────────────────────────────


def _fingerprint(files: dict[str, bytes]) -> str:
    digest = hashlib.sha256()
    for name in sorted(files):
        data = files[name]
        digest.update(f"{name}\0{len(data)}\0".encode())
        digest.update(data)
    return digest.hexdigest()


def seeds_fingerprint(directory: Path) -> str:
    """La huella de una carpeta de semillas: cambia si cambia cualquier .json (o si se agrega o se quita uno)."""
    return _fingerprint({path.name: path.read_bytes() for path in directory.glob("*.json")})


def content_fingerprint(tracks: list[dict] | None = None) -> str:
    """La huella que tendrían las semillas exportadas de la base (o de `tracks`). Importar y exportar da los mismos
    bytes, así que una base recién importada tiene la huella de sus semillas."""
    files = _files(database_tracks() if tracks is None else tracks)
    return _fingerprint({name: text.encode("utf-8") for name, text in files.items()})


def _write(path: Path, text: str) -> None:
    # Saltos de línea \n en cualquier sistema: si no, en Windows cambiaría cada línea del archivo.
    path.write_text(text, encoding="utf-8", newline="\n")


# ── Leer y revisar la forma ───────────────────────────────────────────────────

TRACK_KEYS = ("id", "name", "glyph", "color", "tagline", "syntax", "area", "worlds")
WORLD_KEYS = ("id", "title", "description", "levels")
LEVEL_KEYS = ("id", "title", "lesson", "exercises")
EXERCISE_KEYS = ("kind", "prompt", "explain")


def read_seeds(directory: Path) -> list[dict]:
    """Lee y revisa la forma de las semillas, sin tocar la base. Lanza SeedError con todo lo que encuentre."""
    order_path = directory / ORDER_FILE
    if not order_path.is_file():
        raise SeedError([f"No encuentro {order_path}."])
    order = _load(order_path)
    if not isinstance(order, list) or not all(isinstance(item, str) for item in order):
        raise SeedError([f"{ORDER_FILE}: tiene que ser una lista con los ids de las pistas."])
    errors = []
    if len(set(order)) != len(order):
        errors.append(f"{ORDER_FILE}: hay ids de pista repetidos.")
    present = {path.stem for path in directory.glob("*.json") if path.name != ORDER_FILE}
    for name in sorted(present - set(order)):
        errors.append(f"{name}.json: la pista no está en {ORDER_FILE} (agrégala o borra el archivo).")
    tracks = []
    for track_id in order:
        if track_id not in present:
            errors.append(f"{ORDER_FILE}: falta el archivo {track_id}.json.")
            continue
        data = _load(directory / f"{track_id}.json")
        _check_track(data, track_id, errors)
        tracks.append(data)
    if errors:
        raise SeedError(errors)
    return tracks


def _load(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise SeedError([f"{path.name}: no se puede leer como JSON ({exc})."]) from None


def _check_keys(obj, required, optional, where: str, errors: list[str], extra_ok: bool = False) -> bool:
    """Reporta lo que falta y lo que sobra. Devuelve si se puede seguir revisando adentro (objeto y nada falta)."""
    if not isinstance(obj, dict):
        errors.append(f"{where}: tiene que ser un objeto.")
        return False
    complete = True
    for key in required:
        if key not in obj:
            errors.append(f"{where}: falta «{key}».")
            complete = False
    if not extra_ok:
        for key in obj:
            if key not in required and key not in optional:
                errors.append(f"{where}: campo desconocido «{key}».")
    return complete


def _check_strings(obj: dict, keys, where: str, errors: list[str]) -> None:
    for key in keys:
        if key in obj and not isinstance(obj[key], str):
            errors.append(f"{where}: «{key}» tiene que ser texto.")


def _check_list(obj: dict, key: str, where: str, errors: list[str]) -> list:
    value = obj.get(key)
    if not isinstance(value, list):
        errors.append(f"{where}: «{key}» tiene que ser una lista.")
        return []
    return value


def _check_track(data, track_id: str, errors: list[str]) -> None:
    where = f"{track_id}.json"
    if not _check_keys(data, TRACK_KEYS, (), where, errors):
        return
    _check_strings(data, TRACK_KEYS[:-1], where, errors)
    if data["id"] != track_id:
        errors.append(f"{where}: el id de la pista es «{data['id']}» y tendría que ser «{track_id}», como el archivo.")
    world_ids, level_ids = set(), set()
    for w, world in enumerate(_check_list(data, "worlds", where, errors)):
        where_w = f"{where} › mundo {w + 1}"
        if not _check_keys(world, WORLD_KEYS, (), where_w, errors):
            continue
        _check_strings(world, WORLD_KEYS[:-1], where_w, errors)
        where_w = f"{where} › mundo «{world['id']}»"
        if world["id"] in world_ids:
            errors.append(f"{where_w}: id de mundo repetido en la pista.")
        world_ids.add(world["id"])
        for n, level in enumerate(_check_list(world, "levels", where_w, errors)):
            where_l = f"{where_w} › nivel {n + 1}"
            if not _check_keys(level, LEVEL_KEYS, ("demo", "boss"), where_l, errors):
                continue
            _check_strings(level, LEVEL_KEYS[:-1], where_l, errors)
            where_l = f"{where_w} › nivel «{level['id']}»"
            if "boss" in level and not isinstance(level["boss"], bool):
                errors.append(f"{where_l}: «boss» tiene que ser true o false.")
            if level["id"] in level_ids:
                errors.append(f"{where_l}: id de nivel repetido en la pista (los ids de nivel no se repiten).")
            level_ids.add(level["id"])
            for e, exercise in enumerate(_check_list(level, "exercises", where_l, errors)):
                where_e = f"{where_l} › ejercicio {e + 1}"
                # Los campos propios de cada tipo los revisa Exercise.clean() al importar.
                if _check_keys(exercise, EXERCISE_KEYS, (), where_e, errors, extra_ok=True):
                    _check_strings(exercise, EXERCISE_KEYS + ("hint",), where_e, errors)


# ── Importar ──────────────────────────────────────────────────────────────────


@dataclass
class ImportSummary:
    seen: dict[str, int] = field(default_factory=lambda: {"tracks": 0, "worlds": 0, "levels": 0, "exercises": 0})
    deleted: dict[str, int] = field(default_factory=lambda: {"tracks": 0, "worlds": 0, "levels": 0, "exercises": 0})
    # La fila del registro de esta importación; si `record.previous` no está vacío, guardó lo que reemplazó.
    record: ContentImport | None = None


def import_seeds(directory: Path) -> ImportSummary:
    """Deja la base igual a las semillas, en una transacción: si algo no valida, no cambia nada.

    Anota la importación en `ContentImport`. Si la base tenía algo que no venía de las semillas de la importación
    anterior (cambios del admin, o una base sin registro), lo guarda en esa fila antes de pisarlo.
    """
    tracks = read_seeds(directory)
    fingerprint = seeds_fingerprint(directory)
    importer = _Importer()
    # Cada fila guardada cambiaría la versión del contenido (content/version.py): una importación son miles. Se
    # cambia una vez, al final y en la misma transacción; si algo no valida, ni eso.
    with transaction.atomic(), version.one_change():
        previous = _replaced(fingerprint)
        importer.run(tracks)
        if importer.errors:
            raise SeedError(importer.errors)  # Sale de la transacción y la deshace.
        importer.summary.record = _log_import(fingerprint, previous)
    return importer.summary


@dataclass
class AutoImport:
    """Qué hizo el arranque: `unchanged` (las semillas no cambiaron), `same` (cambiaron, pero la base ya era igual)
    o `imported`."""

    outcome: str
    record: ContentImport
    summary: ImportSummary | None = None


def import_if_changed(directory: Path) -> AutoImport:
    """Importa las semillas si cambiaron desde la última importación. Una base vacía siempre se importa.

    Si las semillas son las mismas, no toca nada aunque la base sea distinta: eso son cambios del admin, y un
    reinicio no los pisa. Llegan semillas nuevas con un `git pull` y un `docker compose up -d --build`.
    """
    fingerprint = seeds_fingerprint(directory)
    with transaction.atomic():
        _lock_imports()
        if Track.objects.exists():
            last = ContentImport.objects.first()
            if last is not None and last.seeds_hash == fingerprint:
                return AutoImport("unchanged", last)
            # Una base cargada antes de que existiera el registro, o con semillas que ya eran estas: basta anotarlo.
            if content_fingerprint() == fingerprint:
                return AutoImport("same", _log_import(fingerprint, ""))
        summary = import_seeds(directory)
        return AutoImport("imported", summary.record, summary)


def _lock_imports() -> None:
    """Con varias réplicas arrancando juntas, una importa y las demás esperan (el candado se suelta al terminar la
    transacción) y después ven que ya está hecho. Sin el tope de 10 s por consulta: la importación tarda más."""
    if connection.vendor != "postgresql":
        return  # SQLite es un archivo de una sola máquina: no hay réplicas.
    with connection.cursor() as cursor:
        cursor.execute("SELECT set_config('statement_timeout', '0', true), set_config('lock_timeout', '600s', true)")
        cursor.execute("SELECT pg_advisory_xact_lock(%s)", [IMPORT_LOCK_ID])


def _replaced(fingerprint: str) -> str:
    """Lo que esta importación va a reemplazar, como texto JSON, si no se puede sacar de git; si no, vacío.

    La base sale de git si es igual a las semillas de la importación anterior (o a las que se importan ahora). Si no
    (se editó en el admin, o la base no tiene registro), se guarda: importar borra lo que no está en las semillas.
    """
    if not Track.objects.exists():
        return ""
    tracks = database_tracks()
    current = content_fingerprint(tracks)
    last = ContentImport.objects.first()
    if current == fingerprint or (last is not None and last.seeds_hash == current):
        return ""
    return json.dumps(tracks, ensure_ascii=False)


def _log_import(fingerprint: str, previous: str) -> ContentImport:
    record = ContentImport.objects.create(seeds_hash=fingerprint, previous=previous)
    old = list(ContentImport.objects.values_list("pk", flat=True)[KEEP_IMPORTS:])
    if old:
        ContentImport.objects.filter(pk__in=old).delete()
    return record


class _Importer:
    """Sincroniza por id: pistas por su id, mundos y niveles por su id dentro de la pista (un nivel que cambió de
    mundo conserva su fila) y ejercicios por su posición dentro del nivel.

    Escribe por lotes: por pista, una lectura de sus mundos, otra de sus niveles y otra de sus ejercicios, y un
    `bulk_create` y un `bulk_update` por modelo. Fila por fila eran ~9000 consultas para el contenido entero (además,
    cada `full_clean` revisaba con otra consulta que el padre existiera: aquí no, porque el padre es el que se acaba de
    guardar): con la base al otro lado de internet (Supabase, desde el mini PC de PantherIA), ~12 min. Los lotes no
    mandan señales: la versión del contenido la cambia `one_change()`, una vez, al final de la importación.
    """

    BATCH = 500

    def __init__(self):
        self.errors: list[str] = []
        self.summary = ImportSummary()

    def run(self, tracks: list[dict]) -> None:
        existing = {track.slug: track for track in Track.objects.all()}
        for position, data in enumerate(tracks):
            track = existing.pop(data["id"], None) or Track(slug=data["id"])
            track.name = data["name"]
            track.glyph = data["glyph"]
            track.color = data["color"]
            track.tagline = data["tagline"]
            track.syntax = data["syntax"]
            track.area = data["area"]
            track.order = position
            self.summary.seen["tracks"] += 1
            if self._valid(track, f"{data['id']}.json"):
                track.save()
                self._sync_worlds(track, data["worlds"], f"{data['id']}.json")
        for track in existing.values():
            self._count_deleted(track.delete())

    def _sync_worlds(self, track: Track, worlds: list[dict], where: str) -> None:
        existing_worlds = {world.slug: world for world in track.worlds.all()}
        existing_levels = {level.slug: level for level in Level.objects.filter(world__track=track)}
        existing_exercises: dict[int, list[Exercise]] = {}
        # Por nivel y en el orden de `level.exercises.all()` (el del modelo): se reusan por posición.
        for exercise in Exercise.objects.filter(level__world__track=track).order_by("level_id", "order", "id"):
            existing_exercises.setdefault(exercise.level_id, []).append(exercise)

        valid_worlds = []
        for w, data in enumerate(worlds):
            world = existing_worlds.pop(data["id"], None) or World(track=track, slug=data["id"])
            world.title = data["title"]
            world.description = data["description"]
            world.order = w
            self.summary.seen["worlds"] += 1
            where_w = f"{where} › mundo «{data['id']}»"
            if self._valid(world, where_w, exclude=["track"]):
                valid_worlds.append((world, data, where_w))
        self._write(World, [world for world, _, _ in valid_worlds], ["title", "description", "order"])

        valid_levels = []
        for world, data, where_w in valid_worlds:
            for n, level_data in enumerate(data["levels"]):
                level = existing_levels.pop(level_data["id"], None) or Level(slug=level_data["id"])
                level.world = world
                level.title = level_data["title"]
                level.lesson = level_data["lesson"]
                level.demo = level_data.get("demo")
                level.boss = level_data.get("boss", False)
                level.order = n
                self.summary.seen["levels"] += 1
                where_l = f"{where_w} › nivel «{level_data['id']}»"
                if self._valid(level, where_l, exclude=["world"]):
                    valid_levels.append((level, level_data, where_l))
        level_fields = ["world", "title", "lesson", "demo", "boss", "order"]
        self._write(Level, [level for level, _, _ in valid_levels], level_fields)

        valid_exercises, leftover = [], []
        for level, level_data, where_l in valid_levels:
            existing = existing_exercises.get(level.pk, [])
            for i, data in enumerate(level_data["exercises"]):
                exercise = existing[i] if i < len(existing) else Exercise(level=level)
                exercise.order = i
                exercise.kind = data["kind"]
                exercise.prompt = data["prompt"]
                exercise.explain = data["explain"]
                exercise.hint = data.get("hint", "")
                exercise.data = {k: v for k, v in data.items() if k not in EXERCISE_KEYS and k != "hint"}
                self.summary.seen["exercises"] += 1
                if self._valid(exercise, f"{where_l} › ejercicio {i + 1}", exclude=["level"]):
                    valid_exercises.append(exercise)
            leftover += existing[len(level_data["exercises"]) :]
        self._write(Exercise, valid_exercises, ["order", "kind", "prompt", "explain", "hint", "data"])

        # Lo que sobra, después de escribir: los niveles que cambiaron de mundo ya se movieron, así que borrar un
        # mundo ya no se los lleva. Primero los ejercicios, después los niveles y al final los mundos.
        for model, rows in ((Exercise, leftover), (Level, existing_levels.values()), (World, existing_worlds.values())):
            pks = [row.pk for row in rows]
            if pks:
                self._count_deleted(model.objects.filter(pk__in=pks).delete())

    def _valid(self, obj, where: str, exclude: list[str] | None = None) -> bool:
        # La unicidad ya se revisó sobre las semillas, y revisarla aquí fila por fila chocaría con estados
        # intermedios de la sincronización; la base la vuelve a exigir al guardar. El padre (`exclude`) es el que se
        # acaba de guardar: revisar que existe sería una consulta más por fila.
        try:
            obj.full_clean(exclude=exclude, validate_unique=False, validate_constraints=False)
        except ValidationError as exc:
            for name, messages in exc.message_dict.items():
                label = "" if name == "__all__" else f" › {name}"
                for message in messages:
                    self.errors.append(f"{where}{label}: {message}")
            return False
        return True

    def _write(self, model, rows: list, fields: list[str]) -> None:
        """Las filas nuevas con un `bulk_create` (que les deja su id: los hijos lo necesitan) y las que ya estaban con
        un `bulk_update`, de a BATCH."""
        new = [row for row in rows if row.pk is None]
        old = [row for row in rows if row.pk is not None]
        if new:
            model.objects.bulk_create(new, batch_size=self.BATCH)
            if any(row.pk is None for row in new):
                raise RuntimeError(f"La base no devolvió los ids de {model.__name__} creados: sin ellos, no hay lotes.")
        if old:
            model.objects.bulk_update(old, fields, batch_size=self.BATCH)

    def _count_deleted(self, result: tuple[int, dict[str, int]]) -> None:
        names = {"content.Track": "tracks", "content.World": "worlds", "content.Level": "levels"}
        names["content.Exercise"] = "exercises"
        for label, count in result[1].items():
            if label in names:
                self.summary.deleted[names[label]] += count
