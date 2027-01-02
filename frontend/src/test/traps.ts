// El corredor de trampas de las pruebas (#537): pone cada opción en el hueco, la corre con el mismo corredor de los
// programas del jugador (puzzles/codigo/run.ts: `new Function` en modo estricto para JavaScript, Sucrase para
// TypeScript y el Pyodide de node_modules para Python, sin red) y mira lo que le llegó a la escena. Los objetos de la
// escena (`reactor`, `puente.extenderEn`, `teletransportar`) no existen: se descubren corriendo la opción correcta (el
// nombre que falta) y después son grabadoras que anotan con qué se las llamó y devuelven `undefined` (o `None`).
//
// Lo que se exige sin leer la frase de `outputs` (issue #537), más lo que la frase dice en una forma que se puede leer:
//   1. la opción correcta corre sin error;
//   2. cada opción equivocada termina distinto de la correcta: otras llamadas a la escena, u otro error;
//   3. si la salida empieza con un valor (`espera = 0`, `clave(7) → 49`, `ruta = None`), ese valor es el que hay, y
//      si dice «imprime 350», eso es lo que imprimió;
//   4. cada llamada a la escena que la salida nombra (`fijar(100)`, `abrir('espacio')`) es una que llegó, con esos
//      argumentos;
//   5. la salida nombra un error (`TypeError`) si y solo si la corrida terminó en uno, y es ese;
//   6. en TypeScript, cada opción pasa el revisor de tipos de los talleres (el compilador de verdad, en modo estricto),
//      con la escena declarada como `any`: «opciones que compilan y corren» (docs/CONTENIDO.md).

import { inspect } from 'node:util';
import { runCode, type Lang, type Program } from '../puzzles/codigo/run';
import type { TrapExercise } from '../core/types';
import { loadPython, nodeRunOptions } from './python';

export interface Call {
  /** El objeto y el método, con puntos: `puente.extenderEn`, o la función suelta: `teletransportar`. */
  name: string;
  /** Cada argumento, escrito como lo escribe su lenguaje (`inspect` de Node, `repr` de Python). */
  args: string[];
}

export interface TrapRun {
  calls: Call[];
  /** Lo que imprimió el programa, por línea. */
  printed: string[];
  /** El valor de cada expresión que la salida nombra, en el punto en que la escena empieza a recibir. */
  probes: Map<string, { value?: string; error?: string }>;
  error: string | null;
}

/** Más de esto es un nombre que se descubre una y otra vez: la opción correcta no corre. */
const MAX_SCENE_NAMES = 8;

const show = (v: unknown) => inspect(v, { depth: 4, breakLength: Infinity });

/** Una grabadora de JavaScript: cualquier propiedad es otra grabadora, y llamarla anota la llamada. */
function jsRecorder(name: string, calls: Call[]): unknown {
  return new Proxy(function () {}, {
    get: (_t, prop) => (typeof prop === 'string' ? jsRecorder(`${name}.${prop}`, calls) : undefined),
    apply: (_t, _this, args: unknown[]) => {
      calls.push({ name, args: args.map(show) });
      return undefined;
    },
  });
}

const PY_SCENE = `
import json as _json


class _Scene:
    def __init__(self, name):
        self._name = name

    def __getattr__(self, attr):
        if attr.startswith("__"):
            raise AttributeError(attr)
        return _Scene(self._name + "." + attr)

    def __call__(self, *args, **kwargs):
        _send(_json.dumps({"call": self._name, "args": [repr(a) for a in args]}))


def __probe(expr, get):
    try:
        _send(_json.dumps({"probe": expr, "value": repr(get())}))
    except BaseException as error:
        _send(_json.dumps({"probe": expr, "error": type(error).__name__}))
`;

/** Lo que falta para que el código corra fuera de la app, y que el enunciado da: una variable de entorno. */
export interface TrapFixture {
  /** Código que va antes del programa, en su lenguaje. */
  prelude: string;
  /** De dónde sale: la frase del enunciado que lo dice. */
  why: string;
}

const SCENE_NAME = /^[A-Za-z_]\w*$/;

/** La expresión que la salida dice que vale algo, y ese algo, si la frase empieza así. */
export interface ValueClaim {
  kind: 'value';
  expr: string;
  literal: string;
}
export interface PrintClaim {
  kind: 'print';
  literal: string;
}
export type Claim = ValueClaim | PrintClaim;

/**
 * Lee el principio de una salida: «espera = 0 → …», «clave(7) → 49: …», «imprime 49, pero clave(7) → undefined».
 * Solo cuenta si lo que sigue al `=` o a la flecha es un literal; «0 es falsy → else → …» no dice un valor.
 */
