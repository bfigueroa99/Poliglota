"""Pruebas de loop/loop.py. Cada guarda se prueba inyectándole la violación que dice ver; reclamar, la puerta,
cierre y fusionada se prueban en vivo contra un remoto git local en un directorio temporal.

Corren dentro de la puerta del repo (`npm run verificar`, paso «loop: pruebas») con
`python3 -m unittest loop.test_loop` desde la raíz. No salen a la red ni leen el reloj de quien las corre
donde una decisión depende de la edad: la fecha se inyecta (`ahora`, `hoy`).
"""
from __future__ import annotations

import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace

from loop import loop as L

ENTRADA = """## Loop {n} · {modo} · 2026-12-0{dia}
- Qué: algo
- Por qué: porque sí
- Verificación: `loop.py puerta` → PUERTA VERDE
- Rinde: {rinde}
- Revisión: {rev}
- Modelos: paso 3: sonnet · high, al primer intento sí
- Skills: ninguna
- Issues: sin pedidos
- PR: #1
"""
PESOS = {"CONTENIDO": 3, "JUEGO": 2, "VIM": 2, "QA": 2, "BACKEND": 1, "META": 1}
AHORA = time.mktime(time.strptime("2026-12-07T12:00:00", "%Y-%m-%dT%H:%M:%S")) - time.timezone


_TEMPORAL = {}


def setUpModule():
    # Cada prueba usa su temporal; al final, la carpeta común tiene que quedar vacía (las pruebas no dejan basura).
    _TEMPORAL["antes"] = tempfile.tempdir
    _TEMPORAL["dir"] = tempfile.mkdtemp(prefix="loop-pruebas-")
    tempfile.tempdir = _TEMPORAL["dir"]


def tearDownModule():
    tempfile.tempdir = _TEMPORAL["antes"]
    sobras = os.listdir(_TEMPORAL["dir"])
    shutil.rmtree(_TEMPORAL["dir"], ignore_errors=True)
    if sobras:
        raise AssertionError(f"las pruebas dejaron basura en el temporal: {sobras}")


def texto_entradas(*pares, rev="subagente: sin hallazgos"):
    return "".join(ENTRADA.format(n=i + 1, modo=m, rinde=r, dia=min(i + 1, 9), rev=rev)
                   for i, (m, r) in enumerate(pares))


def entradas(*pares, **kw):
    return L.leer_bitacora(texto_entradas(*pares, **kw))


def callar(f, *a, **kw):
    """Corre f sin ensuciar la salida de la suite; devuelve (resultado, lo que imprimió)."""
    buf = io.StringIO()
    with redirect_stdout(buf):
        r = f(*a, **kw)
    return r, buf.getvalue()


# ---------------------------------------------------------------- turno


class TurnoTest(unittest.TestCase):
    def test_rojo_manda_sobre_todo(self):
        e = L.Estado(dev_rojo=True, varadas=["loop/3"], issues_pedido=2, pesos=PESOS)
        self.assertEqual(L.turno(e)[0], "REPARAR")

    def test_varada_antes_que_issue(self):
        self.assertEqual(L.turno(L.Estado(varadas=["loop/3"], issues_pedido=2, pesos=PESOS))[0], "TERMINAR")

    def test_issue_antes_que_directiva(self):
        self.assertEqual(L.turno(L.Estado(issues_pedido=1, pesos=PESOS))[0], "ISSUE")

    def test_sin_historia_gana_el_de_mas_peso(self):
        self.assertEqual(L.turno(L.Estado(pesos=PESOS))[0], "CONTENIDO")

    def test_la_deuda_rota_los_modos(self):
        # CONTENIDO recién corrido: (0+1)×3 = 3; JUEGO lleva una sin correr: (1+1)×2 = 4.
        self.assertEqual(L.turno(L.Estado(pesos=PESOS, entradas=entradas(("CONTENIDO", "ruta"))))[0], "JUEGO")

    def test_tres_sin_valor_llevan_al_reposo(self):
        e = L.Estado(pesos=PESOS, entradas=entradas(("CONTENIDO", "nada"), ("VIM", "borde"), ("QA", "nada")))
        self.assertEqual(L.turno(e)[0], "REPOSO")

    def test_un_commit_del_dueno_despierta_del_reposo(self):
        e = L.Estado(pesos=PESOS, cambio_dueno=True,
                     entradas=entradas(("CONTENIDO", "nada"), ("VIM", "borde"), ("QA", "nada")))
        self.assertNotEqual(L.turno(e)[0], "REPOSO")

    def test_un_issue_despierta_del_reposo(self):
        e = L.Estado(issues_pedido=1, pesos=PESOS,
                     entradas=entradas(("CONTENIDO", "nada"), ("VIM", "borde"), ("QA", "nada")))
        self.assertEqual(L.turno(e)[0], "ISSUE")

    def test_dos_sin_valor_piden_meta(self):
        e = L.Estado(pesos=PESOS, entradas=entradas(("CONTENIDO", "ruta"), ("VIM", "borde"), ("QA", "nada")))
        self.assertEqual(L.turno(e)[0], "META")

    def test_meta_no_antes_de_diez(self):
        pares = [("CONTENIDO", "ruta")] * (L.META_CADA - 1)
        pesos = {"META": 100, "CONTENIDO": 1}
        self.assertEqual(L.turno(L.Estado(pesos=pesos, entradas=entradas(*pares)))[0], "CONTENIDO")
        pares.append(("CONTENIDO", "ruta"))
        self.assertEqual(L.turno(L.Estado(pesos=pesos, entradas=entradas(*pares)))[0], "META")

    def test_un_modo_seco_cede_su_casilla(self):
        modo, motivo = L.turno(L.Estado(pesos=PESOS, secos={"CONTENIDO"}))
        self.assertNotEqual(modo, "CONTENIDO")
        self.assertIn("CONTENIDO seco", motivo)

    def test_un_modo_que_no_puede_medir_cede_su_casilla(self):
        modo, motivo = L.turno(L.Estado(pesos={"VIM": 9, "JUEGO": 1}, sin_requisito={"VIM": "vim"}))
        self.assertEqual(modo, "JUEGO")
        self.assertIn("VIM sin vim", motivo)

    def test_todos_cedidos_es_reposo(self):
        self.assertEqual(L.turno(L.Estado(pesos={"VIM": 2}, sin_requisito={"VIM": "vim"}))[0], "REPOSO")

    def test_sin_pesos_es_reposo(self):
        self.assertEqual(L.turno(L.Estado())[0], "REPOSO")

    def test_peso_cero_no_corre(self):
        self.assertEqual(L.turno(L.Estado(pesos={"CONTENIDO": 0, "QA": 1}))[0], "QA")

    def test_seco_solo_si_no_rindio_y_nada_cambio(self):
        nada, ruta = entradas(("QA", "nada"))[0], entradas(("QA", "ruta"))[0]
        self.assertTrue(L.modo_seco(nada, cambio_desde=False))
        self.assertFalse(L.modo_seco(nada, cambio_desde=True))
        self.assertFalse(L.modo_seco(ruta, cambio_desde=False))
        self.assertFalse(L.modo_seco(None, cambio_desde=False))

    def test_lo_que_tomo_otra_corrida_vigente_no_se_elige(self):
        modo, motivo = L.turno(L.Estado(pesos=PESOS, tomados={"CONTENIDO"}))
        self.assertNotEqual(modo, "CONTENIDO")
        self.assertIn("CONTENIDO lo tiene otra corrida", motivo)
        self.assertEqual(L.turno(L.Estado(varadas=["loop/3"], tomados={"loop/3"}, pesos=PESOS))[0], "CONTENIDO")
        self.assertEqual(L.turno(L.Estado(dev_rojo=True, tomados={"REPARAR"}, pesos=PESOS))[0], "REPOSO")

    def test_con_el_tope_lleno_es_reposo(self):
        self.assertEqual(L.turno(L.Estado(pesos=PESOS, lleno="2 reclamos vigentes"))[0], "REPOSO")

    def test_claves_de_item(self):
        self.assertEqual(L.claves_item("issue #12"), {"#12"})
        self.assertEqual(L.claves_item("CONTENIDO"), {"CONTENIDO"})
        self.assertEqual(L.claves_item("contenido: pista ia"), {"CONTENIDO"})
        self.assertEqual(L.claves_item("TERMINAR loop/5"), {"loop/5"})
        self.assertEqual(L.claves_item(""), set())

    def test_el_tope_de_paralelo_sale_del_entorno(self):
        guardado = os.environ.pop("LOOP_MAX_PARALELO", None)
        try:
            self.assertEqual(L.paralelo_max(), L.PARALELO)
            for valor, esperado in (("3", 3), ("1", 1), ("0", 1), ("dos", 1), ("-2", 1)):
                os.environ["LOOP_MAX_PARALELO"] = valor
                self.assertEqual(L.paralelo_max(), esperado, valor)
        finally:
            os.environ.pop("LOOP_MAX_PARALELO", None)
            if guardado is not None:
                os.environ["LOOP_MAX_PARALELO"] = guardado

    def test_los_pesos_de_loop_md_se_leen(self):
        pesos = L.leer_pesos((L.RAIZ / "LOOP.md").read_text())
        self.assertTrue(pesos)
        self.assertTrue(set(pesos) <= set(L.MODOS_DIRECTIVA))

    def test_la_tabla_de_modos_de_loop_md_coincide_con_el_codigo(self):
        texto = (L.RAIZ / "LOOP.md").read_text()
        for modo in L.MODOS + ["REPOSO"]:
            self.assertIn(f"| {modo} |", texto, modo)

    def test_las_rutas_de_cada_modo_existen(self):
        for modo, rutas in L.RUTAS_MODO.items():
            self.assertIn(modo, L.MODOS)
            for r in rutas:
                self.assertTrue((L.RAIZ / r).exists(), r)


