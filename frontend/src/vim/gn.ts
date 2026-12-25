// `gn` y `gN`: seleccionan la próxima coincidencia de la última búsqueda, como `current_search` del `search.c` de Vim.

import type { Pos } from '../core/types';
import { joinedSpans } from './multiline';
import { compilePattern, nextIndex } from './pattern';
import { charStart, stepChar, widthAt } from './text';

/** Una coincidencia desde la fila `r` y la columna `s` hasta la fila `er` y la columna `e` (sin incluirla), en unidades UTF-16. */
export interface Span {
  r: number;
  s: number;
  er: number;
  e: number;
  /** La fila en que empezó lo que mira el patrón, que con `\n\zs` es una de más arriba. */
  raw: number;
}

/** Las coincidencias de un patrón, en orden y sin solaparse en una línea, como las recorre Vim (`cpoptions` con `c`). */
export function matchSpans(lines: string[], pattern: string): Span[] {
  const compiled = compilePattern(pattern);
  if (!compiled) return [];
  if (compiled.joined) return joinedSpans(lines, compiled.regex);
  const out: Span[] = [];
  lines.forEach((line, r) => {
    const re = compiled.regex;
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      out.push({ r, s: m.index, er: r, e: m.index + m[0].length, raw: r });
      if (m[0].length === 0) re.lastIndex = nextIndex(line, re.lastIndex);
      // Lo que queda al final de la línea después de otra coincidencia no cuenta (`searchit`): `/.*` va de línea en línea.
      if (re.lastIndex >= line.length) break;
    }
  });
  return out;
}

/** Lo que encontró `searchit`: `pos` es donde queda el cursor de la búsqueda y `end`, el otro extremo. */
interface Found {
  pos: Pos;
  end: Pos;
}

function cmp(a: Pos, b: Pos): number {
  return a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1];
}

/**
 * Las coincidencias con un índice por fila y el byte de cada columna (Vim compara en bytes), calculado una vez por fila:
 * así `99999gN` en un buffer largo no recorre todas las coincidencias en cada paso.
 */
class Index {
  private readonly bytesOf = new Map<number, number[]>();

  constructor(
    readonly lines: string[],
    readonly spans: Span[],
  ) {}

