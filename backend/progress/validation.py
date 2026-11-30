"""Revisa que un progreso tenga exactamente la forma de `Progress` en `src/core/game.ts` (version 1), con sus campos
opcionales: la cola de repaso (`review`), los protectores de racha (`freezes`), `onboarded`, el día del último reto del
día terminado (`challengeDay`) y `skipped` en cada nivel.

Es estricta a propósito: lo que se guarda aquí vuelve a todos los dispositivos del jugador, así que un campo de más o
un tipo cambiado se rechaza con un mensaje que diga dónde, en vez de propagarse.
"""

import re
from datetime import date

MAX_XP = 10_000_000
MAX_ERRORS = 20
MAX_REVIEW = 5000
MAX_REVIEW_KEY = 200
KEBAB = r"[a-z0-9]+(?:-[a-z0-9]+)*"
LEVEL_KEY = re.compile(rf"{KEBAB}/{KEBAB}")
# Un ejercicio en la cola de repaso: pista/nivel/hash, con 8 dígitos hex en minúscula que identifican el ejercicio.
REVIEW_KEY = re.compile(rf"{KEBAB}/{KEBAB}/[0-9a-f]{{8}}")
DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")

TOP_LEVEL = ("version", "xp", "levels", "streak", "daily", "dailyGoal", "achievements", "stats", "lastTrack")
TOP_LEVEL_OPTIONAL = ("review", "freezes", "onboarded", "challengeDay")
LEVEL_RECORD = ("stars", "completions", "firstAt", "lastAt")
LEVEL_RECORD_OPTIONAL = ("skipped",)
REVIEW_ITEM = ("box", "due", "misses")
STREAK = ("count", "best", "lastDay")
DAILY = ("day", "xp")
STATS = ("perfectLevels", "underPar", "correct", "bosses")


def format_int(n: int) -> str:
    """Un entero con punto de miles, como se escribe en español (10.000.000)."""
    return f"{n:,}".replace(",", ".")


class _Checker:
    def __init__(self):
        self.errors: list[str] = []

    def error(self, message: str) -> None:
        self.errors.append(message)

    def obj(self, value, keys: tuple[str, ...], path: str, optional: tuple[str, ...] = ()) -> bool:
        """Un objeto con esas claves y, si están, las opcionales; ninguna otra."""
        if not isinstance(value, dict):
            self.error(f"«{path}» tiene que ser un objeto." if path else "El progreso tiene que ser un objeto.")
            return False
        prefix = f"{path}." if path else ""
        ok = True
        for key in keys:
            if key not in value:
                self.error(f"Falta el campo «{prefix}{key}».")
                ok = False
        for key in value:
            if key not in keys and key not in optional:
                self.error(f"Campo desconocido: «{prefix}{key}».")
                ok = False
        return ok

    def integer(self, value, path: str, low: int = 0, high: int | None = None) -> None:
        if isinstance(value, int) and not isinstance(value, bool) and value >= low and (high is None or value <= high):
            return
        if high is None:
            self.error(f"«{path}» tiene que ser un entero mayor o igual a {format_int(low)}.")
        else:
            self.error(f"«{path}» tiene que ser un entero entre {format_int(low)} y {format_int(high)}.")

    def text(self, value, path: str, nullable: bool = False) -> None:
        if isinstance(value, str) or (nullable and value is None):
            return
        self.error(f"«{path}» tiene que ser texto o null." if nullable else f"«{path}» tiene que ser texto.")

    def boolean(self, value, path: str) -> None:
        if not isinstance(value, bool):
            self.error(f"«{path}» tiene que ser true o false.")

    def day(self, value, path: str) -> None:
        """Una fecha AAAA-MM-DD que exista en el calendario."""
        if isinstance(value, str) and DAY.fullmatch(value):
            try:
                date.fromisoformat(value)
                return
            except ValueError:
                pass
        self.error(f"«{path}» tiene que ser una fecha AAAA-MM-DD.")


