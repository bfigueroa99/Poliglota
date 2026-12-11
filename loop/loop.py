#!/usr/bin/env python3
"""Herramienta del loop de Políglota (sin dependencias: solo la biblioteca estándar).

El protocolo es LOOP.md; esta herramienta decide con código lo que allí se dice en prosa. Órdenes:
contexto, turno, entorno, reusar, reclamar, puerta, cierre, fusionada, salud, issues, check, formato y
esperar. Las que solo leen no escriben nada en el árbol; `reusar` copia dependencias a un worktree, `reclamar`
empuja una rama y `puerta` guarda su estado en
el directorio git del checkout (`.git/loop-estado/`, o el del worktree).

Códigos de salida:
  0 ok · 1 falla de verdad · 2 ocupada (el reclamo es de otra sesión) · 3 entorno incompleto (falta una
  herramienta o una dependencia: no es un rojo del repo) · 4 retomar (el reclamo es de esta sesión) ·
  5 sin remoto · 6 sin permiso · 124 sigue corriendo (esperar).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
REPO = "bfigueroa99/Poliglota"
INTEGRACION = "dev"
RELEASE = "master"
BITACORA = "loop/BITACORA.md"
# Una entrada por archivo (`loop/bitacora/N.md`): dos iteraciones simultáneas no editan el mismo archivo, así
# que sus PR se fusionan sin conflicto. Las entradas viejas siguen en BITACORA.md; se leen las dos fuentes.
BITACORA_DIR = "loop/bitacora"
FRAGMENTO = re.compile(r"^loop/bitacora/(\d+)\.md$")
LEEME_BITACORA = "loop/bitacora/LEEME.md"
VEREDICTOS = "loop/VEREDICTOS.md"
PROMPT = "loop/PROMPT.md"
PROGRAMADOR = "loop/PROGRAMADOR.md"
LOOP_MD = "LOOP.md"
SKILL = ".claude/skills/iteracion/SKILL.md"
VENDORIZADAS = ".claude/skills/VENDORIZADAS.md"
GUARDIA = ".claude/hooks/guardia.py"
# Antes del disparo siguiente (loop/PROGRAMADOR.md, «Cadencia mínima»); `check` lo compara con la ficha.
VENCE_HORAS = 3.5
# Iteraciones simultáneas: cuántos reclamos vigentes de otras sesiones puede haber a la vez, contando el nuevo.
# `LOOP_MAX_PARALELO` lo cambia para una corrida; `check` compara este valor con loop/PROGRAMADOR.md.
PARALELO = 2
MODOS = ["REPARAR", "TERMINAR", "ISSUE", "CONTENIDO", "JUEGO", "VIM", "QA", "BACKEND", "META"]
MODOS_DIRECTIVA = ["CONTENIDO", "JUEGO", "VIM", "QA", "BACKEND", "META"]
# Lo que mira cada modo: si su última pasada no rindió y nada de esto cambió en dev desde entonces, está seco.
RUTAS_MODO = {
    "CONTENIDO": ["backend/content/seeds"],
    "JUEGO": ["frontend/src/core"],
    "VIM": ["frontend/src/vim"],
    "QA": ["frontend/src", "frontend/e2e"],
    "BACKEND": ["backend"],
}
META_CADA = 10
RINDE = ["producto", "ruta", "evidencia", "borde", "loop", "nada"]
SIN_VALOR = {"borde", "nada"}
# Los campos que `cierre` exige: viven solo aquí. LOOP.md y la cabecera de la bitácora los piden con
# `loop.py formato`; una prueba ata la cabecera de loop/BITACORA.md a esta constante.
CAMPOS = ["Qué", "Por qué", "Verificación", "Rinde", "Revisión", "Modelos", "Skills", "Issues", "PR"]
OPCIONALES = ["Siguiente"]
REVISION = ["subagente", "propia"]  # «propia» es el modo degradado (sin la herramienta Agent)
REGISTRO = {BITACORA, VEREDICTOS}  # lo único que puede cambiar después del sello (más los fragmentos)
PROMPT_TOPE = 2500
TOPES = {LOOP_MD: 28000, SKILL: 16000}
# Hechos que envejecen y no pueden ir en el prompt: se pudren y contradicen al protocolo.
PODRIDOS = [r"\bcron\b", r"cada \d+ ?h", r"CRON_TZ", r"\bloop/\d+\b", r"session_", r"\bccr-", r"\b\d+ pruebas\b",
            r"\b\d+ (pistas|niveles|ejercicios)\b", r"\btrig_"]
# Archivos de la puerta: tocarlos exige una línea «Frontera: <motivo>» en un commit de la rama.
ARCHIVOS_PUERTA = ["scripts/verificar.mjs", "frontend/tsconfig.json", "frontend/vite.config.ts", "package.json",
                   "frontend/package.json"]
# Saltos o focos agregados en pruebas: también exigen «Frontera:».
SALTOS = re.compile(r"^\+(?!\+\+).*(\b(it|test|describe)\.(skip|only|todo)\(|\bxit\(|@skip|skipTest\(|@unittest\.skip)")
DENY_NECESARIOS = ["--force", "push origin master", "reset --hard", "create_trigger", "update_trigger",
                   "delete_trigger"]


# ---------------------------------------------------------------- git y shell


def sh(args, cwd=None, entrada=None, env=None) -> subprocess.CompletedProcess:
    return subprocess.run(args, cwd=cwd or RAIZ, text=True, capture_output=True, input=entrada, env=env)


def git(*args, cwd=None) -> str:
    r = sh(["git", *args], cwd=cwd)
    return r.stdout.strip() if r.returncode == 0 else ""


def ref(nombre: str, cwd=None) -> str:
    """Resuelve una ref con --verify -q: una que no existe vuelve vacía, no como texto."""
    return git("rev-parse", "--verify", "-q", nombre + "^{commit}", cwd=cwd)


def ancestro(a: str, b: str, cwd=None) -> bool:
    return bool(a and b) and sh(["git", "merge-base", "--is-ancestor", a, b], cwd=cwd).returncode == 0


def sesion_id() -> str:
    """El id de la sesión, de su variable de entorno. Sin ella, uno nuevo por llamada: nunca un archivo
    fijo en un temporal compartido (dos corridas se creerían dueñas del mismo reclamo)."""
    for var in ("LOOP_SESION", "CLAUDE_CODE_SESSION_ID", "CLAUDE_CODE_REMOTE_SESSION_ID"):
        if os.environ.get(var):
            return os.environ[var]
    return "anonima-" + uuid.uuid4().hex[:12]


def paralelo_max() -> int:
    """El tope de iteraciones simultáneas: `LOOP_MAX_PARALELO` (entero ≥ 1) o PARALELO. Un valor que no es
    un entero positivo no abre la puerta: vale 1 (una a la vez, como antes)."""
    v = os.environ.get("LOOP_MAX_PARALELO", "").strip()
    if not v:
        return PARALELO
    return int(v) if v.isdigit() and int(v) >= 1 else 1


def claves_item(item: str) -> set[str]:
    """Lo que toma un reclamo, normalizado para comparar: `#K` (un issue), `loop/N` (una rama varada que
    TERMINAR rescata) y los nombres de modo. Dos reclamos vigentes no pueden compartir una clave."""
    claves = {f"#{k}" for k in re.findall(r"#(\d+)", item)}
    claves |= set(re.findall(r"\bloop/\d+\b", item))
    if not claves:  # «issue #3» no toma el modo ISSUE entero; «CONTENIDO» sí toma su modo
        claves |= {m for m in MODOS if re.search(rf"\b{m}\b", item.upper())}
    return claves


def dir_estado(cwd: Path = RAIZ) -> Path:
    """El estado vive en el directorio git del checkout donde se trabaja (cada worktree tiene el suyo)."""
    d = Path(git("rev-parse", "--git-dir", cwd=cwd) or ".git")
    if not d.is_absolute():
        d = cwd / d
    d = d / "loop-estado"
    d.mkdir(parents=True, exist_ok=True)
    return d


# ---------------------------------------------------------------- bitácora


@dataclass
class Entrada:
    n: int
    modo: str
    fecha: str
    campos: dict = field(default_factory=dict)


CABECERA = re.compile(r"^## Loop (\d+) · ([A-ZÁÉÍÓÚ]+) · (\d{4}-\d{2}-\d{2})\s*$")


def leer_bitacora(texto: str) -> list[Entrada]:
    entradas: list[Entrada] = []
    for linea in texto.splitlines():
        m = CABECERA.match(linea)
        if m:
            entradas.append(Entrada(int(m.group(1)), m.group(2), m.group(3)))
            continue
        if linea.startswith("## "):  # otra sección (Lecciones): ya no es de la entrada
            entradas.append(Entrada(-1, "", ""))
            continue
        c = re.match(r"^- ([^:]+): (.*)$", linea)
        if entradas and c and entradas[-1].n >= 0:
            entradas[-1].campos[c.group(1).strip()] = c.group(2).strip()
    return [e for e in entradas if e.n >= 0]


def es_registro(ruta: str) -> bool:
    return ruta in REGISTRO or bool(FRAGMENTO.match(ruta))


def unir_bitacora(principal: str, fragmentos: dict[int, str]) -> list[Entrada]:
    """Las entradas de BITACORA.md y de cada `loop/bitacora/N.md`, en orden de N (el de los reclamos)."""
    entradas = leer_bitacora(principal)
    for _, texto in sorted(fragmentos.items()):
        entradas += leer_bitacora(texto)
    return sorted(entradas, key=lambda e: e.n)


def bitacora_de(rev: str, cwd: Path = RAIZ) -> list[Entrada]:
    """La bitácora entera tal como está en una ref (p. ej. origin/dev)."""
    if not rev:
        return []
    fragmentos = {}
    for nombre in git("ls-tree", "--name-only", rev, BITACORA_DIR + "/", cwd=cwd).splitlines():
        m = FRAGMENTO.match(nombre)
        if m:
            fragmentos[int(m.group(1))] = git("show", f"{rev}:{nombre}", cwd=cwd)
    return unir_bitacora(git("show", f"{rev}:{BITACORA}", cwd=cwd), fragmentos)


def bitacora_en(raiz: Path = RAIZ) -> list[Entrada]:
    """La bitácora entera del árbol de trabajo."""
    principal = (raiz / BITACORA).read_text() if (raiz / BITACORA).exists() else ""
    fragmentos = {int(p.stem): p.read_text() for p in (raiz / BITACORA_DIR).glob("*.md") if p.stem.isdigit()}
    return unir_bitacora(principal, fragmentos)


def faltas_entrada(e: Entrada) -> list[str]:
    faltas = [f"falta el campo «{c}»" for c in CAMPOS if not e.campos.get(c)]
    sobran = [c for c in e.campos if c not in CAMPOS + OPCIONALES]
    faltas += [f"campo desconocido «{c}» (los campos: `loop.py formato`)" for c in sobran]
    rinde = e.campos.get("Rinde", "")
    if rinde and rinde not in RINDE:
        faltas.append(f"«Rinde: {rinde}» no es uno de {' | '.join(RINDE)}")
    rev = e.campos.get("Revisión", "")
    if rev and rev.split()[0].rstrip(":,;") not in REVISION:
        faltas.append(f"«Revisión: {rev}» empieza con uno de {' | '.join(REVISION)}")
    pr = e.campos.get("PR", "")
    if pr and not re.search(r"#\d+", pr):
        faltas.append(f"«PR: {pr}» no nombra un PR (#K)")
    if e.modo not in MODOS:  # el REPOSO no escribe en la bitácora
        faltas.append(f"modo desconocido {e.modo}")
    return faltas


def texto_formato() -> str:
    lineas = ["## Loop N · MODO · AAAA-MM-DD   (MODO: " + " | ".join(MODOS) + ")"]
    for c in CAMPOS:
        extra = {"Rinde": " | ".join(RINDE), "Revisión": " | ".join(REVISION) + ", y qué encontró",
                 "Modelos": "paso: modelo · esfuerzo, al primer intento sí o no",
                 "Verificación": "cada orden con su salida",
                 "Issues": "Refs #K, o sin pedidos", "PR": "#K"}.get(c)
        lineas.append(f"- {c}: …" + (f"   ({extra})" if extra else ""))
    lineas += [f"- {c}: … (opcional)" for c in OPCIONALES]
    return "\n".join(lineas)


# ---------------------------------------------------------------- ramas del loop


@dataclass
class Rama:
    n: int
    sha: str
    cuando: int  # epoch del último commit (cada push renueva el reclamo)
    sesion: str = ""
    commits: int = 1  # commits fuera de dev, contando el del reclamo
    item: str = ""
    veredicto: str = ""


def clasificar_ramas(ramas: list[Rama], sid: str, ahora: float) -> dict[str, list[Rama]]:
    """Las ramas loop/N sin fusionar: propias (se retoman), ajenas vigentes (no se tocan), varadas (vencidas
    con trabajo: TERMINAR) y muertas (vencidas sin más que el reclamo: corridas muertas, que se cuentan)."""
    g: dict[str, list[Rama]] = {"propias": [], "vigentes": [], "varadas": [], "muertas": []}
    for r in sorted(ramas, key=lambda x: x.n):
        if r.veredicto:
            continue
        if sid and r.sesion == sid:
            g["propias"].append(r)
        elif ahora - r.cuando < VENCE_HORAS * 3600:
            g["vigentes"].append(r)
        elif r.commits > 1:
            g["varadas"].append(r)
        else:
            g["muertas"].append(r)
    return g


def ramas_remotas(cwd=None) -> dict[int, str]:
    salida = git("ls-remote", "--heads", "origin", "loop/*", cwd=cwd)
    ramas = {}
    for linea in salida.splitlines():
        sha, _, nombre = linea.partition("\t")
        m = re.fullmatch(r"refs/heads/loop/(\d+)", nombre)
        if m:
            ramas[int(m.group(1))] = sha
    return ramas


def leer_veredictos(texto: str) -> dict[str, str]:
    """`loop/VEREDICTOS.md`: líneas `loop/N <sha> RECUPERADO|MUERTO motivo`."""
    v = {}
    for linea in texto.splitlines():
        m = re.match(r"^(loop/\d+) ([0-9a-f]{7,40}) (RECUPERADO|MUERTO)\b", linea)
        if m:
            v[m.group(1)] = m.group(2)
    return v


def ramas_abiertas(cwd: Path = RAIZ) -> list[Rama]:
    """Las ramas loop/N del remoto que no están en dev, con lo que hace falta para clasificarlas."""
    dev = ref(f"origin/{INTEGRACION}", cwd=cwd)
    vistos = leer_veredictos(git("show", f"origin/{INTEGRACION}:{VEREDICTOS}", cwd=cwd))
    salida = []
    for n, sha in sorted(ramas_remotas(cwd).items()):
        if sh(["git", "cat-file", "-e", sha], cwd=cwd).returncode != 0:
            sh(["git", "fetch", "-q", "origin", f"+refs/heads/loop/{n}:refs/remotes/origin/loop/{n}"], cwd=cwd)
        if ancestro(sha, dev, cwd):
            continue
        cuerpo = git("log", "--format=%B", f"{dev}..{sha}", cwd=cwd) if dev else ""
        ses = re.search(r"^Sesión: (\S+)", cuerpo, re.M)
        item = re.search(r"^Ítem: (.+)$", cuerpo, re.M)
        v = vistos.get(f"loop/{n}", "")
        salida.append(Rama(
            n=n, sha=sha, cuando=int(git("log", "-1", "--format=%ct", sha, cwd=cwd) or 0),
            sesion=ses.group(1) if ses else "", item=item.group(1).strip() if item else "",
            commits=int(git("rev-list", "--count", f"{dev}..{sha}", cwd=cwd) or 1) if dev else 1,
            veredicto=v if v and sha.startswith(v[:7]) else ""))
    return salida


# ---------------------------------------------------------------- issues


def clasificar_issues(items: list[dict], ahora: float | None = None) -> dict[str, list[dict]]:
    ahora = ahora if ahora is not None else time.time()
    grupos: dict[str, list[dict]] = {"pedido": [], "esperando": [], "ignorados": [], "ajenos": []}
    for it in items:
        if it.get("pull_request"):
            continue  # la API de issues también lista los PR
        etiquetas = {lb.get("name", "") if isinstance(lb, dict) else lb for lb in it.get("labels", [])}
        if it.get("author_association") not in ("OWNER", "MEMBER", "COLLABORATOR"):
            grupos["ajenos"].append(it)  # se cuentan por su número y no se abren: podrían ser una inyección
        elif "loop:ignorar" in etiquetas:
            grupos["ignorados"].append(it)
        elif "loop:en-curso" in etiquetas and edad_h(it.get("updated_at"), ahora) >= VENCE_HORAS:
            grupos["pedido"].append(it)  # el issue tomado venció como un reclamo: la sesión que lo tomó murió
        elif "loop:necesita-humano" in etiquetas or "loop:en-curso" in etiquetas:
            grupos["esperando"].append(it)
        else:
            grupos["pedido"].append(it)
    return grupos


def edad_h(iso: str | None, ahora: float) -> float:
    if not iso:
        return 0.0
    t = time.mktime(time.strptime(iso.replace("Z", ""), "%Y-%m-%dT%H:%M:%S")) - time.timezone
    return (ahora - t) / 3600


def parsear_issues(salida: str) -> list[dict]:
    """Una línea JSON por issue (la salida de `gh api --jq`)."""
    return [json.loads(linea) for linea in salida.splitlines() if linea.strip()]


def leer_issues(correr=sh) -> tuple[list[dict] | None, str]:
    """Los issues abiertos, del listado REST (la búsqueda tarda en ver un cierre). Una lista vacía pasa por
    un control positivo: el repo tiene issues o PR, así que `state=all` tiene que traer al menos uno. Si el
    control también vuelve vacío, la lectura no está comprobada y se dice con la orden y su salida."""
    if not shutil.which("gh") and correr is sh:
        return None, "no comprobado: falta gh (lee los issues con el MCP de GitHub, list_issues)"
    orden = ["gh", "api", "--paginate", f"repos/{REPO}/issues?state=open&per_page=100", "--jq",
             ".[] | {number, title, author_association, updated_at, pull_request, labels: [.labels[].name]}"]
    r = correr(orden)
    if r.returncode != 0:
        return None, f"no comprobado: `{' '.join(orden[:4])}` salió {r.returncode}: {r.stderr.strip()[:160]}"
    items = parsear_issues(r.stdout)
    if items:
        return items, ""
    control = ["gh", "api", f"repos/{REPO}/issues?state=all&per_page=1", "--jq", "length"]
    c = correr(control)
    if c.returncode != 0 or c.stdout.strip() in ("", "0"):
        return None, (f"no comprobado: el listado vino vacío y el control `{' '.join(control[:3])}` también "
                      f"(salió {c.returncode}: {(c.stderr or c.stdout).strip()[:120]})")
    return [], ""


# ---------------------------------------------------------------- directiva y turno


def leer_pesos(loop_md: str) -> dict[str, int]:
    """La directiva vigente de LOOP.md §1 trae una línea `Pesos: CONTENIDO=3 JUEGO=2 …`."""
    m = re.search(r"^Pesos: (.+)$", loop_md, re.M)
    pesos = {}
    if m:
        for par in m.group(1).split():
            k, _, v = par.partition("=")
            if k in MODOS_DIRECTIVA and v.isdigit():
                pesos[k] = int(v)
    return pesos


@dataclass
class Estado:
    dev_rojo: bool = False
    varadas: list[str] = field(default_factory=list)
    issues_pedido: int = 0
    entradas: list[Entrada] = field(default_factory=list)
    pesos: dict = field(default_factory=dict)
    cambio_dueno: bool = False  # commits en dev, fuera del loop, después de la última entrada
    secos: set = field(default_factory=set)  # modos cuya última pasada no rindió y su zona no cambió
    sin_requisito: dict = field(default_factory=dict)  # modo → lo que le falta al entorno para medir
    tomados: set = field(default_factory=set)  # claves de ítem (`claves_item`) de reclamos ajenos vigentes
    lleno: str = ""  # si los reclamos ajenos vigentes ya llenan el tope de paralelo, el motivo


def turno(e: Estado) -> tuple[str, str]:
    """La escalera de LOOP.md §2. Devuelve (modo, motivo). Lo que ya tomó otra corrida vigente
    (`e.tomados`) no se elige: dos iteraciones simultáneas no hacen lo mismo."""
    if e.lleno:
        return "REPOSO", e.lleno
    if e.dev_rojo:
        if "REPARAR" in e.tomados:
            return "REPOSO", "dev está rojo y otra corrida vigente ya lo repara; despierta cuando se fusione"
        return "REPARAR", "la línea base sale roja recién salida de dev"
    varadas = [v for v in e.varadas if v not in e.tomados]
    if varadas:
        return "TERMINAR", "ramas del loop varadas, sin fusionar ni veredicto: " + ", ".join(varadas)
    if e.issues_pedido:
        return "ISSUE", f"{e.issues_pedido} issue(s) del dueño esperando"
    reales = [x for x in e.entradas if x.modo in MODOS]
    ultimas = [x.campos.get("Rinde", "") for x in reales[-3:]]
    if len(ultimas) == 3 and all(r in SIN_VALOR for r in ultimas) and not e.cambio_dueno:
        return "REPOSO", ("las tres últimas iteraciones no rindieron (Rinde: borde o nada); despierta con un "
                          "issue del dueño o un commit en dev fuera del loop (por ejemplo, la directiva)")
    if not e.pesos:
        return "REPOSO", "LOOP.md §1 no trae una línea «Pesos:» válida en la rama que se leyó"
    if len(ultimas) >= 2 and all(r in SIN_VALOR for r in ultimas[-2:]) and e.pesos.get("META"):
        return "META", "dos iteraciones seguidas sin valor"
    mejor, deuda_mejor, saltados = "", 0.0, []
    for modo, peso in e.pesos.items():
        if peso <= 0:
            continue
        if modo in e.secos:
            saltados.append(f"{modo} seco")
            continue
        if modo in e.tomados:
            saltados.append(f"{modo} lo tiene otra corrida")
            continue
        if modo in e.sin_requisito:
            saltados.append(f"{modo} sin {e.sin_requisito[modo]}")
            continue
        hace = next((i for i, x in enumerate(reversed(reales)) if x.modo == modo), len(reales))
        if modo == "META" and hace < META_CADA:
            continue
        deuda = (hace + 1) * peso
        if deuda > deuda_mejor:
            mejor, deuda_mejor = modo, deuda
    nota = f" (cedieron: {', '.join(saltados)})" if saltados else ""
    if not mejor:
        return "REPOSO", "ningún modo con deuda" + nota
    return mejor, f"más deuda: iteraciones sin correr × peso = {deuda_mejor:g}{nota}"


def modo_seco(ultima: Entrada | None, cambio_desde: bool) -> bool:
    """Un modo de sondeo está seco si su última pasada no rindió y lo que mira no cambió desde entonces."""
    return bool(ultima) and ultima.campos.get("Rinde", "") in SIN_VALOR and not cambio_desde


def requisitos_modo() -> dict[str, str]:
    """Lo que cada modo necesita del entorno para medir; si falta, el modo cede su casilla."""
    faltas = {}
    if not shutil.which("vim"):
        faltas["VIM"] = "vim (para comparar el editor con el Vim de verdad)"
    pw = [Path(os.environ.get("PLAYWRIGHT_BROWSERS_PATH", "") or Path.home() / ".cache/ms-playwright")]
    if not any(p.is_dir() and any(p.glob("chromium*")) for p in pw):
        faltas["QA"] = "Chromium para Playwright (desde frontend/: npx playwright install chromium)"
    return faltas


# ---------------------------------------------------------------- entorno


def faltas_entorno(raiz: Path = RAIZ) -> list[str]:
    faltas = []
    for prog in ("node", "npm", "git"):
        if not shutil.which(prog):
            faltas.append(f"falta {prog}")
    if not (raiz / "frontend/node_modules").is_dir():
        faltas.append("falta frontend/node_modules: npm --prefix frontend ci")
    if not (raiz / "backend/.venv/bin/python").exists():
        faltas.append("falta backend/.venv: python3.13 -m venv backend/.venv && "
                      "backend/.venv/bin/pip install -r backend/requirements.txt")
    if git("rev-parse", "--is-shallow-repository", cwd=raiz) == "true":
        faltas.append("el clon es superficial (rompe la ancestría): git fetch -q --unshallow --filter=blob:none origin")
    if not ref(f"origin/{INTEGRACION}", cwd=raiz):
        faltas.append(f"falta origin/{INTEGRACION}: git fetch -q origin {INTEGRACION}")
    return faltas


# Lo que un worktree nuevo puede reusar del checkout principal, con el archivo que fija su contenido.
REUSABLES = [("frontend/node_modules", "frontend/package-lock.json"), ("backend/.venv", "backend/requirements.txt")]
CACHES_NODE = (".vite", ".vitest", ".cache")


def checkout_principal(cwd: Path = RAIZ) -> Path | None:
    """El checkout principal (el primero de `git worktree list`), si `cwd` es un worktree enlazado."""
    salida = git("worktree", "list", "--porcelain", cwd=cwd)
    m = re.match(r"worktree (.+)", salida)
    if not m:
        return None
    principal = Path(m.group(1))
    return None if principal.resolve() == cwd.resolve() else principal


def reusar_dependencias(raiz: Path = RAIZ) -> list[str]:
    """En un worktree propio (cada iteración simultánea abre uno), copia del checkout principal
    `frontend/node_modules` y `backend/.venv` si su lockfile es idéntico: con enlaces duros (segundos) o, si
    el worktree está en otro disco, con una copia. Así N corridas no pagan N `npm ci`. Lo que ya existe o
    cambió de lockfile no se toca: `entorno.sh` lo instala. Las cachés de Vite/Vitest no se comparten.
    El `pip` del venv copiado sigue apuntando al venv principal (su shebang): no se instala con él."""
    principal = checkout_principal(raiz)
    if principal is None:
        return []
    hechos = []
    for dep, lock in REUSABLES:
        destino, origen = raiz / dep, principal / dep
        if destino.exists() or not origen.is_dir():
            continue
        mio, suyo = raiz / lock, principal / lock
        if not mio.exists() or not suyo.exists() or mio.read_bytes() != suyo.read_bytes():
            hechos.append(f"{dep}: {lock} difiere del checkout principal; se instala aparte")
            continue
        destino.parent.mkdir(parents=True, exist_ok=True)
        como = "enlaces duros"
        if sh(["cp", "-al", str(origen), str(destino)], cwd=raiz).returncode != 0:
            shutil.rmtree(destino, ignore_errors=True)
            como = "copia (otro disco)"
            if sh(["cp", "-a", str(origen), str(destino)], cwd=raiz).returncode != 0:
                shutil.rmtree(destino, ignore_errors=True)
                hechos.append(f"{dep}: no pude copiarlo del checkout principal; se instala aparte")
                continue
        if dep.endswith("node_modules"):
            for cache in CACHES_NODE:
                shutil.rmtree(destino / cache, ignore_errors=True)
        hechos.append(f"{dep}: reusado de {principal} ({como})")
    return hechos


# ---------------------------------------------------------------- puerta


SECCION = re.compile(r"^── (.+?) ──\s*$", re.M)
ANSI = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")


def partir_salida(salida: str) -> dict[str, str]:
    """La salida de `npm run verificar`, partida por paso (sus encabezados `── nombre ──`)."""
    salida = ANSI.sub("", salida)
    partes, marcas = {}, list(SECCION.finditer(salida))
    for i, m in enumerate(marcas):
        fin = marcas[i + 1].start() if i + 1 < len(marcas) else len(salida)
        partes[m.group(1)] = salida[m.end():fin]
    return partes


def veredicto_verificar(salida: str) -> tuple[bool | None, list[str]]:
    """(verde, pasos rojos) de la última línea `verificar: …`. Sin esa línea, None: no evaluada."""
    lineas = re.findall(r"^verificar: (VERDE|ROJO(?: \((.*)\))?)\s*$", ANSI.sub("", salida), re.M)
    if not lineas:
        return None, []
    estado, rojos = lineas[-1]
    if estado == "VERDE":
        return True, []
    return False, [r.strip() for r in rojos.split(",") if r.strip()]


def medidas_de(partes: dict[str, str]) -> dict[str, int]:
    """Conteos de pruebas y saltadas por paso, para la frontera (menos pruebas o más saltadas es rojo)."""
    m: dict[str, int] = {}
    for nombre, texto in partes.items():
        vt = re.findall(r"^\s*Tests\s+(.*?)\((\d+)\)\s*$", texto, re.M)  # Vitest
        if vt:
            m[nombre] = int(vt[-1][1])
            salt = re.search(r"(\d+) skipped", vt[-1][0])
            m[nombre + " saltadas"] = int(salt.group(1)) if salt else 0
            continue
        ran = re.findall(r"^Ran (\d+) tests?", texto, re.M)  # unittest y Django
        if ran:
            m[nombre] = int(ran[-1])
            salt = re.findall(r"skipped=(\d+)", texto)
            m[nombre + " saltadas"] = int(salt[-1]) if salt else 0
    return m


def comparar_base(base: dict, rojos_ahora: list[str], medidas: dict, frontera: bool) -> tuple[list[str], list[str]]:
    """Contra la línea base: un paso que pasaba y ya no pasa es rojo siempre; menos pruebas, más saltadas o
    un paso que dejó de informar su conteo es rojo salvo que un commit traiga `Frontera: <motivo>`."""
    rojos, avisos = [], []
    for nombre in rojos_ahora:
        if nombre not in base.get("rojos", []):
            rojos.append(f"«{nombre}» pasaba en la línea base y ahora no")
    for clave, antes in base.get("medidas", {}).items():
        ahora = medidas.get(clave)
        if ahora is None:
            texto = f"{clave}: {antes} en la línea base y ahora no informó su conteo (no evaluado)"
        elif (ahora > antes) if clave.endswith("saltadas") else (ahora < antes):
            texto = f"{clave}: {antes} → {ahora}"
        else:
            continue
        (avisos if frontera else rojos).append(texto + (" (con Frontera)" if frontera else
                                                        " (sin línea «Frontera:» en un commit de la rama)"))
    return rojos, avisos


def frontera_diff(diff: str, archivos: list[str]) -> list[str]:
    """Lo que la frontera juzga del diff: la puerta tocada y saltos o focos agregados en pruebas."""
    motivos = [f"toca la puerta: {a}" for a in archivos if a in ARCHIVOS_PUERTA]
    actual = ""
    for linea in diff.splitlines():
        if linea.startswith("+++ "):
            actual = linea[6:] if linea.startswith("+++ b/") else ""
        elif SALTOS.search(linea) and re.search(r"(\.test\.tsx?|\.e2e\.ts|tests?\.py|test_[^/]*\.py)$", actual):
            motivos.append(f"agrega un salto o un foco en {actual}: {linea[1:].strip()[:80]}")
    return motivos


REPETIBLE = "frontend: tests"
REPETIR_TOPE = 25


def archivos_rojos(texto: str) -> list[str]:
    """Los archivos de prueba con algún FAIL en la salida de Vitest, en orden y sin repetir."""
    vistos: list[str] = []
    for m in re.finditer(r"^\s*FAIL\s+(\S+\.test\.tsx?)\b", ANSI.sub("", texto), re.M):
        if m.group(1) not in vistos:
            vistos.append(m.group(1))
    return vistos


def repetir_aislados(archivos: list[str], raiz: Path = RAIZ) -> tuple[str, int]:
    """Repite solo esos archivos con un worker: bajo la carga de otras corridas, las pruebas de pantalla
    se caen por tiempo (5 s) y pasan solas. Lo que también falla aislado es un rojo de verdad."""
    r = subprocess.run(["npx", "vitest", "run", "--maxWorkers=1", *archivos], cwd=raiz / "frontend", text=True,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return r.stdout, r.returncode


def arbol(cwd: Path = RAIZ) -> str:
    return git("rev-parse", "HEAD^{tree}", cwd=cwd)


def sucio(cwd: Path = RAIZ) -> str:
    return git("status", "--porcelain", "--untracked-files=normal", cwd=cwd)


def puerta(base: bool, raiz: Path = RAIZ, correr=None, repetir=None) -> int:
    faltas = faltas_entorno(raiz)
    if faltas:
        print("ENTORNO INCOMPLETO (no es un rojo del repo; `bash loop/entorno.sh` lo arregla):")
        for f in faltas:
            print("  -", f)
        return 3
    estado = dir_estado(raiz)
    dev = ref(f"origin/{INTEGRACION}", cwd=raiz)
    selloj = estado / "sello.json"
    if not base and selloj.exists() and not sucio(raiz):
        s = json.loads(selloj.read_text())
        if s.get("arbol") == arbol(raiz) and s.get("dev") == dev:
            print("PUERTA VERDE (reusada: el árbol y dev no cambiaron desde el sello)")
            return 0
    env = dict(os.environ)
    env.setdefault("VERIFICAR_HILOS", "2")  # el límite de CPU declarado (loop/PROGRAMADOR.md, «Carga»)
    t0 = time.time()
    if correr is None:
        r = subprocess.run(["npm", "run", "--silent", "verificar"], cwd=raiz, text=True, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        salida, codigo = r.stdout, r.returncode
    else:
        salida, codigo = correr()
    log = estado / ("base.log" if base else "puerta.log")
    log.write_text(salida)
    verde, rojos_ahora = veredicto_verificar(salida)
    partes = partir_salida(salida)
    if verde is None or (verde and codigo != 0):
        print(f"PUERTA NO EVALUADA (= roja): `npm run verificar` salió {codigo} sin una línea «verificar: …» "
              f"que lo explique. Salida entera: {log}")
        return 1
    medidas = medidas_de(partes)
    print(f"verificar: {'VERDE' if verde else 'ROJO (' + ', '.join(rojos_ahora) + ')'} ({time.time() - t0:.0f} s)")
    repetidos: list[str] = []
    if REPETIBLE in rojos_ahora:
        archivos = archivos_rojos(partes.get(REPETIBLE, ""))
        if 0 < len(archivos) <= REPETIR_TOPE:
            print(f"  {REPETIBLE}: repito aislados (1 worker) los {len(archivos)} archivos rojos, por si es carga ajena")
            salida2, codigo2 = (repetir or (lambda a: repetir_aislados(a, raiz)))(archivos)
            (estado / "repetidos.log").write_text(salida2)
            if codigo2 == 0 and not archivos_rojos(salida2):
                repetidos = archivos
                rojos_ahora = [r for r in rojos_ahora if r != REPETIBLE]
                verde = not rojos_ahora
                print(f"  rojo de carga: los {len(archivos)} pasan aislados ({', '.join(archivos[:4])}"
                      f"{'…' if len(archivos) > 4 else ''}); anótalo en la Verificación de la bitácora")
            else:
                print(f"  también rojo aislado: es un rojo de verdad (salida en {estado / 'repetidos.log'})")
        elif archivos:
            print(f"  {len(archivos)} archivos rojos: más que el tope ({REPETIR_TOPE}) para repetir aislados")
    for nombre in rojos_ahora:
        lineas = [ln for ln in partes.get(nombre, "").splitlines()
                  if re.search(r"(FAIL|Error|ERROR|✗|×|AssertionError|Traceback|error TS)", ln)]
        print(f"  ROJO {nombre}:")
        for ln in lineas[:15]:
            print("     ", ln.strip()[:200])
    if rojos_ahora:
        print(f"  salida entera: {log} (se lee, no se corre otra vez)")
    archivo_base = estado / "base.json"
    if base:
        archivo_base.write_text(json.dumps({"verde": bool(verde), "rojos": rojos_ahora, "medidas": medidas,
                                            "dev": dev, "head": ref("HEAD", cwd=raiz), "repetidos": repetidos}))
        cuenta = ", ".join(f"{k}: {v}" for k, v in medidas.items() if not k.endswith("saltadas"))
        print(f"LÍNEA BASE {'VERDE' if verde else 'ROJA'} · {cuenta}")
        return 0 if verde else 1
    if not archivo_base.exists():
        print("PUERTA ROJA: sin línea base (corre `loop.py puerta --base` en dev limpio antes del cambio)")
        return 1
    b = json.loads(archivo_base.read_text())
    if not ancestro(b.get("dev", ""), "HEAD", raiz):
        print("PUERTA ROJA: la línea base es de un dev que no está en la historia de esta rama; repite "
              "`loop.py puerta --base` en dev limpio (en otro worktree si este tiene cambios)")
        return 1
    tiene_frontera = "Frontera:" in git("log", "--format=%B", f"{b['dev']}..HEAD", cwd=raiz)
    rojos, avisos = comparar_base(b, rojos_ahora, medidas, tiene_frontera)
    nombres = git("diff", "--name-only", b["dev"], cwd=raiz).splitlines()
    motivos = frontera_diff(git("diff", b["dev"], cwd=raiz), nombres)
    if motivos and not tiene_frontera:
        rojos += [m + " (sin línea «Frontera:» en un commit de la rama)" for m in motivos]
    elif motivos:
        avisos += [m + " (con Frontera: lo mira el revisor)" for m in motivos]
    for a in avisos:
        print("aviso:", a)
    for r_ in rojos:
        print("ROJO:", r_)
    if not verde or rojos:
        print("PUERTA ROJA")
        return 1
    if sucio(raiz):
        print("PUERTA VERDE, pero sin sello: hay cambios sin commitear. Commitea y repite (se reusa el resultado "
              "solo si el árbol no cambia).")
        return 1
    selloj.write_text(json.dumps({"arbol": arbol(raiz), "head": ref("HEAD", cwd=raiz), "dev": dev,
                                  "repetidos": repetidos}))
    print("PUERTA VERDE · sello guardado" + (f" (con {len(repetidos)} archivos repetidos aislados por carga)"
                                              if repetidos else ""))
    return 0


# ---------------------------------------------------------------- cierre y fusionada


def cierre(n: int, raiz: Path = RAIZ, solo_formato: bool = False) -> int:
    faltas = []
    entradas = [e for e in bitacora_en(raiz) if e.n == n]
    if not entradas:
        faltas.append(f"no hay entrada «## Loop {n} · MODO · AAAA-MM-DD» en {BITACORA_DIR}/{n}.md "
                      "(`loop.py formato`)")
    else:
        faltas += faltas_entrada(entradas[-1])
    if not solo_formato:
        sh(["git", "fetch", "-q", "origin", INTEGRACION], cwd=raiz)
        if sucio(raiz):
            faltas.append("el árbol tiene cambios sin commitear")
        selloj = dir_estado(raiz) / "sello.json"
        if not selloj.exists():
            faltas.append("no hay sello: corre `loop.py puerta` en verde")
        else:
            sello = json.loads(selloj.read_text())
            otros = [f for f in git("diff", "--name-only", sello["arbol"], "HEAD", cwd=raiz).splitlines()
                     if f and not es_registro(f)]
            if otros:
                faltas.append("cambió algo después del sello además del registro: " + ", ".join(otros[:5]))
            if not ancestro(sello.get("head", ""), "HEAD", raiz):
                faltas.append("el sello es de otra rama (su HEAD no está en esta historia)")
        cabeza = ref("HEAD", cwd=raiz)
        dev = ref(f"origin/{INTEGRACION}", cwd=raiz)
        ya = ancestro(cabeza, dev, raiz)
        remota = git("ls-remote", "origin", f"refs/heads/loop/{n}", cwd=raiz).split("\t")[0]
        if not ya and remota != cabeza:
            faltas.append(f"loop/{n} no está empujada con este HEAD (git push -u origin loop/{n})")
    if faltas:
        for f in faltas:
            print("FALTA", f)
        return 1
    print(f"cierre {n}: {'formato listo' if solo_formato else 'listo'}")
    return 0


def fusionada(n: int, raiz: Path = RAIZ) -> int:
    """¿El trabajo de loop/N está en dev? La punta en el remoto o, si GitHub borró la rama al fusionar, la
    local; si no hay ninguna, la entrada de la bitácora en dev."""
    sh(["git", "fetch", "-q", "origin", INTEGRACION], cwd=raiz)
    dev = ref(f"origin/{INTEGRACION}", cwd=raiz)
    punta = git("ls-remote", "origin", f"refs/heads/loop/{n}", cwd=raiz).split("\t")[0]
    if punta and sh(["git", "cat-file", "-e", punta], cwd=raiz).returncode != 0:
        sh(["git", "fetch", "-q", "origin", f"refs/heads/loop/{n}"], cwd=raiz)
    punta = punta or ref(f"loop/{n}", cwd=raiz)
    if punta:
        ok = ancestro(punta, dev, raiz)
        print(f"loop/{n}: {'en dev' if ok else 'NO está en dev'} ({punta[:9]})")
        return 0 if ok else 1
    if any(e.n == n for e in bitacora_de(dev, raiz)):
        print(f"loop/{n}: sin rama, pero su entrada está en la bitácora de dev")
        return 0
    print(f"loop/{n}: no encuentro la rama ni su entrada en dev")
    return 1


# ---------------------------------------------------------------- reclamar


def tope_lleno(vigentes: list[Rama], tope: int | None = None) -> str:
    """El motivo, si los reclamos ajenos vigentes ya llenan el tope de iteraciones simultáneas; si no, ""."""
    tope = tope or paralelo_max()
    if len(vigentes) < tope:
        return ""
    nombres = ", ".join(f"loop/{r.n}" for r in vigentes)
    return (f"OCUPADA: {len(vigentes)} reclamo(s) ajeno(s) vigente(s) ({nombres}) llenan el tope de {tope} "
            f"iteración(es) simultánea(s) (LOOP_MAX_PARALELO); un reclamo vence a las {VENCE_HORAS} h de su "
            "último push")


def evaluar_reclamos(cwd: Path, sid: str, ahora: float, item: str = "") -> tuple[int, str, list[Rama]]:
    """(código, mensaje, ramas abiertas): 0 libre · 2 ocupada (el tope de paralelo lleno, o el ítem ya lo
    tomó otra corrida vigente) · 4 retomar la propia. El número se calcula con la misma foto del remoto que
    decidió «libre»; si otra sesión empujó ese número entre medio, el push falla y se reevalúa: el número es
    el candado atómico, y la reevaluación ve el ítem ya tomado."""
    sh(["git", "fetch", "-q", "origin", INTEGRACION], cwd=cwd)
    abiertas = ramas_abiertas(cwd)
    g = clasificar_ramas(abiertas, sid, ahora)
    if g["propias"]:
        r = g["propias"][-1]
        return 4, f"RETOMAR loop/{r.n}: el reclamo es de esta sesión ({r.sha[:9]})", abiertas
    lleno = tope_lleno(g["vigentes"])
    if lleno:
        return 2, lleno, abiertas
    mias = claves_item(item)
    for r in g["vigentes"]:
        comunes = mias & claves_item(r.item)
        if comunes:
            return 2, (f"OCUPADA: loop/{r.n}, de otra sesión y vigente, ya tomó {', '.join(sorted(comunes))}; "
                       "elige otro modo o issue (`loop.py turno` ya lo salta)"), abiertas
    return 0, "", abiertas


def reclamar(cwd: Path = RAIZ, ahora: float | None = None, item: str = "", sid: str | None = None) -> int:
    ahora = ahora if ahora is not None else time.time()
    sid = sid or sesion_id()
    for _ in range(3):
        codigo, mensaje, abiertas = evaluar_reclamos(cwd, sid, ahora, item)
        if codigo:
            print(mensaje)
            return codigo
        dev = ref(f"origin/{INTEGRACION}", cwd=cwd)
        if not dev:
            print(f"SIN REMOTO: no encuentro origin/{INTEGRACION}")
            return 5
        hechos = [e.n for e in bitacora_de(dev, cwd)]
        n = max([0] + [r.n for r in abiertas] + hechos) + 1
        rama = f"loop/{n}"
        cuerpo = f"Reclama la iteración {n} del loop\n\nSesión: {sid}\n" + (f"Ítem: {item}\n" if item else "")
        r = sh(["git", "checkout", "-q", "-B", rama, dev], cwd=cwd)
        if r.returncode != 0:
            print(f"no pude crear {rama}: {r.stderr.strip()[:200]}")
            return 1
        sh(["git", "commit", "-q", "--allow-empty", "-F", "-"], cwd=cwd, entrada=cuerpo)
        r = sh(["git", "push", "-q", "-u", "origin", rama], cwd=cwd)
        if r.returncode == 0:
            print(f"RECLAMADA {rama} (sesión {sid})")
            return 0
        err = r.stderr
        if re.search(r"\b403\b|denied|not allowed|permission|forbidden", err, re.I):
            print(f"SIN PERMISO para empujar {rama}: {err.strip()[:200]}")
            return 6
        if re.search(r"Could not read|unable to access|no such remote|does not appear|not found", err, re.I):
            print(f"SIN REMOTO: {err.strip()[:200]}")
            return 5
        # Otra sesión entró primero con ese número: se vuelve a evaluar (su reclamo vigente → OCUPADA).
    print("OCUPADA: perdí tres carreras seguidas por el número")
    return 2


# Prueba de carga para iteraciones simultáneas (LOOP.md §3): `reclamar --remoto <ruta>` reclama contra un
# remoto falso (un `git clone --bare`) desde un clon temporal propio, sin tocar origin ni el checkout.


def reclamar_en(remoto: str, item: str, sid: str | None = None) -> int:
    """Reclama en un clon temporal de `remoto` (ruta local) y lo borra: para ensayar corridas en paralelo."""
    import tempfile
    if re.match(r"^[\w+.-]+://|^[^/]+@[^:]+:", remoto) or not Path(remoto).is_dir():
        print(f"--remoto acepta solo la ruta de un remoto local (git clone --bare), no {remoto!r}")
        return 1
    with tempfile.TemporaryDirectory(prefix="loop-ensayo-") as d:
        r = sh(["git", "clone", "-q", "-b", INTEGRACION, remoto, d + "/c"], cwd=d)
        if r.returncode != 0:
            print(f"no pude clonar {remoto}: {r.stderr.strip()[:200]}")
            return 5
        for k, v in (("user.name", "ensayo"), ("user.email", "ensayo@ejemplo.invalid"), ("commit.gpgsign", "false")):
            sh(["git", "config", k, v], cwd=d + "/c")
        return reclamar(Path(d + "/c"), item=item, sid=sid)


# ---------------------------------------------------------------- salud


def salud_texto(entradas: list[Entrada], muertas: list[Rama], esperando: list[dict], hoy: str) -> list[str]:
    """El panel de salud, desde los rastros en git (la bitácora y las ramas), nunca contra lo supuesto."""
    lineas = []
    if not entradas:
        lineas.append("iteraciones registradas: 0 (el loop todavía no corrió)")
    else:
        fechas = [time.mktime(time.strptime(e.fecha, "%Y-%m-%d")) for e in entradas]
        pasos = sorted((b - a) / 86400 for a, b in zip(fechas, fechas[1:]))
        mediana = pasos[len(pasos) // 2] if pasos else None
        dias = (time.mktime(time.strptime(hoy, "%Y-%m-%d")) - fechas[-1]) / 86400
        lineas.append(f"iteraciones registradas: {len(entradas)} · última: Loop {entradas[-1].n} "
                      f"({entradas[-1].fecha}, hace {dias:.0f} d)" +
                      (f" · mediana entre entradas: {mediana:.1f} d" if mediana is not None else ""))
        ult = entradas[-10:]
        mezcla: dict[str, int] = {}
        for e in ult:
            mezcla[e.modo] = mezcla.get(e.modo, 0) + 1
        lineas.append("modos (últimas 10): " + ", ".join(f"{k} {v}" for k, v in sorted(mezcla.items())))
        rinde = [e.campos.get("Rinde", "?") for e in ult]
        lineas.append("Rinde (últimas 10): " + " ".join(rinde))
        seguidas = 0
        for e in reversed(entradas):
            if not e.campos.get("Revisión", "").startswith("propia"):
                break
            seguidas += 1
        if seguidas:
            lineas.append(f"revisión propia (sin subagente) en las últimas {seguidas} seguidas" +
                          (": la próxima sesión con Agent revisa los merges acumulados" if seguidas >= 3 else ""))
    lineas.append("corridas muertas (reclamo vencido sin trabajo ni veredicto): " +
                  (", ".join(f"loop/{r.n} ({r.sesion or 'sin sesión'})" for r in muertas) or "ninguna"))
    lineas.append("esperan al dueño: " +
                  (", ".join(f"#{i['number']} (desde {str(i.get('updated_at', ''))[:10]})" for i in esperando)
                   or "nada"))
    return lineas


# ---------------------------------------------------------------- check (validador del loop)


# Lo que crea `loop/entorno.sh` y git ignora: un clon o un worktree recién hecho no lo tiene, y no por eso
# el protocolo nombra una ruta que no existe.
GENERADAS = ("frontend/node_modules", "backend/.venv")
RUTA_EN_TEXTO = re.compile(r"`((?:loop|\.claude|scripts|docs|frontend|backend)/[^`\s<>*{}]+)`")


def check(raiz: Path = RAIZ) -> list[str]:
    errores: list[str] = []

    def leer(p: str) -> str:
        return (raiz / p).read_text() if (raiz / p).exists() else ""

    prompt = leer(PROMPT)
    bloque = re.search(r"```text\n(.*?)```", prompt, re.S)
    if not bloque:
        errores.append(f"{PROMPT}: falta el bloque ```text con el prompt")
    else:
        texto = bloque.group(1)
        if len(texto.encode()) > PROMPT_TOPE:
            errores.append(f"{PROMPT}: el prompt pesa {len(texto.encode())} bytes (tope {PROMPT_TOPE})")
        for patron in PODRIDOS:
            if re.search(patron, texto, re.I):
                errores.append(f"{PROMPT}: el prompt trae un hecho que envejece ({patron})")
        if SKILL not in texto:
            errores.append(f"{PROMPT}: el prompt no manda leer {SKILL}")
    for doc, tope in TOPES.items():
        t = leer(doc)
        if not t:
            errores.append(f"falta {doc}")
            continue
        if len(t.encode()) > tope:
            errores.append(f"{doc} pesa {len(t.encode())} bytes (tope {tope}: una lectura)")
        for ruta in RUTA_EN_TEXTO.findall(t):
            if re.fullmatch(r"loop/(N|\d+)|loop/bitacora/N\.md", ruta):  # ramas y plantillas, no rutas
                continue
            if any(ruta == g or ruta.startswith(g + "/") for g in GENERADAS):
                continue
            if not (raiz / ruta).exists():
                errores.append(f"{doc} nombra `{ruta}`, que no existe")
        for orden in re.findall(r"loop\.py (\w+)", t):
            if orden not in ORDENES:
                errores.append(f"{doc} nombra `loop.py {orden}`, que no existe")
    loop_md = leer(LOOP_MD)
    if not leer_pesos(loop_md):
        errores.append(f"{LOOP_MD} §1 no trae una línea «Pesos:» válida")
    for modo in MODOS + ["REPOSO"]:
        if f"| {modo} |" not in loop_md:
            errores.append(f"{LOOP_MD}: la tabla de modos no trae {modo}, que el código usa")
    for modo in re.findall(r"^\| ([A-ZÁÉÍÓÚ]{4,}) \|", loop_md, re.M):
        if modo not in MODOS + ["REPOSO"]:
            errores.append(f"{LOOP_MD}: la tabla de modos trae {modo}, que el código no conoce")
    # La cabecera de la bitácora copia el formato de `loop.py formato`: si alguien cambia uno solo, falla.
    cab = re.search(r"```text\n(.*?)```", leer(BITACORA), re.S)
    if not cab or cab.group(1).strip() != texto_formato().strip():
        errores.append(f"{BITACORA}: la cabecera no trae el formato de `loop.py formato` (pégalo tal cual)")
    for e in leer_bitacora(leer(BITACORA)):
        for f in faltas_entrada(e):
            errores.append(f"{BITACORA} Loop {e.n}: {f}")
    vistos = {e.n for e in leer_bitacora(leer(BITACORA))}
    if not (raiz / LEEME_BITACORA).exists():
        errores.append(f"falta {LEEME_BITACORA} (la carpeta de una entrada por iteración)")
    for p in sorted((raiz / BITACORA_DIR).glob("*")):
        ruta = f"{BITACORA_DIR}/{p.name}"
        if ruta == LEEME_BITACORA:
            continue
        if not FRAGMENTO.match(ruta):
            errores.append(f"{ruta}: en {BITACORA_DIR}/ solo van entradas `N.md` (y {LEEME_BITACORA})")
            continue
        es = leer_bitacora(p.read_text())
        if len(es) != 1 or es[0].n != int(p.stem):
            errores.append(f"{ruta}: tiene que traer una sola entrada, «## Loop {p.stem} · MODO · AAAA-MM-DD»")
            continue
        if es[0].n in vistos:
            errores.append(f"{ruta}: Loop {es[0].n} ya tiene entrada en {BITACORA}")
        for f in faltas_entrada(es[0]):
            errores.append(f"{ruta}: {f}")
    # El vencimiento del reclamo, antes del disparo siguiente.
    cad = re.search(r"Cadencia mínima entre disparos \| (\d+(?:[.,]\d+)?) h", leer(PROGRAMADOR))
    if not cad:
        errores.append(f"{PROGRAMADOR}: falta la fila «Cadencia mínima entre disparos | N h»")
    elif VENCE_HORAS >= float(cad.group(1).replace(",", ".")):
        errores.append(f"VENCE_HORAS ({VENCE_HORAS}) no vence antes del disparo siguiente ({cad.group(1)} h)")
    par = re.search(r"Iteraciones simultáneas \| hasta (\d+)\b", leer(PROGRAMADOR))
    if not par:
        errores.append(f"{PROGRAMADOR}: falta la fila «Iteraciones simultáneas | hasta N»")
    elif int(par.group(1)) != PARALELO:
        errores.append(f"{PROGRAMADOR} dice hasta {par.group(1)} iteraciones simultáneas y PARALELO es {PARALELO}")
    # Skills: la de la iteración se activa sola; las vendorizadas no, y cada una tiene su paso y su registro.
    skill = leer(SKILL)
    frente = skill.split("---")[1] if skill.startswith("---") and skill.count("---") >= 2 else ""
    if not frente or "disable-model-invocation" in frente:
        errores.append(f"{SKILL}: le falta el frontmatter, o lleva disable-model-invocation (es la única que se "
                       "activa sola)")
    nombradas = set(re.findall(r"`\.claude/skills/([\w-]+)/", skill)) - {"iteracion"}
    dirs = {p.parent.name for p in (raiz / ".claude/skills").glob("*/SKILL.md")} - {"iteracion"}
    for s in sorted(nombradas - dirs):
        errores.append(f"{SKILL} nombra la skill {s}, que no está en .claude/skills/")
    registro = leer(VENDORIZADAS)
    for s in sorted(dirs):
        if f"`{s}`" not in registro:
            errores.append(f"{VENDORIZADAS} no registra {s}")
        if s not in nombradas and not re.search(rf"`{s}`[^\n]*a mano", registro):
            errores.append(f"la skill {s} no tiene paso en la tabla de {SKILL} ni motivo «a mano»")
        sk = (raiz / ".claude/skills" / s / "SKILL.md").read_text()
        if "disable-model-invocation: true" not in sk:
            errores.append(f".claude/skills/{s}: falta disable-model-invocation: true")
        if not (raiz / ".claude/skills" / s / "LICENSE.txt").exists():
            errores.append(f".claude/skills/{s}: falta LICENSE.txt")
    for agente in re.findall(r"`\.claude/agents/([\w-]+)\.md`", skill):
        a = leer(f".claude/agents/{agente}.md")
        if not re.search(r"^model: claude-[\w-]+$", a, re.M) or not re.search(r"^effort: \w+$", a, re.M):
            errores.append(f".claude/agents/{agente}.md: falta model: con el ID completo o effort:")
    # Permisos y guardia: lo peligroso, negado; la guardia, registrada y presente.
    try:
        ajustes = json.loads(leer(".claude/settings.json") or "{}")
    except json.JSONDecodeError:
        ajustes = {}
        errores.append(".claude/settings.json no es JSON válido")
    negados = " ".join(ajustes.get("permissions", {}).get("deny", []))
    for necesario in DENY_NECESARIOS:
        if necesario not in negados:
            errores.append(f".claude/settings.json no niega «{necesario}»")
    hooks = json.dumps(ajustes.get("hooks", {}).get("PreToolUse", []))
    if "guardia.py" not in hooks or "[ -f" not in hooks:
        errores.append(".claude/settings.json no registra la guardia (PreToolUse con `[ -f … ] || exit 0`)")
    if not (raiz / GUARDIA).exists():
        errores.append(f"falta {GUARDIA}")
    return errores


# ---------------------------------------------------------------- esperar


def vivo(pid: int) -> bool:
    if pid <= 0:
        return False
    st = Path(f"/proc/{pid}/status")
    try:
        return "zombie" not in st.read_text().lower()
    except OSError:
        return False


def pid_de(pidf: Path) -> int:
    try:
        return int(pidf.read_text().strip() or 0)
    except (OSError, ValueError):
        return 0


def esperar(nombre: str, orden: list[str], tramo: int, estado: Path | None = None, parar: bool = False) -> int:
    """Lanza desacoplado (setsid) y espera en tramos de menos de 600 s; sale 124 mientras sigue. Llamarlo
    otra vez se engancha a la misma corrida; si ya terminó, reimprime su resultado."""
    tramo = min(tramo, 570)
    d = (estado or dir_estado()) / f"esperar-{re.sub(r'[^\w.-]', '-', nombre)}"
    pidf, rcf, logf = d / "pid", d / "rc", d / "log"
    if parar:
        pid = pid_de(pidf)
        if pid and vivo(pid):
            try:
                os.killpg(pid, signal.SIGTERM)  # el grupo propio, nunca pkill -f
            except ProcessLookupError:
                pass
            print(f"{nombre}: detenido (grupo {pid})")
            return 0
        print(f"{nombre}: no hay nada corriendo")
        return 0
    if orden:
        if vivo(pid_de(pidf)) and not rcf.exists():
            print(f"{nombre}: ya corre (pid {pid_de(pidf)}); me engancho")
        else:
            shutil.rmtree(d, ignore_errors=True)
            d.mkdir(parents=True)
            # setsid -f: el lanzador vuelve al tiro y la orden queda en su propia sesión y su propio grupo
            # (pid == pgid), que es lo que `--parar` mata. Su pid lo escribe ella misma.
            envoltura = (f"echo $$ > {cita(str(pidf))}; {' '.join(map(cita, orden))} > {cita(str(logf))} 2>&1; "
                         f"echo $? > {cita(str(rcf))}.tmp && mv {cita(str(rcf))}.tmp {cita(str(rcf))}")
            subprocess.run(["setsid", "-f", "bash", "-c", envoltura], cwd=os.getcwd(), stdin=subprocess.DEVNULL,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            for _ in range(100):
                if pidf.exists() and pidf.read_text().strip():
                    break
                time.sleep(0.05)
            print(f"{nombre}: lanzado (pid {pidf.read_text().strip() if pidf.exists() else '?'}); "
                  f"espera con `loop.py esperar {nombre}`")
    if not pidf.exists():
        print(f"{nombre}: no hay nada lanzado con ese nombre")
        return 1
    fin = time.time() + tramo
    visto = 0
    while True:
        if rcf.exists():
            rc = int(rcf.read_text().strip() or 1)
            print(logf.read_text()[-4000:] if logf.exists() else "")
            print(f"{nombre}: terminó con {rc}")
            return rc
        texto = logf.read_text() if logf.exists() else ""
        nuevos = [ln for ln in texto[visto:].splitlines() if re.search(r"\b(FAIL|ROJO)\b", ln)]
        for ln in nuevos[:10]:
            print("  rojo nuevo:", ln.strip()[:200])  # un rojo se ve apenas aparece, no al final
        visto = len(texto)
        if not vivo(pid_de(pidf)):
            time.sleep(1)
            if rcf.exists():
                continue
            print(f"{nombre}: el proceso murió sin dejar código de salida (salida en {logf})")
            return 1
        if time.time() >= fin:
            break
        time.sleep(min(5, max(0.2, fin - time.time())))
    print(f"{nombre}: sigue corriendo; vuelve a llamar `loop.py esperar {nombre}`")
    return 124


def cita(s: str) -> str:
    return "'" + s.replace("'", "'\\''") + "'"


# ---------------------------------------------------------------- estado y contexto


def estado_actual(con_issues: bool, desde: str = "") -> tuple[Estado, dict, str, list[dict]]:
    """El estado para el turno, leído de origin/dev (o de `desde`, para probar una directiva antes de
    fusionarla: la salida dice cuál leyó)."""
    sh(["git", "fetch", "-q", "origin", INTEGRACION])
    dev = ref(desde or f"origin/{INTEGRACION}")
    nota, pedido, esperando = "", 0, []
    abiertas = ramas_abiertas()
    g = clasificar_ramas(abiertas, os.environ.get("LOOP_SESION") or os.environ.get("CLAUDE_CODE_SESSION_ID") or
                         os.environ.get("CLAUDE_CODE_REMOTE_SESSION_ID") or "", time.time())
    tomados = {m for r in g["propias"] + g["vigentes"] for m in re.findall(r"#(\d+)", r.item)}
    claves = set().union(*(claves_item(r.item) for r in g["vigentes"])) if g["vigentes"] else set()
    if con_issues:
        items, nota = leer_issues()
        if items is not None:
            gi = clasificar_issues(items)
            pedido = len([i for i in gi["pedido"] if str(i["number"]) not in tomados])
            esperando = gi["esperando"]
    base = dir_estado() / "base.json"
    rojo = False
    if base.exists():  # solo cuenta una línea base tomada sobre el dev de ahora
        b = json.loads(base.read_text())
        rojo = not b.get("verde", True) and b.get("dev") == ref(f"origin/{INTEGRACION}")
    entradas = bitacora_de(dev)
    ultima = git("log", "-1", "--format=%H", dev, "--", BITACORA, BITACORA_DIR)
    ajenos = git("log", "--no-merges", "--format=%H", dev, f"^{ultima}") if ultima else ""
    secos = set()
    for modo, rutas in RUTAS_MODO.items():
        previas = [x for x in entradas if x.modo == modo]
        if not previas:
            continue
        donde = git("log", "-1", "--format=%H", f"-S## Loop {previas[-1].n} · ", dev, "--", BITACORA,
                    BITACORA_DIR)
        cambio = bool(git("rev-list", "-1", dev, f"^{donde}", "--", *rutas)) if donde else True
        if modo_seco(previas[-1], cambio):
            secos.add(modo)
    e = Estado(dev_rojo=rojo, varadas=[f"loop/{r.n}" for r in g["varadas"]], issues_pedido=pedido,
               entradas=entradas, pesos=leer_pesos(git("show", f"{dev}:{LOOP_MD}") or "sin LOOP.md"),
               cambio_dueno=bool(ajenos), secos=secos, sin_requisito=requisitos_modo(), tomados=claves,
               lleno="" if g["propias"] else tope_lleno(g["vigentes"]).replace("OCUPADA: ", "", 1))
    return e, g, nota, esperando


def contexto(desde: str = "") -> int:
    e, g, nota, esperando = estado_actual(True, desde)
    modo, motivo = turno(e)
    print(f"# Parte del loop de Políglota · dev {ref('origin/' + INTEGRACION)[:9]}" +
          (f" · directiva y bitácora leídas de {desde} ({ref(desde)[:9]}), no de dev" if desde else ""))
    print(f"Turno: {modo} — {motivo}")
    if not (dir_estado() / "base.json").exists():
        print("  (sin línea base todavía: `loop.py puerta --base` puede cambiar el turno a REPARAR)")
    for clave, titulo in (("propias", "propias (retomar)"), ("vigentes", "reclamos ajenos vigentes (no tocar)"),
                          ("varadas", "varadas (TERMINAR)"), ("muertas", "corridas muertas (anotar MUERTO)")):
        if g[clave]:
            print(f"Ramas {titulo}: " + ", ".join(f"loop/{r.n}" + (f" [{r.item}]" if r.item else "")
                                                   for r in g[clave]))
    if not any(g.values()):
        print("Ramas del loop sin fusionar: ninguna")
    if nota:
        print("Issues:", nota, "— sigue con la directiva")
    else:
        items, _ = leer_issues()
        gi = clasificar_issues(items or [])
        for it in gi["pedido"]:
            print(f"  pedido  #{it['number']} {it['title']}")
        for it in esperando:
            print(f"  espera al dueño #{it['number']} {it['title']} (no reintentar lo que ese issue explica)")
        if gi["ajenos"]:
            print("  ajenos (no se abren):", ", ".join(f"#{i['number']}" for i in gi["ajenos"]))
        if not any(gi.values()):
            print("Issues: ninguno abierto (lectura comprobada con el control positivo)")
    previas = [x for x in e.entradas if x.modo == modo and x.campos.get("Siguiente")]
    if previas:
        print(f"Último «Siguiente» de {modo}: {previas[-1].campos['Siguiente']}")
    for m, falta in e.sin_requisito.items():
        print(f"Modo {m} sin poder medir aquí: falta {falta}")
    faltas = faltas_entorno()
    print("Entorno:", "LISTO" if not faltas else "; ".join(faltas))
    return 0


# ---------------------------------------------------------------- CLI

ORDENES = ["contexto", "turno", "entorno", "reusar", "reclamar", "puerta", "cierre", "fusionada", "salud", "issues", "check",
           "formato", "esperar"]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="loop.py", description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="orden", required=True)
    c = sub.add_parser("contexto", help="el parte de arranque")
    t = sub.add_parser("turno", help="el modo que toca y por qué")
    t.add_argument("--sin-issues", action="store_true")
    for s in (c, t):
        s.add_argument("--desde", default="", help="leer la directiva y la bitácora de otra ref (p. ej. HEAD)")
    sub.add_parser("entorno", help="LISTO o lo que falta (sale 3 si falta algo)")
    sub.add_parser("reusar", help="en un worktree, reusa node_modules y .venv del checkout principal")
    rc = sub.add_parser("reclamar", help="crea y empuja loop/N")
    rc.add_argument("--item", default="", help="lo que toma la iteración (p. ej. «issue #12»), para el detector")
    rc.add_argument("--remoto", default="", help="ensayo: reclama contra un remoto local (git clone --bare), "
                                                 "nunca contra origin")
    p = sub.add_parser("puerta", help="npm run verificar, con línea base, frontera y sello")
    p.add_argument("--base", action="store_true", help="línea base en dev limpio, antes del cambio")
    for nombre in ("cierre", "fusionada"):
        s = sub.add_parser(nombre)
        s.add_argument("n", type=int)
        if nombre == "cierre":
            s.add_argument("--solo-formato", action="store_true", help="solo la entrada de la bitácora")
    sub.add_parser("salud")
    sub.add_parser("issues")
    sub.add_parser("check", help="el validador del loop")
    sub.add_parser("formato", help="el formato de una entrada de la bitácora")
    es = sub.add_parser("esperar", help="lanza desacoplado y espera en tramos (124 mientras sigue)")
    es.add_argument("nombre")
    es.add_argument("--tramo", type=int, default=540)
    es.add_argument("--parar", action="store_true")
    es.add_argument("comando", nargs=argparse.REMAINDER, help="-- orden a lanzar (vacío: solo esperar)")
    a = ap.parse_args(argv)
    if a.orden == "contexto":
        return contexto(a.desde)
    if a.orden == "turno":
        e, _, nota, _ = estado_actual(not a.sin_issues, a.desde)
        if nota:
            print("issues:", nota)
        modo, motivo = turno(e)
        print(f"{modo}: {motivo}" + (f"   (leído de {a.desde}, no de dev)" if a.desde else ""))
        return 0
    if a.orden == "entorno":
        faltas = faltas_entorno()
        for f in faltas:
            print("FALTA", f)
        for m, falta in requisitos_modo().items():
            print(f"aviso: el modo {m} no puede medir aquí (falta {falta})")
        print("LISTO" if not faltas else "ENTORNO INCOMPLETO")
        return 0 if not faltas else 3
    if a.orden == "reusar":
        for linea in reusar_dependencias():
            print("reusar:", linea)
        return 0
    if a.orden == "reclamar":
        return reclamar_en(a.remoto, a.item) if a.remoto else reclamar(item=a.item)
    if a.orden == "puerta":
        return puerta(a.base)
    if a.orden == "cierre":
        return cierre(a.n, solo_formato=a.solo_formato)
    if a.orden == "fusionada":
        return fusionada(a.n)
    if a.orden == "salud":
        e, g, nota, esperando = estado_actual(True)
        for linea in salud_texto(e.entradas, g["muertas"], esperando, time.strftime("%Y-%m-%d")):
            print(linea)
        if nota:
            print("issues:", nota)
        return 0
    if a.orden == "issues":
        items, nota = leer_issues()
        if items is None:
            print(nota)
            return 0
        for grupo, lista in clasificar_issues(items).items():
            print(f"{grupo}: " + (", ".join(f"#{i['number']}" for i in lista) or "—"))
        return 0
    if a.orden == "check":
        errores = check()
        for err in errores:
            print("ERROR", err)
        print("check: ok" if not errores else f"check: {len(errores)} error(es)")
        return 0 if not errores else 1
    if a.orden == "formato":
        print(texto_formato())
        return 0
    if a.orden == "esperar":
        resto, tramo = list(a.comando), a.tramo
        while resto[:1] == ["--tramo"] and len(resto) > 1:  # REMAINDER se traga las opciones que van después
            tramo, resto = int(resto[1]), resto[2:]
        comando = resto[1:] if resto[:1] == ["--"] else resto
        return esperar(a.nombre, comando, tramo, parar=a.parar)
    return 1


if __name__ == "__main__":
    sys.exit(main())
