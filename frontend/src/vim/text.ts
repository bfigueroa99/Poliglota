// Movimientos por palabras y búsqueda de pares, sobre un buffer de líneas.
// Una posición [fila, col] con col === largo de la línea representa el salto de línea: cuenta como blanco.

import type { Pos } from '../core/types';

/**
 * Los caracteres de palabra: letras (también con tilde, la ñ y la ü), números y `_`. Como clase de una RegExp con la
 * bandera `u`; la usan los movimientos por palabra y `\<` `\>` en los patrones (pattern.ts).
 */
export const WORD_CLASS = '[\\p{L}\\p{N}_]';
const WORD_CHAR = new RegExp(WORD_CLASS, 'u');

/** 0 = blanco (o fin de línea), 1 = puntuación, 2 = carácter de palabra. Con `big`, todo lo no blanco es 2. */
export function charClass(ch: string | undefined, big: boolean): number {
  if (ch === undefined || ch === ' ' || ch === '\t') return 0;
  if (big) return 2;
  return WORD_CHAR.test(ch) ? 2 : 1;
}

function classAt(lines: string[], [r, c]: Pos, big: boolean): number {
  return charClass(lines[r][c], big);
}

/** Avanza una posición, cruzando líneas. Devuelve null al final del buffer. */
function next(lines: string[], [r, c]: Pos): Pos | null {
  if (c < lines[r].length) return [r, c + 1];
  if (r + 1 < lines.length) return [r + 1, 0];
  return null;
}

/** Retrocede una posición, cruzando líneas. Devuelve null al principio del buffer. */
function prev(lines: string[], [r, c]: Pos): Pos | null {
  if (c > 0) return [r, c - 1];
  if (r > 0) return [r - 1, lines[r - 1].length];
  return null;
}

const isEmptyLine = (lines: string[], [r, c]: Pos) => c === 0 && lines[r].length === 0;

/**
 * `w`: el comienzo de la palabra siguiente. Una línea vacía cuenta como palabra.
 * Si no hay más palabras, devuelve el final del buffer (la posición del último salto de línea).
 */
export function wordForward(lines: string[], pos: Pos, big: boolean): Pos {
  let p: Pos = pos;
  const start = classAt(lines, p, big);
  if (start !== 0) {
    while (p[1] < lines[p[0]].length && classAt(lines, p, big) === start) p = [p[0], p[1] + 1];
  }
  for (;;) {
    if (p[1] >= lines[p[0]].length) {
      const n = next(lines, p);
      if (n === null) return p;
      p = n;
      if (isEmptyLine(lines, p)) return p;
      continue;
    }
    if (classAt(lines, p, big) !== 0) return p;
    p = [p[0], p[1] + 1];
  }
}

/** `e`: el final de la palabra (la actual si no está ya en su final, si no la siguiente). */
export function wordEnd(lines: string[], pos: Pos, big: boolean, stayIfAtEnd = false): Pos {
  let p: Pos = pos;
  if (stayIfAtEnd && classAt(lines, p, big) !== 0) {
    const after: Pos = [p[0], p[1] + 1];
    if (classAt(lines, after, big) !== classAt(lines, p, big)) return p;
  }
  const first = next(lines, p);
  if (first === null) return p;
  p = first;
  while (classAt(lines, p, big) === 0) {
    const n = next(lines, p);
    if (n === null) return pos;
    p = n;
  }
  const cls = classAt(lines, p, big);
  while (p[1] + 1 < lines[p[0]].length && classAt(lines, [p[0], p[1] + 1], big) === cls) p = [p[0], p[1] + 1];
  return p;
}

/** `b`: el comienzo de la palabra (la actual si no está ya en su comienzo, si no la anterior). */
export function wordBackward(lines: string[], pos: Pos, big: boolean): Pos {
  let p = prev(lines, pos);
  if (p === null) return pos;
  while (classAt(lines, p, big) === 0) {
    if (isEmptyLine(lines, p)) return p;
    const n = prev(lines, p);
    if (n === null) return p;
    p = n;
  }
  const cls = classAt(lines, p, big);
  while (p[1] > 0 && classAt(lines, [p[0], p[1] - 1], big) === cls) p = [p[0], p[1] - 1];
  return p;
}

/** `ge`: el final de la palabra anterior. */
export function wordEndBackward(lines: string[], pos: Pos, big: boolean): Pos {
  let p: Pos = pos;
  const cls = classAt(lines, p, big);
  if (cls !== 0) {
    while (p[1] > 0 && classAt(lines, [p[0], p[1] - 1], big) === cls) p = [p[0], p[1] - 1];
  }
  let q = prev(lines, p);
  if (q === null) return pos;
  while (classAt(lines, q, big) === 0) {
    if (isEmptyLine(lines, q)) return q;
    const n = prev(lines, q);
    if (n === null) return q;
    q = n;
  }
  return q;
}