  /** El primer índice de `spans` con fila `>= r`. */
  firstFrom(r: number): number {
    let lo = 0;
    let hi = this.spans.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.spans[mid].r < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /** El byte donde empieza la columna `c` (en UTF-16) de la fila `r`. */
  byteAt(r: number, c: number): number {
    let table = this.bytesOf.get(r);
    if (!table) {
      const line = this.lines[r];
      table = new Array<number>(line.length + 1);
      let b = 0;
      for (let i = 0; i <= line.length; i++) {
        table[i] = b;
        const code = line.charCodeAt(i);
        // Un par sustituto son 4 bytes entre sus dos mitades; lo demás, 1 a 3.
        b += code < 0x80 ? 1 : code < 0x800 ? 2 : code >= 0xd800 && code < 0xdc00 ? 4 : code >= 0xdc00 && code < 0xe000 ? 0 : 3;
      }
      this.bytesOf.set(r, table);
    }
    return table[c];
  }
}

/**
 * Hacia adelante, como `searchit` sin `SEARCH_START`: la primera coincidencia que empieza después del carácter de
 * `from`. Una que empieza en el salto de línea (`$`) cuenta un carácter antes, porque ahí no puede quedar el cursor: si
 * no, `/$` no saldría de su línea. `[0, -1]` es «antes del principio del buffer» (`CLEAR_POS`), que acepta todo.
 */
function forward(ix: Index, from: Pos, n: number, wrap: boolean): Found | null {
  const { lines, spans } = ix;
  let at = from;
  let hit: Span | undefined;
  for (let i = 0; i < n; i++) {
    const [r, c] = at;
    let k = ix.firstFrom(r);
    if (c >= 0) {
      const line = lines[r];
      const width = c < line.length ? widthAt(line, c) : 1;
      while (k < spans.length && spans[k].r === r && spans[k].s - (spans[k].s === line.length ? 1 : 0) < c + width) k++;
    }
    while (k < spans.length && spans[k].raw < r) k++;
    hit = spans[k] ?? (wrap ? spans[0] : undefined);
    if (!hit) return null;
    at = [hit.r, hit.s];
  }
  return { pos: [hit!.r, hit!.s], end: [hit!.er, hit!.e] };
}

/**
 * Hacia atrás, como `searchit`: la última coincidencia que empieza antes de `from` o, con `byEnd` (`SEARCH_END`), cuyo
 * último byte no pasa de `from`; ahí la búsqueda queda en su último carácter. Desde la columna 0 no mira esa fila.
 */
function backward(ix: Index, from: Pos, n: number, wrap: boolean, byEnd: boolean): Found | null {
  const { lines, spans } = ix;
  let at = from;
  let found: Found | null = null;
  for (let i = 0; i < n; i++) {
    const [r, c] = at;
    // Las coincidencias van en orden: la última que sirve es la de más a la derecha.
    let k = ix.firstFrom(c > 0 ? r + 1 : r) - 1;
    const before = ({ r: sr, s, er, e }: Span) => (byEnd ? er < r || (er === r && ix.byteAt(r, e) - 1 < ix.byteAt(r, c)) : sr < r || s < c);
    while (k >= 0 && !before(spans[k])) k--;
    let hit: Span | undefined = spans[k];
    if (!hit && wrap) hit = spans[spans.length - 1];
    if (!hit) return null;
    const start: Pos = [hit.r, hit.s];
    found = byEnd ? { pos: lastOf(lines, hit), end: start } : { pos: start, end: [hit.er, hit.e] };
    at = found.pos;
  }
  return found;
}

/** La última letra de una coincidencia: el final de la línea de antes si termina al principio de una, y ella misma si está vacía. */
export function lastOf(lines: string[], { r, s, er, e }: Span): Pos {
  if (er === r && e <= s) return [r, s];
  return e > 0 ? [er, charStart(lines[er], e - 1)] : [er - 1, lines[er - 1].length];
}

/**
 * `gn` (`forward`) o `gN` con la cuenta `n`: la selección que queda, con su ancla y su cursor, o `null` si falla (sin
 * coincidencias). Con una selección ya hecha (`anchor`), la agranda hasta la coincidencia, como en Vim.
 */
export function currentSearch(
  lines: string[],
  spans: Span[],
  cursor: Pos,
  anchor: Pos | null,
  isForward: boolean,
  n: number,
): { anchor: Pos; cursor: Pos } | null {
  // `searchit` no prueba una coincidencia que empieza en el salto de línea si antes hubo otra en esa línea: `a*` sobre
  // ` a` no encuentra la vacía del final.
  spans = spans.filter((m, i) => m.er > m.r || m.s < lines[m.r].length || i === 0 || spans[i - 1].r !== m.r);
  if (spans.length === 0) return null;
  const ix = new Index(lines, spans);
  const visual = anchor !== null;
  // Hacia adelante desde el principio de la selección, la primera búsqueda hacia atrás se salta: si no, no se movería.
  const skipBack = isForward && visual && cmp(cursor, anchor) < 0;
  let pos: Pos = visual ? stepChar(lines, cursor, isForward) : cursor;
  // Vim mira si el patrón tiene ancho cero en la primera coincidencia del buffer.
  const zeroWidth = spans[0].er === spans[0].r && spans[0].e === spans[0].s;
  let found: Found | null = null;
  // El truco de Vim: primero una búsqueda en el otro sentido y después la de verdad, para que una coincidencia que ya
  // tiene al cursor encima cuente.
  for (let i = 0; i < 2; i++) {
    if (isForward && i === 0 && skipBack) continue;
    const dirForward = isForward ? i === 1 : i === 0;
    const byEnd = !dirForward && !zeroWidth;
    // La segunda da la vuelta al buffer: cada paso pasa a la coincidencia siguiente, así que la cuenta se toma en vueltas
    // y `9999gn` no recorre el buffer miles de veces.
    const count = i === 1 ? ((n - 1) % spans.length) + 1 : 1;
    const wrap = i === 1;
    const res = dirForward ? forward(ix, pos, count, wrap) : backward(ix, pos, count, wrap, byEnd);
    if (i === 1 && !res) return null;
    if (i === 0 && !res) {
      // Sin nada antes, la segunda busca desde el principio (o el final) del buffer.
      pos = isForward ? [0, -1] : [lines.length - 1, lines[lines.length - 1].length];
      continue;
    }
    pos = res!.pos;
    found = res;
  }
  const start = found!.pos;
  const endPos = found!.end;
  const newAnchor = visual ? anchor : start;
  let cur: Pos = endPos;
  if (cmp(newAnchor, endPos) < 0 && isForward) {
    if (skipBack) cur = start;
    // `dec_cursor`: desde la columna 0 pasa al salto de línea de la anterior.
    else if (endPos[1] > 0) cur = [endPos[0], charStart(lines[endPos[0]], endPos[1] - 1)];
    else cur = [endPos[0] - 1, lines[endPos[0] - 1].length];
  } else if (visual && cmp(cur, newAnchor) < 0 && isForward) cur = start;
  // Una que toma el salto de la última línea termina después de él.
  if (cur[0] >= lines.length) cur = [lines.length - 1, lines[lines.length - 1].length];
  return { anchor: newAnchor, cursor: cur };
}