# ---------------------------------------------------------------- bitácora


class BitacoraTest(unittest.TestCase):
    def test_entrada_completa_no_tiene_faltas(self):
        self.assertEqual(L.faltas_entrada(entradas(("CONTENIDO", "ruta"))[0]), [])

    def test_ve_el_campo_que_falta(self):
        texto = texto_entradas(("JUEGO", "ruta")).replace("- PR: #1\n", "")
        self.assertIn("falta el campo «PR»", L.faltas_entrada(L.leer_bitacora(texto)[0]))

    def test_ve_un_campo_desconocido(self):
        texto = texto_entradas(("JUEGO", "ruta")) + "- Hallazgos: ninguno\n"
        self.assertTrue(any("Hallazgos" in f for f in L.faltas_entrada(L.leer_bitacora(texto)[0])))

    def test_ve_un_rinde_invalido(self):
        self.assertTrue(any("Rinde" in f for f in L.faltas_entrada(entradas(("QA", "muchísimo"))[0])))

    def test_ve_una_revision_invalida(self):
        e = entradas(("QA", "ruta"), rev="me la salté")[0]
        self.assertTrue(any("Revisión" in f for f in L.faltas_entrada(e)))

    def test_ve_un_pr_sin_numero(self):
        texto = texto_entradas(("QA", "ruta")).replace("- PR: #1", "- PR: pendiente")
        self.assertTrue(any("PR" in f for f in L.faltas_entrada(L.leer_bitacora(texto)[0])))

    def test_el_reposo_no_es_una_entrada_valida(self):
        # El reposo no escribe en la bitácora: una entrada REPOSO se saltaría el sello en cierre.
        self.assertTrue(any("modo desconocido" in f for f in L.faltas_entrada(entradas(("REPOSO", "nada"))[0])))

    def test_otra_seccion_corta_la_entrada(self):
        texto = texto_entradas(("QA", "ruta")) + "\n## Lecciones\n- Siguiente: no es de la entrada\n"
        self.assertNotIn("Siguiente", L.leer_bitacora(texto)[0].campos)

    def test_el_formato_trae_cada_campo_que_cierre_exige(self):
        salida = subprocess.run([sys.executable, "loop/loop.py", "formato"], cwd=L.RAIZ, capture_output=True,
                                text=True).stdout
        for campo in L.CAMPOS:
            self.assertIn(f"- {campo}:", salida)
        for valor in L.RINDE + L.REVISION:
            self.assertIn(valor, salida)

    def test_la_cabecera_de_la_bitacora_es_la_constante(self):
        # La cabecera de loop/BITACORA.md copia `loop.py formato`: cambiar un campo en uno solo la rompe.
        texto = (L.RAIZ / L.BITACORA).read_text()
        bloque = texto.split("```text\n", 1)[1].split("```", 1)[0]
        self.assertEqual(bloque.strip(), L.texto_formato().strip())

    def test_cada_valor_de_rinde_y_revision_que_cita_loop_md_lo_acepta_el_verificador(self):
        # El protocolo cita los valores; el verificador los define. Si uno cambia solo, esta prueba falla.
        seccion = (L.RAIZ / "LOOP.md").read_text().split("## 8. Registro", 1)[1].split("\n## ", 1)[0]
        citados = re.findall(r"`(\w+)`", seccion)
        for v in L.RINDE + L.REVISION:
            self.assertIn(v, citados, f"LOOP.md §8 no cita «{v}»")
        for v in L.RINDE:
            self.assertEqual(L.faltas_entrada(entradas(("QA", v))[0]), [], v)
        for v in L.REVISION:
            self.assertEqual(L.faltas_entrada(entradas(("QA", "ruta"), rev=v)[0]), [], v)


# ---------------------------------------------------------------- ramas, veredictos, issues


class RamasTest(unittest.TestCase):
    def rama(self, n, horas, sesion="otra", commits=1, veredicto=""):
        return L.Rama(n=n, sha=f"{n:040d}", cuando=int(AHORA - horas * 3600), sesion=sesion, commits=commits,
                      veredicto=veredicto)

    def test_clasifica_propia_vigente_varada_y_muerta(self):
        g = L.clasificar_ramas([self.rama(1, 1, "yo"), self.rama(2, 1), self.rama(3, 9, commits=3),
                                self.rama(4, 9), self.rama(5, 9, commits=4, veredicto="abc1234")], "yo", AHORA)
        self.assertEqual([r.n for r in g["propias"]], [1])
        self.assertEqual([r.n for r in g["vigentes"]], [2])
        self.assertEqual([r.n for r in g["varadas"]], [3])
        self.assertEqual([r.n for r in g["muertas"]], [4])

    def test_la_propia_se_retoma_aunque_este_vencida(self):
        g = L.clasificar_ramas([self.rama(1, 30, "yo")], "yo", AHORA)
        self.assertEqual([r.n for r in g["propias"]], [1])

    def test_sin_sesion_nada_es_propio(self):
        g = L.clasificar_ramas([self.rama(1, 1, "")], "", AHORA)
        self.assertEqual(g["propias"], [])

    def test_lee_veredictos(self):
        v = L.leer_veredictos("# t\nloop/3 abc1234 MUERTO se cayó\nloop/x nada\nloop/4 def5678 RECUPERADO ok\n")
        self.assertEqual(v, {"loop/3": "abc1234", "loop/4": "def5678"})


class SesionTest(unittest.TestCase):
    def setUp(self):
        self.guardado = {k: os.environ.pop(k, None) for k in
                         ("LOOP_SESION", "CLAUDE_CODE_SESSION_ID", "CLAUDE_CODE_REMOTE_SESSION_ID")}

    def tearDown(self):
        for k, v in self.guardado.items():
            os.environ.pop(k, None)
            if v is not None:
                os.environ[k] = v

    def test_dos_sesiones_distintas_no_comparten_id(self):
        os.environ["CLAUDE_CODE_SESSION_ID"] = "a"
        a = L.sesion_id()
        os.environ["CLAUDE_CODE_SESSION_ID"] = "b"
        self.assertNotEqual(a, L.sesion_id())

    def test_sin_variable_cada_llamada_tiene_su_id(self):
        # Nunca un archivo fijo en un temporal compartido: dos corridas se creerían dueñas del mismo reclamo.
        self.assertNotEqual(L.sesion_id(), L.sesion_id())


