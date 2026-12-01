// El juez del Banco de pruebas: corre la función del jugador contra las pruebas de una kata y dice qué pasó en cada
// una. Lo usan el worker (codigo/programs.worker.ts) y las pruebas directamente: aquí no hay DOM ni workers.
//
// Hay tres tandas, como en los sitios de práctica: «examples» (Probar: solo los ejemplos, no cuenta), «submit»
// (Enviar: los ejemplos y las pruebas ocultas) y «big» (la prueba grande, aparte y con su propio tope de tiempo, para
// que una solución correcta pero lenta se note sin congelar nada). Lo esperado lo calcula la solución de referencia de
// la kata; lo que vuelve a la página son textos ya cortados, no los datos enteros de una prueba grande.

import { show } from '../codigo/errors';
import { describeJsError, fakeConsole, outputCollector, strip, type Lang, type OutLine, type RunOptions } from '../codigo/run';
import type { KataDef, Value } from './types';
import { checkJs, clip, sameValue, showCall, showValue, type Checked } from './values';

export type Batch = 'examples' | 'submit' | 'big';
export const BATCHES: readonly Batch[] = ['examples', 'submit', 'big'];

export interface CaseReport {
  group: 'example' | 'hidden' | 'big';
  ok: boolean;
  /** La llamada, escrita en el lenguaje: `strongestSignal([3, 1, 4])`. En la prueba grande, su etiqueta. */
  call: string;
  expected: string;
  /** Lo que devolvió, si devolvió algo que se puede mostrar. */
  got?: string;
  /** El error que lanzó, o por qué lo devuelto no sirve. */
  error?: string;
}

export interface JudgeOutcome {
  /** Lo que imprimió la función (console.log o print). */
  output: OutLine[];
  /** Un error antes de las pruebas: de sintaxis, o el código lanzó algo al cargarse. */
  error: string | null;
  /** El código no define la función con el nombre que se pide. */
  missing: boolean;
  cases: CaseReport[];
}

/** Los argumentos de una tanda, con su grupo. */
function casesOf(kata: KataDef, batch: Batch): { group: CaseReport['group']; args: Value[] }[] {
  if (batch === 'big') return kata.big ? [{ group: 'big', args: kata.big.make() }] : [];
  const examples = kata.examples.map((args) => ({ group: 'example' as const, args }));
  return batch === 'examples' ? examples : [...examples, ...kata.hidden.map((args) => ({ group: 'hidden' as const, args }))];
}

/** Lo que espera una prueba: lo que devuelve la referencia con una copia de los argumentos (puede modificarlos). */
export function expectedFor(kata: KataDef, args: readonly Value[]): Value {
  return kata.reference(...(structuredClone(args) as never[]));
}

export async function judge(kata: KataDef, lang: Lang, code: string, batch: Batch, options: RunOptions = {}): Promise<JudgeOutcome> {
  const { output, write } = outputCollector();
  const cases = casesOf(kata, batch);
  const name = lang === 'python' ? kata.pyFn : kata.fn;
  let results: Checked[] | { error: string } | 'missing';
  try {
    results =
      lang === 'python'
        ? await judgePython(name, code, cases.map((c) => c.args), write, options)
        : judgeJs(name, lang === 'typescript' ? await strip(code, options) : code, cases.map((c) => c.args), write);
  } catch (e) {
    results = { error: e instanceof Error ? e.message : show(e) };
  }
  if (results === 'missing') return { output, error: null, missing: true, cases: [] };
  if (!Array.isArray(results)) return { output, error: results.error, missing: false, cases: [] };
  const checked = results;
  const reports = cases.map((c, i): CaseReport => {
    const expected = expectedFor(kata, c.args);
    const call = c.group === 'big' ? kata.big!.label : showCall(name, c.args, lang);
    const got = checked[i];
    const shownExpected = clip(showValue(expected, lang));
    if (!got.ok) return { group: c.group, ok: false, call, expected: shownExpected, error: got.why };
    return { group: c.group, ok: sameValue(expected, got.value), call, expected: shownExpected, got: clip(showValue(got.value, lang)) };
  });
  return { output, error: null, missing: false, cases: reports };
}

// ── JavaScript y TypeScript ──────────────────────────────────────────────────

/** Un error lanzado por la función en una prueba, con su línea. */
const thrownBy = (e: unknown): Checked => ({ ok: false, why: `lanzó un error. ${describeJsError(e)}` });