export function readClaims(output: string, lang: Lang): Claim[] {
  const printed = /^imprime (.+?)(?:, pero (.*))?$/.exec(output);
  if (printed) {
    const rest = printed[2] ? readClaims(printed[2], lang) : [];
    return isLiteral(printed[1], lang) ? [{ kind: 'print', literal: printed[1] }, ...rest] : rest;
  }
  const m = /^(.+?) (?:=|→) (.+?)(?: → |: |$)/.exec(output);
  if (!m || !isLiteral(m[2], lang)) return [];
  return [{ kind: 'value', expr: m[1], literal: m[2] }];
}

/** Un número, un texto entre comillas, una constante o una lista de eso. Lo demás no es un valor que se pueda comparar. */
export function isLiteral(text: string, lang: Lang): boolean {
  const words = lang === 'python' ? /\b(None|True|False)\b/g : /\b(undefined|null|NaN|true|false|Infinity)\b/g;
  const bare = text
    .replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, '0')
    .replace(words, '0')
    .trim();
  return /\d/.test(bare) && /^[-+\d.\s,[\]]+$/.test(bare);
}

/** Las llamadas que nombra la frase: `fijar(100)`, `abrir('espacio')`. Solo las de un método que la escena tiene. */
export function namedCalls(output: string, methods: ReadonlySet<string>): { method: string; args: string }[] {
  return [...output.matchAll(/(?<![\w.])([A-Za-z_]\w*)\(([^()]*)\)/g)].filter((m) => methods.has(m[1])).map((m) => ({ method: m[1], args: m[2] }));
}

const lastPart = (name: string) => name.slice(name.lastIndexOf('.') + 1);

/**
 * Dónde van las sondas: antes de la primera instrucción de nivel cero que toca la escena. Ahí ya corrió lo que arma el
 * valor (el hueco y lo que le sigue, como un `reverse()`), y todavía no lo que se cae (`teletransportar(ruta[0])`).
 */