def respuesta(codigo=0, salida="", error=""):
    return SimpleNamespace(returncode=codigo, stdout=salida, stderr=error)


class IssuesTest(unittest.TestCase):
    def test_clasifica_por_confianza_y_etiqueta(self):
        items = [
            {"number": 1, "author_association": "OWNER", "labels": []},
            {"number": 2, "author_association": "NONE", "labels": []},
            {"number": 3, "author_association": "MEMBER", "labels": [{"name": "loop:ignorar"}]},
            {"number": 4, "author_association": "COLLABORATOR", "labels": ["loop:necesita-humano"]},
            {"number": 5, "author_association": "CONTRIBUTOR", "labels": ["loop:ignorar"]},
            {"number": 6, "author_association": "OWNER", "labels": [], "pull_request": {"url": "x"}},
        ]
        g = L.clasificar_issues(items, ahora=AHORA)
        self.assertEqual([i["number"] for i in g["pedido"]], [1])
        self.assertEqual([i["number"] for i in g["ajenos"]], [2, 5])
        self.assertEqual([i["number"] for i in g["ignorados"]], [3])
        self.assertEqual([i["number"] for i in g["esperando"]], [4])

    def test_en_curso_vencido_vuelve_a_ser_pedido(self):
        items = [
            {"number": 1, "author_association": "OWNER", "labels": ["loop:en-curso"], "updated_at": "2026-12-07T11:00:00Z"},
            {"number": 2, "author_association": "OWNER", "labels": ["loop:en-curso"], "updated_at": "2026-12-07T06:00:00Z"},
        ]
        g = L.clasificar_issues(items, ahora=AHORA)
        self.assertEqual([i["number"] for i in g["esperando"]], [1])
        self.assertEqual([i["number"] for i in g["pedido"]], [2])

    def test_lee_el_listado_rest_no_la_busqueda(self):
        ordenes = []

        def correr(orden):
            ordenes.append(orden)
            return respuesta(0, '{"number":7,"title":"x{/a}{/b}","author_association":"OWNER","labels":[]}\n')

        items, nota = L.leer_issues(correr)
        self.assertEqual([i["number"] for i in items], [7])
        self.assertIn(f"repos/{L.REPO}/issues?state=open", " ".join(ordenes[0]))
        self.assertNotIn("search", " ".join(ordenes[0]))

    def test_vacio_con_control_positivo_es_comprobado(self):
        items, nota = L.leer_issues(lambda o: respuesta(0, "1\n" if "state=all" in " ".join(o) else ""))
        self.assertEqual((items, nota), ([], ""))

    def test_vacio_sin_control_positivo_no_esta_comprobado(self):
        # Una herramienta caída devuelve «nada» también para la consulta de control.
        items, nota = L.leer_issues(lambda o: respuesta(0, "0\n" if "state=all" in " ".join(o) else ""))
        self.assertIsNone(items)
        self.assertIn("no comprobado", nota)

    def test_una_falla_dice_la_orden_y_su_salida(self):
        items, nota = L.leer_issues(lambda o: respuesta(1, "", "HTTP 403: forbidden"))
        self.assertIsNone(items)
        self.assertIn("gh api", nota)
        self.assertIn("403", nota)


# ---------------------------------------------------------------- puerta (piezas)

SALIDA_VERDE = """
── loop: check ──
check: ok
── loop: pruebas ──
Ran 80 tests in 3.0s

OK
── frontend: tipos ──
── frontend: tests ──
 Test Files  90 passed (90)
      Tests  1606 passed (1606)
── frontend: build ──
── backend: tests ──
Ran 262 tests in 27.4s

OK (skipped=1)
── backend: migraciones ──
No changes detected
── backend: chequeo ──
System check identified no issues (0 silenced).
verificar: VERDE
"""


class PuertaPiezasTest(unittest.TestCase):
    def test_lee_el_veredicto(self):
        self.assertEqual(L.veredicto_verificar(SALIDA_VERDE), (True, []))
        self.assertEqual(L.veredicto_verificar("x\nverificar: ROJO (frontend: tests, backend: tests)\n"),
                         (False, ["frontend: tests", "backend: tests"]))
        self.assertEqual(L.veredicto_verificar("se cayó a mitad\n"), (None, []))

    def test_cuenta_pruebas_y_saltadas_por_paso(self):
        m = L.medidas_de(L.partir_salida("\x1b[32m" + SALIDA_VERDE + "\x1b[0m"))
        self.assertEqual(m["frontend: tests"], 1606)
        self.assertEqual(m["frontend: tests saltadas"], 0)
        self.assertEqual(m["backend: tests"], 262)
        self.assertEqual(m["backend: tests saltadas"], 1)
        self.assertEqual(m["loop: pruebas"], 80)

    def test_cuenta_saltadas_de_vitest(self):
        m = L.medidas_de(L.partir_salida("── frontend: tests ──\n      Tests  1600 passed | 6 skipped (1606)\n"))
        self.assertEqual(m["frontend: tests saltadas"], 6)

    def test_menos_pruebas_sin_frontera_es_rojo(self):
        rojos, _ = L.comparar_base({"medidas": {"backend: tests": 262}}, [], {"backend: tests": 261}, False)
        self.assertTrue(rojos)

    def test_mas_saltadas_sin_frontera_es_rojo(self):
        base = {"medidas": {"frontend: tests saltadas": 0}}
        rojos, _ = L.comparar_base(base, [], {"frontend: tests saltadas": 2}, False)
        self.assertTrue(any("saltadas" in r for r in rojos))

    def test_un_conteo_que_desaparece_no_es_igual(self):
        # «No corrió» es un tercer estado, no «igual a ambos lados».
        rojos, _ = L.comparar_base({"medidas": {"frontend: tests": 1606}}, [], {}, False)
        self.assertTrue(any("no informó" in r for r in rojos))

    def test_con_frontera_queda_aviso(self):
        rojos, avisos = L.comparar_base({"medidas": {"backend: tests": 262}}, [], {"backend: tests": 200}, True)
        self.assertEqual(rojos, [])
        self.assertTrue(avisos)

    def test_un_paso_que_pasaba_y_ya_no_es_rojo_aun_con_frontera(self):
        rojos, _ = L.comparar_base({"rojos": []}, ["frontend: build"], {}, True)
        self.assertTrue(rojos)

    def test_frontera_ve_la_puerta_tocada(self):
        self.assertTrue(L.frontera_diff("", ["scripts/verificar.mjs"]))
        self.assertFalse(L.frontera_diff("", ["frontend/src/core/game.ts"]))

    def test_frontera_ve_un_only_o_un_skip_agregado_en_una_prueba(self):
        diff = ("+++ b/frontend/src/core/game.test.ts\n+  it.only('x', () => {})\n"
                "+++ b/backend/progress/tests.py\n+    @unittest.skip('luego')\n"
                "+++ b/frontend/src/core/game.ts\n+  // it.skip( en un comentario de código\n")
        motivos = L.frontera_diff(diff, [])
        self.assertEqual(len(motivos), 2, motivos)

    def test_los_archivos_de_la_puerta_existen(self):
        for a in L.ARCHIVOS_PUERTA:
            self.assertTrue((L.RAIZ / a).exists(), a)

    def test_la_puerta_del_repo_corre_el_loop(self):
        texto = (L.RAIZ / "scripts/verificar.mjs").read_text()
        self.assertIn("'loop: check'", texto)
        self.assertIn("'loop: pruebas'", texto)

    def test_sin_dependencias_entorno_incompleto(self):
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(["git", "init", "-q", d], check=True)
            r, salida = callar(L.puerta, True, Path(d), correr=lambda: (SALIDA_VERDE, 0))
            self.assertEqual(r, 3)
            self.assertIn("ENTORNO INCOMPLETO", salida)


