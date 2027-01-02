"""Revisa que un progreso tenga exactamente la forma de `Progress` en `src/core/game.ts` (version 1), con sus campos
opcionales: la cola de repaso (`review`), los protectores de racha (`freezes`), la meta de racha (`streakGoal`), cuándo se
eligieron la meta diaria y la de racha (`goalsAt`), la racha cortada que se está recuperando (`streakRepair`), `onboarded`, el día del último reto del día terminado
(`challengeDay`) y del último reto de código resuelto (`codeDay`), las misiones del día (`quests`), el desafío de cada mes (`monthly`), las partidas con XP doble
(`boosts`), los aciertos del repaso y los errores encontrados que cuentan sus logros (`counts`), el historial
(`history`, `frozenDays`, `repairedDays` y `offStreakDays`), los puzzles resueltos (`puzzles`), `skipped`, `legendary` y el dominio de
las rondas (`mastery`, y `unlockedAt`, cuándo abrió el siguiente) en cada nivel, lo que lleva puesto (`look`: tema, mascota, medalla y cuándo se eligió), las
compras de la tienda (`purchases`), los talleres empezados (`workshops`), el examen de cada certificación (`exams`), los
certificados reclamados (`certificates`), la habilidad en cada pista (`ability`) y los ajustes de lectura (`reading`:
tamaño del texto, reducir movimiento, contraste y cuándo se eligieron) y la distribución del teclado de la mecanografía
(`keyboard`: Latinoamérica o España, y cuándo se eligió).

Es estricta a propósito: lo que se guarda aquí vuelve a todos los dispositivos del jugador, así que un campo de más o
un tipo cambiado se rechaza con un mensaje que diga dónde, en vez de propagarse.
"""

import re
from datetime import date, datetime

MAX_XP = 10_000_000
MAX_ERRORS = 20
MAX_REVIEW = 5000
MAX_REVIEW_KEY = 200
KEBAB = r"[a-z0-9]+(?:-[a-z0-9]+)*"
LEVEL_KEY = re.compile(rf"{KEBAB}/{KEBAB}")
# Un ejercicio en la cola de repaso: pista/nivel/hash, con 8 dígitos hex en minúscula que identifican el ejercicio.
REVIEW_KEY = re.compile(rf"{KEBAB}/{KEBAB}/[0-9a-f]{{8}}")
DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
MONTH = re.compile(r"[0-9]{4}-(?:0[1-9]|1[0-2])")
# Las misiones (src/core/quests.ts): tres al día, de estas métricas.
QUEST_METRICS = ("xp", "levels", "perfect", "combo", "right", "time", "practice")
MAX_QUESTS = 3
MAX_QUEST_COUNT = 1_000_000
# El historial (HISTORY_DAYS en src/core/history.ts, 400 días: el 31 de enero todavía tiene entero el año anterior,
# aunque sea bisiesto, para «Tu año en Políglota») más un margen por las zonas horarias y la fusión.
MAX_HISTORY = 440
# Un mes tiene a lo más 31 días de tres misiones.
MAX_MONTH_QUESTS = 93
MAX_MONTHS = 600
# Partidas con XP doble guardadas: 3 por cada día con las tres misiones (BOOST_SESSIONS en src/core/quests.ts).
MAX_BOOSTS = 30
MAX_COUNT = 1_000_000
COUNTS = ("review", "bugs")
# Los puzzles (src/puzzles/catalog.ts): `tipo/id`, de estos tipos. Hay 160; el tope deja lugar para muchos más sin
# que el progreso crezca sin fin. Un tipo nuevo en la app va aquí también, o el progreso de quien lo juegue se rechaza
# entero.
PUZZLE_KINDS = ("laberinto", "regex", "tuberias", "ramas", "fantasma", "invernadero", "fabrica", "banco", "transmisiones", "misterio", "automatas", "compuertas", "maquetar", "permisos", "selectores", "subredes", "planificador", "registros")
PUZZLE_KEY = re.compile(rf"(?:{'|'.join(PUZZLE_KINDS)})/{KEBAB}")
MAX_PUZZLES = 500
MAX_PUZZLE_KEY = 100
# Una fecha ISO con hora, como la escribe `toISOString()` en el navegador.
ISO_TIME = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?(?:Z|[+-][0-9]{2}:[0-9]{2})")

