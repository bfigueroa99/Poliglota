"""La referencia con que model.test.ts compara el motor del Planificador, escrita aparte y de otra forma.

Se corre desde la raíz del repo y reescribe `planificador.casos.json` (con la misma semilla, los mismos bytes):

    python3 -I frontend/src/puzzles/planificador/casos_planificador.py

Las reglas son las que dice el «Cómo se juega» del puzzle (index.ts):

- El tiempo va en ms enteros. Un proceso no corre antes de llegar, ni en dos núcleos a la vez.
- FIFO y SJF y Prioridad no interrumpen a nadie; SRTF y Prioridad expropiativa sí, en cualquier ms.
- Empates: el que llegó antes; si llegaron juntos, el que está antes en la lista. En SRTF y en Prioridad expropiativa,
  con empate sigue el que ya corre. La prioridad 1 es la más alta.
- Round robin: una fila; el que agota su quantum vuelve al final, detrás de los que llegan en ese mismo instante.
- Con dos núcleos, un núcleo libre toma el siguiente que le toca; si hay dos libres, primero el núcleo 1.
- Espera = retorno − duración; retorno = termina − llega. La espera seguida más larga es el tramo más largo que pasa
  listo sin CPU. Un cambio de contexto es cada vez que un núcleo pasa a un proceso distinto del último que corrió en él
  (el primero de cada núcleo no cuenta).

Un plan escrito a mano: en cada núcleo, una lista de letras (`C B A`), y si el puzzle deja partir, con cuántos ms
(`A2 B A`). Cada tramo empieza cuando el núcleo queda libre o cuando el proceso llega, lo que pase después.
"""

import json
import pathlib
import random
import re
from collections import deque

SALIDA = pathlib.Path(__file__).with_name("planificador.casos.json")
rnd = random.Random(520)

POLITICAS = ["fifo", "sjf", "srtf", "rr", "prio", "prio-exp"]


def simular(procs, politica, quantum, nucleos):
    """Por cada ms: quién corre en cada núcleo. Devuelve los tramos [núcleo, proceso, desde, hasta]."""
    n = len(procs)
    resta = [p["burst"] for p in procs]
    llegado = [False] * n
    fila = deque()  # para fifo y rr: el orden de la fila; para los demás, el conjunto de listos
    corre = [None] * nucleos  # índice del proceso en cada núcleo
    usado = [0] * nucleos  # ms de su quantum
    historia = []  # (t, núcleo, índice)
    t = 0
    while any(r > 0 for r in resta):
        if t > 10_000:
            raise RuntimeError("no termina")
        llegan = [i for i in range(n) if not llegado[i] and procs[i]["arrival"] == t]
        for i in llegan:
            llegado[i] = True
            fila.append(i)
        # Los que terminaron sueltan su núcleo; en rr, los que agotaron el quantum vuelven al final.
        for c in range(nucleos):
            i = corre[c]
            if i is None:
                continue
            if resta[i] == 0:
                corre[c] = None
            elif politica == "rr" and usado[c] == quantum:
                fila.append(i)
                corre[c] = None
        if politica in ("srtf", "prio-exp"):
            def clave(i):
                primero = resta[i] if politica == "srtf" else procs[i]["priority"]
                return (primero, 0 if i in corre else 1, procs[i]["arrival"], i)

            candidatos = sorted(list(fila) + [i for i in corre if i is not None], key=clave)
            elegidos = candidatos[:nucleos]
            for c in range(nucleos):
                if corre[c] is not None and corre[c] not in elegidos:
                    fila.append(corre[c])
                    corre[c] = None
            for i in elegidos:
                if i in corre:
                    continue
                fila.remove(i)
                c = corre.index(None)
                corre[c] = i
                usado[c] = 0
        else:
            for c in range(nucleos):
                if corre[c] is not None or not fila:
                    continue
                if politica in ("fifo", "rr"):
                    i = fila.popleft()
                else:
                    campo = "burst" if politica == "sjf" else "priority"
                    i = min(fila, key=lambda j: (procs[j][campo], procs[j]["arrival"], j))
                    fila.remove(i)
                corre[c] = i
                usado[c] = 0
        for c in range(nucleos):
            i = corre[c]
            if i is not None:
                historia.append((t, c, i))
                resta[i] -= 1
                usado[c] += 1
        t += 1
    return juntar(historia, procs)


def juntar(historia, procs):
    tramos = []
    for t, c, i in sorted(historia, key=lambda h: (h[1], h[0])):
        if tramos and tramos[-1][0] == c and tramos[-1][1] == procs[i]["id"] and tramos[-1][3] == t:
            tramos[-1][3] = t + 1
        else:
            tramos.append([c, procs[i]["id"], t, t + 1])
    return sorted(tramos, key=lambda s: (s[2], s[0]))


