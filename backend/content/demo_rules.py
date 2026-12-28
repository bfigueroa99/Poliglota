"""La animación de una lección (`Level.demo`, `Demo` en `src/core/types.ts`): en qué orden van sus campos y qué forma
tiene.

Es la parte de `validateDemo` (`src/content/demo.ts`) que se puede revisar sin la app: la forma, los tipos y los límites.
Lo que nombra cada paso (una pieza del tablero, una fila de la tabla) y las teclas de Vim, que solo el motor de
TypeScript puede ejecutar, los revisa la puerta del frontend.
"""

from .exercise_rules import is_int, is_number, is_str_list, utf16_length

KINDS = ("vim", "typing", "code", "terminal", "table", "board")

# Los campos de la animación y de cada paso, por tipo, en el orden en que se publican. La frase (`say`) va al final del
# paso: primero lo que pasa, después lo que se dice.
FIELDS: dict[str, tuple[str, ...]] = {
    "vim": ("kind", "start", "cursor", "steps"),
    "typing": ("kind", "steps"),
    "code": ("kind", "syntax", "code", "steps"),
    "terminal": ("kind", "prompt", "steps"),
    "table": ("kind", "syntax", "code", "table", "steps"),
    "board": ("kind", "nodes", "edges", "steps"),
}
STEP_FIELDS: dict[str, tuple[str, ...]] = {
    "vim": ("keys", "say"),
    "typing": ("text", "say"),
    "code": ("line", "hi", "vars", "out", "err", "say"),
    "terminal": ("cmd", "out", "say"),
    "table": ("line", "table", "rows", "cols", "say"),
    "board": ("set", "move", "show", "hide", "on", "good", "bad", "dim", "send", "say"),
}
TABLE_FIELDS = ("name", "columns", "rows")
NODE_FIELDS = ("id", "label", "x", "y", "shape", "w", "hidden")
EDGE_FIELDS = ("from", "to", "id", "label", "dir", "dashed", "hidden")
SEND_FIELDS = ("from", "to", "label")
# Los campos que son un objeto de nombres a valores (las variables, los textos y los lugares de las piezas). PostgreSQL
# (jsonb) devuelve sus claves ordenadas por largo y después por bytes: se publican siempre así, con cualquier base.
MAPS = ("vars", "set", "move")

SYNTAXES = (
    "vim", "rust", "rattle", "antt", "python", "javascript", "typescript", "go", "c", "cpp", "sql", "bash", "java",
    "kotlin", "dockerfile", "yaml", "plain",
)
SHAPES = ("box", "round", "cell", "tag", "note")
MIN_STEPS, MAX_STEPS, MAX_SAY = 2, 10, 180


def _jsonb_order(value: dict) -> dict:
    return dict(sorted(value.items(), key=lambda item: (len(item[0]), item[0])))


def _pick(obj, keys: tuple[str, ...]):
    """El objeto con sus campos conocidos en orden y lo desconocido al final (para que la validación lo nombre)."""
    if not isinstance(obj, dict):
        return obj
    out = {key: obj[key] for key in keys if key in obj}
    out.update({key: value for key, value in obj.items() if key not in keys})
    return out


def ordered(demo):
    """La animación con sus campos en el orden de la API, a todo nivel. Lo que no es un objeto queda como está."""
    if not isinstance(demo, dict):
        return demo
    kind = demo.get("kind")
    out = _pick(demo, FIELDS.get(kind, ("kind",)))
    if isinstance(out.get("table"), dict):
        out["table"] = _pick(out["table"], TABLE_FIELDS)
    if isinstance(out.get("nodes"), list):
        out["nodes"] = [_pick(node, NODE_FIELDS) for node in out["nodes"]]
    if isinstance(out.get("edges"), list):
        out["edges"] = [_pick(edge, EDGE_FIELDS) for edge in out["edges"]]
    if isinstance(out.get("steps"), list):
        out["steps"] = [_ordered_step(step, kind) for step in out["steps"]]
    return out


def _ordered_step(step, kind):
    step = _pick(step, STEP_FIELDS.get(kind, ("say",)))
    if not isinstance(step, dict):
        return step
    for key in MAPS:
        if isinstance(step.get(key), dict):
            step[key] = _jsonb_order(step[key])
    if isinstance(step.get("table"), dict):
        step["table"] = _pick(step["table"], TABLE_FIELDS)
    if isinstance(step.get("send"), list):
        step["send"] = [_pick(send, SEND_FIELDS) for send in step["send"]]
    return step