# Lo que se personaliza (src/core/cosmetics.ts y src/core/coins.ts): los mismos ids, precios y reglas de desbloqueo que
# en el navegador, escritos dos veces; progress/tests/fixtures/catalogo.json, que corren las pruebas de los dos lados,
# los ata. `None` es lo que se tiene desde el principio; ("achievement", id) pide ese logro; ("shop", item), esa compra.
THEMES = ("atlas",)
# Los temas que hubo antes de quedar solo Atlas (2026-12-11). Un progreso guardado con uno de ellos no se rechaza por
# eso: se acepta su forma y, al guardar, se cambia por el de entrada (`wearable_look`), como las mascotas de antes.
RETIRED_THEMES = ("cristal", "papel", "holograma", "mision")
MASCOTS = ("peuco",)
# Las mascotas que hubo antes de Peuco. Un progreso guardado con una de ellas (aquí, o en un navegador que todavía no
# recargó) no se rechaza por eso: se acepta su forma y, al guardar, se cambia por la de entrada (`wearable_look`).
RETIRED_MASCOTS = ("prisma", "cursi", "termi", "tilde", "patito", "bichi", "michi", "rulo", "pulpi", "moka", "axo", "semi")
SHOP_ITEMS = {"lentes": 40, "bufanda": 50, "gorro": 60, "corona": 120}
# Lo que se vendió y ya no está (el tema Holograma). Su compra guardada se acepta y se guarda, pero no se cuenta como
# gastada (devuelve sus monedas, `coins_spent`) y no se puede volver a comprar (`settle_purchases` la quita).
RETIRED_SHOP_ITEMS = ("holograma",)
# Los accesorios de la mascota (`ACCESSORIES` en src/core/cosmetics.ts): cada uno se abre con su compra, del mismo id.
ACCESSORIES = ("lentes", "bufanda", "gorro", "corona")
THEME_UNLOCK = {"atlas": None}
MASCOT_UNLOCK = {"peuco": None}
# Lo de entrada (`DEFAULT_LOOK` en src/core/cosmetics.ts): lo que se pone en lugar de lo que el jugador no tiene.
DEFAULT_LOOK = {"theme": "atlas", "mascot": "peuco"}
MAX_PRICE = 100_000

TOP_LEVEL = ("version", "xp", "levels", "streak", "daily", "dailyGoal", "achievements", "stats", "lastTrack")
# Los talleres (src/workshops/), los exámenes y los certificados (src/core/exams.ts). Las claves son ids en kebab-case
# (de un taller o de una pista): los topes dejan lugar para muchos más sin que el progreso crezca sin fin.
MAX_WORKSHOPS = 200
MAX_WORKSHOP_STEPS = 100
MAX_EXAM_QUESTIONS = 100
MAX_CERTIFICATES = 200
MAX_ID = 100
# La habilidad por pista (src/core/ability.ts): un rating en logits entre ±ABILITY_LIMIT y cuántas respuestas lo
# formaron. Una entrada por pista; el tope deja lugar para muchas más.
ABILITY_LIMIT = 4
MAX_ABILITY_TRACKS = 200
ABILITY = ("rating", "answers")
# El dominio de un nivel (MASTERY_MAX en src/core/game.ts): de 1 a 3 rondas.
MASTERY_MAX = 3
WORKSHOP_RECORD = ("steps", "at")
WORKSHOP_RECORD_OPTIONAL = ("doneAt",)
EXAM_RECORD = ("best", "total", "lastDay")
EXAM_RECORD_OPTIONAL = ("passedAt",)
CERTIFICATE_RECORD = ("at", "name")
# El nombre del certificado: el que limpia `cleanName` en el navegador (sin caracteres de control ni espacios de sobra).
NAME_MIN = 2
NAME_MAX = 60
CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f]")
# Lo que PostgreSQL no guarda en un jsonb, en ningún lugar del documento (valores ni claves): el carácter nulo
# («unsupported Unicode escape sequence») y un sustituto suelto de UTF-16, U+D800 a U+DFFF (json.loads los acepta
# desde un escape `\ud800`). Sin esta guarda el guardado daba 500, y la app reenvía el mismo progreso: fallaba siempre.
# SQLite los guarda, así que solo se veía en producción.
UNSTORABLE = re.compile(r"[\x00\ud800-\udfff]")

