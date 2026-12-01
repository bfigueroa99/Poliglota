// La biblioteca del bot para Python: la misma en el navegador (Pyodide) y en el iniciador del puente. Solo cambia
// cómo viaja una línea (`_send`): en el navegador es una función de JavaScript que llama al simulador; afuera, la
// entrada y la salida estándar. Las pruebas corren las dos (run.test.ts con Pyodide, bridge.test.ts con python3).

/** Las funciones del bot, sobre una función `_send(línea) -> respuesta` que se define antes. */
export const PYTHON_LIB = `
from collections import namedtuple as _namedtuple
import sys as _sys

Cell = _namedtuple("Cell", "floor crop state water left")


class BotError(Exception):
    pass


def _ask(line):
    reply = _send(line)
    if reply == "end":
        # La corrida terminó (meta cumplida o sin batería): el programa se cierra sin error.
        raise SystemExit(0)
    return reply


def _word(fn, value, what):
    if not isinstance(value, str):
        raise BotError(f"{fn}: falta {what}, entre comillas")
    return value


def _crop_reply(fn, crop, reply):
    if reply == "err crop":
        raise BotError(f'{fn}: no conozco el cultivo {crop!r}. Usa "lettuce", "tomato" o "mushroom".')
    return reply


def _cell(reply):
    floor, crop, state, water, left = reply.split(" ")
    return Cell(floor, None if crop == "none" else crop, state, int(water), int(left))


def move(direction):
    reply = _ask("move " + _word("move", direction, "la dirección"))
    if reply == "err direction":
        raise BotError(f'move: no conozco la dirección {direction!r}. Usa "north", "south", "east" o "west".')
    return reply == "ok"


def harvest():
    reply = _ask("harvest")
    return reply[3:] if reply.startswith("ok ") else reply


def plant(crop):
    return _crop_reply("plant", crop, _ask("plant " + _word("plant", crop, "el cultivo"))) == "ok"


def water():
    return _ask("water") == "ok"


def refill():
    return _ask("refill") == "ok"


def wait():
    _ask("wait")


def look():
    return _cell(_ask("look"))


def cell(x, y):
    if not isinstance(x, int) or not isinstance(y, int):
        raise BotError("cell: x e y tienen que ser números enteros")
    reply = _ask(f"cell {x} {y}")
    return None if reply == "err range" else _cell(reply)


def pos():
    x, y = _ask("pos").split(" ")
    return int(x), int(y)


def size():
    width, height = _ask("size").split(" ")
    return int(width), int(height)


def battery():
    return int(_ask("battery"))


def tank():
    return int(_ask("tank"))


def count(crop):
    return int(_crop_reply("count", crop, _ask("count " + _word("count", crop, "el cultivo"))))


def need(crop):
    return int(_crop_reply("need", crop, _ask("need " + _word("need", crop, "el cultivo"))))
`;

/** Afuera, con el puente: una línea por la salida estándar y la respuesta por la entrada estándar. */
export const PYTHON_STDIO = `
def _send(line):
    print(line, flush=True)
    reply = _sys.stdin.readline()
    if not reply:
        raise SystemExit(0)
    return reply.strip()
`;

/**
 * En el navegador: corre el programa como un archivo `programa.py` y, si falla, deja en `__bot_error` el error con la
 * línea del programa (sin las líneas de la biblioteca, que no le dicen nada al jugador).
 */
export const PYTHON_BROWSER_RUN = `
import traceback as _traceback

def __bot_run(source):
    namespace = {"__name__": "__main__"}
    for _name in ("move", "harvest", "plant", "water", "refill", "wait", "look", "cell", "pos", "size",
                  "battery", "tank", "count", "need", "Cell", "BotError"):
        namespace[_name] = globals()[_name]
    try:
        exec(compile(source, "programa.py", "exec"), namespace)
    except SystemExit:
        pass
    except BaseException as error:
        frames = [f for f in _traceback.extract_tb(error.__traceback__) if f.filename == "programa.py"]
        where = f"Línea {frames[-1].lineno}: " if frames else ""
        if isinstance(error, SyntaxError) and error.lineno:
            where = f"Línea {error.lineno}: "
        return where + "".join(_traceback.format_exception_only(type(error), error)).strip()
    return None
`;
