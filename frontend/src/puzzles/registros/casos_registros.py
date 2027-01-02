"""La referencia con que machine.test.ts y puzzles.test.ts comparan la máquina de Registros, escrita aparte y de otra forma.

Se corre desde la raíz del repo y reescribe `registros.casos.json` (con la misma semilla, los mismos bytes):

    python3 -I frontend/src/puzzles/registros/casos_registros.py

Las reglas son las del «Cómo se juega» del puzzle (index.ts):

- 32 registros de 32 bits con signo (`x0` a `x31`); `x0` vale 0 y lo que se escribe ahí se pierde.
- 16 palabras de memoria, en las direcciones 0, 4, … 60, todas en 0 al empezar. `lw` y `sw` van a `desplazamiento(base)`.
- `in` lee el siguiente número de la entrada; con la entrada vacía, el programa termina (y ese intento es un paso).
  `out` escribe un número en la salida. El programa también termina al pasar de su última instrucción.
- Una línea: etiquetas (`nombre:`), una instrucción con sus operandos separados por comas y un comentario (`#`). Las
  instrucciones y los registros no distinguen mayúsculas; las etiquetas sí. Solo el espacio, el tab y el espacio duro
  separan palabras.
- Topes: 2000 caracteres (en unidades UTF-16, como el campo del navegador), 80 líneas, 5000 pasos y 64 números de salida.

Aparte de los casos al azar, recorre por fuerza bruta los programas cortos de cada puzzle (ver `buscar`): el más corto
que resuelve, cuántos pasos da el mejor de ese largo, y si alguno pasa las entradas del juego sin hacer lo que se pide
(una trampa), probándolo contra la función de cada puzzle en cientos de entradas al azar.
"""

import json
import pathlib
import random
import re
import sys

SALIDA = pathlib.Path(__file__).with_name("registros.casos.json")
rnd = random.Random(517)

MAX_TEXTO, MAX_LINEAS, MAX_PASOS, MAX_SALIDA, PALABRAS = 2000, 80, 5000, 64, 16

# Por instrucción, qué va en cada operando: r registro, i un número de 12 bits, I uno de 32, m una dirección, e una etiqueta.
FORMA = {
    "li": "rI",
    "add": "rrr",
    "sub": "rrr",
    "addi": "rri",
    "lw": "rm",
    "sw": "rm",
    "beq": "rre",
    "bne": "rre",
    "blt": "rre",
    "j": "e",
    "in": "r",
    "out": "r",
}
RANGO = {"i": (-2048, 2047), "I": (-(2**31), 2**31 - 1)}


class Problema(Exception):
    def __init__(self, codigo, linea, palabra=""):
        super().__init__(codigo)
        self.dato = {"code": codigo, "line": linea, "token": palabra}


def minusculas(s):
    return "".join(chr(ord(c) + 32) if "A" <= c <= "Z" else c for c in s)


def corta(s):
    return s[:24] + "…" if len(s) > 24 else s


def sin_bordes(s):
    return s.strip(" ")


def es_registro(s):
    m = re.fullmatch(r"x(\d{1,2})", minusculas(s), re.ASCII)
    return m is not None and str(int(m.group(1))) == m.group(1) and int(m.group(1)) < 32


def es_etiqueta(s):
    return re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", s) is not None


def leer_registro(s, n):
    if not es_registro(s):
        raise Problema("registro", n, corta(s))
    return int(minusculas(s)[1:])


def leer_numero(s, n, tipo):
    if re.fullmatch(r"[+-]?[0-9]+", s, re.ASCII) is None:
        raise Problema("numero", n, corta(s))
    v = int(s)
    lo, hi = RANGO[tipo]
    if not lo <= v <= hi:
        raise Problema("rango", n, corta(s))
    return v