TOP_LEVEL_OPTIONAL = (
    "review",
    "learned",
    "freezes",
    "streakGoal",
    "goalsAt",
    "streakRepair",
    "onboarded",
    "challengeDay",
    "codeDay",
    "codeDays",
    "quests",
    "monthly",
    "boosts",
    "counts",
    "history",
    "frozenDays",
    "repairedDays",
    "offStreakDays",
    "puzzles",
    "look",
    "purchases",
    "workshops",
    "exams",
    "certificates",
    "ability",
    "reading",
    "keyboard",
)
# La meta de racha (src/core/streakGoal.ts): una de estas, y el día en que se cumplió.
STREAK_GOALS = (7, 14, 30, 50, 100, 365)
STREAK_GOAL = ("days",)
STREAK_GOAL_OPTIONAL = ("reached",)
# Cuándo se eligieron la meta diaria y la de racha, o se quitó esta (src/core/goalTimes.ts): cada fecha es opcional.
GOAL_TIMES = ("daily", "streak")
# La racha cortada que se recupera jugando (src/core/streakRepair.ts): el día de la vuelta, los días de la racha, su
# último día y las partidas de ese día que ya sumaron (con REPAIR_SESSIONS se recupera y deja de guardarse).
STREAK_REPAIR = ("day", "count", "lastDay", "sessions")
REPAIR_SESSIONS = 3
LEVEL_RECORD = ("stars", "completions", "firstAt", "lastAt")
LEVEL_RECORD_OPTIONAL = ("skipped", "legendary", "mastery", "unlockedAt", "playedAt")
LEVEL_FLAGS = ("skipped", "legendary")
QUESTS = ("day", "list", "counts", "done")
QUEST = ("metric", "target")
MONTH_RECORD = ("quests",)
MONTH_RECORD_OPTIONAL = ("badge",)
REVIEW_ITEM = ("box", "due", "misses")
PUZZLE_RECORD = ("stars", "at")
LOOK = ("theme", "mascot", "medal")
# Cuándo se eligió (fecha y hora ISO): al fusionar dos dispositivos gana la elección más nueva (`mergeProgress`).
LOOK_OPTIONAL = ("at", "accessory")
# Una fecha de `toISOString()` tiene 24 caracteres; con microsegundos y zona horaria, 32. Un texto más largo no se
# mira con la expresión regular: no puede ser una fecha.
MAX_INSTANT = 40
PURCHASE = ("at", "price")
STREAK = ("count", "best", "lastDay")
DAILY = ("day", "xp")
STATS = ("perfectLevels", "underPar", "correct", "bosses")
# Los ajustes de lectura (src/core/reading.ts): el tamaño del texto, reducir movimiento («auto» es según el sistema) y
# cuándo se eligieron (al fusionar dos dispositivos gana lo más nuevo).
READING = ("size", "motion", "at")
# El contraste llegó después (#317): lo guardado antes no lo trae.
READING_OPTIONAL = ("contrast",)
TEXT_SIZES = ("normal", "large", "xlarge")
MOTION_CHOICES = ("auto", "reduce", "full")
CONTRAST_CHOICES = ("auto", "more", "normal")
# La distribución del teclado de la mecanografía (src/core/keyboardLayout.ts): Latinoamérica o España, y cuándo se
# eligió (al fusionar dos dispositivos gana lo más nuevo).
KEYBOARD = ("layout", "at")
KEYBOARD_LAYOUTS = ("latam", "es")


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

    def instant(self, value, path: str) -> None:
        """Una fecha y hora ISO 8601 que exista, como `2026-11-30T14:05:00.000Z`."""
        if isinstance(value, str) and ISO_TIME.fullmatch(value):
            try:
                datetime.fromisoformat(value)
                return
            except ValueError:
                pass
        self.error(f"«{path}» tiene que ser una fecha y hora ISO, como 2026-11-30T14:05:00.000Z.")


def _unstorable(value) -> str | None:
    """La ruta del primer texto (un valor o una clave) que PostgreSQL no puede guardar, o None. Sin recursión: el
    cuerpo puede venir anidado hasta donde json.loads lo dejó pasar."""
    stack = [(value, "")]
    while stack:
        item, path = stack.pop()
        if isinstance(item, str):
            if UNSTORABLE.search(item):
                return path
        elif isinstance(item, dict):
            for key, child in item.items():
                child_path = f"{path}.{key}" if path else str(key)
                if isinstance(key, str) and UNSTORABLE.search(key):
                    return UNSTORABLE.sub("\ufffd", child_path)
                stack.append((child, child_path))
        elif isinstance(item, list):
            stack.extend((child, f"{path}[{i}]") for i, child in enumerate(item))
    return None