export function probeLine(lines: readonly string[], scene: readonly string[]): number {
  // Un nombre dentro de un texto (`permisos.set('esclusa', …)`) no toca la escena.
  const touches = (l: string) => scene.some((n) => new RegExp(`(?<![\\w.])${n}\\b`).test(l.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''")));
  let i = lines.findIndex(touches);
  if (i < 0) return lines.length;
  while (i > 0 && (/^\s/.test(lines[i]) || /^(}|else\b|elif\b|except\b|finally\b)/.test(lines[i]))) i--;
  return i;
}

function withProbes(code: string, lang: Lang, scene: readonly string[], exprs: readonly string[]): string {
  if (exprs.length === 0) return code;
  const lines = code.split('\n');
  const at = probeLine(lines, scene);
  const probes = exprs.map((e) => (lang === 'python' ? `__probe(${JSON.stringify(e)}, lambda: (${e}))` : `__probe(${JSON.stringify(e)}, () => (${e}));`));
  return [...lines.slice(0, at), ...probes, ...lines.slice(at)].join('\n');
}

async function runOnce(lang: Lang, code: string, scene: readonly string[]): Promise<TrapRun> {
  const calls: Call[] = [];
  const probes: TrapRun['probes'] = new Map();
  const program: Program = {
    // Python manda cada llamada y cada sonda como una línea de JSON, por el mismo puente que usan los juegos.
    send(line) {
      const m = JSON.parse(line) as { call?: string; args?: string[]; probe?: string; value?: string; error?: string };
      if (m.call !== undefined) calls.push({ name: m.call, args: m.args ?? [] });
      else if (m.probe !== undefined) probes.set(m.probe, { value: m.value, error: m.error });
      return 'ok';
    },
    jsApi: () => {
      const api: Record<string, unknown> = Object.fromEntries(scene.map((n) => [n, jsRecorder(n, calls)]));
      api.__probe = (expr: string, get: () => unknown) => {
        try {
          probes.set(expr, { value: show(get()) });
        } catch (e) {
          probes.set(expr, { error: e instanceof Error ? e.name : show(e) });
        }
      };
      return api as Record<string, (...args: never[]) => unknown>;
    },
    python: {
      lib: `${PY_SCENE}\n${scene.map((n) => `${n} = _Scene(${JSON.stringify(n)})`).join('\n')}\n`,
      names: [...scene, '__probe'],
    },
  };
  const out = await runCode(program, lang, code, nodeRunOptions);
  return { calls, probes, printed: out.output.filter((l) => l.kind === 'out').map((l) => l.text), error: out.error };
}

/** El nombre que falta, según el error: «reactor is not defined» (JavaScript) o «name 'reactor' is not defined». */
function missingName(error: string | null): string | null {
  const m = /ReferenceError: (\w+) is not defined/.exec(error ?? '') ?? /NameError: name '(\w+)' is not defined/.exec(error ?? '');
  return m && SCENE_NAME.test(m[1]) ? m[1] : null;
}

/** Los nombres de la escena: los que le faltan a la opción correcta para correr. */
export async function discoverScene(lang: Lang, code: string): Promise<string[]> {
  const scene: string[] = [];
  for (let i = 0; i <= MAX_SCENE_NAMES; i++) {
    const name = missingName((await runOnce(lang, code, scene)).error);
    if (!name || scene.includes(name)) break;
    scene.push(name);
  }
  return scene;
}

/** Un valor escrito en la frase, escrito como lo escribiría el corredor: así se comparan. */
async function canonical(literal: string, lang: Lang): Promise<string | null> {
  try {
    if (lang !== 'python') return show(new Function(`"use strict"; return (${literal});`)());
    const py = await loadPython();
    py.globals.set('_trap_literal', literal);
    return String(py.runPython(`repr(__import__("ast").literal_eval(_trap_literal))`));
  } catch {
    return null;
  }
}

const errorName = (text: string) => /\b([A-Z]\w*(?:Error|Exception))\b/.exec(text)?.[1] ?? null;

const sameEnd = (a: TrapRun, b: TrapRun) => JSON.stringify(a.calls) === JSON.stringify(b.calls) && errorName(a.error ?? '') === errorName(b.error ?? '') && (a.error === null) === (b.error === null);

/** Corre cada opción de la trampa y devuelve lo que no cuadra, en frases. Vacío: la trampa dice la verdad. */
export async function checkTrap(trap: TrapExercise, lang: Lang, fixture?: TrapFixture): Promise<string[]> {
  const problems: string[] = [];
  const source = (i: number) => (fixture ? `${fixture.prelude}\n` : '') + trap.code.replace('___', trap.options[i]);
  const scene = await discoverScene(lang, source(trap.answer));
  const claims = trap.outputs.map((o) => readClaims(o, lang));
  const runs: TrapRun[] = [];
  for (let i = 0; i < trap.options.length; i++) {
    const exprs = claims[i].flatMap((c) => (c.kind === 'value' ? [c.expr] : []));
    runs.push(await runOnce(lang, withProbes(source(i), lang, scene, exprs), scene));
  }
  const methods = new Set(runs.flatMap((r) => r.calls.map((c) => lastPart(c.name))));
  const right = runs[trap.answer];
  if (right.error !== null) problems.push(`la opción correcta (${trap.options[trap.answer]}) no corre: ${right.error}`);
  for (let i = 0; i < trap.options.length; i++) {
    const run = runs[i];
    const label = `opción ${i} (${trap.options[i]})`;
    if (i !== trap.answer && sameEnd(run, right)) problems.push(`${label} termina igual que la correcta: ${JSON.stringify(run.calls)}`);
    for (const claim of claims[i]) {
      const want = await canonical(claim.literal, lang);
      if (claim.kind === 'print') {
        if (!run.printed.includes(claim.literal) && !run.printed.includes(want ?? '')) problems.push(`${label}: la salida dice que imprime ${claim.literal}, y imprimió ${JSON.stringify(run.printed)}`);
        continue;
      }
      const got = run.probes.get(claim.expr);
      if (!got || got.error !== undefined || got.value !== want) problems.push(`${label}: la salida dice ${claim.expr} = ${claim.literal}, y dio ${got?.error ?? got?.value ?? 'nada'}`);
    }
    for (const named of namedCalls(trap.outputs[i], methods)) {
      if (!isLiteral(`[${named.args}]`, lang)) continue;
      const want = await canonical(`[${named.args}]`, lang);
      const got = run.calls.filter((c) => lastPart(c.name) === named.method);
      const gotArgs = await Promise.all(got.map((c) => canonical(`[${c.args.join(', ')}]`, lang)));
      // Un literal que el lenguaje no lee es un error de la frase, no algo que se salta en silencio.
      if (want === null) problems.push(`${label}: la salida nombra ${named.method}(${named.args}), y eso no se lee como valores`);
      else if (!gotArgs.includes(want)) problems.push(`${label}: la salida nombra ${named.method}(${named.args}), y llegó ${got.map((c) => `${c.name}(${c.args.join(', ')})`).join(', ') || 'nada'}`);
    }
    const said = errorName(trap.outputs[i]);
    const threw = run.error === null ? null : (errorName(run.error) ?? run.error);
    if (said && threw !== said) problems.push(`${label}: la salida nombra ${said}, y la corrida terminó ${run.error === null ? 'sin error' : `con ${run.error}`}`);
    if (!said && run.error !== null) problems.push(`${label}: la corrida terminó con ${run.error}, y la salida no lo dice`);
    if (lang === 'typescript') {
      const declared = `${scene.map((n) => `declare const ${n}: any;`).join(' ')}\n${source(i)}`;
      const { errors } = await nodeRunOptions.checkTypes!(declared);
      if (errors.length > 0) problems.push(`${label} no compila: ${errors.join('; ')}`);
    }
  }
  return problems;
}