def ensamblar(texto):
    """Devuelve (programa, None) o (None, problema). Cada instrucción es un dict con op, línea y sus operandos."""
    if len(texto.encode("utf-16-le")) // 2 > MAX_TEXTO:
        return None, {"code": "largo-texto", "line": 0, "token": ""}
    lineas = texto.split("\n")
    if len(lineas) > MAX_LINEAS:
        return None, {"code": "lineas", "line": 0, "token": ""}
    programa, etiquetas, saltos = [], {}, []
    try:
        for n, cruda in enumerate(lineas, start=1):
            if cruda.endswith("\r"):
                cruda = cruda[:-1]
            linea = cruda.replace("\t", " ").replace("\u00a0", " ").split("#", 1)[0]
            linea = sin_bordes(linea)
            while True:
                primera = linea.split(" ", 1)[0]
                if ":" not in primera:
                    break
                nombre, _, _ = primera.partition(":")
                if not es_etiqueta(nombre) or es_registro(nombre):
                    raise Problema("etiqueta", n, corta(nombre))
                if nombre in etiquetas:
                    raise Problema("etiqueta-repetida", n, corta(nombre))
                etiquetas[nombre] = len(programa)
                linea = sin_bordes(linea[len(nombre) + 1 :])
            if not linea:
                continue
            palabra, _, resto = linea.partition(" ")
            op = minusculas(palabra)
            if op not in FORMA:
                raise Problema("instruccion", n, corta(palabra))
            resto = sin_bordes(resto)
            operandos = [sin_bordes(a) for a in resto.split(",")] if resto else []
            forma = FORMA[op]
            if len(operandos) != len(forma) or "" in operandos:
                raise Problema("operandos", n, op)
            ins = {"op": op, "line": n, "text": linea, "regs": [], "imm": 0, "label": None}
            for tipo, a in zip(forma, operandos):
                if tipo == "r":
                    ins["regs"].append(leer_registro(a, n))
                elif tipo in "iI":
                    ins["imm"] = leer_numero(a, n, tipo)
                elif tipo == "m":
                    m = re.fullmatch(r"(.*)\((.*)\)", a, re.DOTALL)
                    if m is None:
                        raise Problema("memoria", n, corta(a))
                    desp = sin_bordes(m.group(1))
                    ins["imm"] = leer_numero(desp, n, "i") if desp else 0
                    ins["regs"].append(leer_registro(sin_bordes(m.group(2)), n))
                else:
                    if not es_etiqueta(a):
                        raise Problema("etiqueta", n, corta(a))
                    ins["label"] = a
                    saltos.append(ins)
            programa.append(ins)
        for ins in saltos:
            if ins["label"] not in etiquetas:
                raise Problema("etiqueta-desconocida", ins["line"], corta(ins["label"]))
            ins["target"] = etiquetas[ins["label"]]
    except Problema as p:
        return None, p.dato
    if not programa:
        return None, {"code": "vacio", "line": 0, "token": ""}
    return programa, None


def a32(v):
    return (v + 2**31) % 2**32 - 2**31