# ---------------------------------------------------------------- en vivo: remoto local


def git(cwd, *args):
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=True).stdout.strip()


class RepoVivo(unittest.TestCase):
    """Un remoto local con dev, una bitácora y lo que la puerta necesita para no salir «entorno incompleto»."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="loop-prueba-"))
        self.remoto = self.tmp / "remoto.git"
        git(self.tmp, "init", "-q", "--bare", "-b", "dev", str(self.remoto))
        semilla = self.tmp / "semilla"
        git(self.tmp, "clone", "-q", str(self.remoto), str(semilla))
        self.configurar(semilla)
        (semilla / "loop").mkdir()
        (semilla / "loop/BITACORA.md").write_text("# B\n\n## Iteraciones\n\n" +
                                                 ENTRADA.format(n=4, modo="QA", rinde="ruta", dia=1, rev="propia"))
        (semilla / "app.txt").write_text("v1\n")
        (semilla / ".gitignore").write_text("frontend/node_modules/\nbackend/.venv/\n")
        git(semilla, "add", "-A")
        git(semilla, "commit", "-q", "-m", "base")
        git(semilla, "push", "-q", "origin", "HEAD:dev")
        self.clon = self.clonar("clon")
        self.guardado = os.environ.pop("LOOP_SESION", None)
        os.environ.pop("LOOP_MAX_PARALELO", None)

    def tearDown(self):
        os.environ.pop("LOOP_SESION", None)
        os.environ.pop("LOOP_MAX_PARALELO", None)
        if self.guardado is not None:
            os.environ["LOOP_SESION"] = self.guardado
        shutil.rmtree(self.tmp)

    def configurar(self, d):
        for k, v in (("user.name", "prueba"), ("user.email", "prueba@ejemplo.invalid"), ("commit.gpgsign", "false")):
            git(d, "config", k, v)

    def clonar(self, nombre):
        d = self.tmp / nombre
        git(self.tmp, "clone", "-q", "-b", "dev", str(self.remoto), str(d))
        self.configurar(d)
        (d / "frontend/node_modules").mkdir(parents=True)
        (d / "backend/.venv/bin").mkdir(parents=True)
        (d / "backend/.venv/bin/python").write_text("")
        return d


class ReclamarTest(RepoVivo):
    def test_numera_despues_de_la_bitacora_empuja_y_nombra_el_item(self):
        r, salida = callar(L.reclamar, self.clon, AHORA, item="issue #12", sid="sesion-a")
        self.assertEqual(r, 0, salida)
        self.assertIn("refs/heads/loop/5", git(self.clon, "ls-remote", "origin"))
        cuerpo = git(self.clon, "log", "-1", "--format=%B", "origin/loop/5")
        self.assertIn("Sesión: sesion-a", cuerpo)
        self.assertIn("Ítem: issue #12", cuerpo)

    def test_otra_sesion_vigente_es_ocupada(self):
        os.environ["LOOP_MAX_PARALELO"] = "1"
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-a")[0], 0)
        git(self.clon, "checkout", "-q", "--detach", "origin/dev")
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-b")[0], 2)

    def test_bajo_el_tope_dos_sesiones_reclaman_a_la_vez_y_la_tercera_espera(self):
        os.environ["LOOP_MAX_PARALELO"] = "2"
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="CONTENIDO", sid="a")[0], 0)
        git(self.clon, "checkout", "-q", "--detach", "origin/dev")
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="VIM", sid="b")[0], 0)
        git(self.clon, "checkout", "-q", "--detach", "origin/dev")
        r, salida = callar(L.reclamar, self.clon, time.time(), item="QA", sid="c")
        self.assertEqual(r, 2, salida)
        self.assertIn("tope de 2", salida)
        cabezas = git(self.clon, "ls-remote", "--heads", "origin", "loop/*")
        self.assertEqual(re.findall(r"loop/\d+", cabezas), ["loop/5", "loop/6"])

    def test_el_mismo_item_no_lo_toman_dos_corridas(self):
        os.environ["LOOP_MAX_PARALELO"] = "3"
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="issue #7", sid="a")[0], 0)
        git(self.clon, "checkout", "-q", "--detach", "origin/dev")
        r, salida = callar(L.reclamar, self.clon, time.time(), item="issue #7 (otra vez)", sid="b")
        self.assertEqual(r, 2, salida)
        self.assertIn("#7", salida)
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="issue #8", sid="b")[0], 0)

    def test_procesos_en_paralelo_contra_un_remoto_falso_no_repiten_numero_ni_item(self):
        # Tres procesos de verdad reclaman a la vez con `reclamar --remoto` (cada uno en su clon temporal):
        # con tope 2 entran dos, con números distintos, y el tercero sale 2; el mismo ítem entra una vez.
        env = dict(os.environ, LOOP_MAX_PARALELO="2", PYTHONDONTWRITEBYTECODE="1")
        env.pop("LOOP_SESION", None)
        orden = [sys.executable, str(L.RAIZ / "loop/loop.py"), "reclamar", "--remoto", str(self.remoto)]
        procesos = [subprocess.Popen(orden + ["--item", item], env=dict(env, LOOP_SESION=f"p{i}"), text=True,
                                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT, cwd=self.tmp)
                    for i, item in enumerate(["CONTENIDO", "JUEGO", "VIM"])]
        codigos = sorted(p.wait(timeout=120) for p in procesos)
        salidas = [p.stdout.read() for p in procesos]
        for p in procesos:
            p.stdout.close()
        self.assertEqual(codigos, [0, 0, 2], salidas)
        cabezas = re.findall(r"refs/heads/(loop/\d+)", git(self.clon, "ls-remote", "--heads", "origin", "loop/*"))
        self.assertEqual(sorted(cabezas), ["loop/5", "loop/6"], salidas)
        # El mismo ítem desde dos procesos a la vez: uno solo lo toma.
        env["LOOP_MAX_PARALELO"] = "5"
        procesos = [subprocess.Popen(orden + ["--item", "issue #9"], env=dict(env, LOOP_SESION=f"q{i}"), text=True,
                                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT, cwd=self.tmp)
                    for i in range(2)]
        codigos = sorted(p.wait(timeout=120) for p in procesos)
        for p in procesos:
            p.stdout.close()
        self.assertEqual(codigos, [0, 2])
        git(self.clon, "fetch", "-q", "origin", "+refs/heads/loop/*:refs/remotes/origin/loop/*")
        cuerpos = [git(self.clon, "log", "-1", "--format=%B", sha)
                   for sha, _, _ in (l.partition("\t") for l in git(self.clon, "ls-remote", "--heads", "origin",
                                                                     "loop/*").splitlines())]
        self.assertEqual(sum("Ítem: issue #9" in c for c in cuerpos), 1)

    def test_el_ensayo_no_acepta_un_remoto_de_red(self):
        r, salida = callar(L.reclamar_en, "https://github.com/bfigueroa99/Poliglota.git", "CONTENIDO", "x")
        self.assertEqual(r, 1)
        self.assertIn("remoto local", salida)

    def test_la_propia_se_retoma(self):
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-a")[0], 0)
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-a")[0], 4)

    def test_vencida_deja_reclamar_la_siguiente(self):
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-a")[0], 0)
        despues = time.time() + (L.VENCE_HORAS + 1) * 3600
        self.assertEqual(callar(L.reclamar, self.clon, despues, sid="sesion-b")[0], 0)
        self.assertIn("refs/heads/loop/6", git(self.clon, "ls-remote", "origin"))

    def test_perder_la_carrera_contra_un_reclamo_vigente_es_ocupada(self):
        # B vio el remoto sin ramas, A empujó primero: B no reclama el número siguiente.
        otro = self.clonar("otro")
        self.assertEqual(callar(L.reclamar, otro, time.time(), sid="sesion-a")[0], 0)
        original, llamadas = L.ramas_abiertas, []

        def ciega(cwd=L.RAIZ):
            llamadas.append(1)
            return [] if len(llamadas) == 1 else original(cwd)

        L.ramas_abiertas = ciega
        os.environ["LOOP_MAX_PARALELO"] = "1"
        try:
            self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="sesion-b")[0], 2)
        finally:
            L.ramas_abiertas = original
        self.assertNotIn("refs/heads/loop/6", git(self.clon, "ls-remote", "origin"))

    def test_sin_permiso_tiene_su_propio_codigo(self):
        gancho = self.remoto / "hooks/pre-receive"
        gancho.write_text("#!/bin/sh\necho 'remote: Permission to bfigueroa99/Poliglota denied (403)' >&2\nexit 1\n")
        gancho.chmod(0o755)
        r, salida = callar(L.reclamar, self.clon, time.time(), sid="sesion-a")
        self.assertEqual(r, 6, salida)

    def test_sin_remoto_tiene_su_propio_codigo(self):
        git(self.clon, "fetch", "-q", "origin")
        shutil.move(str(self.remoto), str(self.tmp / "se-fue.git"))
        r, salida = callar(L.reclamar, self.clon, time.time(), sid="sesion-a")
        self.assertEqual(r, 5, salida)

    def test_una_corrida_muerta_no_bloquea_ni_repite_su_numero(self):
        # El reclamo de «a» venció sin trabajo: «b» reclama el siguiente número, no el mismo.
        otro = self.clonar("otro")
        self.assertEqual(callar(L.reclamar, otro, AHORA - 10 * 3600, sid="a")[0], 0)
        self.assertEqual(callar(L.reclamar, self.clon, time.time() + 99 * 3600, sid="b")[0], 0)
        cabezas = git(self.clon, "ls-remote", "--heads", "origin", "loop/*")
        self.assertIn("refs/heads/loop/5", cabezas)
        self.assertIn("refs/heads/loop/6", cabezas)


class BitacoraPorArchivoTest(RepoVivo):
    """Una entrada por archivo (`loop/bitacora/N.md`): dos iteraciones simultáneas no se pisan."""

    def rama_con_entrada(self, clon, n, modo, sid):
        self.assertEqual(callar(L.reclamar, clon, time.time(), item=modo, sid=sid)[0], 0)
        (clon / "loop/bitacora").mkdir(exist_ok=True)
        (clon / f"loop/bitacora/{n}.md").write_text(ENTRADA.format(n=n, modo=modo, rinde="ruta", dia=2, rev="propia"))
        with (clon / "loop/VEREDICTOS.md").open("a") as f:
            f.write(f"loop/{90 + n} {'a' * 9} MUERTO prueba {n}\n")
        git(clon, "add", "-A")
        git(clon, "commit", "-qm", f"Bitácora {n}")
        git(clon, "push", "-q", "origin", f"loop/{n}")

    def test_dos_iteraciones_simultaneas_se_fusionan_sin_conflicto_y_se_leen(self):
        os.environ["LOOP_MAX_PARALELO"] = "2"
        semilla = self.clonar("semilla2")
        (semilla / "loop/VEREDICTOS.md").write_text("# V\n\n")
        shutil.copy(L.RAIZ / ".gitattributes", semilla / ".gitattributes")
        git(semilla, "add", "-A")
        git(semilla, "commit", "-qm", "veredictos y atributos")
        git(semilla, "push", "-q", "origin", "HEAD:dev")
        otro = self.clonar("otro")
        git(self.clon, "pull", "-q", "origin", "dev")
        self.rama_con_entrada(self.clon, 5, "CONTENIDO", "a")
        self.rama_con_entrada(otro, 6, "JUEGO", "b")
        # Las dos llegan a dev una tras otra, como en GitHub: la segunda junta dev antes (paso 7 de la skill).
        git(self.clon, "checkout", "-q", "-B", "integra", "origin/dev")
        git(self.clon, "merge", "-q", "--no-ff", "-m", "PR 5", "origin/loop/5")
        git(self.clon, "push", "-q", "origin", "HEAD:dev")
        git(otro, "fetch", "-q", "origin")
        r = subprocess.run(["git", "merge", "--no-ff", "-m", "junta dev", "origin/dev"], cwd=otro,
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        veredictos = (otro / "loop/VEREDICTOS.md").read_text()
        self.assertIn("loop/95", veredictos)
        self.assertIn("loop/96", veredictos)
        git(otro, "push", "-q", "origin", "HEAD:loop/6")
        git(self.clon, "fetch", "-q", "origin")
        git(self.clon, "merge", "-q", "--no-ff", "-m", "PR 6", "origin/loop/6")
        git(self.clon, "push", "-q", "origin", "HEAD:dev")
        git(self.clon, "fetch", "-q", "origin")
        dev = L.ref("origin/dev", cwd=self.clon)
        self.assertEqual([(e.n, e.modo) for e in L.bitacora_de(dev, self.clon)],
                         [(4, "QA"), (5, "CONTENIDO"), (6, "JUEGO")])
        self.assertEqual(callar(L.fusionada, 6, self.clon)[0], 0)
        # El número siguiente cuenta las entradas por archivo.
        git(self.clon, "checkout", "-q", "--detach", "origin/dev")
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="VIM", sid="c")[0], 0)
        self.assertIn("refs/heads/loop/7", git(self.clon, "ls-remote", "origin"))

    def test_cierre_ve_la_entrada_en_su_archivo_y_deja_escribirla_tras_el_sello(self):
        self.assertEqual(callar(L.puerta, True, self.clon, correr=lambda: (SALIDA_VERDE, 0))[0], 0)
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="s")[0], 0)
        (self.clon / "app.txt").write_text("v2\n")
        git(self.clon, "commit", "-qam", "Cambia la app")
        self.assertEqual(callar(L.puerta, False, self.clon, correr=lambda: (SALIDA_VERDE, 0))[0], 0)
        r, salida = callar(L.cierre, 5, self.clon, solo_formato=True)
        self.assertEqual(r, 1)
        self.assertIn("loop/bitacora/5.md", salida)
        (self.clon / "loop/bitacora").mkdir()
        (self.clon / "loop/bitacora/5.md").write_text(ENTRADA.format(n=5, modo="JUEGO", rinde="ruta", dia=2,
                                                                     rev="propia"))
        git(self.clon, "add", "-A")
        git(self.clon, "commit", "-qm", "Bitácora")
        git(self.clon, "push", "-q", "origin", "loop/5")
        r, salida = callar(L.cierre, 5, self.clon)
        self.assertEqual(r, 0, salida)


class ReusarTest(unittest.TestCase):
    """Un worktree por iteración simultánea: reusa las dependencias del checkout principal si el lockfile es
    el mismo, sin npm ci; si cambió, no las toca."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="loop-reusar-"))
        self.principal = self.tmp / "principal"
        self.principal.mkdir()
        git(self.principal, "init", "-q", "-b", "dev")
        for k, v in (("user.name", "prueba"), ("user.email", "prueba@ejemplo.invalid"), ("commit.gpgsign", "false")):
            git(self.principal, "config", k, v)
        (self.principal / "frontend").mkdir()
        (self.principal / "backend").mkdir()
        (self.principal / "frontend/package-lock.json").write_text('{"v": 1}\n')
        (self.principal / "backend/requirements.txt").write_text("Django==6.1.3\n")
        (self.principal / ".gitignore").write_text("node_modules/\nbackend/.venv/\n")
        git(self.principal, "add", "-A")
        git(self.principal, "commit", "-qm", "base")
        (self.principal / "frontend/node_modules/paquete").mkdir(parents=True)
        (self.principal / "frontend/node_modules/paquete/index.js").write_text("module.exports = 1\n")
        (self.principal / "frontend/node_modules/.vite").mkdir()
        (self.principal / "frontend/node_modules/.vite/cache.json").write_text("{}")
        (self.principal / "backend/.venv/bin").mkdir(parents=True)
        (self.principal / "backend/.venv/bin/python").symlink_to(sys.executable)
        (self.principal / "backend/.venv/pyvenv.cfg").write_text("home = /usr/bin\n")
        self.wt = self.tmp / "wt"
        git(self.principal, "worktree", "add", "-q", "--detach", str(self.wt), "HEAD")

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_un_worktree_reusa_las_dependencias_con_el_mismo_lockfile(self):
        hechos = L.reusar_dependencias(self.wt)
        self.assertEqual(len(hechos), 2, hechos)
        js = self.wt / "frontend/node_modules/paquete/index.js"
        self.assertEqual(js.read_text(), "module.exports = 1\n")
        self.assertEqual(js.stat().st_ino, (self.principal / "frontend/node_modules/paquete/index.js").stat().st_ino)
        self.assertFalse((self.wt / "frontend/node_modules/.vite").exists())  # la caché no se comparte
        self.assertTrue((self.principal / "frontend/node_modules/.vite/cache.json").exists())
        self.assertTrue((self.wt / "backend/.venv/bin/python").is_symlink())
        self.assertEqual(L.reusar_dependencias(self.wt), [])  # idempotente: lo que existe no se toca

    def test_un_lockfile_distinto_no_se_reusa(self):
        (self.wt / "frontend/package-lock.json").write_text('{"v": 2}\n')
        hechos = L.reusar_dependencias(self.wt)
        self.assertFalse((self.wt / "frontend/node_modules").exists())
        self.assertTrue(any("difiere" in h for h in hechos), hechos)
        self.assertTrue((self.wt / "backend/.venv").exists())

    def test_el_checkout_principal_no_se_copia_a_si_mismo(self):
        self.assertEqual(L.reusar_dependencias(self.principal), [])


