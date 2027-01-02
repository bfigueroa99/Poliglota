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
//      con la escena declarada como `any`: «opciones que compilan y corren» (docs/CONTENIDO.md);
//   7. la meta (`TrapFixture.goal`, escrita a partir del enunciado): la correcta hace esas llamadas a la escena y
//      ninguna equivocada las hace todas. Sin esto, marcar como correcta otra opción que corre pasaría.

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

/** Lo que la prueba sabe de una trampa y la semilla no dice en una forma que se pueda correr. */
export interface TrapFixture {
  /** Lo que pide el enunciado, como llamadas a la escena: `escotilla.abrir(49)`. */
  goal: string[];
  /** Código que va antes del programa, en su lenguaje: lo que el código toma de afuera y el enunciado da. */
  prelude?: string;
}

/** Los textos entre comillas, para que un nombre escrito adentro no cuente. */
const STRINGS = /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g;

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

/** El literal más corto con que empieza `text`, seguido de « → », «: », «, » o el fin: `[7, 19, 42] → …` da la lista entera. */
function leadingLiteral(text: string, lang: Lang): { literal: string; rest: string } | null {
  for (const m of text.matchAll(/ → |: |, |$/g)) {
    const literal = text.slice(0, m.index);
    if (isLiteral(literal, lang)) return { literal, rest: text.slice(m.index + m[0].length) };
  }
  return null;
}

/**
 * Lee el principio de una salida: «espera = 0 → …», «clave(7) → 49: …», «imprime 49, pero clave(7) → undefined».
 * Solo cuenta si lo que sigue al `=` o a la flecha es un literal; «0 es falsy → else → …» no dice un valor. Lo que
 * no está al principio («baja a 350 °C») no se lee: la frase del porqué se revisa a mano.
 */
export function readClaims(output: string, lang: Lang): Claim[] {
  const printed = /^imprime (.*)$/.exec(output);
  if (printed) {
    const lead = leadingLiteral(printed[1], lang);
    if (!lead) return [];
    const rest = /^pero (.*)$/.exec(lead.rest);
    return [{ kind: 'print', literal: lead.literal }, ...(rest ? readClaims(rest[1], lang) : [])];
  }
  const m = /^(.+?) (?:=|→) (.*)$/.exec(output);
  const lead = m && leadingLiteral(m[2], lang);
  return m && lead ? [{ kind: 'value', expr: m[1], literal: lead.literal }] : [];
}

/** Un número, un texto entre comillas, una constante o una lista de eso. Lo demás no es un valor que se pueda comparar. */
export function isLiteral(text: string, lang: Lang): boolean {
  const words = lang === 'python' ? /\b(None|True|False)\b/g : /\b(undefined|null|NaN|true|false|Infinity)\b/g;
  const bare = text.replace(STRINGS, '0').replace(words, '0').trim();
  const balanced = bare.split('[').length === bare.split(']').length;
  return balanced && /\d/.test(bare) && /^[-+\d.\s,[\]]+$/.test(bare);
}

/** Las llamadas que nombra la frase, con argumentos: `fijar(100)`, `abrir('espacio')`, `clave(7)`. */
export function namedCalls(output: string): { method: string; args: string }[] {
  return [...output.matchAll(/(?<![\w.])([A-Za-z_]\w*)\(([^()]*)\)/g)].map((m) => ({ method: m[1], args: m[2] }));
}

/** Si `name` aparece en el código como nombre (fuera de los textos). */
const mentions = (code: string, name: string) => new RegExp(`(?<![\\w])${name}\\b`).test(code.replace(STRINGS, "''"));

const lastPart = (name: string) => name.slice(name.lastIndexOf('.') + 1);

/**
 * Dónde van las sondas: antes de la primera instrucción de nivel cero que toca la escena. Ahí ya corrió lo que arma el
 * valor (el hueco y lo que le sigue, como un `reverse()`), y todavía no lo que se cae (`teletransportar(ruta[0])`).
 */
export function probeLine(lines: readonly string[], scene: readonly string[]): number {
  // Un nombre dentro de un texto (`permisos.set('esclusa', …)`) no toca la escena.
  const touches = (l: string) => {
    const bare = l.replace(STRINGS, "''");
    return scene.some((n) => new RegExp(`(?<![\\w.])${n}\\b`).test(bare));
  };
  let i = lines.findIndex(touches);
  if (i < 0) return lines.length;
  while (i > 0 && (/^\s/.test(lines[i]) || /^(}|else\b|elif\b|except\b|finally\b)/.test(lines[i]))) i--;
  return i;
}

