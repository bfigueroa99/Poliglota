// El corredor de los talleres: corre el programa del jugador y junta lo que las pruebas necesitan (lo que imprimió, el
// error, los valores de los nombres que el paso pide y lo que devuelven sus funciones). Lo usan el worker de los
// programas (puzzles/codigo/games.ts) y las pruebas directamente: aquí no hay DOM ni workers. Las pruebas del paso no
// corren aquí: son funciones del contenido y se evalúan en la página con lo que esto devuelve (grade.ts).

import { show } from '../puzzles/codigo/errors';
import { describeJsError, fakeConsole, outputCollector, strip, type OutLine, type RunOptions } from '../puzzles/codigo/run';
import type { CallResult, Inspect, Seen, StepRun, WorkshopLang, WValue } from './types';

/** Hasta dónde se mira dentro de una lista o un objeto: más hondo, no es un dato de un taller. */
const MAX_DEPTH = 20;

export async function runStep(lang: WorkshopLang, code: string, inspect: Inspect = {}, options: RunOptions = {}): Promise<StepRun> {
  const { output, write } = outputCollector();
  try {
    if (lang === 'python') return await runPython(code, inspect, write, output, options);
    if (lang === 'typescript') return await runTypeScript(code, inspect, write, output, options);
    return runJavaScript(code, inspect, write, output);
  } catch (e) {
    return { output, error: e instanceof Error ? e.message : show(e), vars: {}, calls: [] };
  }
}

/** Cuántos errores de tipos se muestran de una vez: el primero suele traer a los demás. */
const MAX_TYPE_ERRORS = 3;

/** Revisa los tipos y, si calzan, corre el programa sin ellos. Con un error de tipos no corre, como `tsc --noEmitOnError`. */
async function runTypeScript(code: string, inspect: Inspect, write: (kind: OutLine['kind'], text: string) => void, output: OutLine[], options: RunOptions): Promise<StepRun> {
  if (!options.checkTypes) throw new Error('El revisor de tipos no está disponible aquí');
  const { errors, snippets } = await options.checkTypes(code, inspect.types);
  if (errors.length > 0) return { output, error: errors.slice(0, MAX_TYPE_ERRORS).join('\n'), vars: {}, calls: [], types: snippets };
  return { ...runJavaScript(await strip(code, options), inspect, write, output), types: snippets };
}

/** El nombre de lo que no es un valor de JSON, para decirlo en una prueba: «undefined», «NaN», «un Map»… */
function otherType(v: unknown): string {
  if (v === undefined) return 'undefined';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'bigint') return 'BigInt';
  if (typeof v === 'symbol') return 'Symbol';
  const name = (v as object).constructor?.name;
  return name ? name : 'objeto';
}

/** Un valor de JavaScript como lo ven las pruebas. */
export function seenJs(v: unknown): Seen {
  if (typeof v === 'function') return { kind: 'function', params: v.length };
  const value = toValue(v, 0);
  return value === undefined ? { kind: 'other', type: otherType(v) } : { kind: 'value', value };
}

/** Un valor de JSON, o undefined si no lo es (con todo lo que tiene adentro). */
function toValue(v: unknown, depth: number): WValue | undefined {
  if (depth > MAX_DEPTH) return undefined;
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : undefined;
  if (Array.isArray(v)) {
    const out: WValue[] = [];
    for (let i = 0; i < v.length; i++) {
      const x = toValue(v[i], depth + 1);
      if (x === undefined) return undefined;
      out.push(x);
    }
    return out;
  }
  if (typeof v === 'object') {
    const proto = Object.getPrototypeOf(v);
    // Solo objetos literales: una instancia de una clase, un Map o una fecha no son datos de JSON.
    if (proto !== Object.prototype && proto !== null) return undefined;
    const out: { [key: string]: WValue } = {};
    for (const [key, x] of Object.entries(v)) {
      const y = toValue(x, depth + 1);
      if (y === undefined) return undefined;
      out[key] = y;
    }
    return out;
  }
  return undefined;
}

/** Un identificador de JavaScript simple: los nombres que pide un paso los escribe el contenido, no el jugador. */
const IDENT = /^[A-Za-z_$][\w$]*$/;

