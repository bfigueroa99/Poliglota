// Califica un paso con lo que hizo el programa (StepRun), y las ayudas con que el contenido escribe sus pruebas sin
// repetir cómo se lee una variable, una llamada o la salida.

import type { Cell, QueryResult } from '../puzzles/misterio/engine';
import type { CallResult, Seen, StepRun, ProgramLang, WorkshopStep, WValue } from './types';

export interface TestResult {
  text: string;
  hint: string;
  passed: boolean;
}

/** Corre las pruebas del paso. Una prueba que lanza (el contenido miró algo que no estaba) cuenta como no cumplida. */
export function gradeStep(step: WorkshopStep, run: StepRun, code: string): TestResult[] {
  return step.tests.map((t) => {
    let passed = false;
    try {
      passed = t.check(run, code) === true;
    } catch {
      passed = false;
    }
    return { text: t.text, hint: t.hint, passed };
  });
}

export const allPassed = (results: readonly TestResult[]) => results.length > 0 && results.every((r) => r.passed);

// ── Ayudas para escribir pruebas ─────────────────────────────────────────────

/** Lo que imprimió el programa (sin los errores), línea por línea, sin espacios al final. */
export function printed(run: StepRun): string[] {
  return run.output.filter((l) => l.kind === 'out').flatMap((l) => l.text.split('\n')).map((l) => l.trimEnd());
}

/** Si imprimió esta línea exacta (sin contar espacios al final). */
export const logged = (run: StepRun, line: string) => printed(run).includes(line);

/** Cuántas veces imprimió esta línea exacta. */
export const timesLogged = (run: StepRun, line: string) => printed(run).filter((l) => l === line).length;

/** El valor de un nombre, si existe y es un valor de JSON; si no, undefined. */
export function valueOf(run: StepRun, name: string): WValue | undefined {
  const seen = run.vars[name];
  return seen?.kind === 'value' ? seen.value : undefined;
}

/** Si el nombre existe (con cualquier valor, también una función). */
export const defined = (run: StepRun, name: string) => (run.vars[name]?.kind ?? 'missing') !== 'missing';

/** Si el nombre es una función; con `params`, además con esa cantidad de parámetros. */
export function isFunction(run: StepRun, name: string, params?: number): boolean {
  const seen: Seen | undefined = run.vars[name];
  return seen?.kind === 'function' && (params === undefined || seen.params === params);
}

/** Lo que devolvió la llamada número `i` del paso (`inspect.calls`), si devolvió un valor de JSON. */
export function returned(run: StepRun, i: number): WValue | undefined {
  const c: CallResult | undefined = run.calls[i];
  return c?.ok && c.value.kind === 'value' ? c.value.value : undefined;
}

/** Lo que imprimió la llamada número `i` del paso. */
export function callPrinted(run: StepRun, i: number): string[] {
  const c = run.calls[i];
  return c?.ok ? c.printed.map((l) => l.trimEnd()) : [];
}

/** Si el fragmento número `i` del paso (`inspect.types`) calza con los tipos de un programa sin errores propios. */
export const typed = (run: StepRun, i: number) => run.error === null && run.types?.[i] === true;

/**
 * Si el fragmento número `i` da un error de tipos, como debe. Un programa con errores propios no cuenta: ahí todo falla.
 */
export const rejected = (run: StepRun, i: number) => run.error === null && run.types?.[i] === false;

/**
 * Un fragmento que calza solo si `name` tiene exactamente ese tipo: ni más ancho, ni más angosto, ni `any`. Para una variable de tipo
 * unión no sirve: TypeScript la angosta al valor que se le puso (`const d: Dock = "sur"` es `"sur"`).
 */
export const exactly = (name: string, type: string) =>
  `type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false; const same: Same<typeof ${name}, ${type}> = true;`;

// ── SQL ──────────────────────────────────────────────────────────────────────

/** Lo que devolvió la última consulta del programa. */
export const lastResult = (run: StepRun): QueryResult | undefined => run.sql?.results.at(-1);

/** Lo que dio la consulta número `i` del paso (`inspect.probes`), o undefined si dio un error. */
export function probe(run: StepRun, i: number): QueryResult | undefined {
  const p = run.sql?.probes[i];
  return p?.ok ? (p.result ?? undefined) : undefined;
}

/** Si la consulta número `i` del paso dio un error, como debe: la base no dejó guardar algo. */
export const refused = (run: StepRun, i: number) => run.sql?.probes[i]?.ok === false;

const sameRow = (a: readonly Cell[], b: readonly Cell[]) => a.length === b.length && a.every((c, i) => (typeof c === 'number' && typeof b[i] === 'number' ? Math.abs(c - b[i]) < 1e-9 : c === b[i]));

/** Si un resultado trae estas filas y ninguna otra. `ordered`: además, en este orden (solo si el paso pide un orden). */
export function rowsAre(r: QueryResult | null | undefined, rows: readonly (readonly Cell[])[], ordered = false): boolean {
  if (!r || r.total !== rows.length) return false;
  if (ordered) return rows.every((row, i) => sameRow(r.rows[i], row));
  const left = [...r.rows];
  return rows.every((row) => {
    const at = left.findIndex((x) => sameRow(x, row));
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  });
}

/** Los nombres de las columnas de un resultado, en orden (SQL no distingue mayúsculas en ellos). */
export const columnsAre = (r: QueryResult | null | undefined, names: readonly string[]) =>
  !!r && r.columns.length === names.length && r.columns.every((c, i) => c.toLowerCase() === names[i].toLowerCase());

/** El código de SQL sin comentarios ni textos, en mayúsculas y con un solo espacio entre palabras. */
export const sqlOnly = (code: string) => code.replace(/'(?:[^']|'')*'|--.*$|\/\*[\s\S]*?\*\//gm, (m) => (m.startsWith("'") ? "''" : ' ')).replace(/\s+/g, ' ').toUpperCase();

/** Dos valores iguales: las listas y los objetos, por contenido (el orden de las claves no importa). */
export function same(a: WValue | undefined, b: WValue): boolean {
  if (a === undefined) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in b && same(a[k], b[k]));
  }
  return a === b;
}

/** Un número cerca de otro: para las cuentas con decimales. */
export const near = (a: WValue | undefined, b: number, tolerance = 1e-9) => typeof a === 'number' && Math.abs(a - b) <= tolerance;

/**
 * El código sin comentarios ni textos entre comillas, para las pruebas de sintaxis: así un `const` escrito dentro de un
 * texto o de un comentario no cuenta. Para JavaScript y Python (los dos usan `#` o `//` y las mismas comillas, salvo
 * las triples de Python, que también se quitan).
 */
export function codeOnly(code: string, lang: ProgramLang): string {
  const strings = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;
  const comments = lang === 'python' ? /#.*$/gm : /\/\/.*$|\/\*[\s\S]*?\*\//gm;
  // Primero los textos (un `#` dentro de un texto no es un comentario), dejando las comillas para no pegar palabras.
  return code.replace(strings, (m) => (lang !== 'python' && m.startsWith('`') ? m : '""')).replace(comments, '');
}