def validate_progress(progress) -> list[str]:
    """Los problemas del progreso, en español y con dónde está cada uno. Lista vacía si vale."""
    c = _Checker()
    # Si falta o sobra algo arriba, se revisa igual lo que sí está: así llegan todos los errores de una vez.
    c.obj(progress, TOP_LEVEL, "", optional=TOP_LEVEL_OPTIONAL)
    if not isinstance(progress, dict):
        return c.errors
    p = progress
    where = _unstorable(p)
    if where is not None:
        c.error(f"«{where}» tiene un carácter que no se puede guardar (el nulo o un sustituto suelto de UTF-16).")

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
                    c.instant(record["firstAt"], f"{path}.firstAt")
                    c.instant(record["lastAt"], f"{path}.lastAt")
                    for flag in LEVEL_FLAGS:
                        if flag in record:
                            c.boolean(record[flag], f"{path}.{flag}")
                    if "mastery" in record:
                        c.integer(record["mastery"], f"{path}.mastery", 1, MASTERY_MAX)
                    if "unlockedAt" in record:
                        c.text(record["unlockedAt"], f"{path}.unlockedAt")
                    # Cuándo se jugó de verdad la primera vez (no saltado con la prueba): lo cuenta «Tu año» (core/year.ts).
                    if "playedAt" in record:
                        c.instant(record["playedAt"], f"{path}.playedAt")
    if "streak" in p and c.obj(p["streak"], STREAK, "streak"):
        c.integer(p["streak"]["count"], "streak.count")
        c.integer(p["streak"]["best"], "streak.best")
        # La fusión de dos dispositivos compara estas fechas como texto (`mergeProgress`): un «zzzz» ganaría siempre.
        if p["streak"]["lastDay"] is not None:
            c.day(p["streak"]["lastDay"], "streak.lastDay")
    if "daily" in p and c.obj(p["daily"], DAILY, "daily"):
        # "" es el progreso que todavía no ganó XP hoy (`emptyProgress`).
        if p["daily"]["day"] != "":
            c.day(p["daily"]["day"], "daily.day")
        c.integer(p["daily"]["xp"], "daily.xp")
    if "dailyGoal" in p:
        c.integer(p["dailyGoal"], "dailyGoal", 1, 1000)
    if "achievements" in p:
        if not isinstance(p["achievements"], dict):
            c.error("«achievements» tiene que ser un objeto.")
        else:
            for key, when in p["achievements"].items():
                c.instant(when, f"achievements.{key}")
    if "stats" in p and c.obj(p["stats"], STATS, "stats"):
        for key in STATS:
            c.integer(p["stats"][key], f"stats.{key}")
    if "lastTrack" in p:
        c.text(p["lastTrack"], "lastTrack", nullable=True)
    if "review" in p:
        _check_review(c, p["review"])
    if "learned" in p:
        _check_learned(c, p["learned"])
    if "freezes" in p:
        c.integer(p["freezes"], "freezes", 0, 2)
    if "streakGoal" in p and c.obj(p["streakGoal"], STREAK_GOAL, "streakGoal", STREAK_GOAL_OPTIONAL):
        days = p["streakGoal"]["days"]
        # Un entero de la lista: 7.0 o True son iguales a un entero en Python, pero el navegador nunca los manda.
        if isinstance(days, bool) or not isinstance(days, int) or days not in STREAK_GOALS:
            c.error("«streakGoal.days» tiene que ser 7, 14, 30, 50, 100 o 365.")
        if "reached" in p["streakGoal"]:
            c.day(p["streakGoal"]["reached"], "streakGoal.reached")
    if "goalsAt" in p and c.obj(p["goalsAt"], (), "goalsAt", GOAL_TIMES):
        for goal, at in p["goalsAt"].items():
            _instant(c, at, f"goalsAt.{goal}")
    if "streakRepair" in p and c.obj(p["streakRepair"], STREAK_REPAIR, "streakRepair"):
        repair = p["streakRepair"]
        c.day(repair["day"], "streakRepair.day")
        c.integer(repair["count"], "streakRepair.count", 1)
        c.day(repair["lastDay"], "streakRepair.lastDay")
        c.integer(repair["sessions"], "streakRepair.sessions", 0, REPAIR_SESSIONS)
    if "onboarded" in p:
        c.boolean(p["onboarded"], "onboarded")
    if "challengeDay" in p:
        c.day(p["challengeDay"], "challengeDay")
    if "codeDay" in p:
        c.day(p["codeDay"], "codeDay")
    if "codeDays" in p:
        _check_days(c, p["codeDays"], "codeDays")
    if "quests" in p:
        _check_quests(c, p["quests"])
    if "monthly" in p:
        _check_monthly(c, p["monthly"])
    if "boosts" in p:
        c.integer(p["boosts"], "boosts", 0, MAX_BOOSTS)
    if "counts" in p and c.obj(p["counts"], COUNTS, "counts"):
        for name in COUNTS:
            c.integer(p["counts"][name], f"counts.{name}", 0, MAX_COUNT)
    if "history" in p:
        _check_history(c, p["history"])
    if "frozenDays" in p:
        _check_days(c, p["frozenDays"], "frozenDays")
    if "repairedDays" in p:
        _check_days(c, p["repairedDays"], "repairedDays")
    if "offStreakDays" in p:
        _check_days(c, p["offStreakDays"], "offStreakDays")
    if "puzzles" in p:
        _check_puzzles(c, p["puzzles"])
    if "purchases" in p:
        _check_purchases(c, p["purchases"])
    if "look" in p:
        _check_look(c, p["look"])
    if "workshops" in p:
        _check_workshops(c, p["workshops"])
    if "exams" in p:
        _check_exams(c, p["exams"])
    if "certificates" in p:
        _check_certificates(c, p["certificates"], p.get("exams"))
    if "ability" in p:
        _check_ability(c, p["ability"])
    if "reading" in p:
        _check_reading(c, p["reading"])
    if "keyboard" in p:
        _check_keyboard(c, p["keyboard"])

    if len(c.errors) > MAX_ERRORS:
        hidden = len(c.errors) - MAX_ERRORS
        return c.errors[:MAX_ERRORS] + [f"…y {hidden} problema(s) más."]
    return c.errors


