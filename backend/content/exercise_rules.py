"""Los campos propios de cada tipo de ejercicio: cuáles hay, en qué orden van y qué valores valen.

Es el port de `validateExercise` (`src/content/validate.ts`) para lo que se puede revisar sin el motor de Vim.
El orden de los campos es el de la API y el de las semillas: exportar e importar no tiene que mover nada.
"""

import re
import unicodedata

from .vimkeys import key_count

# Por tipo, los campos de `Exercise.data` en el orden en que se publican.
FIELDS: dict[str, tuple[str, ...]] = {
    "choice": ("code", "options", "answer", "feedback"),
    "input": ("code", "answers", "placeholder", "caseSensitive"),
    "order": ("lines",),
    "bug": ("code", "answer", "lineFeedback"),
    "fix": ("code", "answer", "answers", "lineFeedback"),
    "match": ("pairs",),
    "vim": ("start", "cursor", "target", "targetCursor", "par", "solution", "allowed"),
    "typing": ("text", "targetWpm", "minAccuracy"),
    "trap": ("scene", "code", "options", "answer", "outputs", "feedback"),
}

# Opcionales que, vacíos, no dicen nada: se quitan en vez de guardarse. Un `target` vacío sí dice algo (borrar
# todo), así que no está aquí; los demás opcionales se quitan solo si faltan o valen null.
DROP_WHEN_EMPTY: dict[str, set[str]] = {
    "choice": {"code", "feedback"},
    "input": {"code", "placeholder", "caseSensitive"},
    "bug": {"lineFeedback"},
    "fix": {"lineFeedback"},
    "trap": {"feedback"},
}

# Comentarios por respuesta incorrecta: {"índice": "texto"}, que la app muestra cuando el jugador elige esa opción
# (choice) o esa línea (bug y fix). La respuesta correcta no lleva: para ella está `explain`.
FEEDBACK_FIELDS = {"choice": "feedback", "bug": "lineFeedback", "fix": "lineFeedback", "trap": "feedback"}
# Un índice escrito como lo escribe JavaScript (`String(n)`): sin ceros a la izquierda, signos ni espacios.
INDEX_KEY = re.compile(r"0|[1-9][0-9]*")

# Un orden único para mostrar `data` en el admin sin saber el tipo; respeta el orden de cada tipo de FIELDS.
DISPLAY_ORDER = (
    "scene", "code", "options", "answers", "placeholder", "caseSensitive", "lines", "answer", "outputs", "feedback",
    "lineFeedback", "pairs",
    "start", "cursor", "target", "targetCursor", "par", "solution", "allowed",
    "text", "targetWpm", "minAccuracy",
)  # fmt: skip

# Las escenas de las trampas, como `TRAP_SCENES` en `src/core/types.ts`: cada una tiene su dibujo en la app.
TRAP_SCENES = ("puente", "laser", "esclusa", "reactor", "compactadora", "teletransporte")
# El hueco del código de una trampa: tres o más guiones bajos, como lo marca la app.
TRAP_SLOT = re.compile(r"_{3,}")

TYPING_MAX_LENGTH = 400
# Letras, números, puntuación y símbolos (más el espacio y el salto de línea), como `\p{L}\p{N}\p{P}\p{S}` en
# validate.ts: sin marcas combinantes, tabulaciones ni otros espacios, que no se pueden tipear tal cual.
TYPING_CATEGORIES = ("L", "N", "P", "S")


def is_int(value) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def is_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_str_list(value) -> bool:
    return isinstance(value, list) and all(isinstance(item, str) for item in value)


def is_pair_list(value) -> bool:
    return isinstance(value, list) and all(isinstance(pair, list) and len(pair) == 2 and is_str_list(pair) for pair in value)


def is_pos(value) -> bool:
    return isinstance(value, list) and len(value) == 2 and all(is_int(n) and n >= 0 for n in value)


def utf16_length(text: str) -> int:
    """El largo como lo cuenta JavaScript (`text.length`), para que los límites coincidan con los del frontend."""
    return len(text.encode("utf-16-le")) // 2