# Sin \s ni \d: en Python valen para cualquier alfabeto, y en JavaScript no igual.
SEPARADOR = re.compile(r"[ \t\u00a0,]+|->|→|>")
TOKEN = re.compile(r"^([A-Za-z])([0-9]{1,2})?$")
MAX_PLAN = 60


def leer_plan(texto):
    return [p for p in SEPARADOR.split(texto) if p]


def plan(procs, textos, partir):
    """Los tramos de un plan, o el código del primer problema (el mismo que devuelve el motor)."""
    por_id = {p["id"]: p for p in procs}
    resta = {p["id"]: p["burst"] for p in procs}
    vistos = set()
    tramos = []
    for c, texto in enumerate(textos):
        if len(texto) > MAX_PLAN:
            return {"error": "largo-texto"}
        partes = leer_plan(texto)
        if not partes:
            return {"error": "vacio"}
        t = 0
        for parte in partes:
            m = TOKEN.match(parte)
            if not m:
                return {"error": "token"}
            pid = m.group(1).upper()
            if pid not in por_id:
                return {"error": "desconocido"}
            if m.group(2) is not None and not partir:
                return {"error": "entero"}
            if not partir and pid in vistos:
                return {"error": "repetido"}
            vistos.add(pid)
            if resta[pid] == 0:
                return {"error": "termino"}
            d = resta[pid] if m.group(2) is None else int(m.group(2))
            if d == 0:
                return {"error": "cero"}
            if d > resta[pid]:
                return {"error": "largo"}
            desde = max(t, por_id[pid]["arrival"])
            if tramos and tramos[-1][0] == c and tramos[-1][1] == pid and tramos[-1][3] == desde:
                tramos[-1][3] = desde + d
            else:
                tramos.append([c, pid, desde, desde + d])
            t = desde + d
            resta[pid] -= d
    if any(r > 0 for r in resta.values()):
        return {"error": "falta"}
    return {"tramos": sorted(tramos, key=lambda s: (s[2], s[0]))}


def medir(procs, tramos):
    """Por proceso: empieza, termina, espera, retorno, la espera seguida más larga; y los cambios de contexto."""
    out = {}
    for p in procs:
        mios = sorted([s for s in tramos if s[1] == p["id"]], key=lambda s: s[2])
        termina = mios[-1][3]
        retorno = termina - p["arrival"]
        huecos = [mios[0][2] - p["arrival"]] + [b[2] - a[3] for a, b in zip(mios, mios[1:])]
        out[p["id"]] = {
            "start": mios[0][2],
            "finish": termina,
            "wait": retorno - p["burst"],
            "turnaround": retorno,
            "longest": max(huecos),
        }
    return {"procs": out, "switches": contar_cambios(tramos)}


def contar_cambios(tramos):
    cambios = 0
    for c in {s[0] for s in tramos}:
        del_nucleo = sorted([s for s in tramos if s[0] == c], key=lambda s: s[2])
        cambios += sum(1 for a, b in zip(del_nucleo, del_nucleo[1:]) if a[1] != b[1])
    return cambios


def lista(procs):
    """Para el JSON: cada proceso como [letra, llega, dura, prioridad]."""
    return [[p["id"], p["arrival"], p["burst"], p["priority"]] for p in procs]


def compacto(procs, tramos):
    """Para el JSON: por proceso, [empieza, termina, espera, retorno, espera seguida más larga]."""
    m = medir(procs, tramos)
    campos = ("start", "finish", "wait", "turnaround", "longest")
    return {"slices": tramos, "stats": [[m["procs"][p["id"]][k] for k in campos] for p in procs], "switches": m["switches"]}


def procesos_al_azar():
    n = rnd.randint(1, 5)
    ids = rnd.sample("ABCDEFGH", n)
    juntos = rnd.random() < 0.3
    return [
        {
            "id": i,
            "arrival": 0 if juntos else rnd.choice([0, 0, 1, 2, 3, 4, 5, 6, 8]),
            "burst": rnd.randint(1, 8),
            "priority": rnd.randint(1, 4),
        }
        for i in ids
    ]


