// Un patrón que pasa de una línea a otra (`\n`, `\_s`, `\_.`). Vim lo busca línea por línea, mirando las que siguen; aquí el buffer se
// une en un solo texto, con un salto al final de cada línea (también la última, como en Vim), y se vuelve a filas y columnas.

import type { Pos } from '../core/types';
import type { Span } from './gn';
import { nextIndex, rawStart } from './pattern';

export class JoinedText {
  readonly text: string;
  /** Dónde empieza cada línea, y al final el largo del texto: el principio de la línea que no existe. */
  readonly starts: number[] = [];

  constructor(private readonly lines: string[]) {
    let at = 0;
    for (const line of lines) {
      this.starts.push(at);
      at += line.length + 1;
    }
    this.starts.push(at);
    this.text = `${lines.join('\n')}\n`;
  }

  /** La fila y la columna de un índice; después de todo, la fila que sigue a la última. */
  pos(i: number): Pos {
    let [lo, hi] = [0, this.lines.length];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= i) lo = mid;
      else hi = mid - 1;
    }
    return [lo, i - this.starts[lo]];
  }

  /**
   * Como `match`, después de que `:s` unió la línea `row` a lo que ya reemplazó (`before`): lo que mira hacia atrás (`^`, `\<`, `\@<=`) ve eso, y no
   * el principio de una línea. `joint` es dónde se unieron.
   */
  matchAfter(re: RegExp, row: number, col: number, before: string, joint: number): { m: RegExpExecArray; row: number } | null {
    if (before === '' || !re.source.includes('(?<')) return this.match(re, row, col);
    const shift = joint - before.length;
    re.lastIndex = this.starts[row] + col - shift;
    const m = re.exec(before + this.text.slice(joint));
    if (!m) return null;
    const at = this.pos(rawStart(m) + shift)[0];
    m.index += shift;
    return at < this.lines.length ? { m, row: at } : null;
  }

  /** La primera coincidencia desde ahí, con la fila en que empieza lo que mira el patrón (antes de un `\zs`). */
  match(re: RegExp, row: number, col = 0): { m: RegExpExecArray; row: number } | null {
    re.lastIndex = this.starts[row] + col;
    const m = re.exec(this.text);
    const at = m ? this.pos(rawStart(m))[0] : this.lines.length;
    return m && at < this.lines.length ? { m, row: at } : null;
  }
}

/** Las coincidencias en orden. En cada línea se busca desde su principio, hasta una que pasa a otra (`searchit` de Vim). */
export function joinedSpans(lines: string[], re: RegExp): Span[] {
  const all = new JoinedText(lines);
  const last = lines.length - 1;
  const out: Span[] = [];
  for (let r = 0; r <= last; r++) {
    for (let col = 0; ; ) {
      const found = all.match(re, r, col);
      if (!found) {
        if (col === 0) return sorted(out);
        break;
      }
      if (found.row > r) {
        if (col === 0) r = found.row - 1;
        break;
      }
      const { m } = found;
      const [er, e] = all.pos(m.index + m[0].length);
      const [sr, s] = all.pos(m.index);
      // Lo que empieza después de la última línea (`\n\zs`) queda en su última letra.
      out.push(sr > last ? { r: last, s: Math.max(0, lines[last].length - 1), er: last, e: Math.max(0, lines[last].length - 1), raw: r } : { r: sr, s, er, e, raw: r });
      if (er !== r) break;
      col = m[0].length === 0 ? nextIndex(lines[r], e) : e;
      if (col >= lines[r].length) break;
    }
  }
  return sorted(out);
}

function sorted(spans: Span[]): Span[] {
  return spans.sort((a, b) => a.r - b.r || a.s - b.s);
}

/** Las líneas en que empieza una coincidencia: las que marca `:g`. */
export function joinedRows(lines: string[], re: RegExp): Set<number> {
  const all = new JoinedText(lines);
  const rows = new Set<number>();
  for (let r = 0; r < lines.length; r++) {
    const found = all.match(re, r);
    if (!found) break;
    r = found.row;
    rows.add(r);
  }
  return rows;
}