class PuertaCierreTest(RepoVivo):
    """La puerta con `npm run verificar` reemplazado por una salida fija; el resto (línea base, frontera,
    sello, cierre y fusionada) corre de verdad sobre git."""

    def puerta(self, base, salida=SALIDA_VERDE, codigo=0):
        return callar(L.puerta, base, self.clon, correr=lambda: (salida, codigo))

    def reclamar_y_cambiar(self, mensaje="Cambia la app"):
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), sid="s")[0], 0)
        (self.clon / "app.txt").write_text("v2\n")
        git(self.clon, "commit", "-qam", mensaje)

    def test_ciclo_completo(self):
        self.assertEqual(self.puerta(True)[0], 0)
        self.reclamar_y_cambiar()
        r, salida = self.puerta(False)
        self.assertEqual(r, 0, salida)
        self.assertIn("sello guardado", salida)
        self.assertIn("reusada", self.puerta(False)[1])
        git(self.clon, "push", "-q", "origin", "loop/5")
        with open(self.clon / "loop/BITACORA.md", "a") as f:
            f.write(ENTRADA.format(n=5, modo="JUEGO", rinde="ruta", dia=2, rev="subagente: nada"))
        git(self.clon, "commit", "-qam", "Bitácora")
        r, salida = callar(L.cierre, 5, self.clon)
        self.assertEqual(r, 1)
        self.assertIn("no está empujada", salida)
        git(self.clon, "push", "-q", "origin", "loop/5")
        r, salida = callar(L.cierre, 5, self.clon)
        self.assertEqual(r, 0, salida)
        # Merge en dev con commit de merge, y GitHub borra la rama: fusionada busca el trabajo en dev.
        self.assertEqual(callar(L.fusionada, 5, self.clon)[0], 1)
        git(self.clon, "checkout", "-q", "-B", "integra", "origin/dev")
        git(self.clon, "merge", "-q", "--no-ff", "loop/5", "-m", "Merge pull request #9 from x/loop/5")
        git(self.clon, "push", "-q", "origin", "HEAD:dev", ":loop/5")
        self.assertEqual(callar(L.fusionada, 5, self.clon)[0], 0)
        git(self.clon, "branch", "-q", "-D", "loop/5")
        r, salida = callar(L.fusionada, 5, self.clon)
        self.assertEqual(r, 0, salida)
        self.assertIn("bitácora de dev", salida)

    def test_sin_linea_base_es_rojo(self):
        self.reclamar_y_cambiar()
        r, salida = self.puerta(False)
        self.assertEqual(r, 1)
        self.assertIn("sin línea base", salida)

    def test_sin_linea_verificar_no_esta_evaluada(self):
        r, salida = self.puerta(True, "se cortó a mitad\n", 0)
        self.assertEqual(r, 1)
        self.assertIn("NO EVALUADA", salida)

    def test_menos_pruebas_sin_frontera_es_rojo_y_con_frontera_pasa(self):
        self.assertEqual(self.puerta(True)[0], 0)
        self.reclamar_y_cambiar()
        menos = SALIDA_VERDE.replace("Ran 262 tests", "Ran 250 tests")
        r, salida = self.puerta(False, menos)
        self.assertEqual(r, 1)
        self.assertIn("262 → 250", salida)
        (self.clon / "app.txt").write_text("v3\n")
        git(self.clon, "commit", "-qam", "Quita pruebas duplicadas\n\nFrontera: eran copias exactas")
        r, salida = self.puerta(False, menos)
        self.assertEqual(r, 0, salida)
        self.assertIn("aviso:", salida)

    def test_tocar_la_puerta_sin_frontera_es_rojo(self):
        self.assertEqual(self.puerta(True)[0], 0)
        self.reclamar_y_cambiar()
        (self.clon / "scripts").mkdir()
        (self.clon / "scripts/verificar.mjs").write_text("// sin pasos\n")
        git(self.clon, "add", "-A")
        git(self.clon, "commit", "-qm", "Afloja la puerta")
        r, salida = self.puerta(False)
        self.assertEqual(r, 1)
        self.assertIn("toca la puerta", salida)

    ROJA_POR_CARGA = SALIDA_VERDE.replace("      Tests  1606 passed (1606)",
                                          " FAIL  src/App.test.tsx > con servidor > entrar\nError: Test timed out in 5000ms.\n"
                                          " FAIL  src/state.test.tsx > sincronizar > subir\n"
                                          " FAIL  src/App.test.tsx > con servidor > otra\n"
                                          "      Tests  3 failed | 1603 passed (1606)").replace(
        "verificar: VERDE", "verificar: ROJO (frontend: tests)")

    def test_un_rojo_de_carga_se_repite_aislado_y_pasa(self):
        pedidos = []

        def repetir(archivos):
            pedidos.append(archivos)
            return " Test Files  2 passed (2)\n      Tests  40 passed (40)\n", 0

        r, salida = callar(L.puerta, True, self.clon, correr=lambda: (self.ROJA_POR_CARGA, 1), repetir=repetir)
        self.assertEqual(r, 0, salida)
        self.assertEqual(pedidos, [["src/App.test.tsx", "src/state.test.tsx"]])
        self.assertIn("rojo de carga", salida)
        self.assertIn("frontend: tests: 1606", salida)

    def test_lo_que_falla_aislado_es_rojo_de_verdad(self):
        r, salida = callar(L.puerta, True, self.clon, correr=lambda: (self.ROJA_POR_CARGA, 1),
                           repetir=lambda a: (" FAIL  src/App.test.tsx > con servidor > entrar\n", 1))
        self.assertEqual(r, 1)
        self.assertIn("rojo de verdad", salida)

    def test_otro_paso_rojo_no_se_repite(self):
        salida = SALIDA_VERDE.replace("verificar: VERDE", "verificar: ROJO (backend: tests)")
        r, texto = callar(L.puerta, True, self.clon, correr=lambda: (salida, 1),
                          repetir=lambda a: self.fail("no debía repetir"))
        self.assertEqual(r, 1)

    def test_sin_commitear_no_sella(self):
        self.assertEqual(self.puerta(True)[0], 0)
        self.reclamar_y_cambiar()
        (self.clon / "app.txt").write_text("a medias\n")
        r, salida = self.puerta(False)
        self.assertEqual(r, 1)
        self.assertIn("sin sello", salida)

    def test_cierre_ve_un_cambio_despues_del_sello(self):
        self.assertEqual(self.puerta(True)[0], 0)
        self.reclamar_y_cambiar()
        self.assertEqual(self.puerta(False)[0], 0)
        (self.clon / "app.txt").write_text("después del sello\n")
        with open(self.clon / "loop/BITACORA.md", "a") as f:
            f.write(ENTRADA.format(n=5, modo="JUEGO", rinde="ruta", dia=2, rev="propia"))
        git(self.clon, "commit", "-qam", "Cambio tardío")
        git(self.clon, "push", "-q", "origin", "loop/5")
        r, salida = callar(L.cierre, 5, self.clon)
        self.assertEqual(r, 1)
        self.assertIn("app.txt", salida)

    def test_cierre_solo_formato_no_mira_git(self):
        with open(self.clon / "loop/BITACORA.md", "a") as f:
            f.write(ENTRADA.format(n=5, modo="JUEGO", rinde="ruta", dia=2, rev="propia"))
        self.assertEqual(callar(L.cierre, 5, self.clon, solo_formato=True)[0], 0)
        self.assertEqual(callar(L.cierre, 6, self.clon, solo_formato=True)[0], 1)

    def test_las_ramas_abiertas_ven_sesion_item_y_veredicto(self):
        self.assertEqual(callar(L.reclamar, self.clon, time.time(), item="issue #3", sid="s1")[0], 0)
        (r,) = L.ramas_abiertas(self.clon)
        self.assertEqual((r.n, r.sesion, r.item, r.commits, r.veredicto), (5, "s1", "issue #3", 1, ""))
        git(self.clon, "checkout", "-q", "-B", "v", "origin/dev")
        (self.clon / "loop/VEREDICTOS.md").write_text(f"loop/5 {r.sha[:9]} MUERTO se cayó\n")
        git(self.clon, "add", "-A")
        git(self.clon, "commit", "-qm", "Veredicto")
        git(self.clon, "push", "-q", "origin", "HEAD:dev")
        git(self.clon, "fetch", "-q", "origin")
        self.assertEqual(L.ramas_abiertas(self.clon)[0].veredicto, r.sha[:9])


