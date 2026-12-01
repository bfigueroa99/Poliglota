// La biblioteca de la Fábrica para Python: la misma en el navegador (Pyodide) y en el iniciador del puente. Se define
// sobre `_ask`, `_word` e `_int` (codigo/python.ts).

export const PYTHON_LIB = `
from collections import namedtuple as _namedtuple

Tile = _namedtuple("Tile", "kind dir item every recipe")


def _tile(reply):
    parts = reply.split(" ")
    if parts[0] == "source":
        return Tile("source", parts[2], parts[1], int(parts[3]), None)
    return Tile(parts[0], parts[1] if len(parts) > 1 else None, None, None, parts[2] if len(parts) > 2 else None)


def place(kind, x, y, direction, recipe=None):
    k = _word("place", kind, "el edificio")
    line = f"place {k} {_int('place', x, 'x')} {_int('place', y, 'y')} {_word('place', direction, 'la dirección')}"
    if recipe is not None:
        line += " " + _word("place", recipe, "la receta")
    reply = _ask(line)
    if reply == "err kind":
        raise BotError(f'place: no conozco el edificio {kind!r}. Usa "belt", "smelter", "press" o "mixer".')
    if reply == "err direction":
        raise BotError(f'place: no conozco la dirección {direction!r}. Usa "north", "south", "east" o "west".')
    if reply == "err recipe":
        if k == "mixer":
            raise BotError('place: la mezcladora necesita su receta: "alloy" o "module".')
        raise BotError(f"place: solo la mezcladora lleva receta; {kind!r} no.")
    return reply == "ok"


def remove(x, y):
    return _ask(f"remove {_int('remove', x, 'x')} {_int('remove', y, 'y')}") == "ok"


def tile(x, y):
    reply = _ask(f"tile {_int('tile', x, 'x')} {_int('tile', y, 'y')}")
    return None if reply == "err range" else _tile(reply)


def size():
    width, height = _ask("size").split(" ")
    return int(width), int(height)


def cost():
    return int(_ask("cost"))


def goal():
    item, count, ticks = _ask("goal").split(" ")
    return item, int(count), int(ticks)
`;

/** Los nombres que ve el programa. */
export const PYTHON_NAMES = ['place', 'remove', 'tile', 'size', 'cost', 'goal', 'Tile'] as const;
