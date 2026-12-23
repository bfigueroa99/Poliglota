/**
 * Las oraciones de Vim: `(`, `)`, `is` y `as`. Sigue `findsent` y `current_sent` de `textobject.c` paso a paso, porque
 * sus casos raros (la línea en blanco que es una oración, los blancos que van con `as`) salen de ese orden.
 */
import type { Pos } from '../core/types';

/** Lo que un objeto de oración selecciona: del ancla al cursor, los dos incluidos. */
interface SentenceSpan {
  anchor: Pos;
  cursor: Pos;
  /** Desde dónde saltó, en orden: lo que queda en ``` `` ```. */
  jumps: Pos[];
  /** La selección ya era de más de un carácter y se agrandó: sigue por líneas si lo era. */
  extended?: boolean;
}

const ENDS = '.!?';
const CLOSERS = ')]"\'';

const isBlank = (c: string) => c === ' ' || c === '\t';
const isEnd = (c: string) => c !== '' && ENDS.includes(c);
const isCloser = (c: string) => c !== '' && CLOSERS.includes(c);

function before(a: Pos, b: Pos): boolean {
  return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
}

function same(a: Pos, b: Pos): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/** Un cursor que recorre el buffer carácter por carácter; `''` es el final de una línea (el `NUL` de Vim). */
class Walker {
  constructor(
    protected readonly all: readonly string[],
    public pos: Pos,
  ) {}

  at(p: Pos = this.pos): string {
    return this.all[p[0]].charAt(p[1]);
  }

  /** `inc` de Vim: 0 si sigue en la línea, 2 si llegó a su final, 1 si pasó a la siguiente y -1 si no hay más. */
  private inc(): number {
    const [r, c] = this.pos;
    if (c < this.all[r].length) {
      this.pos = [r, c + 1];
      return c + 1 < this.all[r].length ? 0 : 2;
    }
    if (r === this.all.length - 1) return -1;
    this.pos = [r + 1, 0];
    return 1;
  }

  private dec(): number {
    const [r, c] = this.pos;
    if (c > 0) {
      this.pos = [r, c - 1];
      return 0;
    }
    if (r === 0) return -1;
    this.pos = [r - 1, this.all[r - 1].length];
    return 1;
  }

  step(): number {
    return this.inc();
  }

  /** `incl` y `decl` de Vim: igual, pero no se detienen en el final de una línea que tiene texto. */
  next(): number {
    const r = this.inc();
    return r >= 1 && this.pos[1] > 0 ? this.inc() : r;
  }

  prev(): number {
    const r = this.dec();
    return r === 1 && this.pos[1] > 0 ? this.dec() : r;
  }

  /** Al primero de los blancos que hay justo antes (`find_first_blank`). */
  toFirstBlank(): void {
    while (this.prev() !== -1) {
      if (!isBlank(this.at())) {
        this.next();
        return;
      }
    }
  }
}

/** Dónde empieza la oración siguiente o la anterior, `count` veces; `null` si no hay tantas (`findsent`). */
export function sentenceMotion(lines: readonly string[], from: Pos, forward: boolean, count: number): Pos | null {
  const w = new Walker(lines, from);
  const advance = () => (forward ? w.next() : w.prev());
  const paragraphStart = (p: Pos) => p[1] === 0 && lines[p[0]] === '';
  while (count-- > 0) {
    const prev = w.pos;
    let skipBlanks = true;
    let found = false;
    if (w.at() === '') {
      // En una línea vacía, hasta la primera que no lo es.
      do {
        if (advance() === -1) break;
      } while (w.at() === '');
      found = forward;
    } else if (!forward) w.prev();
    if (!found) {
      // Hacia atrás, hasta lo que no es blanco ni puntuación: así `(` justo después de un punto no se queda ahí.
      let dot = false;
      for (let c = w.at(); isBlank(c) || isEnd(c) || isCloser(c); c = w.at()) {
        const t = new Walker(lines, w.pos);
        if (t.prev() === -1 || (forward && lines[t.pos[0]] === '')) break;
        if (dot) break;
        if (isEnd(c)) dot = true;
        if (isCloser(c) && !isEnd(t.at()) && !isCloser(t.at())) break;
        w.prev();
      }
      const startRow = w.pos[0];
      for (;;) {
        const c = w.at();
        if (c === '' || paragraphStart(w.pos)) {
          if (!forward && w.pos[0] !== startRow) w.pos = [w.pos[0] + 1, 0];
          break;
        }
        if (isEnd(c)) {
          const t = new Walker(lines, w.pos);
          let end = false;
          do {
            if (t.step() === -1) {
              end = true;
              break;
            }
          } while (isCloser(t.at()));
          if (end || t.at() === '' || isBlank(t.at())) {
            w.pos = t.pos;
            if (w.at() === '') w.step();
            break;
          }
        }
        if (advance() === -1) {
          if (count > 0) return null;
          skipBlanks = false;
          break;
        }
      }
    }
    while (skipBlanks && isBlank(w.at())) if (w.next() === -1) break;
    if (same(prev, w.pos)) {
      // No se movió (ya estaba al final de una oración): prueba desde el carácter siguiente, sin gastar la cuenta.
      if (advance() === -1) {
        if (count > 0) return null;
        break;
      }
      count++;
    }
  }
  return w.pos;
}