def _check_reading(c: _Checker, reading) -> None:
    """Los ajustes de lectura: {size, motion, contrast, at}, con valores conocidos."""
    if not c.obj(reading, READING, "reading", READING_OPTIONAL):
        return
    for field, allowed in (("size", TEXT_SIZES), ("motion", MOTION_CHOICES), ("contrast", CONTRAST_CHOICES)):
        if field not in reading:
            continue
        if not isinstance(reading[field], str) or reading[field] not in allowed:
            c.error(f"«reading.{field}» tiene que ser uno de: {', '.join(allowed)}.")
    _instant(c, reading["at"], "reading.at")


def _check_keyboard(c: _Checker, keyboard) -> None:
    """La distribución del teclado: {layout, at}, con una distribución conocida."""
    if not c.obj(keyboard, KEYBOARD, "keyboard"):
        return
    if not isinstance(keyboard["layout"], str) or keyboard["layout"] not in KEYBOARD_LAYOUTS:
        c.error(f"«keyboard.layout» tiene que ser uno de: {', '.join(KEYBOARD_LAYOUTS)}.")
    _instant(c, keyboard["at"], "keyboard.at")


def _check_ability(c: _Checker, ability) -> None:
    """La habilidad por pista: id de pista -> {rating entre -4 y 4, answers entero}."""
    if not isinstance(ability, dict):
        c.error("«ability» tiene que ser un objeto.")
        return
    if len(ability) > MAX_ABILITY_TRACKS:
        c.error(f"«ability» tiene {format_int(len(ability))} entradas y el máximo es {format_int(MAX_ABILITY_TRACKS)}.")
        return
    for track, record in ability.items():
        if not (isinstance(track, str) and len(track) <= MAX_ID and re.fullmatch(KEBAB, track)):
            c.error(f"La clave «{track}» de «ability» no es el id de una pista.")
            continue
        path = f"ability.{track}"
        if not c.obj(record, ABILITY, path):
            continue
        rating = record["rating"]
        # Un número de JSON: entero o con decimales, finito (Python lee NaN e Infinity; el navegador nunca los manda).
        if isinstance(rating, bool) or not isinstance(rating, (int, float)) or not -ABILITY_LIMIT <= rating <= ABILITY_LIMIT:
            c.error(f"«{path}.rating» tiene que ser un número entre -{ABILITY_LIMIT} y {ABILITY_LIMIT}.")
        c.integer(record["answers"], f"{path}.answers", 0, MAX_COUNT)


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
        _review_key(c, key, "review")
        path = f"review.{key}"
        if c.obj(item, REVIEW_ITEM, path):
            c.integer(item["box"], f"{path}.box", 1, 5)
            c.day(item["due"], f"{path}.due")
            c.integer(item["misses"], f"{path}.misses")