def texto_al_azar(procs, partir):
    ids = [p["id"] for p in procs]
    if rnd.random() < 0.7:
        # Uno que corre todo, a veces partido.
        orden = ids[:]
        rnd.shuffle(orden)
        resta = {p["id"]: p["burst"] for p in procs}
        partes = []
        while any(resta.values()):
            pid = rnd.choice([i for i in orden if resta[i] > 0])
            d = rnd.randint(1, resta[pid]) if partir and rnd.random() < 0.5 else resta[pid]
            partes.append(pid if d == resta[pid] and rnd.random() < 0.6 else f"{pid}{d}")
            resta[pid] -= d
        sep = rnd.choice([" ", ", ", " -> ", " → ", ","])
        return sep.join(p.lower() if rnd.random() < 0.1 else p for p in partes)
    partes = []
    for _ in range(rnd.randint(0, 6)):
        partes.append(rnd.choice([rnd.choice(ids), rnd.choice(ids) + str(rnd.randint(0, 9)), rnd.choice(ids) + str(rnd.randint(10, 99)), "Z", "AB", "1", rnd.choice(ids) + "x", rnd.choice(ids) + "٣", "A\u00a0B"]))
    if rnd.random() < 0.05:
        partes = partes * 12
    return " ".join(partes)


# Los ocho puzzles, copiados de puzzles.ts (puzzles.test.ts comprueba que sean los mismos): para cada uno, la
# referencia recorre entero lo que se puede escribir y cuenta lo que cumple cada meta.
def proc(i, llega, dura, prioridad=None, plazo=None):
    p = {"id": i, "arrival": llega, "burst": dura}
    if prioridad is not None:
        p["priority"] = prioridad
    if plazo is not None:
        p["deadline"] = plazo
    return p


PUZZLES = [
    {"id": "el-convoy", "cores": 1, "mode": "plan", "split": False,
     "procs": [proc("A", 0, 9), proc("B", 0, 2), proc("C", 0, 5), proc("D", 0, 1)],
     "goals": [{"kind": "avgWait", "max": 3}]},
    {"id": "elige-la-politica", "cores": 1, "mode": "policy", "split": False,
     "procs": [proc("A", 0, 7), proc("B", 1, 4), proc("C", 2, 1), proc("D", 3, 2)],
     "goals": [{"kind": "avgWait", "max": 5}, {"kind": "switches", "max": 3}]},
    {"id": "por-turnos", "cores": 1, "mode": "policy", "split": False,
     "procs": [proc("A", 0, 5), proc("B", 0, 5), proc("E", 1, 2)],
     "goals": [{"kind": "stretch", "max": 5}, {"kind": "switches", "max": 6}]},
    {"id": "la-alarma", "cores": 1, "mode": "policy", "split": False,
     "procs": [proc("A", 0, 6, 2), proc("B", 1, 2, 3), proc("C", 2, 1, 3), proc("U", 3, 5, 1)],
     "goals": [{"kind": "wait", "procs": ["U"], "max": 0}]},
    {"id": "el-que-menos-falta", "cores": 1, "mode": "plan", "split": True,
     "procs": [proc("A", 0, 6), proc("B", 1, 4), proc("C", 3, 1)],
     "goals": [{"kind": "avgWait", "max": 2}]},
    {"id": "nadie-se-queda-atras", "cores": 1, "mode": "plan", "split": True,
     "procs": [proc("L", 0, 3, 2), proc("H", 0, 2, 1), proc("I", 2, 2, 1), proc("J", 4, 2, 1)],
     "goals": [{"kind": "wait", "procs": ["H", "I", "J"], "max": 1}, {"kind": "stretch", "procs": ["L"], "max": 4}]},
    {"id": "dos-nucleos", "cores": 2, "mode": "policy", "split": False,
     "procs": [proc("A", 0, 6), proc("B", 0, 5), proc("C", 1, 1), proc("D", 1, 2), proc("E", 2, 1)],
     "goals": [{"kind": "avgWait", "max": 1}]},
    {"id": "a-tiempo", "cores": 2, "mode": "plan", "split": False,
     "procs": [proc("A", 0, 4, None, 8), proc("B", 1, 3, None, 6), proc("C", 0, 2, None, 7), proc("D", 0, 1, None, 5), proc("E", 0, 5, None, 8)],
     "goals": [{"kind": "deadlines"}]},
]

MAX_QUANTUM = 20


def cumple(meta, procs, m):
    ps = m["procs"]
    nombres = meta.get("procs") or [p["id"] for p in procs]
    if meta["kind"] == "avgWait":
        return sum(v["wait"] for v in ps.values()) <= meta["max"] * len(procs)
    if meta["kind"] == "switches":
        return m["switches"] <= meta["max"]
    if meta["kind"] == "stretch":
        return all(ps[i]["longest"] <= meta["max"] for i in nombres)
    if meta["kind"] == "wait":
        return all(ps[i]["wait"] <= meta["max"] for i in nombres)
    if meta["kind"] == "deadlines":
        return all(ps[p["id"]]["finish"] <= p["deadline"] for p in procs if "deadline" in p)
    raise ValueError(meta)