/** Lo que `:s` cambia de una vez: las líneas de `from` a `to`, el texto que las reemplaza y cuántas coincidencias tenía. */
export interface Replaced {
  from: number;
  to: number;
  text: string;
  count: number;
}

/**
 * `:s` con un patrón que pasa de línea, como `do_sub` de Vim: lo que sigue a una coincidencia se une a la línea en que empezó y, si queda dentro
 * del rango, se busca otra ahí aunque no haya `g`.
 */
export function substituteJoined(lines: string[], re: RegExp, range: [number, number], global: boolean, expand: (m: string[]) => string): Replaced[] {
  const all = new JoinedText(lines);
  const [first, to] = range;
  const out: Replaced[] = [];
  /** La primera línea sin cambiar, y cuántas líneas antes de lo encontrado empezó el patrón (con `\zs`). */
  let next = first;
  let ahead = 0;
  for (let r = first; r <= to; r++) {
    let part: Replaced | null = null;
    /** Hasta dónde se copió, y dónde terminó la coincidencia anterior. */
    let copied = 0;
    let prev = -1;
    let row = r;
    let col = 0;
    let every = global;
    /** Lo ya reemplazado de la línea a la que se unió la última, y dónde se unieron. */
    let before = '';
    let joint = 0;
    const close = () => {
      if (!part) return;
      if (part.to < lines.length) part.text += all.text.slice(copied, all.starts[part.to + 1] - 1);
      else part.to = lines.length - 1;
      out.push(part);
      part = null;
    };
    for (;;) {
      const found = all.matchAfter(re, row, col, before, joint);
      if (!found || found.row > row) {
        // Sin nada más en esta línea; la primera búsqueda ya dice en qué línea sigue.
        if (!part) r = found ? found.row - 1 : to;
        break;
      }
      const start = found.m.index;
      const end = start + found.m[0].length;
      if (start === end && end === prev) {
        if (!every || col >= lines[row].length) break;
        col = nextIndex(lines[row], col);
        continue;
      }
      const [sr] = all.pos(start);
      if (sr >= lines.length || (!part && sr < next)) break;
      ahead = sr - found.row;
      // Con `\zs` lo encontrado puede empezar en una línea de más abajo: la de antes queda como está.
      if (part && sr > (part as Replaced).to) {
        close();
        before = '';
      }
      if (!part) {
        part = { from: sr, to: sr, text: '', count: 0 };
        copied = all.starts[sr];
      }
      const p: Replaced = part;
      p.text += all.text.slice(copied, start) + expand([...found.m].map((x) => x ?? ''));
      p.count++;
      copied = prev = end;
      const [er, ec] = all.pos(end);
      const crossed = er > sr;
      p.to = row = er;
      col = ec;
      if (crossed) {
        before = p.text.slice(p.text.lastIndexOf('\n') + 1);
        joint = end;
        if (er > to) every = false;
      }
      if (er > to || er >= lines.length || !(every || crossed)) break;
    }
    if (part) {
      next = (part as Replaced).to + 1;
      r = Math.max(r, (part as Replaced).to - ahead);
    }
    close();
  }
  return out;
}

/** Cuántas coincidencias hay en cada línea del rango (`:s///n`): después de una que pasa a otra línea no se busca más ahí. */
export function countJoined(lines: string[], re: RegExp, [from, to]: [number, number], global: boolean): number[] {
  const all = new JoinedText(lines);
  const out: number[] = [];
  for (let r = from; r <= to; r++) {
    let count = 0;
    for (let col = 0, prev = -1; ; ) {
      const found = all.match(re, r, col);
      if (!found || found.row > r) break;
      const [er, ec] = all.pos(found.m.index + found.m[0].length);
      if (found.m[0].length === 0 && er === r && ec === prev) {
        if (col >= lines[r].length) break;
        col = nextIndex(lines[r], col);
        continue;
      }
      count++;
      if (!global || er !== r) break;
      col = prev = ec;
    }
    if (count > 0) out.push(count);
  }
  return out;
}
