"""Notación de teclas de Vim: un port de `parseKeys` (`src/vim/keys.ts`) para contar las teclas de una solución.

El conteo tiene que dar lo mismo que en TypeScript, porque el par se compara con él en los dos lados. JavaScript
recorre los textos en unidades UTF-16 (un emoji son dos), así que aquí también: el texto se parte en esas unidades
antes de leerlo. Lo que este módulo no puede hacer es ejecutar la solución: eso solo lo hace el motor de Vim en
TypeScript, en la puerta del frontend.
"""

import re

NAMED = {
    "esc": "Esc",
    "escape": "Esc",
    "cr": "CR",
    "enter": "CR",
    "return": "CR",
    "bs": "BS",
    "backspace": "BS",
    "tab": "Tab",
    "del": "Del",
    "delete": "Del",
    "space": " ",
    "lt": "<",
    "bar": "|",
    "bslash": "\\",
    "left": "Left",
    "right": "Right",
    "up": "Up",
    "down": "Down",
}

# El `.` de JavaScript sin la bandera `u` toma una unidad UTF-16 cualquiera salvo los saltos de línea.
CTRL = re.compile(r"c-([^\n\r  ])", re.IGNORECASE)


def _utf16_units(text: str) -> str:
    """El mismo texto, con cada carácter fuera del plano básico partido en sus dos sustitutos UTF-16."""
    units = []
    for ch in text:
        code = ord(ch)
        if code > 0xFFFF:
            code -= 0x10000
            units.append(chr(0xD800 + (code >> 10)))
            units.append(chr(0xDC00 + (code & 0x3FF)))
        else:
            units.append(ch)
    return "".join(units)


def _named_key(name: str) -> str | None:
    lower = name.lower()
    if lower in NAMED:
        return NAMED[lower]
    ctrl = CTRL.fullmatch(name)
    if ctrl:
        c = ctrl.group(1).lower()
        return "Esc" if c == "[" else f"C-{c}"
    return None


def parse_keys(notation: str) -> list[str]:
    """"dw<Esc>" -> ["d", "w", "Esc"]. Un "<" que no abre un nombre conocido es un "<" literal."""
    text = _utf16_units(notation)
    keys: list[str] = []
    i = 0
    while i < len(text):
        ch = text[i]
        if ch == "<":
            close = text.find(">", i + 1)
            if close > i + 1:
                key = _named_key(text[i + 1 : close])
                if key is not None:
                    keys.append(key)
                    i = close + 1
                    continue
        keys.append(ch)
        i += 1
    return keys


def key_count(notation: str) -> int:
    """Cuántas teclas tiene una secuencia en notación de Vim."""
    return len(parse_keys(notation))
