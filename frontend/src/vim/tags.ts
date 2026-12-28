/**
 * Los objetos de etiqueta de Vim: `it` (lo de adentro de `<a>…</a>`) y `at` (con las etiquetas). Sigue
 * `current_tagblock` de `textobject.c` sobre el texto entero, con posiciones como desplazamientos.
 */
import type { Pos } from '../core/types';

/** El bloque: del `start` al `end`, los dos incluidos. Con `end` antes de `start`, no hay texto entre las etiquetas. */
export interface TagBlock {
  start: Pos;
  end: Pos;
}

const isBlank = (c: string) => c === ' ' || c === '\t';
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Una etiqueta que abre: ni comentario, ni de cierre, ni cerrada en sí misma (`<br/>`); puede seguir en otra línea. */
const OPEN = /<[^ \t>/!\n]+(?:[ \t\n][^>]*?[^/\n]>|(?=\n)|[ \t\n]?>|$)/y;
const CLOSE = /<\/[^>\n]*>/y;

function matches(re: RegExp, text: string, at: number): boolean {
  re.lastIndex = at;
  return re.test(text);
}

/** Si `at` está dentro de una etiqueta que abre (o que cierra, con `closing`), como `in_html_tag` de Vim. */
function inTag(text: string, at: number, closing: boolean): boolean {
  let p = at;
  while (text[p] !== '<') {
    if (p === 0 || text[p - 1] === '>' || text[p - 1] === '\n') return false;
    p--;
  }
  if (closing || text[p + 1] === '/') return closing && text[p + 1] === '/';
  const end = text.indexOf('>', p);
  return end > 0 && text[end - 1] !== '/';
}

/** La etiqueta que abre y encierra a `at`, buscando hacia atrás, o -1. */
function enclosingTag(text: string, at: number): number {
  let depth = 1;
  for (let p = text.lastIndexOf('<', at - 1); p >= 0 && at > 0; p = p > 0 ? text.lastIndexOf('<', p - 1) : -1) {
    if (matches(OPEN, text, p)) depth--;
    else if (matches(CLOSE, text, p)) depth++;
    if (depth === 0) return p;
  }
  return -1;
}

/** El cierre de la etiqueta que abre en `open`, contando las del mismo nombre que haya adentro, o -1. */
function closingTag(text: string, open: number, name: string): number {
  const n = escapeRegExp(name);
  const word = /\w$/.test(name) ? '(?!\\w)' : '(?!)';
  const opens = new RegExp(`<${n}${word}(?:[ \\t\\n][^>]*?[^/]>|[ \\t\\n]?>)`, 'iy');
  const closes = new RegExp(`</${n}>`, 'iy');
  let depth = 1;
  for (let p = text.indexOf('<', open + 2); p >= 0; p = text.indexOf('<', p + 1)) {
    if (matches(opens, text, p)) depth++;
    else if (matches(closes, text, p)) depth--;
    if (depth === 0) return p;
  }
  return -1;
}

/**
 * El bloque de etiquetas que rodea al cursor; con cuenta, el de más afuera. `anchor` es el ancla de una selección visual,
 * o `null` con un operador: una selección que ya tiene todo lo de adentro pasa a tomar también las etiquetas.
 */
export function tagBlock(
  lines: readonly string[],
  anchor: Pos | null,
  cursor: Pos,
  around: boolean,
  count: number,
): TagBlock | null {
  const text = lines.join('\n');
  const starts: number[] = [];
  let sum = 0;
  for (const line of lines) {
    starts.push(sum);
    sum += line.length + 1;
  }
  const offset = (p: Pos) => starts[p[0]] + p[1];
  const position = (o: number): Pos => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= o) lo = mid;
      else hi = mid - 1;
    }
    return [lo, o - starts[lo]];
  };

  let at = offset(cursor);
  let oldStart = at;
  let oldEnd = anchor ? at : at - 1;
  const from = anchor ? offset(anchor) : at;
  if (from === at) {
    // Sin selección: desde la sangría vale la etiqueta que sigue, y sobre una etiqueta, su propio bloque.
    if (/^[ \t]*$/.test(lines[cursor[0]].slice(0, cursor[1]))) while (isBlank(text[at])) at++;
    if (inTag(text, at, false)) at = text.indexOf('>', at);
    else if (inTag(text, at, true)) {
      at = Math.max(0, text.lastIndexOf('<', at) - 1);
      oldEnd = at;
    }
  } else if (from < at) {
    oldStart = from;
    at = from;
  } else oldEnd = from;

  let include = around;
  let n = count;
  for (;;) {
    for (let i = 0; i < n; i++) {
      at = enclosingTag(text, at);
      if (at < 0) return null;
    }
    const open = at;
    const name = /^[^>\s]*/.exec(text.slice(open + 1, open + 200))![0];
    const close = closingTag(text, open, name);
    if (close < 0 || close < oldEnd) {
      // Una etiqueta sin cierre (`<br>`), o que cierra antes de lo ya tomado: la de más afuera.
      n = 1;
      continue;
    }
    if (include) return { start: position(open), end: position(text.indexOf('>', close)) };
    const start = text.indexOf('>', open) + 1;
    const end = close - 1;
    if (anchor && start === oldStart && end === oldEnd) {
      include = true;
      at = oldStart;
      n = count;
      continue;
    }
    return { start: position(start), end: position(end) };
  }
}