function withProbes(code: string, lang: Lang, scene: readonly string[], exprs: readonly string[]): string {
  if (exprs.length === 0) return code;
  const lines = code.split('\n');
  const at = probeLine(lines, scene);
  // La sonda vuelve a evaluar la expresión, y eso puede imprimir (`clave(7)` con un console.log adentro): lo que sale
  // entre las dos marcas no es del programa, y runOnce lo descarta.
  const probes = exprs.map((e) =>
    lang === 'python'
      ? `print(${JSON.stringify(PROBE_START)}); __probe(${JSON.stringify(e)}, lambda: (${e})); print(${JSON.stringify(PROBE_END)})`
      : `console.log(${JSON.stringify(PROBE_START)}); __probe(${JSON.stringify(e)}, () => (${e})); console.log(${JSON.stringify(PROBE_END)});`,
  );
  return [...lines.slice(0, at), ...probes, ...lines.slice(at)].join('\n');
}

const PROBE_START = '\u0001sonda';
const PROBE_END = '\u0001fin de la sonda';

/** Lo que imprimió el programa, sin lo que imprimieron las sondas. */
function ownOutput(lines: readonly string[]): string[] {
  const own: string[] = [];
  let inProbe = false;
  for (const line of lines) {
    if (line === PROBE_START) inProbe = true;
    else if (line === PROBE_END) inProbe = false;
    else if (!inProbe) own.push(line);
  }
  return own;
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
  return { calls, probes, printed: ownOutput(out.output.filter((l) => l.kind === 'out').map((l) => l.text)), error: out.error };
}

/** El nombre que falta, según el error: «reactor is not defined» (JavaScript) o «name 'reactor' is not defined». */
function missingName(error: string | null): string | null {
  const m = /ReferenceError: (\w+) is not defined/.exec(error ?? '') ?? /NameError: name '(\w+)' is not defined/.exec(error ?? '');
  return m ? m[1] : null;
}

/**
 * Los nombres de la escena: los que le faltan a la opción correcta para correr, y solo si están en el código fijo
 * (`fixed`, sin la opción). Así un tipeo de la opción (`Numbr`) no pasa por parte de la escena: queda como error.
 */