def permutaciones_con_repeticion(cuenta):
    if not any(cuenta.values()):
        yield []
        return
    for k in list(cuenta):
        if cuenta[k]:
            cuenta[k] -= 1
            for resto in permutaciones_con_repeticion(cuenta):
                yield [k] + resto
            cuenta[k] += 1


def todo_lo_que_se_escribe(pz):
    """Cada respuesta posible, como la escribiría el jugador: lo que da lo mismo (`A1 A1` y `A2`) va una vez."""
    procs = pz["procs"]
    ids = [p["id"] for p in procs]
    if pz["mode"] == "policy":
        con_prioridad = all("priority" in p for p in procs)
        for pol in POLITICAS:
            if pol.startswith("prio") and not con_prioridad:
                continue
            for q in range(1, MAX_QUANTUM + 1) if pol == "rr" else [None]:
                clave = f"{pol}/{q}" if q else pol
                yield clave, simular([{**p, "priority": p.get("priority", 1)} for p in procs], pol, q or 1, pz["cores"])
        return
    if pz["split"]:
        for orden in permutaciones_con_repeticion({p["id"]: p["burst"] for p in procs}):
            partes = []
            for x in orden:
                if partes and partes[-1][0] == x:
                    partes[-1][1] += 1
                else:
                    partes.append([x, 1])
            texto = " ".join(f"{a}{n}" for a, n in partes)
            yield texto, plan(procs, [texto], True)["tramos"]
        return
    import itertools

    for perm in itertools.permutations(ids):
        cortes = [len(ids)] if pz["cores"] == 1 else range(1, len(ids))
        for k in cortes:
            textos = [" ".join(perm[:k])] if pz["cores"] == 1 else [" ".join(perm[:k]), " ".join(perm[k:])]
            yield " | ".join(textos), plan(procs, textos, False)["tramos"]


def recorrer(pz):
    total = 0
    resuelven = []
    fallan = [0] * len(pz["goals"])
    mejor = None
    for clave, tramos in todo_lo_que_se_escribe(pz):
        total += 1
        m = medir(pz["procs"], tramos)
        espera = sum(v["wait"] for v in m["procs"].values())
        mejor = espera if mejor is None else min(mejor, espera)
        ok = [cumple(g, pz["procs"], m) for g in pz["goals"]]
        for k, v in enumerate(ok):
            if not v:
                fallan[k] += 1
        if all(ok):
            resuelven.append(clave)
    return {**pz, "total": total, "solving": len(resuelven), "solvers": resuelven if len(resuelven) <= 20 else [], "failing": fallan, "bestWait": mejor}


def main():
    simulaciones = []
    for _ in range(600):
        procs = procesos_al_azar()
        politica = rnd.choice(POLITICAS)
        quantum = rnd.randint(1, 5)
        nucleos = rnd.choice([1, 1, 2])
        tramos = simular(procs, politica, quantum, nucleos)
        simulaciones.append({"procs": lista(procs), "policy": politica, "quantum": quantum, "cores": nucleos, **compacto(procs, tramos)})
    planes = []
    for _ in range(600):
        procs = procesos_al_azar()
        nucleos = rnd.choice([1, 1, 2])
        partir = nucleos == 1 and rnd.random() < 0.6
        if nucleos == 1:
            textos = [texto_al_azar(procs, partir)]
        else:
            ids = [p["id"] for p in procs]
            rnd.shuffle(ids)
            k = rnd.randint(0, len(ids))
            textos = [" ".join(ids[:k]), " ".join(ids[k:])]
            if rnd.random() < 0.3:
                textos[rnd.randrange(2)] += " " + rnd.choice(ids)
        r = plan(procs, textos, partir)
        caso = {"procs": lista(procs), "cores": nucleos, "split": partir, "texts": textos}
        if "error" in r:
            caso["error"] = r["error"]
        else:
            caso.update(compacto(procs, r["tramos"]))
        planes.append(caso)
    puzzles = [recorrer(pz) for pz in PUZZLES]
    SALIDA.write_text(json.dumps({"simulaciones": simulaciones, "planes": planes, "puzzles": puzzles}, ensure_ascii=False, separators=(",", ":")) + "\n")
    errores = sum(1 for c in planes if "error" in c)
    print(f"{len(simulaciones)} simulaciones y {len(planes)} planes ({errores} con problema) en {SALIDA.name}")
    for pz in puzzles:
        print(f"  {pz['id']}: {pz['solving']} de {pz['total']} resuelven; fallan por meta {pz['failing']}; espera mínima {pz['bestWait']}; {pz['solvers'][:8]}")


if __name__ == "__main__":
    main()