function runJavaScript(code: string, inspect: Inspect, write: (kind: OutLine['kind'], text: string) => void, output: OutLine[]): StepRun {
  const names = [...new Set([...(inspect.vars ?? []), ...(inspect.calls ?? []).map((c) => c.fn)])];
  for (const n of names) if (!IDENT.test(n)) throw new Error(`«${n}» no es un nombre de JavaScript`);
  // Lo que imprime una llamada de prueba va aparte: la consola muestra solo lo que hizo el programa.
  let sink: string[] | null = null;
  const console = fakeConsole((kind, text) => (sink ? sink.push(text) : write(kind, text)));
  // Cada nombre se lee con una función, después de correr el programa: si no está declarado, leerlo lanza un
  // ReferenceError (en modo estricto) y así se distingue «no existe» de «vale undefined».
  const getters = names.map((n) => `${JSON.stringify(n)}: () => ${n}`).join(', ');
  let load: (console: unknown) => Record<string, () => unknown>;
  try {
    // El programa es del jugador y corre en su navegador, en un worker que no ve la página ni el progreso. Sus
    // declaraciones quedan locales a esta función.
    load = new Function('console', `"use strict";\n${code}\n;return {${getters}};`) as typeof load;
  } catch (e) {
    return { output, error: `Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`, vars: {}, calls: [] };
  }
  let read: Record<string, () => unknown> | null = null;
  let error: string | null = null;
  try {
    read = load(console);
  } catch (e) {
    error = describeJsError(e);
  }
  const get = (n: string): { found: true; value: unknown } | { found: false } => {
    if (!read) return { found: false };
    try {
      return { found: true, value: read[n]() };
    } catch {
      return { found: false };
    }
  };
  const vars: Record<string, Seen> = {};
  for (const n of inspect.vars ?? []) {
    const got = get(n);
    vars[n] = got.found ? seenJs(got.value) : { kind: 'missing' };
  }
  const calls = (inspect.calls ?? []).map((c): CallResult => {
    const got = get(c.fn);
    if (!got.found || typeof got.value !== 'function') return { ok: false, error: `no hay una función \`${c.fn}\`` };
    const printed: string[] = [];
    sink = printed;
    try {
      return { ok: true, value: seenJs((got.value as (...a: unknown[]) => unknown)(...structuredClone(c.args))), printed };
    } catch (e) {
      return { ok: false, error: `lanzó un error. ${describeJsError(e)}` };
    } finally {
      sink = null;
    }
  });
  return { output, error, vars, calls };
}

/**
 * Corre el código como `taller.py` y después mira los nombres y hace las llamadas que pide el paso. Lo que imprime el
 * programa va a la consola; lo que imprime una llamada, aparte. Contesta un JSON con la forma de `StepRun` (sin la
 * salida, que llega por la salida estándar).
 */
export const PYTHON_WORKSHOP = `
import contextlib as _contextlib
import inspect as _inspect
import io as _io
import json as _json
import math as _math
import traceback as _traceback


def _explain(error):
    if isinstance(error, SyntaxError) and error.lineno:
        return f"Línea {error.lineno}: {type(error).__name__}: {error.msg}"
    frames = [f for f in _traceback.extract_tb(error.__traceback__) if f.filename == "taller.py"]
    where = f"Línea {frames[-1].lineno}: " if frames else ""
    return where + "".join(_traceback.format_exception_only(type(error), error)).strip()


class _NotJson(Exception):
    pass


def _value(v, depth):
    if depth > ${MAX_DEPTH}:
        raise _NotJson()
    if v is None or isinstance(v, (bool, str)):
        return v
    if isinstance(v, (int, float)):
        if isinstance(v, float) and not _math.isfinite(v):
            raise _NotJson()
        return v
    if isinstance(v, (list, tuple)):
        return [_value(x, depth + 1) for x in v]
    if isinstance(v, dict):
        if not all(isinstance(k, str) for k in v):
            raise _NotJson()
        return {k: _value(x, depth + 1) for k, x in v.items()}
    raise _NotJson()


def _params(fn):
    try:
        return len(_inspect.signature(fn).parameters)
    except (TypeError, ValueError):
        return 0


def _seen(v):
    if callable(v) and not isinstance(v, type):
        return {"kind": "function", "params": _params(v)}
    try:
        return {"kind": "value", "value": _value(v, 0)}
    except _NotJson:
        return {"kind": "other", "type": type(v).__name__ if not isinstance(v, float) else repr(v)}


def __taller(source, spec):
    spec = _json.loads(spec)
    namespace = {"__name__": "__main__"}
    error = None
    try:
        exec(compile(source, "taller.py", "exec"), namespace)
    except SystemExit:
        pass
    except BaseException as e:
        error = _explain(e)
    seen = {}
    for name in spec.get("vars", []):
        seen[name] = _seen(namespace[name]) if name in namespace else {"kind": "missing"}
    calls = []
    for call in spec.get("calls", []):
        fn = namespace.get(call["fn"])
        if not callable(fn):
            calls.append({"ok": False, "error": f"no hay una función \`{call['fn']}\`"})
            continue
        printed = _io.StringIO()
        try:
            with _contextlib.redirect_stdout(printed):
                got = fn(*call["args"])
            calls.append({"ok": True, "value": _seen(got), "printed": printed.getvalue().splitlines()})
        except BaseException as e:
            calls.append({"ok": False, "error": "lanzó un error. " + _explain(e)})
    return _json.dumps({"error": error, "vars": seen, "calls": calls})
`;

type PyReply = Omit<StepRun, 'output'>;

async function runPython(code: string, inspect: Inspect, write: (kind: OutLine['kind'], text: string) => void, output: OutLine[], options: RunOptions): Promise<StepRun> {
  if (!options.loadPython) throw new Error('Python no está disponible aquí');
  const py = await options.loadPython();
  py.setStdout({ batched: (text) => write('out', text) });
  py.setStderr({ batched: (text) => write('err', text) });
  // Sin entrada: un `input()` termina con un EOFError que se explica, en vez de esperar para siempre.
  py.setStdin({ read: () => 0 });
  // Se vuelve a definir en cada corrida: un programa anterior pudo haber pisado un nombre.
  py.runPython(PYTHON_WORKSHOP);
  const run = py.globals.get('__taller') as ((source: string, spec: string) => string) & { destroy?: () => void };
  let reply: PyReply;
  try {
    reply = JSON.parse(run(code, JSON.stringify(inspect))) as PyReply;
  } finally {
    run.destroy?.();
  }
  return { output, ...reply };
}