export async function discoverScene(lang: Lang, code: string, fixed: string): Promise<string[]> {
  const scene: string[] = [];
  for (let i = 0; i <= MAX_SCENE_NAMES; i++) {
    const name = missingName((await runOnce(lang, code, scene)).error);
    if (!name || scene.includes(name) || !mentions(fixed, name)) break;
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

const sameEnd = (a: TrapRun, b: TrapRun) =>
  JSON.stringify(a.calls) === JSON.stringify(b.calls) &&
  (a.error === null) === (b.error === null) &&
  errorName(a.error ?? '') === errorName(b.error ?? '');

/** Un texto entre comillas, sin ellas: así se compara con lo que imprimió `print('hola')`. */
const unquoted = (literal: string) => /^(['"])(.*)\1$/.exec(literal)?.[2] ?? literal;

/** Si la corrida hizo la llamada `name(args)`; `name` puede ser el método solo (`fijar`) o con su objeto (`reactor.fijar`). */
async function made(run: TrapRun, name: string, args: string, lang: Lang): Promise<boolean> {
  const want = await canonical(`[${args}]`, lang);
  for (const c of run.calls)
    if ((c.name === name || lastPart(c.name) === name) && (await canonical(`[${c.args.join(', ')}]`, lang)) === want) return true;
  return false;
}

const splitCall = (call: string) => /^([\w.]+)\((.*)\)$/.exec(call);

/** Corre cada opción de la trampa y devuelve lo que no cuadra, en frases. Vacío: la trampa dice la verdad. */
export async function checkTrap(trap: TrapExercise, lang: Lang, fixture?: TrapFixture): Promise<string[]> {
  const problems: string[] = [];
  const prelude = fixture?.prelude ? `${fixture.prelude}\n` : '';
  const source = (i: number) => prelude + trap.code.replace('___', trap.options[i]);
  const scene = await discoverScene(lang, source(trap.answer), prelude + trap.code.replace('___', ''));
  const claims = trap.outputs.map((o) => readClaims(o, lang));
  const runs: TrapRun[] = [];
  for (let i = 0; i < trap.options.length; i++) {
    const exprs = claims[i].flatMap((c) => (c.kind === 'value' ? [c.expr] : []));
    runs.push(await runOnce(lang, withProbes(source(i), lang, scene, exprs), scene));
  }
  const methods = new Set(runs.flatMap((r) => r.calls.map((c) => lastPart(c.name))));
  const right = runs[trap.answer];
  if (right.error !== null) problems.push(`la opción correcta (${trap.options[trap.answer]}) no corre: ${right.error}`);
  if (!fixture?.goal.length) problems.push('la trampa no tiene meta: falta su `goal` en FIXTURES (traps.test.ts)');
  for (const goal of fixture?.goal ?? []) {
    const call = splitCall(goal);
    if (!call) {
      problems.push(`la meta ${goal} no es una llamada`);
      continue;
    }
    if (!(await made(right, call[1], call[2], lang)))
      problems.push(`la opción correcta (${trap.options[trap.answer]}) no cumple la meta ${goal}: hizo ${JSON.stringify(right.calls)}`);
  }
  for (let i = 0; i < trap.options.length; i++) {
    if (i === trap.answer || !fixture?.goal.length) continue;
    let all = true;
    for (const goal of fixture.goal) {
      const call = splitCall(goal);
      if (!call || !(await made(runs[i], call[1], call[2], lang))) all = false;
    }
    if (all) problems.push(`la opción ${i} (${trap.options[i]}) también cumple la meta: no es una equivocada`);
  }
  for (let i = 0; i < trap.options.length; i++) {
    const run = runs[i];
    const label = `opción ${i} (${trap.options[i]})`;
    if (i !== trap.answer && sameEnd(run, right)) problems.push(`${label} termina igual que la correcta: ${JSON.stringify(run.calls)}`);
    for (const claim of claims[i]) {
      const want = await canonical(claim.literal, lang);
      if (claim.kind === 'print') {
        const ok = [claim.literal, unquoted(claim.literal), want].some((w) => w !== null && run.printed.includes(w));
        if (!ok) problems.push(`${label}: la salida dice que imprime ${claim.literal}, y imprimió ${JSON.stringify(run.printed)}`);
        continue;
      }
      const got = run.probes.get(claim.expr);
      if (!got || got.error !== undefined || got.value !== want)
        problems.push(`${label}: la salida dice ${claim.expr} = ${claim.literal}, y dio ${got?.error ?? got?.value ?? 'nada'}`);
    }
    for (const named of namedCalls(trap.outputs[i])) {
      const call = `${named.method}(${named.args})`;
      if (!methods.has(named.method)) {
        // Una función del código (`clave(7)`, `enfriar(950)`) o un método sin argumentos (`keys()`) se lee aparte; un
        // nombre que no está en ningún lado es un tipeo de la frase (`fija(100)` por `fijar(100)`).
        if (isLiteral(`[${named.args}]`, lang) && !mentions(source(i), named.method))
          problems.push(`${label}: la salida nombra ${call}, y ni la escena recibió ${named.method} ni el código lo tiene`);
        continue;
      }
      if (!isLiteral(`[${named.args}]`, lang)) continue;
      // Un literal que el lenguaje no lee es un error de la frase, no algo que se salta en silencio.
      if ((await canonical(`[${named.args}]`, lang)) === null) problems.push(`${label}: la salida nombra ${call}, y eso no se lee como valores`);
      else if (!(await made(run, named.method, named.args, lang))) {
        const got = run.calls.filter((c) => lastPart(c.name) === named.method).map((c) => `${c.name}(${c.args.join(', ')})`);
        problems.push(`${label}: la salida nombra ${call}, y llegó ${got.join(', ') || 'nada'}`);
      }
    }
    const said = errorName(trap.outputs[i]);
    const threw = run.error === null ? null : (errorName(run.error) ?? run.error);
    if (said && threw !== said)
      problems.push(`${label}: la salida nombra ${said}, y la corrida terminó ${run.error === null ? 'sin error' : `con ${run.error}`}`);
    if (!said && run.error !== null) problems.push(`${label}: la corrida terminó con ${run.error}, y la salida no lo dice`);
    if (lang === 'typescript') {
      const declared = `${scene.map((n) => `declare const ${n}: any;`).join(' ')}\n${source(i)}`;
      const { errors } = await nodeRunOptions.checkTypes!(declared);
      if (errors.length > 0) problems.push(`${label} no compila: ${errors.join('; ')}`);
    }
  }
  return problems;
}