/** El rango [inicio, fin] (ambos incluidos) de la palabra bajo el cursor, para `iw` y `aw`. */
export function wordObject(lines: string[], [r, c]: Pos, big: boolean, around: boolean): [Pos, Pos] | null {
  const line = lines[r];
  if (line.length === 0) return null;
  const col = Math.min(c, line.length - 1);
  const cls = charClass(line[col], big);
  let s = col;
  let e = col;
  while (s > 0 && charClass(line[s - 1], big) === cls) s--;
  while (e + 1 < line.length && charClass(line[e + 1], big) === cls) e++;
  if (!around) return [
    [r, s],
    [r, e],
  ];
  if (cls === 0) {
    // `aw` sobre blancos: los blancos y la palabra que sigue.
    if (e + 1 < line.length) {
      const nc = charClass(line[e + 1], big);
      while (e + 1 < line.length && charClass(line[e + 1], big) === nc) e++;
    }
    return [
      [r, s],
      [r, e],
    ];
  }
  // `aw` sobre una palabra: la palabra y los blancos que siguen; si no hay, los que preceden.
  if (e + 1 < line.length && charClass(line[e + 1], big) === 0) {
    while (e + 1 < line.length && charClass(line[e + 1], big) === 0) e++;
  } else {
    while (s > 0 && charClass(line[s - 1], big) === 0) s--;
  }
  return [
    [r, s],
    [r, e],
  ];
}

const PAIRS: Record<string, [string, string]> = {
  '(': ['(', ')'],
  ')': ['(', ')'],
  b: ['(', ')'],
  '[': ['[', ']'],
  ']': ['[', ']'],
  '{': ['{', '}'],
  '}': ['{', '}'],
  B: ['{', '}'],
  '<': ['<', '>'],
  '>': ['<', '>'],
};

export function bracketPair(ch: string): [string, string] | null {
  return PAIRS[ch] ?? null;
}

/** Desde un paréntesis, el que le corresponde (para `%`). */
export function matchBracket(lines: string[], pos: Pos): Pos | null {
  const ch = lines[pos[0]][pos[1]];
  const pair = PAIRS[ch];
  if (!pair || ch === 'b' || ch === 'B') return null;
  const [open, close] = pair;
  const forward = ch === open;
  let depth = 0;
  let p: Pos | null = pos;
  while (p !== null) {
    const c = lines[p[0]][p[1]];
    if (c === open) depth += forward ? 1 : -1;
    else if (c === close) depth += forward ? -1 : 1;
    if (depth === 0) return p;
    p = forward ? next(lines, p) : prev(lines, p);
  }
  return null;
}

/** El par de paréntesis que encierra al cursor, para `i(`, `a{`, etc. */
export function enclosingPair(lines: string[], pos: Pos, open: string, close: string): [Pos, Pos] | null {
  let p: Pos | null = pos;
  let depth = 0;
  let start: Pos | null = null;
  // Si el cursor está sobre el cierre, se busca su apertura; si está sobre la apertura, ya está.
  if (lines[pos[0]][pos[1]] === open) start = pos;
  else {
    if (lines[pos[0]][pos[1]] === close) {
      depth = 1;
      p = prev(lines, pos);
    }
    while (p !== null) {
      const c = lines[p[0]][p[1]];
      if (c === close) depth++;
      else if (c === open) {
        if (depth === 0) {
          start = p;
          break;
        }
        depth--;
      }
      p = prev(lines, p);
    }
  }
  if (start === null) return null;
  const end = matchBracket(lines, start);
  if (end === null) return null;
  return [start, end];
}

/** Las comillas que encierran al cursor en su línea (o el primer par que viene después), para `i"`. */
export function quotePair(line: string, col: number, quote: string): [number, number] | null {
  const positions: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === quote && (i === 0 || line[i - 1] !== '\\')) positions.push(i);
  }
  for (let i = 0; i + 1 < positions.length; i += 2) {
    const s = positions[i];
    const e = positions[i + 1];
    if (col >= s && col <= e) return [s, e];
    if (s > col) return [s, e];
  }
  return null;
}

export function firstNonBlank(line: string): number {
  const m = /\S/.exec(line);
  return m ? m.index : Math.max(0, line.length - 1);
}

export function indentOf(line: string): string {
  return /^[ \t]*/.exec(line)![0];
}