def ordered(kind: str, data: dict) -> dict:
    """Los campos de `data` en el orden de la API, sin los opcionales vacíos. Lo desconocido va al final."""
    drop = DROP_WHEN_EMPTY.get(kind, set())
    known = FIELDS.get(kind, ())
    out = {}
    for key in known:
        if key not in data or data[key] is None:
            continue
        if key in drop and not data[key]:
            continue
        out[key] = data[key]
        if key == FEEDBACK_FIELDS.get(kind) and isinstance(out[key], dict):
            # PostgreSQL (jsonb) devuelve las claves de un objeto ordenadas por largo y después por bytes; SQLite, como
            # llegaron. Se publican siempre en el orden de jsonb, que para índices es el numérico ("2" antes que
            # "10"): así la API y las semillas salen iguales con cualquier base.
            out[key] = dict(sorted(out[key].items(), key=lambda item: (len(item[0]), item[0])))
    for key, value in data.items():
        if key not in known:
            out[key] = value
    return out


def check_data(kind: str, data) -> tuple[dict, list[str]]:
    """Revisa los campos propios de un ejercicio. Devuelve los datos normalizados y los errores (vacía si vale)."""
    if kind not in FIELDS:
        return data, []  # El campo `kind` ya reclama por su cuenta.
    if not isinstance(data, dict):
        return data, ["Los datos del ejercicio tienen que ser un objeto JSON."]
    errors: list[str] = []
    unknown = [key for key in data if key not in FIELDS[kind]]
    for key in unknown:
        errors.append(f"«{key}» no es un campo de un ejercicio {kind} (valen: {', '.join(FIELDS[kind])}).")
    clean = ordered(kind, {key: value for key, value in data.items() if key not in unknown})
    CHECKS[kind](clean, errors)
    return clean, errors


def _require(data: dict, key: str, test, what: str, errors: list[str]) -> bool:
    if key not in data:
        errors.append(f"Falta «{key}» ({what}).")
        return False
    if not test(data[key]):
        errors.append(f"«{key}» tiene que ser {what}.")
        return False
    return True


def _optional(data: dict, key: str, test, what: str, errors: list[str]) -> bool:
    if key not in data:
        return False
    if not test(data[key]):
        errors.append(f"«{key}» tiene que ser {what}.")
        return False
    return True


def _check_choice(data: dict, errors: list[str]) -> None:
    _optional(data, "code", lambda v: isinstance(v, str), "texto", errors)
    has_options = _require(data, "options", is_str_list, "una lista de textos", errors)
    has_answer = _require(data, "answer", is_int, "un entero", errors)
    if has_options:
        options = data["options"]
        if len(options) < 2:
            errors.append("Una pregunta necesita al menos 2 opciones.")
        if len(set(options)) != len(options):
            errors.append("Hay opciones repetidas.")
        if has_answer and not 0 <= data["answer"] < len(options):
            errors.append(f"La respuesta {data['answer']} no es una opción (van de 0 a {len(options) - 1}).")
    count = len(data["options"]) if has_options else None
    _check_feedback(data, "feedback", "opción", count, data["answer"] if has_answer else None, errors)


def _check_input(data: dict, errors: list[str]) -> None:
    _optional(data, "code", lambda v: isinstance(v, str), "texto", errors)
    if _require(data, "answers", is_str_list, "una lista de textos", errors):
        if not data["answers"] or any(not answer.strip() for answer in data["answers"]):
            errors.append("Faltan respuestas aceptadas (y ninguna puede estar en blanco).")
    _optional(data, "placeholder", lambda v: isinstance(v, str), "texto", errors)
    _optional(data, "caseSensitive", lambda v: isinstance(v, bool), "true o false", errors)


def _check_order(data: dict, errors: list[str]) -> None:
    if _require(data, "lines", is_str_list, "una lista de textos", errors):
        lines = data["lines"]
        if len(lines) < 3:
            errors.append("Ordenar necesita al menos 3 líneas.")
        if len(set(lines)) != len(lines):
            errors.append("Hay líneas repetidas: el orden sería ambiguo.")