function judgeJs(name: string, code: string, cases: Value[][], write: (kind: OutLine['kind'], text: string) => void): Checked[] | { error: string } | 'missing' {
  let load: (console: unknown) => unknown;
  try {
    // El código es del jugador y corre en su navegador, en un worker que no ve la página ni el progreso. Las
    // declaraciones quedan locales a esta función: se devuelve la que se pide, si existe.
    load = new Function('console', `"use strict";\n${code}\n;return typeof ${name} === "function" ? ${name} : undefined;`) as typeof load;
  } catch (e) {
    return { error: `Error de sintaxis: ${e instanceof Error ? e.message : show(e)}` };
  }
  let fn: unknown;
  try {
    fn = load(fakeConsole(write));
  } catch (e) {
    // Lo que lanza el código al cargarse (algo de arriba de todo, fuera de la función). `typeof` no lanza nunca, así
    // que una función que no existe no llega aquí: se ve como 'missing'.
    return { error: describeJsError(e) };
  }
  if (typeof fn !== 'function') return 'missing';
  return cases.map((args) => {
    try {
      // Una copia: si la función modifica su entrada, la siguiente prueba no lo nota.
      return checkJs((fn as (...a: unknown[]) => unknown)(...structuredClone(args)));
    } catch (e) {
      return thrownBy(e);
    }
  });
}

// ── Python ───────────────────────────────────────────────────────────────────

/**
 * Corre el código como `solucion.py` y llama a la función con cada caso. Lo devuelto pasa por JSON (las tuplas se
 * vuelven listas; un conjunto o un diccionario no pasan y se dice por qué). Contesta un JSON.
 */
export const PYTHON_JUDGE = `
import json as _json
import traceback as _traceback


def _explain(error):
    if isinstance(error, SyntaxError) and error.lineno:
        # Sin el «File "solucion.py", line 2» y la flecha: la línea ya va adelante.
        return f"Línea {error.lineno}: {type(error).__name__}: {error.msg}"
    frames = [f for f in _traceback.extract_tb(error.__traceback__) if f.filename == "solucion.py"]
    where = f"Línea {frames[-1].lineno}: " if frames else ""
    return where + "".join(_traceback.format_exception_only(type(error), error)).strip()


def __judge(source, name, cases):
    namespace = {"__name__": "__main__"}
    try:
        exec(compile(source, "solucion.py", "exec"), namespace)
    except BaseException as error:
        return _json.dumps({"error": _explain(error)})
    fn = namespace.get(name)
    if not callable(fn):
        return _json.dumps({"missing": True})
    results = []
    for args in _json.loads(cases):
        try:
            got = fn(*args)
        except BaseException as error:
            results.append({"error": "lanzó un error. " + _explain(error)})
            continue
        try:
            results.append({"got": _json.loads(_json.dumps(got, allow_nan=False))})
        except (TypeError, ValueError):
            results.append({"bad": type(got).__name__})
    return _json.dumps({"results": results})
`;

type PyReply = { error: string } | { missing: true } | { results: ({ got: Value } | { error: string } | { bad: string })[] };

async function judgePython(name: string, code: string, cases: Value[][], write: (kind: OutLine['kind'], text: string) => void, options: RunOptions): Promise<Checked[] | { error: string } | 'missing'> {
  if (!options.loadPython) throw new Error('Python no está disponible aquí');
  const py = await options.loadPython();
  py.setStdout({ batched: (text) => write('out', text) });
  py.setStderr({ batched: (text) => write('err', text) });
  // Se vuelve a definir en cada corrida: un programa anterior pudo haber pisado un nombre.
  py.runPython(PYTHON_JUDGE);
  const run = py.globals.get('__judge') as ((source: string, name: string, cases: string) => string) & { destroy?: () => void };
  let reply: PyReply;
  try {
    reply = JSON.parse(run(code, name, JSON.stringify(cases))) as PyReply;
  } finally {
    run.destroy?.();
  }
  if ('error' in reply) return { error: reply.error };
  if ('missing' in reply) return 'missing';
  return reply.results.map((r): Checked => {
    if ('got' in r) return { ok: true, value: r.got };
    if ('error' in r) return { ok: false, why: r.error };
    return { ok: false, why: `un valor de tipo ${r.bad}: devuelve una lista, un número, un texto o un booleano` };
  });
}