# ---------------------------------------------------------------- salud


class SaludTest(unittest.TestCase):
    def test_cada_metrica_aparece(self):
        es = entradas(("CONTENIDO", "ruta"), ("QA", "nada"), ("VIM", "evidencia"), rev="propia")
        muerta = L.Rama(n=9, sha="0" * 40, cuando=0, sesion="s9")
        lineas = "\n".join(L.salud_texto(es, [muerta], [{"number": 4, "updated_at": "2026-12-01T00:00:00Z"}],
                                         "2026-12-07"))
        self.assertIn("iteraciones registradas: 3", lineas)
        self.assertIn("hace 4 d", lineas)
        self.assertIn("mediana entre entradas: 1.0 d", lineas)
        self.assertIn("CONTENIDO 1, QA 1, VIM 1", lineas)
        self.assertIn("ruta nada evidencia", lineas)
        self.assertIn("revisión propia (sin subagente) en las últimas 3 seguidas", lineas)
        self.assertIn("loop/9 (s9)", lineas)
        self.assertIn("#4 (desde 2026-12-01)", lineas)

    def test_sin_iteraciones_lo_dice(self):
        self.assertIn("0", L.salud_texto([], [], [], "2026-12-07")[0])


# ---------------------------------------------------------------- check (el validador, sobre una copia)


