"""Las certificaciones: qué pide el servidor para emitir el certificado de una pista y cómo se le da su código público.

El navegador decide cuándo se puede reclamar (`src/core/certification.ts`) y anota el reclamo en el progreso
(`certificates`). El servidor no le cree al botón: emite el certificado solo si el progreso que tiene guardado lo
respalda, mirando el contenido de la pista (sus niveles), los proyectos que pide (sus talleres y labs, con todos sus
pasos) y el examen aprobado; un mundo, un nivel o un taller que llegó después de que se aprobó el examen no se pide. El
examen lo corrige el navegador, así que el servidor no puede saber si la nota es cierta; sí rechaza un examen que se
dice aprobado con una nota que no aprueba, y una fecha de reclamo que no pudo ocurrir. El código que da es lo único que
se comparte: con él cualquiera ve el nombre elegido, la pista y la fecha, y nada más de la cuenta.

Los talleres que pide cada pista, las fechas del contenido nuevo, el largo del examen y el del nombre están escritos
dos veces, aquí y en el navegador (`src/workshops/list.ts`, `src/core/certification.ts` y `src/core/exams.ts`);
`progress/tests/fixtures/certificacion.json`, que corren las pruebas de los dos lados, los ata.
"""

import secrets
from datetime import UTC, datetime

from content.models import Level, Track

# Los talleres y labs de cada pista con su número de pasos: un taller está terminado con todos sus pasos aprobados.
WORKSHOPS = {
    "bitacora-de-a-bordo": ("javascript", 8),
    "ficha-de-tripulante": ("javascript", 1),
    "inventario-de-la-bodega": ("javascript", 10),
    "raciones-del-viaje": ("javascript", 1),
    "manifiesto-de-carga": ("typescript", 10),
    "control-de-acoplamiento": ("typescript", 1),
    "calculadora-de-combustible": ("python", 9),
    "turnos-de-guardia": ("python", 1),
    "lecturas-de-sensores": ("python", 9),
    "registro-de-averias": ("python", 1),
    "la-bodega-en-tablas": ("sql", 10),
    "horas-de-vuelo": ("sql", 1),
    "ficha-de-la-nave": ("html-css", 8),
    "tablero-de-la-bahia": ("html-css", 1),
    "panel-de-la-tripulacion": ("react", 8),
    "botiquin-de-a-bordo": ("react", 1),
}
# Desde cuándo pide la certificación un taller que llegó después de ella: quien aprobó el examen antes no lo necesita.
# Sin esto, quien aprobó y todavía no tenía su código (o reclamó sin cuenta) se quedaba con un 409 que la app no le
# explicaba. `None` mientras está solo en dev: no se le pide a nadie hasta que `loop.py fechar`, al promover, le pone la
# fecha de la promoción (#254); así el error, si lo hay, es no pedir. Es `since` en src/workshops/list.ts y en el fixture.
WORKSHOP_SINCE: dict[str, datetime | None] = {
    "manifiesto-de-carga": datetime(2026, 12, 29, tzinfo=UTC),
    "control-de-acoplamiento": datetime(2026, 12, 29, tzinfo=UTC),
    "lecturas-de-sensores": datetime(2026, 12, 29, tzinfo=UTC),
    "registro-de-averias": datetime(2026, 12, 29, tzinfo=UTC),
    "la-bodega-en-tablas": datetime(2026, 12, 29, tzinfo=UTC),
    "horas-de-vuelo": datetime(2026, 12, 29, tzinfo=UTC),
    "ficha-de-la-nave": None,
    "tablero-de-la-bahia": None,
    "panel-de-la-tripulacion": None,
    "botiquin-de-a-bordo": None,
}
# Lo mismo para el contenido que llega a una pista que ya certifica: un mundo entero (`pista/mundo`) o un nivel suelto
# (`pista/nivel`, la clave del progreso). Son WORLD_SINCE y LEVEL_SINCE en src/core/certification.ts y en el fixture;
# progress/tests/fixtures/publicado.json (lo que ya está en master) hace fallar la puerta si algo nuevo llega sin fecha.
WORLD_SINCE: dict[str, datetime | None] = {
    "bash/texto-y-procesos": datetime(2026, 12, 29, tzinfo=UTC),
    "c/bits-enums-y-archivos": datetime(2026, 12, 29, tzinfo=UTC),
    "cpp/plantillas-y-la-stl": datetime(2026, 12, 31, tzinfo=UTC),
    "git/investigar-la-historia": datetime(2026, 12, 31, tzinfo=UTC),
    "html-css/accesible-y-adaptable": None,
    "ia/buscar-en-tus-documentos": datetime(2026, 12, 29, tzinfo=UTC),
    "java/lambdas-streams-y-optional": datetime(2026, 12, 31, tzinfo=UTC),
    "javascript/colecciones-y-sintaxis-moderna": datetime(2026, 12, 29, tzinfo=UTC),
    "kotlin/interfaces-sealed-y-object": None,
    "kotlin/mapas-conjuntos-y-alcance": None,
    "linux/discos-y-tareas": None,
    "nodejs/eventos-streams-y-senales": None,
    "pandas/remodelar": None,
    "postgresql/transacciones-y-concurrencia": None,
    "sql/consultas-de-verdad": datetime(2026, 12, 29, tzinfo=UTC),
    "typescript/tipos-que-calculan": datetime(2026, 12, 29, tzinfo=UTC),
}
LEVEL_SINCE: dict[str, datetime | None] = {}
EXAM_SIZE = 20
EXAM_PASS = 18
NAME_MIN = 2
NAME_MAX = 60
# La certificación salió el 1 de diciembre de 2026 (el día antes, en UTC, por los husos de América): un reclamo anterior
# no lo anotó la app. Con el año 2000 se fechaba un certificado antes de que existiera, y con el 9999 (o el 0001) y un
# huso de 14 horas, la fila no se podía guardar ni leer en PostgreSQL (500 en el admin y al comprobar el código).
CLAIMS_SINCE = datetime(2026, 11, 30, tzinfo=UTC)