def correr(programa, entrada, tope=MAX_PASOS):
    """Corre hasta terminar. Devuelve salida, pasos, registros, memoria, cuántos leyó y el problema si lo hubo."""
    x = [0] * 32
    mem = [0] * PALABRAS
    pc = pasos = leidos = 0
    salida = []
    problema = None
    while pc < len(programa):
        ins = programa[pc]
        if pasos >= tope:
            problema = {"code": "pasos", "line": ins["line"]}
            break
        op, r = ins["op"], ins["regs"]
        sigue = pc + 1
        escribir = None
        if op in ("lw", "sw"):
            base = r[1] if op == "lw" else r[1]
            dir_ = x[base] + ins["imm"]
            if dir_ < 0 or dir_ > 4 * (PALABRAS - 1):
                problema = {"code": "direccion", "line": ins["line"], "address": dir_}
                break
            if dir_ % 4:
                problema = {"code": "alineada", "line": ins["line"], "address": dir_}
                break
            if op == "lw":
                escribir = (r[0], mem[dir_ // 4])
            else:
                mem[dir_ // 4] = x[r[0]]
        elif op == "li":
            escribir = (r[0], ins["imm"])
        elif op == "add":
            escribir = (r[0], x[r[1]] + x[r[2]])
        elif op == "sub":
            escribir = (r[0], x[r[1]] - x[r[2]])
        elif op == "addi":
            escribir = (r[0], x[r[1]] + ins["imm"])
        elif op in ("beq", "bne", "blt"):
            a, b = x[r[0]], x[r[1]]
            if (op == "beq" and a == b) or (op == "bne" and a != b) or (op == "blt" and a < b):
                sigue = ins["target"]
        elif op == "j":
            sigue = ins["target"]
        elif op == "in":
            if leidos == len(entrada):
                pasos += 1
                break
            escribir = (r[0], entrada[leidos])
            leidos += 1
        elif op == "vacio":
            problema = {"code": "vacio", "line": ins["line"]}
            break
        elif op == "out":
            if len(salida) >= MAX_SALIDA:
                problema = {"code": "salida", "line": ins["line"]}
                break
            salida.append(x[r[0]])
        if escribir is not None and escribir[0] != 0:
            x[escribir[0]] = a32(escribir[1])
        pasos += 1
        pc = sigue
    r = {"out": salida, "steps": pasos, "read": leidos, "regs": {str(k): v for k, v in enumerate(x) if v}, "mem": {str(4 * k): v for k, v in enumerate(mem) if v}}
    if problema:
        r["error"] = problema
    return r


# ——— Los puzzles: la entrada del ejemplo, las ocultas, la función que dice qué salida se pide y la solución. ———


def de_a_pares(e):
    return [e[k] + e[k + 1] for k in range(0, len(e) - 1, 2)]


def mayores(e):
    return [max(e[k], e[k + 1]) for k in range(0, len(e) - 1, 2)]


def cuenta_atras(e):
    return [v for n in e for v in range(n, 0, -1)]


def por_pares(e):
    return [e[k] * e[k + 1] for k in range(0, len(e) - 1, 2)]


def al_reves(e):
    return list(reversed(e[: e.index(0)]))


def maximos(e):
    salida, grupo = [], []
    for v in e:
        if v == 0:
            salida.append(max(grupo))
            grupo = []
        else:
            grupo.append(v)
    return salida


def pares_al_azar(lo, hi):
    return lambda g: [g.randint(lo, hi) for _ in range(2 * g.randint(0, 5))]


def grupos_al_azar(g):
    e = []
    for _ in range(g.randint(0, 4)):
        e += [g.randint(1, 50) for _ in range(g.randint(1, 5))] + [0]
    return e


PUZZLES = [
    {
        "id": "la-copia",
        "spec": lambda e: list(e),
        "random": lambda g: [g.randint(-99, 99) for _ in range(g.randint(0, 8))],
        "example": [3, 8, -1, 5],
        "hidden": [[0, 42], [], [-7, -7, 1, 12, 0, 9]],
        "solution": "otra:\n  in x5\n  out x5\n  j otra",
        "search": 4,
        "regs": 1,
    },
    {
        "id": "de-a-pares",
        "spec": de_a_pares,
        "random": pares_al_azar(-50, 50),
        "example": [3, 4, 10, -2, 0, 7],
        "hidden": [[5, 5], [], [-8, 3, 4, 4, 0, 5, 7, 0, 6, -6, 20, 22]],
        "solution": "otra:\n  in x5\n  in x6\n  add x7, x5, x6\n  out x7\n  j otra",
        "search": 4,
        "regs": 2,
    },
    {
        "id": "sin-ceros",
        "spec": lambda e: [v for v in e if v != 0],
        "random": lambda g: [g.choice([0, 0, g.randint(-20, 20)]) for _ in range(g.randint(0, 9))],
        "example": [4, 0, 0, 7, -2, 0],
        "hidden": [[0, 0, 0], [5], [0, 1, 0, -1, 9, 0, 0, 3]],
        "solution": "otra:\n  in x5\n  beq x5, x0, otra\n  out x5\n  j otra",
        "search": 4,
        "regs": 1,
    },
    {
        "id": "el-mayor",
        "spec": mayores,
        "random": pares_al_azar(-30, 30),
        "example": [3, 9, 7, 2, -4, -1],
        "hidden": [[5, 5], [0, 1, -6, -9], [12, 30, -3, 0, 8, 8, 40, 39]],
        "solution": "otra:\n  in x5\n  in x6\n  blt x5, x6, listo\n  add x6, x5, x0\nlisto:\n  out x6\n  j otra",
        "search": 4,
        "regs": 2,
    },
    {
        "id": "cuenta-atras",
        "spec": cuenta_atras,
        "random": lambda g: [g.randint(1, 6) for _ in range(g.randint(0, 4))],
        "example": [3, 1, 2],
        "hidden": [[5], [], [1, 1, 4]],
        "solution": "otra:\n  in x5\nbaja:\n  out x5\n  addi x5, x5, -1\n  bne x5, x0, baja\n  j otra",
        "search": 4,
        "regs": 1,
    },
    {
        "id": "multiplica",
        "spec": por_pares,
        "random": pares_al_azar(0, 7),
        "example": [3, 4, 5, 0, 2, 6],
        "hidden": [[0, 3, 2, 5], [7, 1, 1, 7], [6, 6, 0, 0, 4, 2]],
        "solution": "otra:\n  in x5\n  in x6\n  li x7, 0\n  beq x6, x0, listo\nsuma:\n  add x7, x7, x5\n  addi x6, x6, -1\n  bne x6, x0, suma\nlisto:\n  out x7\n  j otra",
        "search": 0,
        "regs": 0,
    },
    {
        "id": "al-reves",
        "spec": al_reves,
        "random": lambda g: [g.randint(1, 60) for _ in range(g.randint(1, 10))] + [0],
        "example": [4, 9, 2, 0],
        "hidden": [[7, 0], [1, 2, 3, 4, 5, 6, 7, 8, 0], [30, 30, 5, 0], [9, 4, 0]],
        "solution": "  in x5\nguarda:\n  sw x5, 0(x10)\n  addi x10, x10, 4\n  in x5\n  bne x5, x0, guarda\nescribe:\n  addi x10, x10, -4\n  lw x5, 0(x10)\n  out x5\n  bne x10, x0, escribe",
        "search": 0,
        "regs": 0,
    },
    {
        "id": "el-maximo",
        "spec": maximos,
        "random": grupos_al_azar,
        "example": [3, 8, 5, 0, 6, 0],
        "hidden": [[], [9, 9, 1, 0], [1, 2, 3, 0, 40, 7, 0, 4, 2, 12, 0]],
        "solution": "sigue:\n  blt x5, x6, menor\nmayor:\n  add x6, x5, x0\nmenor:\n  in x5\n  bne x5, x0, sigue\n  out x6\n  j mayor",
        "search": 0,
        "regs": 0,
    },
]


# ——— La búsqueda por fuerza bruta ———
#
# Recorre todos los programas de hasta `n` instrucciones de una gramática acotada: los registros x0 y x5 a x7 (x10 en
# los que tocan la memoria), `addi` con -4, -1, 1 y 4, `li` con 0 y 1, y desplazamientos de 0. Lo que da lo mismo va
# una vez: los registros se nombran por orden de aparición; `add` y `beq`/`bne` no dependen del orden de sus dos
# registros; no se escribe en x0 (salvo `in x0`, que se salta un número), ni se salta a la línea que sigue, ni se
# compara un registro consigo mismo. Cada uno de esos es una instrucción que sobra o que tiene otra igual más corta o
# igual de larga, así que el más corto que resuelve está en lo recorrido.
#
# Se llena de a poco, corriendo: cada vez que el programa llega a una instrucción vacía, se prueba cada una. Una salida
# que no es la pedida corta esa rama enseguida. Lo que ninguna entrada del juego alcanza queda vacío: el programa
# resuelve con cualquier cosa ahí.

INMEDIATOS = (-4, -1, 1, 4)


def opciones(n, pc, usados, nregs, con_memoria):
    """Las instrucciones que se prueban en el lugar `pc` de un programa de `n`: con los registros ya usados y uno más, hasta k."""
    libres = [r for r in (5, 6, 7, 10)[:nregs] if r not in usados]
    regs = sorted(usados) + libres[:1]
    todos = [0] + regs
    destinos = [t for t in range(n + 1) if t != pc + 1]
    for rd in [0] + regs:
        yield {"op": "in", "regs": [rd]}
    for rs in todos:
        yield {"op": "out", "regs": [rs]}
    for rd in regs:
        for v in (0, 1):
            yield {"op": "li", "regs": [rd], "imm": v}
        for a in todos:
            for b in todos:
                if a <= b and b != 0:
                    yield {"op": "add", "regs": [rd, a, b]}
                if a != b and b != 0:
                    yield {"op": "sub", "regs": [rd, a, b]}
            if a != 0:
                for v in INMEDIATOS if con_memoria else (-1, 1):
                    yield {"op": "addi", "regs": [rd, a], "imm": v}
        if con_memoria:
            for b in todos:
                yield {"op": "lw", "regs": [rd, b], "imm": 0}
    if con_memoria:
        for v in todos:
            for b in todos:
                yield {"op": "sw", "regs": [v, b], "imm": 0}
    for a in todos:
        for b in todos:
            for t in destinos:
                if a < b:
                    yield {"op": "beq", "regs": [a, b], "target": t}
                    yield {"op": "bne", "regs": [a, b], "target": t}
                if a != b:
                    yield {"op": "blt", "regs": [a, b], "target": t}
    for t in destinos:
        if t != pc + 1:
            yield {"op": "j", "regs": [], "target": t}


def buscar(pz, n, nregs, con_memoria, tope_pasos):
    """Cada programa de `n` lugares (algunos pueden quedar vacíos) que da la salida pedida en todas las entradas del juego."""
    casos = [pz["example"]] + pz["hidden"]
    esperado = [pz["spec"](e) for e in casos]
    encontrados = []
    prog = [None] * n
    usados = []
    cache = {}

    def usa(ins):
        return [r for r in ins["regs"] if r != 0 and r not in usados]

    def seguir(k, pc, x, mem, leidos, salida, pasos, total):
        # Corre el caso k desde ese estado; cuando llega a un lugar vacío, prueba cada instrucción.
        e, quiere = casos[k], esperado[k]
        # Los estados vistos desde la última instrucción llenada: si uno se repite, el programa ya no termina.
        vistos = set()
        while True:
            foto = (pc, leidos, len(salida), x[5], x[6], x[7], x[10], tuple(mem) if con_memoria else None)
            if foto in vistos:
                return
            vistos.add(foto)
            if pc >= n or (prog[pc] is not None and prog[pc]["op"] == "in" and leidos == len(e)):
                if pc < n:
                    pasos += 1
                if salida != quiere:
                    return
                total = max(total, pasos)
                if k + 1 == len(casos):
                    encontrados.append(([None if i is None else dict(i) for i in prog], total))
                    return
                k += 1
                e, quiere = casos[k], esperado[k]
                pc, x, mem, leidos, salida, pasos = 0, [0] * 32, [0] * PALABRAS, 0, [], 0
                vistos = set()
                continue
            if pasos >= tope_pasos[k]:
                return
            ins = prog[pc]
            if ins is None:
                clave = (pc, tuple(usados))
                if clave not in cache:
                    cache[clave] = [(c, usa(c)) for c in opciones(n, pc, usados, nregs, con_memoria)]
                for cand, nuevos in cache[clave]:
                    prog[pc] = cand
                    usados.extend(nuevos)
                    seguir(k, pc, list(x), list(mem), leidos, list(salida), pasos, total)
                    del usados[len(usados) - len(nuevos) :]
                    prog[pc] = None
                return
            op, r = ins["op"], ins["regs"]
            sigue = pc + 1
            if op == "in":
                if r[0]:
                    x[r[0]] = e[leidos]
                leidos += 1
            elif op == "out":
                if len(salida) >= len(quiere) or x[r[0]] != quiere[len(salida)]:
                    return
                salida.append(x[r[0]])
            elif op == "li":
                x[r[0]] = ins["imm"]
            elif op == "add":
                x[r[0]] = a32(x[r[1]] + x[r[2]])
            elif op == "sub":
                x[r[0]] = a32(x[r[1]] - x[r[2]])
            elif op == "addi":
                x[r[0]] = a32(x[r[1]] + ins["imm"])
            elif op in ("lw", "sw"):
                d = x[r[1]]
                if d < 0 or d > 4 * (PALABRAS - 1) or d % 4:
                    return
                if op == "lw":
                    if r[0]:
                        x[r[0]] = mem[d // 4]
                else:
                    mem[d // 4] = x[r[0]]
            elif op == "j":
                sigue = ins["target"]
            else:
                a, b = x[r[0]], x[r[1]]
                if (op == "beq" and a == b) or (op == "bne" and a != b) or (op == "blt" and a < b):
                    sigue = ins["target"]
            pasos += 1
            pc = sigue

    seguir(0, 0, [0] * 32, [0] * PALABRAS, 0, [], 0, 0)
    return encontrados


# ——— Los casos al azar: programas bien escritos y rotos, con entradas al azar ———

ETIQUETAS = ["otra", "fin", "sigue", "a", "_b2", "Fin"]
RARAS = ["х5", "x５", "😀", "x\u200b5", "ｉｎ", "İn", "x5\u2028", "\u00a0", "\t", "x-1", "0x10", "1e3", "٣"]


def registro_al_azar():
    r = rnd.choice([0, 5, 6, 7, 10, rnd.randint(0, 31)])
    nombre = f"x{r}"
    return nombre.upper() if rnd.random() < 0.1 else nombre


def numero_al_azar():
    return str(rnd.choice([0, 1, -1, 4, -4, 7, 2047, -2048, 2048, rnd.randint(-100, 100), 2**31 - 1, -(2**31), 2**31, rnd.randint(-5, 60)]))


def instruccion_al_azar():
    op = rnd.choice(list(FORMA))
    partes = []
    for tipo in FORMA[op]:
        if tipo == "r":
            partes.append(registro_al_azar())
        elif tipo in "iI":
            partes.append(numero_al_azar())
        elif tipo == "m":
            partes.append(f"{rnd.choice(['', '0', '4', '-4', '8', '60', '2', '64'])}({registro_al_azar()})")
        else:
            partes.append(rnd.choice(ETIQUETAS))
    sep = rnd.choice([", ", ",", " , "])
    texto = (op.upper() if rnd.random() < 0.05 else op) + (" " + sep.join(partes) if partes else "")
    return texto


def programa_al_azar():
    lineas = []
    for _ in range(rnd.randint(1, 12)):
        linea = instruccion_al_azar()
        if rnd.random() < 0.15:
            linea = rnd.choice(ETIQUETAS) + ":" + rnd.choice([" ", "", "\t"]) + linea
        elif rnd.random() < 0.1:
            linea = rnd.choice(ETIQUETAS) + ":"
        if rnd.random() < 0.1:
            linea += "  # un comentario, con: dos puntos y, comas"
        lineas.append(rnd.choice(["", "  ", "\t"]) + linea)
    # Que la mayoría tenga sus etiquetas puestas: cada una que se nombra y no está, al final.
    if rnd.random() < 0.8:
        texto = "\n".join(lineas)
        for e in ETIQUETAS:
            if re.search(rf"(^|[\s,]){e}($|\s)", texto) and not re.search(rf"(^|\s){e}:", texto):
                lineas.append(f"{e}:")
    return lineas


def romper(lineas):
    """Un cambio hostil: unicode raro, largo, repetido, sin comas, números malos…"""
    lineas = list(lineas)
    k = rnd.randrange(len(lineas))
    caso = rnd.randrange(14)
    if caso == 0:
        lineas[k] = lineas[k].replace("x", rnd.choice(RARAS), 1)
    elif caso == 1:
        lineas[k] = lineas[k].replace(",", " ", 1)
    elif caso == 2:
        lineas[k] = lineas[k] + ","
    elif caso == 3:
        lineas.insert(k, "otra:")
        lineas.insert(0, "otra: in x5")
    elif caso == 4:
        lineas[k] = "j " + rnd.choice(["nada", "x5", "5a", "otra:", "ot ra", "😀"])
    elif caso == 5:
        lineas[k] = rnd.choice(["addd x5, x6, x7", "mul x5, x6, x7", "in", "out x5, x6", "lw x5, x10", "lw x5, 4(x10", "sw x5, 4 (x10)", "li x5, 12345678901", "addi x5, x6, 0x10", "li x5, 1.5"])
    elif caso == 6:
        lineas = lineas * 60
    elif caso == 7:
        lineas[k] = lineas[k] + " " * 2100
    elif caso == 8:
        lineas[k] = lineas[k].replace(" ", "\u00a0")
    elif caso == 9:
        lineas = [l + "\r" for l in lineas]
    elif caso == 10:
        lineas[k] = "9x: " + lineas[k]
    elif caso == 11:
        lineas[k] = rnd.choice(RARAS) + lineas[k]
    elif caso == 12:
        lineas = ["# solo comentarios", "   "]
    else:
        lineas[k] = lineas[k] + " 😀" * rnd.randint(1, 1200)
    return lineas


def entrada_al_azar():
    return [rnd.choice([0, 0, 1, -1, rnd.randint(-99, 99), 2**31 - 1, -(2**31)]) for _ in range(rnd.randint(0, 8))]


def caso(texto, entrada):
    prog, problema = ensamblar(texto)
    if problema:
        return {"source": texto, "input": entrada, "asm": problema}
    return {"source": texto, "input": entrada, **correr(prog, entrada)}


def todas(n, regs, imms):
    """Cada instrucción que cabe en un programa de `n`, con esos registros (y x0) y esos números."""
    todos = [0] + regs
    for rd in todos:
        yield {"op": "in", "regs": [rd]}
        yield {"op": "out", "regs": [rd]}
        for v in imms:
            yield {"op": "li", "regs": [rd], "imm": v}
        for a in todos:
            for b in todos:
                yield {"op": "add", "regs": [rd, a, b]}
                yield {"op": "sub", "regs": [rd, a, b]}
            for v in imms:
                yield {"op": "addi", "regs": [rd, a], "imm": v}
                yield {"op": "lw", "regs": [rd, a], "imm": v}
                yield {"op": "sw", "regs": [rd, a], "imm": v}
            for t in range(n + 1):
                yield {"op": "beq", "regs": [rd, a], "target": t}
                yield {"op": "bne", "regs": [rd, a], "target": t}
                yield {"op": "blt", "regs": [rd, a], "target": t}
    for t in range(n + 1):
        yield {"op": "j", "regs": [], "target": t}


def con_lineas(prog):
    return [{"imm": 0, **i, "line": k + 1} for k, i in enumerate(prog)]


def resuelve(pz, prog, casos):
    """Los pasos del peor caso si da lo pedido en todos, o None."""
    peor = 0
    for e in casos:
        r = correr(prog, e, 4 * MAX_PASOS // 10)
        if "error" in r or r["out"] != pz["spec"](e):
            return None
        peor = max(peor, r["steps"])
    return peor


def al_azar(pz, cuantas):
    """Entradas al azar para un puzzle, de su propio generador (con el id de semilla): no mueven los demás casos."""
    g = random.Random(pz["id"])
    return [pz["random"](g) for _ in range(cuantas)]


def trampa(pz, prog, entradas):
    """La primera entrada al azar en que un programa que pasa las del juego no da lo pedido, o llega a un lugar vacío
    (ahí podría ir cualquier cosa: ninguna entrada del juego lo mira)."""
    lleno = con_lineas([i if i is not None else {"op": "vacio", "regs": []} for i in prog])
    for e in entradas:
        r = correr(lleno, e, 4 * MAX_PASOS // 10)
        if "error" in r or r["out"] != pz["spec"](e):
            return e
    return None


def vecinos(pz, prog, casos):
    """Lo que está a un cambio de la referencia: sin una de sus instrucciones y con otra cambiada (una menos), o con una
    cambiada (las mismas). Devuelve los que dan lo pedido en todas las entradas del juego, con sus pasos."""
    regs = sorted({r for i in prog for r in i["regs"] if r})
    imms = sorted({i["imm"] for i in prog if i["op"] in ("li", "addi", "lw", "sw")} | {0, 1, -1})
    base = [{k: v for k, v in i.items() if k in ("op", "regs", "imm", "target")} for i in prog]
    n = len(base)
    mas_cortos, iguales = [], []
    for quita in range(n):
        corto = [dict(i) for k, i in enumerate(base) if k != quita]
        for i in corto:
            if "target" in i and i["target"] > quita:
                i["target"] -= 1
        opciones_ = list(todas(n - 1, regs, imms))
        for k in range(n - 1):
            for cand in [None] + opciones_:
                p = list(corto)
                if cand is not None:
                    p[k] = cand
                pasos = resuelve(pz, con_lineas(p), casos)
                if pasos is not None:
                    mas_cortos.append((p, pasos))
    opciones_ = list(todas(n, regs, imms))
    for k in range(n):
        for cand in opciones_:
            p = list(base)
            p[k] = cand
            pasos = resuelve(pz, con_lineas(p), casos)
            if pasos is not None and p != base:
                iguales.append((p, pasos))
    return mas_cortos, iguales


def texto_de(prog):
    """Un programa de la búsqueda escrito como lo escribiría el jugador, con una etiqueta por destino."""
    nombres = {}
    for i in prog:
        if i is not None and "target" in i:
            nombres.setdefault(i["target"], f"e{i['target']}")
    lineas = []
    for k, i in enumerate(prog + [None]):
        if k in nombres:
            lineas.append(f"{nombres[k]}:")
        if k == len(prog):
            break
        if i is None:
            lineas.append("  # (vacío: ninguna entrada del juego llega aquí)")
            continue
        op, r = i["op"], [f"x{x}" for x in i["regs"]]
        if op in ("lw", "sw"):
            args = [r[0], f"{i['imm']}({r[1]})"]
        elif op in ("li", "addi"):
            args = r + [str(i["imm"])]
        elif "target" in i:
            args = r + [nombres[i["target"]]]
        else:
            args = r
        lineas.append(f"  {op} {', '.join(args)}".rstrip())
    return "\n".join(lineas)


def revisar(pz):
    prog, problema = ensamblar(pz["solution"])
    assert problema is None, (pz["id"], problema)
    casos = [pz["example"]] + pz["hidden"]
    pasos = resuelve(pz, prog, casos)
    assert pasos is not None, pz["id"]
    entradas = al_azar(pz, 300)
    assert trampa(pz, prog, entradas) is None, pz["id"]
    tope = [2 * correr(prog, e)["steps"] + 4 for e in casos]
    por_largo = []
    trampas = []
    for n in range(1, pz["search"] + 1):
        hallados = buscar(pz, n, pz["regs"], False, tope)
        for p, _ in hallados:
            e = trampa(pz, p, entradas)
            if e is not None:
                trampas.append({"source": texto_de(p), "input": e})
        por_largo.append({"size": n, "solving": len(hallados), "bestSteps": min((s for _, s in hallados), default=None), "examples": [texto_de(p) for p, _ in hallados[:3]]})
    cortos, iguales = vecinos(pz, prog, casos)
    # Y desde cada uno más corto, otra vez: ¿se acorta más?
    vistos = set()
    frente = list(cortos)
    while frente:
        p, _ = frente.pop()
        clave = texto_de(p)
        if clave in vistos or len(vistos) > 200:
            continue
        vistos.add(clave)
        mas, _ = vecinos(pz, con_lineas(p), casos)
        cortos += mas
        frente += mas
    for p, _ in iguales:
        e = trampa(pz, p, entradas)
        if e is not None:
            trampas.append({"source": texto_de(p), "input": e})
    return {
        "id": pz["id"],
        "example": pz["example"],
        "hidden": pz["hidden"],
        "expected": [pz["spec"](e) for e in casos],
        "solution": pz["solution"],
        "size": len(prog),
        "steps": pasos,
        "search": {"upTo": pz["search"], "registers": pz["regs"], "bySize": por_largo},
        "shorterNeighbors": [texto_de(p) for p, _ in cortos],
        "sameSizeNeighbors": len(iguales),
        "fewerStepsNeighbors": [texto_de(p) for p, s in iguales if s < pasos],
        "traps": trampas[:5],
        "program": [{"op": i["op"], "regs": i["regs"], "imm": i["imm"], "target": i.get("target", -1)} for i in prog],
        "random": entradas,
        "randomExpected": [pz["spec"](e) for e in entradas],
    }


def main():
    casos_ = []
    for k in range(500):
        lineas = programa_al_azar() if k % 25 else ["otra:", "  addi x5, x5, 1", "  out x5", "  j otra"]
        if rnd.random() < 0.35:
            lineas = romper(lineas)
        casos_.append(caso("\n".join(lineas), entrada_al_azar()))
    puzzles = []
    for pz in PUZZLES:
        r = revisar(pz)
        puzzles.append(r)
        print(f"  {r['id']}: {r['size']} instrucciones y {r['steps']} pasos; búsqueda hasta {r['search']['upTo']}: {[(b['size'], b['solving'], b['bestSteps']) for b in r['search']['bySize']]}; vecinos más cortos {len(r['shorterNeighbors'])}, iguales {r['sameSizeNeighbors']} (con menos pasos {len(r['fewerStepsNeighbors'])}); trampas {len(r['traps'])}", flush=True)
    SALIDA.write_text(json.dumps({"casos": casos_, "puzzles": puzzles}, ensure_ascii=False, separators=(",", ":")) + "\n")
    errores = {}
    for c in casos_:
        codigo = c["asm"]["code"] if "asm" in c else c.get("error", {}).get("code", "corre")
        errores[codigo] = errores.get(codigo, 0) + 1
    print(f"{len(casos_)} casos en {SALIDA.name}: {dict(sorted(errores.items()))}")


if __name__ == "__main__":
    sys.setrecursionlimit(10_000)
    main()