def check(demo) -> tuple[object, list[str]]:
    """Revisa la forma de una animación. Devuelve la animación ordenada y los errores (vacía si vale)."""
    errors: list[str] = []
    if not isinstance(demo, dict):
        return demo, ["La animación tiene que ser un objeto JSON."]
    kind = demo.get("kind")
    if kind not in KINDS:
        return demo, [f"«kind» tiene que ser uno de: {', '.join(KINDS)}."]
    clean = ordered(demo)
    _unknown(clean, FIELDS[kind], "la animación", errors)
    steps = clean.get("steps")
    if not isinstance(steps, list) or not MIN_STEPS <= len(steps) <= MAX_STEPS:
        errors.append(f"«steps» es una lista de {MIN_STEPS} a {MAX_STEPS} pasos.")
        steps = steps if isinstance(steps, list) else []
    for i, step in enumerate(steps, start=1):
        where = f"paso {i}"
        if not isinstance(step, dict):
            errors.append(f"{where}: tiene que ser un objeto.")
            continue
        _unknown(step, STEP_FIELDS[kind], where, errors)
        say = step.get("say")
        if not isinstance(say, str) or not say.strip():
            errors.append(f"{where}: falta la frase («say»).")
        elif utf16_length(say) > MAX_SAY or "\n" in say:
            errors.append(f"{where}: la frase va en una línea de a lo más {MAX_SAY} caracteres.")
        STEP_CHECKS[kind](step, where, errors)
    DEMO_CHECKS[kind](clean, errors)
    return clean, errors


def _unknown(obj: dict, known: tuple[str, ...], where: str, errors: list[str]) -> None:
    for key in obj:
        if key not in known:
            errors.append(f"{where}: «{key}» no es un campo (valen: {', '.join(known)}).")


def _is_str(value) -> bool:
    return isinstance(value, str)


def _is_line(value) -> bool:
    return is_int(value) and value >= 1


def _is_index_list(value) -> bool:
    return isinstance(value, list) and all(is_int(n) and n >= 0 for n in value)


def _type(obj: dict, key: str, test, what: str, where: str, errors: list[str], required: bool = False) -> bool:
    if key not in obj:
        if required:
            errors.append(f"{where}: falta «{key}» ({what}).")
        return False
    if not test(obj[key]):
        errors.append(f"{where}: «{key}» tiene que ser {what}.")
        return False
    return True


def _check_syntax(demo: dict, errors: list[str]) -> None:
    if "syntax" in demo and demo["syntax"] not in SYNTAXES:
        errors.append(f"«syntax» tiene que ser uno de: {', '.join(SYNTAXES)}.")


def _check_table(table, where: str, errors: list[str]) -> None:
    if not isinstance(table, dict):
        errors.append(f"{where}: la tabla es un objeto con «columns» y «rows».")
        return
    _unknown(table, TABLE_FIELDS, where, errors)
    _type(table, "name", _is_str, "texto", where, errors)
    if _type(table, "columns", is_str_list, "una lista de textos", where, errors, required=True):
        width = len(table["columns"])
        if _type(table, "rows", lambda v: isinstance(v, list) and all(is_str_list(r) for r in v), "una lista de filas de textos", where, errors, required=True):
            if any(len(row) != width for row in table["rows"]):
                errors.append(f"{where}: cada fila tiene {width} celdas, una por columna.")


def _demo_vim(demo: dict, errors: list[str]) -> None:
    _type(demo, "start", _is_str, "texto", "la animación", errors, required=True)
    _type(demo, "cursor", lambda v: isinstance(v, list) and len(v) == 2 and all(is_int(n) and n >= 0 for n in v), "[fila, columna] desde 0", "la animación", errors)


def _demo_code(demo: dict, errors: list[str]) -> None:
    _check_syntax(demo, errors)
    _type(demo, "code", lambda v: isinstance(v, str) and v.strip() != "", "texto no vacío", "la animación", errors, required=True)


def _demo_terminal(demo: dict, errors: list[str]) -> None:
    _type(demo, "prompt", _is_str, "texto", "la animación", errors)


def _demo_table(demo: dict, errors: list[str]) -> None:
    _check_syntax(demo, errors)
    _type(demo, "code", _is_str, "texto", "la animación", errors)
    if "table" not in demo:
        errors.append("la animación: falta «table» (la tabla del principio).")
    else:
        _check_table(demo["table"], "la tabla", errors)


