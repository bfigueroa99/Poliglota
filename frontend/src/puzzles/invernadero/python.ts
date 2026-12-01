// La biblioteca del bot del Invernadero para Python: la misma en el navegador (Pyodide) y en el iniciador del puente.
// Se define sobre `_ask` (codigo/python.ts), que es lo que cambia entre los dos: las pruebas corren las dos
// (run.test.ts con Pyodide, bridge.test.ts con python3).

/** Las funciones del bot, sobre `_ask`, `_word` e `_int` de PYTHON_BASE. */
export const PYTHON_LIB = `
from collections import namedtuple as _namedtuple

Cell = _namedtuple("Cell", "floor crop state water left")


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
    reply = _ask(f"cell {_int('cell', x, 'x')} {_int('cell', y, 'y')}")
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

/** Los nombres que ve el programa. */
export const PYTHON_NAMES = ['move', 'harvest', 'plant', 'water', 'refill', 'wait', 'look', 'cell', 'pos', 'size', 'battery', 'tank', 'count', 'need', 'Cell'] as const;