/**
 * El cursor de `current_sent`, que salta de oración en oración. Guarda en `jumps` desde dónde saltó cada vez, porque cada
 * salto cambia a dónde vuelve ``` `` ```.
 */
class SentenceWalker extends Walker {
  readonly jumps: Pos[] = [];

  sentence(forward: boolean): void {
    const to = sentenceMotion(this.all, this.pos, forward, 1);
    if (!to) return;
    this.jumps.push(this.pos);
    this.pos = to;
  }

  /** Avanza `count` tramos, alternando una oración y los blancos que la siguen (`findsent_forward`). */
  forward(count: number, atStart: boolean): void {
    while (count-- > 0) {
      this.sentence(true);
      if (atStart) this.toFirstBlank();
      if (count === 0 || atStart) this.prev();
      atStart = !atStart;
    }
  }
}

/**
 * Agranda una selección de más de un carácter hacia donde está el cursor (`extend` en `current_sent`). `from` es donde
 * estaba el cursor, `cur` ya está en la oración siguiente y `p` recorre los blancos del medio.
 */
function extend(cur: SentenceWalker, p: Walker, anchor: Pos, from: Pos, around: boolean, count: number): void {
  let n = around ? count * 2 : count;
  if (before(from, anchor)) {
    // El cursor está al principio de la selección: crece hacia atrás.
    let atStart = true;
    p.prev();
    while (before(p.pos, cur.pos)) {
      if (!isBlank(p.at())) {
        atStart = false;
        break;
      }
      p.next();
    }
    if (!atStart) {
      cur.sentence(false);
      if (same(cur.pos, from)) atStart = true;
      else cur.sentence(true);
    }
    while (n-- > 0) {
      if (atStart) cur.toFirstBlank();
      if (!atStart || (!around && !isBlank(cur.at()))) cur.sentence(false);
      atStart = !atStart;
    }
    return;
  }
  let inSentence = true;
  p.next();
  if (!same(p.pos, cur.pos)) {
    inSentence = false;
    while (before(p.pos, cur.pos)) {
      if (!isBlank(p.at())) {
        inSentence = true;
        break;
      }
      p.next();
    }
    if (inSentence) cur.sentence(false);
    else cur.pos = from;
  }
  cur.forward(n, inSentence);
}

/** Lo que toman `is` y `as` (`current_sent`). `anchor` es el ancla de una selección visual, o `null` con un operador. */
export function sentenceObject(
  lines: readonly string[],
  anchor: Pos | null,
  cursor: Pos,
  around: boolean,
  count: number,
): SentenceSpan {
  const cur = new SentenceWalker(lines, cursor);
  const p = new Walker(lines, cursor);
  cur.sentence(true);
  if (anchor && !same(anchor, cursor)) {
    extend(cur, p, anchor, cursor, around, count);
    return { anchor, cursor: cur.pos, jumps: cur.jumps, extended: true };
  }
  while (isBlank(p.at())) if (p.next() === -1) break;
  const start = new Walker(lines, cursor);
  const onBlank = same(p.pos, cur.pos);
  if (onBlank) start.toFirstBlank();
  else {
    cur.sentence(false);
    start.pos = cur.pos;
  }
  const n = around ? count * 2 : onBlank ? count - 1 : count;
  if (n > 0) cur.forward(n, true);
  else cur.prev();
  if (around) {
    // Con los blancos de adelante ya tomados, los de atrás se quedan; sin blancos atrás, toma los de adelante.
    if (onBlank) {
      cur.toFirstBlank();
      if (isBlank(cur.at())) cur.prev();
    } else if (!isBlank(cur.at())) start.toFirstBlank();
  }
  // `is` sobre un solo espacio entre dos oraciones no se queda pegado ahí: sigue agrandando.
  if (anchor && same(start.pos, cur.pos)) {
    extend(cur, p, anchor, start.pos, around, count);
    return { anchor, cursor: cur.pos, jumps: cur.jumps, extended: true };
  }
  return { anchor: start.pos, cursor: cur.pos, jumps: cur.jumps };
}

/** La posición que sigue, sin detenerse en el final de la línea; `null` al final del buffer (`incl`). */
export function afterSentence(lines: readonly string[], p: Pos): Pos | null {
  const w = new Walker(lines, p);
  return w.next() === -1 ? null : w.pos;
}