def _review_key(c: _Checker, key: str, field: str) -> None:
    if len(key) > MAX_REVIEW_KEY or not REVIEW_KEY.fullmatch(key):
        shown = key if len(key) <= 60 else key[:59] + "…"
        c.error(
            f"La clave «{shown}» de «{field}» no tiene la forma pista/nivel/hash (ids en kebab-case y 8 dígitos "
            f"hex en minúscula, hasta {MAX_REVIEW_KEY} caracteres)."
        )


def _check_learned(c: _Checker, learned) -> None:
    """Lo que salió del repaso por aprendido (`Learned` en src/core/review.ts): `pista/nivel/hash` -> AAAA-MM-DD."""
    if not isinstance(learned, dict):
        c.error("«learned» tiene que ser un objeto.")
        return
    if len(learned) > MAX_REVIEW:
        c.error(f"«learned» tiene {format_int(len(learned))} entradas y el máximo es {format_int(MAX_REVIEW)}.")
        return
    for key, day in learned.items():
        _review_key(c, key, "learned")
        c.day(day, f"learned.{key}")


def _check_quests(c: _Checker, quests) -> None:
    """Las misiones del día: {day, list: [{metric, target}] (hasta 3), counts: {métrica: n}, done: [métrica]}."""
    if not c.obj(quests, QUESTS, "quests"):
        return
    c.day(quests["day"], "quests.day")
    items = quests["list"]
    if not isinstance(items, list) or len(items) > MAX_QUESTS:
        c.error(f"«quests.list» tiene que ser una lista de hasta {MAX_QUESTS} misiones.")
    else:
        for i, quest in enumerate(items):
            path = f"quests.list.{i}"
            if c.obj(quest, QUEST, path):
                _metric(c, quest["metric"], f"{path}.metric")
                c.integer(quest["target"], f"{path}.target", 1, MAX_QUEST_COUNT)
    counts = quests["counts"]
    if not isinstance(counts, dict):
        c.error("«quests.counts» tiene que ser un objeto.")
    else:
        for key, value in counts.items():
            if key not in QUEST_METRICS:
                c.error(f"Campo desconocido: «quests.counts.{key}».")
            else:
                c.integer(value, f"quests.counts.{key}", 0, MAX_QUEST_COUNT)
    done = quests["done"]
    if not isinstance(done, list) or len(done) > len(QUEST_METRICS):
        c.error("«quests.done» tiene que ser una lista de métricas.")
    else:
        for i, metric in enumerate(done):
            _metric(c, metric, f"quests.done.{i}")


def _metric(c: _Checker, value, path: str) -> None:
    if value not in QUEST_METRICS:
        c.error(f"«{path}» tiene que ser una de: {', '.join(QUEST_METRICS)}.")


def _check_monthly(c: _Checker, monthly) -> None:
    """El desafío de cada mes: `AAAA-MM` -> {quests, badge?}."""
    if not isinstance(monthly, dict):
        c.error("«monthly» tiene que ser un objeto.")
        return
    if len(monthly) > MAX_MONTHS:
        c.error(f"«monthly» tiene {format_int(len(monthly))} meses y el máximo es {format_int(MAX_MONTHS)}.")
        return
    for key, record in monthly.items():
        if not isinstance(key, str) or not MONTH.fullmatch(key):
            c.error(f"La clave «{key}» de «monthly» tiene que ser un mes AAAA-MM.")
        path = f"monthly.{key}"
        if c.obj(record, MONTH_RECORD, path, optional=MONTH_RECORD_OPTIONAL):
            c.integer(record["quests"], f"{path}.quests", 0, MAX_MONTH_QUESTS)
            if "badge" in record:
                c.text(record["badge"], f"{path}.badge")