class CheckTest(unittest.TestCase):
    ARCHIVOS = ["LOOP.md", "loop", ".claude"]

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="loop-check-"))
        for p in self.ARCHIVOS:
            src = L.RAIZ / p
            if src.is_dir():
                shutil.copytree(src, self.tmp / p, ignore=shutil.ignore_patterns("__pycache__"))
            else:
                shutil.copy(src, self.tmp / p)
        # Las rutas del repo que nombran el protocolo y la skill, como carpetas o archivos vacíos.
        for doc in (L.LOOP_MD, L.SKILL):
            for ruta in L.RUTA_EN_TEXTO.findall((L.RAIZ / doc).read_text()):
                destino, origen = self.tmp / ruta, L.RAIZ / ruta
                if origen.is_dir():
                    destino.mkdir(parents=True, exist_ok=True)
                elif origen.exists() and not destino.exists():
                    destino.parent.mkdir(parents=True, exist_ok=True)
                    destino.write_text("")

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def editar(self, ruta, viejo, nuevo):
        p = self.tmp / ruta
        texto = p.read_text()
        self.assertIn(viejo, texto)
        p.write_text(texto.replace(viejo, nuevo, 1))

    def errores(self):
        return L.check(self.tmp)

    def ve(self, palabra):
        errores = self.errores()
        self.assertTrue(any(palabra in e for e in errores), errores)

    def test_el_repo_real_pasa(self):
        self.assertEqual(L.check(L.RAIZ), [])

    def test_la_copia_pasa(self):
        self.assertEqual(self.errores(), [])

    def test_lo_que_crea_el_entorno_no_es_una_ruta_que_falta(self):
        # Un clon o un worktree nuevo (cada iteración simultánea abre uno) no tiene node_modules ni .venv.
        for g in L.GENERADAS:
            shutil.rmtree(self.tmp / g, ignore_errors=True)
        self.assertEqual(self.errores(), [])
        self.editar("LOOP.md", "`backend/.venv`", "`backend/.venvv`")
        self.ve("backend/.venvv")

    def test_las_generadas_las_ignora_git(self):
        ignorado = (L.RAIZ / ".gitignore").read_text()
        for g in L.GENERADAS:
            nombre = g.rsplit("/", 1)[-1]
            self.assertTrue(re.search(rf"^(/?{re.escape(g)}|{re.escape(nombre)})/?$", ignorado, re.M), g)

    def test_prompt_con_un_hecho_que_envejece(self):
        self.editar("loop/PROMPT.md", "Nadie mira", "Corre con cron 7 */4. Nadie mira")
        self.ve("envejece")

    def test_prompt_demasiado_largo(self):
        self.editar("loop/PROMPT.md", "Nadie mira", "x" * 2600)
        self.ve("bytes")

    def test_prompt_que_no_manda_leer_la_skill(self):
        self.editar("loop/PROMPT.md", "Lee .claude/skills/iteracion/SKILL.md", "Lee la skill")
        self.ve("no manda leer")

    def test_ruta_inexistente(self):
        self.editar("LOOP.md", "`loop/PROGRAMADOR.md`", "`loop/NO-EXISTE.md`")
        self.ve("NO-EXISTE")

    def test_orden_inexistente(self):
        self.editar("LOOP.md", "loop.py turno", "loop.py inventada")
        self.ve("inventada")

    def test_protocolo_demasiado_largo(self):
        with open(self.tmp / "LOOP.md", "a") as f:
            f.write("x" * 30000)
        self.ve("una lectura")

    def test_sin_pesos(self):
        self.editar("LOOP.md", "Pesos: ", "Pesitos: ")
        self.ve("Pesos")

    def test_modo_que_el_codigo_no_conoce(self):
        self.editar("LOOP.md", "| META |", "| MARKETING | x | y |\n| META |")
        self.ve("MARKETING")

    def test_modo_que_falta_en_la_tabla(self):
        self.editar("LOOP.md", "| VIM |", "| EDITOR |")
        self.ve("no trae VIM")

    def test_cabecera_de_la_bitacora_distinta_del_formato(self):
        self.editar("loop/BITACORA.md", "- Rinde: …", "- Valor: …")
        self.ve("cabecera")

    def test_entrada_incompleta(self):
        with open(self.tmp / "loop/BITACORA.md", "a") as f:
            f.write("## Loop 99 · QA · 2026-12-07\n- Qué: algo\n")
        self.ve("Loop 99")

    def test_el_reclamo_tiene_que_vencer_antes_del_disparo(self):
        self.editar("loop/PROGRAMADOR.md", "Cadencia mínima entre disparos | 4 h", "Cadencia mínima entre disparos | 3 h")
        self.ve("VENCE_HORAS")

    def test_el_tope_de_paralelo_de_la_ficha_es_el_del_codigo(self):
        self.editar("loop/PROGRAMADOR.md", "Iteraciones simultáneas | hasta 2", "Iteraciones simultáneas | hasta 3")
        self.ve("simultáneas")

    def test_una_entrada_por_archivo_de_la_bitacora(self):
        antes = self.errores()
        (self.tmp / "loop/bitacora/8.md").write_text(ENTRADA.format(n=8, modo="QA", rinde="ruta", dia=1, rev="propia"))
        self.assertEqual(self.errores(), antes)
        (self.tmp / "loop/bitacora/9.md").write_text(ENTRADA.format(n=8, modo="QA", rinde="ruta", dia=1, rev="propia"))
        self.ve("una sola entrada")
        (self.tmp / "loop/bitacora/9.md").unlink()
        (self.tmp / "loop/bitacora/notas.txt").write_text("x")
        self.ve("solo van entradas")
        (self.tmp / "loop/bitacora/notas.txt").unlink()
        (self.tmp / "loop/bitacora/1.md").write_text(ENTRADA.format(n=1, modo="QA", rinde="ruta", dia=1, rev="propia"))
        self.ve("ya tiene entrada")
        (self.tmp / "loop/bitacora/1.md").unlink()
        (self.tmp / "loop/bitacora/8.md").write_text(ENTRADA.format(n=8, modo="QA", rinde="tal vez", dia=1, rev="propia"))
        self.ve("Rinde")

    def test_skill_nombrada_que_no_existe(self):
        self.editar(".claude/skills/iteracion/SKILL.md", "`.claude/skills/systematic-debugging/SKILL.md`",
                    "`.claude/skills/fantasma/SKILL.md`")
        self.ve("fantasma")

    def test_skill_sin_paso(self):
        self.editar(".claude/skills/iteracion/SKILL.md", "`.claude/skills/accessibility-review/SKILL.md`", "axe")
        self.ve("accessibility-review no tiene paso")

    def test_skill_sin_registro(self):
        self.editar(".claude/skills/VENDORIZADAS.md", "`accessibility-review`", "`accesibilidad`")
        self.ve("no registra accessibility-review")

    def test_skill_vendorizada_que_se_activa_sola(self):
        self.editar(".claude/skills/accessibility-review/SKILL.md", "disable-model-invocation: true", "")
        self.ve("disable-model-invocation: true")

    def test_la_skill_del_loop_no_se_desactiva(self):
        self.editar(".claude/skills/iteracion/SKILL.md", "name: iteracion\n",
                    "name: iteracion\ndisable-model-invocation: true\n")
        self.ve("única que se activa sola")

    def test_agente_sin_modelo_fijo(self):
        self.editar(".claude/agents/revisor-loop.md", "model: claude-opus-5-5", "model: opus")
        self.ve("revisor-loop")

    def test_permiso_force_no_negado(self):
        p = self.tmp / ".claude/settings.json"
        datos = json.loads(p.read_text())
        datos["permissions"]["deny"] = [d for d in datos["permissions"]["deny"] if "force" not in d]
        p.write_text(json.dumps(datos))
        self.ve("--force")

    def test_tareas_programadas_no_negadas(self):
        p = self.tmp / ".claude/settings.json"
        datos = json.loads(p.read_text())
        datos["permissions"]["deny"] = [d for d in datos["permissions"]["deny"] if "create_trigger" not in d]
        p.write_text(json.dumps(datos))
        self.ve("create_trigger")

    def test_guardia_sin_registrar(self):
        p = self.tmp / ".claude/settings.json"
        datos = json.loads(p.read_text())
        datos.pop("hooks")
        p.write_text(json.dumps(datos))
        self.ve("guardia")

    def test_guardia_que_falta(self):
        (self.tmp / L.GUARDIA).unlink()
        self.ve("guardia.py")