def validate_progress(progress) -> list[str]:
    """Los problemas del progreso, en español y con dónde está cada uno. Lista vacía si vale."""
    c = _Checker()
    # Si falta o sobra algo arriba, se revisa igual lo que sí está: así llegan todos los errores de una vez.
    c.obj(progress, TOP_LEVEL, "", optional=TOP_LEVEL_OPTIONAL)
    if not isinstance(progress, dict):
        return c.errors
    p = progress

    if "version" in p and (p["version"] != 1 or isinstance(p["version"], bool) or not isinstance(p["version"], int)):
        c.error("«version» tiene que ser 1.")
    if "xp" in p:
        c.integer(p["xp"], "xp", 0, MAX_XP)
    if "levels" in p:
        if not isinstance(p["levels"], dict):
            c.error("«levels» tiene que ser un objeto.")
        else:
            for key, record in p["levels"].items():
                if not LEVEL_KEY.fullmatch(key):
                    c.error(f"La clave «{key}» de «levels» no tiene la forma pista/nivel (ids en kebab-case).")
                path = f"levels.{key}"
                if c.obj(record, LEVEL_RECORD, path, optional=LEVEL_RECORD_OPTIONAL):
                    c.integer(record["stars"], f"{path}.stars", 1, 3)
                    c.integer(record["completions"], f"{path}.completions", 1)
                    c.text(record["firstAt"], f"{path}.firstAt")
                    c.text(record["lastAt"], f"{path}.lastAt")
                    if "skipped" in record:
                        c.boolean(record["skipped"], f"{path}.skipped")
    if "streak" in p and c.obj(p["streak"], STREAK, "streak"):
        c.integer(p["streak"]["count"], "streak.count")
        c.integer(p["streak"]["best"], "streak.best")
        c.text(p["streak"]["lastDay"], "streak.lastDay", nullable=True)
    if "daily" in p and c.obj(p["daily"], DAILY, "daily"):
        c.text(p["daily"]["day"], "daily.day")
        c.integer(p["daily"]["xp"], "daily.xp")
    if "dailyGoal" in p:
        c.integer(p["dailyGoal"], "dailyGoal", 1, 1000)
    if "achievements" in p:
        if not isinstance(p["achievements"], dict):
            c.error("«achievements» tiene que ser un objeto.")
        else:
            for key, when in p["achievements"].items():
                c.text(when, f"achievements.{key}")
    if "stats" in p and c.obj(p["stats"], STATS, "stats"):
        for key in STATS:
            c.integer(p["stats"][key], f"stats.{key}")
    if "lastTrack" in p:
        c.text(p["lastTrack"], "lastTrack", nullable=True)
    if "review" in p:
        _check_review(c, p["review"])
    if "freezes" in p:
        c.integer(p["freezes"], "freezes", 0, 2)
    if "onboarded" in p:
        c.boolean(p["onboarded"], "onboarded")
    if "challengeDay" in p:
        c.day(p["challengeDay"], "challengeDay")

    if len(c.errors) > MAX_ERRORS:
        hidden = len(c.errors) - MAX_ERRORS
        return c.errors[:MAX_ERRORS] + [f"…y {hidden} problema(s) más."]
    return c.errors


def _check_review(c: _Checker, review) -> None:
    """La cola de repaso espaciado: `pista/nivel/hash` -> {box 1..5, due AAAA-MM-DD, misses}."""
    if not isinstance(review, dict):
        c.error("«review» tiene que ser un objeto.")
        return
    if len(review) > MAX_REVIEW:
        # Sin revisar cada entrada: con miles de errores, el mensaje no le serviría a nadie.
        c.error(f"«review» tiene {format_int(len(review))} entradas y el máximo es {format_int(MAX_REVIEW)}.")
        return
    for key, item in review.items():
        if len(key) > MAX_REVIEW_KEY or not REVIEW_KEY.fullmatch(key):
            shown = key if len(key) <= 60 else key[:59] + "…"
            c.error(
                f"La clave «{shown}» de «review» no tiene la forma pista/nivel/hash (ids en kebab-case y 8 dígitos "
                f"hex en minúscula, hasta {MAX_REVIEW_KEY} caracteres)."
            )
        path = f"review.{key}"
        if c.obj(item, REVIEW_ITEM, path):
            c.integer(item["box"], f"{path}.box", 1, 5)
            c.day(item["due"], f"{path}.due")
            c.integer(item["misses"], f"{path}.misses")