def _check_history(c: _Checker, history) -> None:
    """La XP de cada día del último año: `AAAA-MM-DD` -> XP."""
    if not isinstance(history, dict):
        c.error("«history» tiene que ser un objeto.")
        return
    if len(history) > MAX_HISTORY:
        c.error(f"«history» tiene {format_int(len(history))} días y el máximo es {format_int(MAX_HISTORY)}.")
        return
    for day, xp in history.items():
        c.day(day, f"history.{day}")
        c.integer(xp, f"history.{day}", 0, MAX_XP)


def _check_days(c: _Checker, days, path: str) -> None:
    if not isinstance(days, list):
        c.error(f"«{path}» tiene que ser una lista de fechas.")
        return
    if len(days) > MAX_HISTORY:
        c.error(f"«{path}» tiene {format_int(len(days))} fechas y el máximo es {format_int(MAX_HISTORY)}.")
        return
    for i, day in enumerate(days):
        c.day(day, f"{path}.{i}")


def _check_puzzles(c: _Checker, puzzles) -> None:
    """Los puzzles resueltos: `tipo/id` -> {stars 1..3, at: fecha y hora ISO de la primera vez}."""
    if not isinstance(puzzles, dict):
        c.error("«puzzles» tiene que ser un objeto.")
        return
    if len(puzzles) > MAX_PUZZLES:
        c.error(f"«puzzles» tiene {format_int(len(puzzles))} entradas y el máximo es {format_int(MAX_PUZZLES)}.")
        return
    for key, record in puzzles.items():
        if len(key) > MAX_PUZZLE_KEY or not PUZZLE_KEY.fullmatch(key):
            shown = key if len(key) <= 60 else key[:59] + "…"
            c.error(
                f"La clave «{shown}» de «puzzles» no tiene la forma tipo/id (tipo: {', '.join(PUZZLE_KINDS)}; id en "
                f"kebab-case; hasta {MAX_PUZZLE_KEY} caracteres)."
            )
        path = f"puzzles.{key}"
        if c.obj(record, PUZZLE_RECORD, path):
            c.integer(record["stars"], f"{path}.stars", 1, 3)
            c.instant(record["at"], f"{path}.at")


def _check_purchases(c: _Checker, purchases) -> None:
    """Las compras de la tienda: artículo -> {at: fecha y hora ISO, price: lo que costó}."""
    if not isinstance(purchases, dict):
        c.error("«purchases» tiene que ser un objeto.")
        return
    for key, record in purchases.items():
        if key not in SHOP_ITEMS and key not in RETIRED_SHOP_ITEMS:
            c.error(f"La clave «{key}» de «purchases» no es un artículo de la tienda ({', '.join(SHOP_ITEMS)}).")
        path = f"purchases.{key}"
        if c.obj(record, PURCHASE, path):
            c.instant(record["at"], f"{path}.at")
            c.integer(record["price"], f"{path}.price", 0, MAX_PRICE)


def _check_look(c: _Checker, look) -> None:
    """Lo que lleva puesto: {theme, mascot, medal: null o id de pista, at?: cuándo se eligió, accessory?: null o un
    accesorio}, con ids conocidos.

    Aquí se revisa solo la forma. Que el jugador tenga el tema y la mascota depende de sus compras, que se revisan al
    guardar: lo que no tiene se cambia por lo de entrada en `store.py`, sin rechazar el resto. Que la pista de la
    medalla exista y tenga grado necesita el contenido, y se revisa donde se lo tiene.
    """
    if not c.obj(look, LOOK, "look", optional=LOOK_OPTIONAL):
        return
    if "at" in look:
        if isinstance(look["at"], str) and len(look["at"]) > MAX_INSTANT:
            c.error(f"«look.at» tiene que ser una fecha y hora ISO de hasta {MAX_INSTANT} caracteres.")
        else:
            c.instant(look["at"], "look.at")
    for field, ids, retired in (("theme", THEMES, RETIRED_THEMES), ("mascot", MASCOTS, RETIRED_MASCOTS)):
        value = look[field]
        if not isinstance(value, str) or value not in ids + retired:
            c.error(f"«look.{field}» tiene que ser uno de: {', '.join(ids)}.")
    medal = look["medal"]
    if medal is not None and not (isinstance(medal, str) and re.fullmatch(KEBAB, medal)):
        c.error("«look.medal» tiene que ser null o el id de una pista (kebab-case).")
    accessory = look.get("accessory")
    if accessory is not None and accessory not in ACCESSORIES:
        c.error(f"«look.accessory» tiene que ser null o uno de: {', '.join(ACCESSORIES)}.")