def _demo_board(demo: dict, errors: list[str]) -> None:
    nodes = demo.get("nodes")
    if not isinstance(nodes, list) or not nodes:
        errors.append("la animación: «nodes» es una lista de piezas, no vacía.")
        nodes = []
    for n, node in enumerate(nodes, start=1):
        where = f"pieza {n}"
        if not isinstance(node, dict):
            errors.append(f"{where}: tiene que ser un objeto.")
            continue
        _unknown(node, NODE_FIELDS, where, errors)
        _type(node, "id", lambda v: isinstance(v, str) and v != "", "texto no vacío", where, errors, required=True)
        _type(node, "label", _is_str, "texto", where, errors, required=True)
        _type(node, "x", lambda v: is_number(v) and v >= 0, "un número desde 0", where, errors, required=True)
        _type(node, "y", lambda v: is_number(v) and v >= 0, "un número desde 0", where, errors, required=True)
        _type(node, "shape", lambda v: v in SHAPES, f"una de: {', '.join(SHAPES)}", where, errors)
        _type(node, "w", lambda v: is_number(v) and v > 0, "un número mayor que 0", where, errors)
        _type(node, "hidden", lambda v: isinstance(v, bool), "true o false", where, errors)
    edges = demo.get("edges", [])
    if not isinstance(edges, list):
        errors.append("la animación: «edges» es una lista de flechas.")
        edges = []
    for n, edge in enumerate(edges, start=1):
        where = f"flecha {n}"
        if not isinstance(edge, dict):
            errors.append(f"{where}: tiene que ser un objeto.")
            continue
        _unknown(edge, EDGE_FIELDS, where, errors)
        for key in ("from", "to"):
            _type(edge, key, _is_str, "el id de una pieza", where, errors, required=True)
        for key in ("id", "label"):
            _type(edge, key, _is_str, "texto", where, errors)
        _type(edge, "dir", lambda v: v in ("to", "both", "none"), "to, both o none", where, errors)
        for key in ("dashed", "hidden"):
            _type(edge, key, lambda v: isinstance(v, bool), "true o false", where, errors)


def _step_vim(step: dict, where: str, errors: list[str]) -> None:
    _type(step, "keys", _is_str, "texto (teclas en notación de Vim)", where, errors)


def _step_typing(step: dict, where: str, errors: list[str]) -> None:
    _type(step, "text", lambda v: isinstance(v, str) and v != "", "texto no vacío", where, errors, required=True)


def _step_code(step: dict, where: str, errors: list[str]) -> None:
    _type(step, "line", _is_line, "un número de línea desde 1", where, errors)
    for key in ("hi", "out", "err"):
        _type(step, key, _is_str, "texto", where, errors)
    _type(step, "vars", lambda v: isinstance(v, dict) and all(x is None or isinstance(x, str) for x in v.values()), 'un objeto {"nombre": "valor"} (null la quita)', where, errors)


def _step_terminal(step: dict, where: str, errors: list[str]) -> None:
    _type(step, "cmd", _is_str, "texto", where, errors)
    _type(step, "out", _is_str, "texto", where, errors)
    if "cmd" not in step and "out" not in step:
        errors.append(f"{where}: necesita un comando («cmd»), una salida («out») o los dos.")


def _step_table(step: dict, where: str, errors: list[str]) -> None:
    _type(step, "line", _is_line, "un número de línea desde 1", where, errors)
    if "table" in step:
        _check_table(step["table"], where, errors)
    for key in ("rows", "cols"):
        _type(step, key, _is_index_list, "una lista de índices desde 0", where, errors)


def _step_board(step: dict, where: str, errors: list[str]) -> None:
    for key in ("show", "hide", "on", "good", "bad", "dim"):
        _type(step, key, is_str_list, "una lista de ids", where, errors)
    _type(step, "set", lambda v: isinstance(v, dict) and all(isinstance(x, str) for x in v.values()), 'un objeto {"id": "texto"}', where, errors)
    _type(step, "move", lambda v: isinstance(v, dict) and all(isinstance(p, list) and len(p) == 2 and all(is_number(n) and n >= 0 for n in p) for p in v.values()), 'un objeto {"id": [x, y]}', where, errors)
    if _type(step, "send", lambda v: isinstance(v, list) and all(isinstance(s, dict) for s in v), "una lista de mensajes", where, errors):
        for send in step["send"]:
            _unknown(send, SEND_FIELDS, f"{where} › send", errors)
            for key in ("from", "to"):
                _type(send, key, _is_str, "el id de una pieza", f"{where} › send", errors, required=True)
            _type(send, "label", _is_str, "texto", f"{where} › send", errors)


def _nothing(*_args) -> None:
    pass


DEMO_CHECKS = {
    "vim": _demo_vim,
    "typing": _nothing,
    "code": _demo_code,
    "terminal": _demo_terminal,
    "table": _demo_table,
    "board": _demo_board,
}
STEP_CHECKS = {
    "vim": _step_vim,
    "typing": _step_typing,
    "code": _step_code,
    "terminal": _step_terminal,
    "table": _step_table,
    "board": _step_board,
}