# Sin 0, 1, I, L ni O, que se confunden al copiarlos a mano: 31 símbolos, 10 de largo (unos 50 bits).
CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
CODE_LENGTH = 10


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def is_code(text: str) -> bool:
    return len(text) == CODE_LENGTH and all(ch in CODE_ALPHABET for ch in text)


def pass_mark(total: int) -> int:
    """Lo que se aprueba con un examen de `total` preguntas: el 90 %, redondeado hacia arriba (passMark en exams.ts)."""
    return -(-total * EXAM_PASS // EXAM_SIZE)


def exam_passed(exam) -> bool:
    """El examen está aprobado y su mejor nota lo respalda. Al juntar dispositivos queda la mejor nota y la primera vez
    aprobado (mergeExams), así que una nota guardada con `passedAt` siempre aprueba si salió de la app."""
    if not isinstance(exam, dict) or not exam.get("passedAt"):
        return False
    best, total = exam.get("best"), exam.get("total")
    if not all(isinstance(n, int) and not isinstance(n, bool) for n in (best, total)):
        return False
    return 0 < total and pass_mark(total) <= best <= total


def _instant(text) -> datetime | None:
    try:
        at = datetime.fromisoformat(text) if isinstance(text, str) else None
    except ValueError:
        return None
    return at if at is not None and at.tzinfo is not None else None


def _passed(passed_at) -> datetime | None:
    """Cuándo se aprobó el examen, si se puede leer y ya pasó: una fecha futura no exime de nada (se pide todo)."""
    passed = _instant(passed_at)
    return passed if passed is not None and passed <= datetime.now(UTC) else None


def _not_required(table: dict[str, datetime | None], key: str, passed: datetime | None) -> bool:
    """Si la certificación no pide algo que llegó después: con `None` (sin publicar), a nadie; con una fecha, a quien
    aprobó el examen antes. Lo que no está en la tabla es de antes y se pide siempre (notRequired en list.ts)."""
    if key not in table:
        return False
    since = table[key]
    return since is None or (passed is not None and passed < since)


def workshops_of(track_id: str, passed_at: str | None = None) -> dict[str, int]:
    """Los talleres y labs que pide la certificación de una pista, con sus pasos. Con `passed_at` (cuándo se aprobó el
    examen), sin los que llegaron después (`WORKSHOP_SINCE`); los que no se publican aún, a nadie."""
    passed = _passed(passed_at)
    return {
        wid: steps
        for wid, (track, steps) in WORKSHOPS.items()
        if track == track_id and not _not_required(WORKSHOP_SINCE, wid, passed)
    }


def levels_of(track: Track, passed_at: str | None = None) -> list[str]:
    """Los niveles que pide la certificación de una pista. Con `passed_at`, sin los que llegaron después (los de un
    mundo en WORLD_SINCE o los de LEVEL_SINCE posteriores a esa fecha), como `workshops_of`."""
    passed = _passed(passed_at)
    rows = Level.objects.filter(world__track=track).values_list("slug", "world__slug")
    return [
        slug
        for slug, world in rows
        if not _not_required(WORLD_SINCE, f"{track.slug}/{world}", passed)
        and not _not_required(LEVEL_SINCE, f"{track.slug}/{slug}", passed)
    ]


def missing_for(track: Track, data: dict) -> list[str]:
    """Lo que le falta al progreso guardado para emitir el certificado de la pista, en español. Vacía si está todo."""
    track_id = track.slug
    problems = []
    if track_id not in (data.get("certificates") or {}):
        problems.append("Todavía no está reclamado en tu progreso.")
    exam = (data.get("exams") or {}).get(track_id)
    if not exam_passed(exam):
        problems.append("Falta aprobar el examen.")
    passed_at = exam.get("passedAt") if isinstance(exam, dict) else None
    levels = data.get("levels") or {}
    pending = [slug for slug in levels_of(track, passed_at) if f"{track_id}/{slug}" not in levels]
    if pending:
        problems.append(f"Faltan {len(pending)} nivel(es) de la pista.")
    workshops = data.get("workshops") or {}
    unfinished = [wid for wid, steps in workshops_of(track_id, passed_at).items() if (workshops.get(wid) or {}).get("steps", 0) < steps]
    if unfinished:
        problems.append(f"Faltan {len(unfinished)} taller(es) o lab(s).")
    return problems


def claimed_at(data: dict, track_id: str, now: datetime) -> datetime | None:
    """Cuándo se reclamó en el navegador (la fecha del certificado), si se puede leer y pudo ocurrir: desde que existe
    la certificación hasta `now`. Si no, None, y el certificado lleva la fecha de la emisión."""
    at = ((data.get("certificates") or {}).get(track_id) or {}).get("at")
    try:
        claimed = datetime.fromisoformat(at) if isinstance(at, str) else None
    except ValueError:
        return None
    # Sin huso, la fecha no se puede comparar (la validación pide uno, pero el progreso guardado podría ser anterior).
    if claimed is None or claimed.tzinfo is None or not CLAIMS_SINCE <= claimed <= now:
        return None
    return claimed


def public(cert) -> dict:
    """Lo que ve cualquiera con el código: el nombre elegido, la pista y la fecha."""
    track = Track.objects.filter(slug=cert.track_id).values_list("name", flat=True).first()
    return {
        "code": cert.code,
        "name": cert.name,
        "track": cert.track_id,
        "trackName": track or cert.track_id,
        "issuedAt": cert.issued_at,
    }