def _check_match(data: dict, errors: list[str]) -> None:
    if not _require(data, "pairs", is_pair_list, "una lista de pares [izquierda, derecha]", errors):
        return
    pairs = data["pairs"]
    if not 3 <= len(pairs) <= 5:
        errors.append("Emparejar lleva de 3 a 5 pares.")
    if any(not text.strip() for pair in pairs for text in pair):
        errors.append("Cada par lleva dos textos, ninguno vacío.")
        return
    if any("\n" in text for pair in pairs for text in pair):
        errors.append("Cada texto de un par va en una sola línea.")
    # Dos textos iguales en una columna harían intercambiables sus parejas (como en validate.ts).
    for side, name in ((0, "izquierda"), (1, "derecha")):
        seen: set[str] = set()
        for pair in pairs:
            text = pair[side].strip()
            if text in seen:
                errors.append(f"«{text}» se repite en la columna {name}: dos pares serían intercambiables.")
            seen.add(text)


def _check_bug(data: dict, errors: list[str]) -> None:
    has_code = _require(data, "code", is_str_list, "una lista de líneas", errors)
    has_answer = _require(data, "answer", is_int, "un entero", errors)
    if has_code:
        code = data["code"]
        if len(code) < 2:
            errors.append("El código necesita al menos 2 líneas.")
        if has_answer and not 0 <= data["answer"] < len(code):
            errors.append(f"La línea {data['answer']} no existe (van de 0 a {len(code) - 1}).")
    count = len(data["code"]) if has_code else None
    _check_feedback(data, "lineFeedback", "línea", count, data["answer"] if has_answer else None, errors)


def same_line(a: str, b: str) -> bool:
    """Si dos líneas valen lo mismo al corregir: solo cambian los espacios (`normalizeAnswer` en src/core/answers.ts)."""

    def clean(text: str) -> str:
        text = " ".join(unicodedata.normalize("NFC", text).split())
        text = re.sub("[‘’]", "'", re.sub("[“”]", '"', text))
        return re.sub(r"\s*([^\w\s])\s*", r"\1", text)

    return clean(a) == clean(b)


def _check_fix(data: dict, errors: list[str]) -> None:
    _check_bug(data, errors)
    if not _require(data, "answers", is_str_list, "una lista de textos", errors):
        return
    answers = data["answers"]
    if not answers or any(not answer.strip() for answer in answers):
        errors.append("Faltan correcciones aceptadas (y ninguna puede estar en blanco).")
    if any("\n" in answer for answer in answers):
        errors.append("Cada corrección es una sola línea.")
    code, answer = data.get("code"), data.get("answer")
    if not is_str_list(code) or not is_int(answer) or not 0 <= answer < len(code):
        return
    if not code[answer].strip():
        errors.append("La línea con el error no puede estar en blanco.")
    elif any(same_line(code[answer], fixed) for fixed in answers):
        errors.append("La línea con el error ya vale como corregida: solo cambian los espacios.")


def _check_feedback(
    data: dict, key: str, noun: str, count: int | None, answer: int | None, errors: list[str]
) -> None:
    """`{"índice": "comentario"}` para respuestas incorrectas: índices que existen, que no son la respuesta y con
    texto. `count` y `answer` son None si esos campos no valen: entonces solo se revisa la forma."""
    if not _optional(data, key, lambda v: isinstance(v, dict), 'un objeto {"índice": "comentario"}', errors):
        return
    for index, text in data[key].items():
        if not INDEX_KEY.fullmatch(index):
            errors.append(f"«{key}»: la clave «{index}» no es un índice de {noun} (0, 1, 2…).")
        elif count is not None and int(index) >= count:
            errors.append(f"«{key}»: la {noun} {index} no existe (van de 0 a {count - 1}).")
        elif answer is not None and int(index) == answer:
            errors.append(
                f"«{key}»: la {noun} {index} es la respuesta correcta; los comentarios son para las incorrectas (la "
                "correcta ya tiene «explain»)."
            )
        if not isinstance(text, str) or not text.strip():
            errors.append(f"«{key}»: el comentario de la {noun} {index} tiene que ser texto no vacío.")


