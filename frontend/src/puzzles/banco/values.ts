// Los valores del Banco de pruebas: cómo se comparan lo esperado y lo que devolvió la función, y cómo se muestran en la
// sintaxis del lenguaje elegido («[1, 2]», «"texto"» y «true» en JavaScript; «'texto'» y «True» en Python). Lo de
// Python llega por JSON (judge.ts), así que tuplas y listas se ven igual; un booleano nunca es igual a un número.

import type { Lang } from '../codigo/run';
import type { Value } from './types';

/** Lo que devolvió la función, ya revisado: un valor que se puede comparar, o por qué no lo es. */
export type Checked = { ok: true; value: Value } | { ok: false; why: string };

/** Revisa lo que devolvió una función de JavaScript o TypeScript. */
export function checkJs(got: unknown, depth = 0): Checked {
  if (depth > 50) return { ok: false, why: 'una lista anidada más de 50 niveles' };
  if (got === undefined) return { ok: false, why: 'undefined (¿falta el `return`?)' };
  if (got === null || typeof got === 'string' || typeof got === 'boolean') return { ok: true, value: got };
  if (typeof got === 'number') {
    if (Number.isNaN(got)) return { ok: false, why: 'NaN (una cuenta con algo que no era número)' };
    if (!Number.isFinite(got)) return { ok: false, why: String(got) };
    return { ok: true, value: Object.is(got, -0) ? 0 : got };
  }
  if (typeof got === 'bigint') return { ok: false, why: `un BigInt (${got}n): devuelve un número` };
  if (Array.isArray(got)) {
    const out: Value[] = [];
    for (let i = 0; i < got.length; i++) {
      // Una lista con huecos (`new Array(3)`) también es un problema: el hueco es undefined.
      const c = checkJs(got[i], depth + 1);
      if (!c.ok) return { ok: false, why: `una lista con ${c.why} en la posición ${i}` };
      out.push(c.value);
    }
    return { ok: true, value: out };
  }
  if (typeof got === 'function') return { ok: false, why: 'una función' };
  const name = (got as object).constructor?.name;
  return { ok: false, why: name && name !== 'Object' ? `un ${name}` : 'un objeto' };
}

export function sameValue(a: Value, b: Value): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((x, i) => sameValue(x, b[i]));
  }
  return a === b;
}

/** Un valor escrito como en el lenguaje: lo que el jugador escribiría para obtenerlo. */
export function showValue(v: Value, lang: Lang): string {
  if (v === null) return lang === 'python' ? 'None' : 'null';
  if (typeof v === 'boolean') return lang === 'python' ? (v ? 'True' : 'False') : String(v);
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return lang === 'python' ? pyString(v) : JSON.stringify(v);
  return `[${v.map((x) => showValue(x, lang)).join(', ')}]`;
}

/** Un texto como lo escribe Python (`repr`): comillas simples, salvo que el texto tenga una simple y ninguna doble. */
function pyString(s: string): string {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let out = '';
  for (const ch of s) {
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += `\\${quote}`;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\t') out += '\\t';
    else if (ch === '\r') out += '\\r';
    else out += ch;
  }
  return `${quote}${out}${quote}`;
}

/** Corta un texto largo por el medio, para que un caso enorme no llene la pantalla. */
export function clip(text: string, max = 240): string {
  if (text.length <= max) return text;
  const half = Math.floor((max - 3) / 2);
  return `${text.slice(0, half)} … ${text.slice(-half)}`;
}

/** La llamada de un caso, como se escribiría: `strongestSignal([3, 1, 4])` o `strongest_signal([3, 1, 4])`. */
export function showCall(fn: string, args: readonly Value[], lang: Lang, max = 240): string {
  return `${fn}(${clip(args.map((a) => showValue(a, lang)).join(', '), max)})`;
}
