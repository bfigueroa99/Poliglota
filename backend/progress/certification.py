"""Las certificaciones: qué pide el servidor para emitir el certificado de una pista y cómo se le da su código público.

El navegador decide cuándo se puede reclamar (`src/core/certification.ts`) y anota el reclamo en el progreso
(`certificates`). El servidor no le cree al botón: emite el certificado solo si el progreso que tiene guardado lo
respalda, mirando el contenido de la pista (todos sus niveles), los proyectos que pide (sus talleres y labs, con
todos sus pasos) y el examen aprobado. El código que da es lo único que se comparte: con él cualquiera ve el nombre
elegido, la pista y la fecha, y nada más de la cuenta.

Los talleres que pide cada pista, el largo del examen y el del nombre están escritos dos veces, aquí y en el navegador
(`src/workshops/list.ts` y `src/core/exams.ts`); `progress/tests/fixtures/certificacion.json`, que corren las pruebas
de los dos lados, los ata.
"""

import secrets
from datetime import datetime

from content.models import Level, Track

# Los talleres y labs de cada pista con su número de pasos: un taller está terminado con todos sus pasos aprobados.
WORKSHOPS = {
    "bitacora-de-a-bordo": ("javascript", 8),
    "ficha-de-tripulante": ("javascript", 1),
    "inventario-de-la-bodega": ("javascript", 10),
    "raciones-del-viaje": ("javascript", 1),
    "calculadora-de-combustible": ("python", 9),
    "turnos-de-guardia": ("python", 1),
}
EXAM_SIZE = 20
EXAM_PASS = 18
NAME_MIN = 2
NAME_MAX = 60

# Sin 0, 1, I, L ni O, que se confunden al copiarlos a mano: 31 símbolos, 10 de largo (unos 50 bits).
CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
CODE_LENGTH = 10


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def is_code(text: str) -> bool:
    return len(text) == CODE_LENGTH and all(ch in CODE_ALPHABET for ch in text)


def workshops_of(track_id: str) -> dict[str, int]:
    """Los talleres y labs que pide la certificación de una pista, con sus pasos."""
    return {wid: steps for wid, (track, steps) in WORKSHOPS.items() if track == track_id}


def missing_for(track: Track, data: dict) -> list[str]:
    """Lo que le falta al progreso guardado para emitir el certificado de la pista, en español. Vacía si está todo."""
    track_id = track.slug
    problems = []
    if track_id not in (data.get("certificates") or {}):
        problems.append("Todavía no está reclamado en tu progreso.")
    exam = (data.get("exams") or {}).get(track_id) or {}
    if not exam.get("passedAt"):
        problems.append("Falta aprobar el examen.")
    levels = data.get("levels") or {}
    slugs = Level.objects.filter(world__track=track).values_list("slug", flat=True)
    pending = [slug for slug in slugs if f"{track_id}/{slug}" not in levels]
    if pending:
        problems.append(f"Faltan {len(pending)} nivel(es) de la pista.")
    workshops = data.get("workshops") or {}
    unfinished = [wid for wid, steps in workshops_of(track_id).items() if (workshops.get(wid) or {}).get("steps", 0) < steps]
    if unfinished:
        problems.append(f"Faltan {len(unfinished)} taller(es) o lab(s).")
    return problems


def claimed_at(data: dict, track_id: str) -> datetime | None:
    """Cuándo se reclamó en el navegador (la fecha del certificado), si se puede leer."""
    at = ((data.get("certificates") or {}).get(track_id) or {}).get("at")
    try:
        return datetime.fromisoformat(at) if isinstance(at, str) else None
    except ValueError:
        return None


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