def _check_vim(data: dict, errors: list[str]) -> None:
    pos = "una posición [fila, columna] con enteros desde 0"
    _require(data, "start", lambda v: isinstance(v, str), "texto", errors)
    _optional(data, "cursor", is_pos, pos, errors)
    _optional(data, "target", lambda v: isinstance(v, str), "texto", errors)
    _optional(data, "targetCursor", is_pos, pos, errors)
    if "target" not in data and "targetCursor" not in data:
        errors.append("Un reto de Vim necesita una meta: «target», «targetCursor» o ambas.")
    has_par = _require(data, "par", lambda v: is_int(v) and v >= 1, "un entero mayor que 0", errors)
    has_solution = _require(data, "solution", lambda v: isinstance(v, str) and v != "", "texto no vacío", errors)
    if has_par and has_solution:
        keys = key_count(data["solution"])
        if keys > data["par"]:
            errors.append(f"La solución usa {keys} teclas y el par es {data['par']}.")
    if _optional(data, "allowed", is_str_list, "una lista de teclas", errors):
        if not data["allowed"] or any(key == "" for key in data["allowed"]):
            errors.append("«allowed» no puede estar vacía ni tener teclas vacías: si no hay restricción, quítala.")


def _check_typing(data: dict, errors: list[str]) -> None:
    if _require(data, "text", lambda v: isinstance(v, str), "texto", errors):
        text = data["text"]
        if not 1 <= utf16_length(text) <= TYPING_MAX_LENGTH:
            errors.append(f"El texto a tipear tiene que tener entre 1 y {TYPING_MAX_LENGTH} caracteres.")
        if any(ch not in " \n" and unicodedata.category(ch)[0] not in TYPING_CATEGORIES for ch in text):
            errors.append(
                "El texto solo puede tener caracteres imprimibles, espacios y saltos de línea (sin tabulaciones)."
            )
        if " \n" in text or text.endswith(" ") or text.startswith("\n") or text.endswith("\n"):
            errors.append(
                "Sin espacios al final de una línea ni saltos de línea al principio o al final: no se ven y hay "
                "que tipearlos."
            )
    if _require(data, "targetWpm", is_int, "un entero", errors) and not 5 <= data["targetWpm"] <= 150:
        errors.append("«targetWpm» va de 5 a 150.")
    if _optional(data, "minAccuracy", is_number, "un número", errors) and not 0 < data["minAccuracy"] <= 1:
        errors.append("«minAccuracy» tiene que ser mayor que 0 y como mucho 1.")


def _check_trap(data: dict, errors: list[str]) -> None:
    if _require(data, "scene", lambda v: isinstance(v, str), "texto", errors) and data["scene"] not in TRAP_SCENES:
        errors.append(f"La escena «{data['scene']}» no existe (valen: {', '.join(TRAP_SCENES)}).")
    if _require(data, "code", lambda v: isinstance(v, str), "texto", errors):
        slots = len(TRAP_SLOT.findall(data["code"]))
        if slots != 1:
            errors.append(f"El código de una trampa lleva exactamente un hueco ___ (tiene {slots}).")
    has_options = _require(data, "options", is_str_list, "una lista de textos", errors)
    has_answer = _require(data, "answer", is_int, "un entero", errors)
    has_outputs = _require(data, "outputs", is_str_list, "una lista de textos", errors)
    if has_options:
        options = data["options"]
        if len(options) < 2:
            errors.append("Una trampa necesita al menos 2 opciones.")
        if len(set(options)) != len(options):
            errors.append("Hay opciones repetidas.")
        if any(not option.strip() or "\n" in option for option in options):
            errors.append("Cada opción es un fragmento de una línea, no vacío: va dentro del hueco.")
        if has_answer and not 0 <= data["answer"] < len(options):
            errors.append(f"La respuesta {data['answer']} no es una opción (van de 0 a {len(options) - 1}).")
        if has_outputs and len(data["outputs"]) != len(options):
            errors.append(
                f"Hay {len(data['outputs'])} salidas para {len(options)} opciones: va una por opción, en el mismo orden."
            )
    if has_outputs and any(not output.strip() for output in data["outputs"]):
        errors.append("Una salida de la consola está vacía.")
    count = len(data["options"]) if has_options else None
    _check_feedback(data, "feedback", "opción", count, data["answer"] if has_answer else None, errors)


CHECKS = {
    "choice": _check_choice,
    "input": _check_input,
    "order": _check_order,
    "bug": _check_bug,
    "fix": _check_fix,
    "match": _check_match,
    "vim": _check_vim,
    "typing": _check_typing,
    "trap": _check_trap,
}