# ---------------------------------------------------------------- guardia y esperar


class GuardiaTest(unittest.TestCase):
    def hook(self, comando):
        entrada = json.dumps({"tool_name": "Bash", "tool_input": {"command": comando}})
        with tempfile.TemporaryDirectory() as d:  # su registro va a .git/guardia.log: que no sea el del repo
            subprocess.run(["git", "init", "-q", d], check=True)
            return subprocess.run([sys.executable, str(L.RAIZ / L.GUARDIA)], input=entrada, text=True,
                                  capture_output=True, cwd=d).returncode

    def test_sus_casos_embebidos_pasan(self):
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(["git", "init", "-q", d], check=True)
            r = subprocess.run([sys.executable, str(L.RAIZ / L.GUARDIA), "--probar"], capture_output=True,
                               text=True, cwd=d)
        self.assertEqual(r.returncode, 0, r.stdout[-500:] + r.stderr[-500:])

    def test_frena_lo_que_el_loop_nunca_hace_y_deja_lo_que_si(self):
        self.assertEqual(self.hook("git push --force origin loop/3"), 2)
        self.assertEqual(self.hook("git push origin HEAD:master"), 2)
        self.assertEqual(self.hook("git push -q origin HEAD:dev"), 2)
        self.assertEqual(self.hook("git commit --no-verify -m x"), 2)
        self.assertEqual(self.hook("git push -q -u origin loop/3"), 0)

    def test_protege_dev_desde_su_json(self):
        datos = json.loads((L.RAIZ / ".claude/hooks/guardia.json").read_text())
        self.assertIn("dev", datos["ramas_protegidas"])


class EsperarTest(unittest.TestCase):
    def test_lanza_espera_y_devuelve_el_codigo(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(callar(L.esperar, "t", ["bash", "-c", "sleep 1; exit 7"], 0, Path(d))[0], 124)
            r, salida = callar(L.esperar, "t", [], 30, Path(d))
            self.assertEqual(r, 7)
            self.assertIn("terminó con 7", salida)
            self.assertEqual(callar(L.esperar, "t", [], 1, Path(d))[0], 7)  # ya terminó: reimprime

    def test_sigue_corriendo_es_124_y_se_detiene_por_su_grupo(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(callar(L.esperar, "largo", ["sleep", "60"], 0, Path(d))[0], 124)
            r, salida = callar(L.esperar, "largo", [], 1, Path(d))
            self.assertEqual(r, 124)
            self.assertIn("vuelve a llamar", salida)
            r, salida = callar(L.esperar, "largo", ["sleep", "60"], 0, Path(d))
            self.assertIn("me engancho", salida)
            pid = int((Path(d) / "esperar-largo/pid").read_text())
            callar(L.esperar, "largo", [], 0, Path(d), parar=True)
            for _ in range(50):
                if not L.vivo(pid):
                    break
                time.sleep(0.1)
            self.assertFalse(L.vivo(pid))

    def test_ve_un_rojo_apenas_aparece(self):
        with tempfile.TemporaryDirectory() as d:
            callar(L.esperar, "r", ["bash", "-c", "echo 'FAIL una prueba'; sleep 3"], 0, Path(d))
            r, salida = callar(L.esperar, "r", [], 1, Path(d))
            self.assertEqual(r, 124)
            self.assertIn("rojo nuevo: FAIL una prueba", salida)
            callar(L.esperar, "r", [], 0, Path(d), parar=True)

    def test_sin_lanzar_es_error(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(callar(L.esperar, "nada", [], 1, Path(d))[0], 1)

    def test_el_tramo_no_pasa_de_600_s(self):
        with tempfile.TemporaryDirectory() as d:
            callar(L.esperar, "t", ["true"], 0, Path(d))
            t0 = time.time()
            callar(L.esperar, "t", [], 10_000, Path(d))
            self.assertLess(time.time() - t0, 600)


class CliTest(unittest.TestCase):
    def test_cada_orden_del_cli_esta_en_ordenes(self):
        ayuda = subprocess.run([sys.executable, "loop/loop.py", "-h"], cwd=L.RAIZ, capture_output=True,
                               text=True).stdout
        for orden in L.ORDENES:
            self.assertIn(orden, ayuda)


if __name__ == "__main__":
    unittest.main()