def _ids(c: _Checker, value, field: str, maximum: int) -> bool:
    """Un objeto `id -> registro` con hasta `maximum` entradas y las claves en kebab-case."""
    if not isinstance(value, dict):
        c.error(f"«{field}» tiene que ser un objeto.")
        return False
    if len(value) > maximum:
        c.error(f"«{field}» tiene {format_int(len(value))} entradas y el máximo es {format_int(maximum)}.")
        return False
    for key in value:
        if len(key) > MAX_ID or not re.fullmatch(KEBAB, key):
            shown = key if len(key) <= 60 else key[:59] + "…"
            c.error(f"La clave «{shown}» de «{field}» tiene que ser un id en kebab-case de hasta {MAX_ID} caracteres.")
    return True


def _instant(c: _Checker, value, path: str) -> None:
    if isinstance(value, str) and len(value) > MAX_INSTANT:
        c.error(f"«{path}» tiene que ser una fecha y hora ISO de hasta {MAX_INSTANT} caracteres.")
    else:
        c.instant(value, path)


def _check_workshops(c: _Checker, workshops) -> None:
    """Los talleres empezados: id -> {steps 1..100: pasos aprobados, at: el primero, doneAt?: el último}."""
    if not _ids(c, workshops, "workshops", MAX_WORKSHOPS):
        return
    for key, record in workshops.items():
        path = f"workshops.{key}"
        if c.obj(record, WORKSHOP_RECORD, path, optional=WORKSHOP_RECORD_OPTIONAL):
            c.integer(record["steps"], f"{path}.steps", 1, MAX_WORKSHOP_STEPS)
            _instant(c, record["at"], f"{path}.at")
            if "doneAt" in record:
                _instant(c, record["doneAt"], f"{path}.doneAt")


def _check_exams(c: _Checker, exams) -> None:
    """El examen de cada certificación: pista -> {best, total, lastDay, passedAt?}, con la nota que no pasa del total."""
    if not _ids(c, exams, "exams", MAX_CERTIFICATES):
        return
    for key, record in exams.items():
        path = f"exams.{key}"
        if not c.obj(record, EXAM_RECORD, path, optional=EXAM_RECORD_OPTIONAL):
            continue
        c.integer(record["total"], f"{path}.total", 1, MAX_EXAM_QUESTIONS)
        total = record["total"] if isinstance(record["total"], int) and not isinstance(record["total"], bool) else MAX_EXAM_QUESTIONS
        c.integer(record["best"], f"{path}.best", 0, max(0, min(total, MAX_EXAM_QUESTIONS)))
        c.day(record["lastDay"], f"{path}.lastDay")
        if "passedAt" in record:
            _instant(c, record["passedAt"], f"{path}.passedAt")


def _check_certificates(c: _Checker, certificates, exams) -> None:
    """Los certificados reclamados: pista -> {at, name}. Cada uno pide el examen de esa pista aprobado."""
    if not _ids(c, certificates, "certificates", MAX_CERTIFICATES):
        return
    passed = exams if isinstance(exams, dict) else {}
    for key, record in certificates.items():
        path = f"certificates.{key}"
        if not c.obj(record, CERTIFICATE_RECORD, path):
            continue
        _instant(c, record["at"], f"{path}.at")
        name = record["name"]
        if (
            not isinstance(name, str)
            or not NAME_MIN <= len(name) <= NAME_MAX
            or CONTROL.search(name)
            or name != " ".join(name.split())
        ):
            c.error(
                f"«{path}.name» tiene que ser un nombre de {NAME_MIN} a {NAME_MAX} caracteres, sin caracteres de control "
                "ni espacios de sobra."
            )
        exam = passed.get(key)
        if not (isinstance(exam, dict) and exam.get("passedAt")):
            c.error(f"«{path}» pide el examen de esa pista aprobado («exams.{key}.passedAt»).")
