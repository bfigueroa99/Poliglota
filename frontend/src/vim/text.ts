// Movimientos por palabras y búsqueda de pares, sobre un buffer de líneas.
// Una posición [fila, col] con col === largo de la línea representa el salto de línea: cuenta como blanco.

import type { Pos } from '../core/types';

/**
 * Los caracteres de palabra: letras (también con tilde, la ñ y la ü), números y `_`. Como clase de una RegExp con la
 * bandera `u`; la usan los movimientos por palabra y `\<` `\>` en los patrones (pattern.ts).
 */
export const WORD_CLASS = '[\\p{L}\\p{N}_]';
const WORD_CHAR = new RegExp(WORD_CLASS, 'u');
const EMOJI = /\p{Emoji}/u;
const MARK = /\p{M}/u;

/**
 * Dónde empieza y dónde termina una palabra en un patrón (`\<` y `\>`), como en el `regexp.c` de Vim: donde cambia la
 * clase (ver `charClass`) y la nueva, o la que termina, es de palabra (2) o un emoji (3). Así `\<😀\>` encuentra un
 * emoji suelto y no el de `😀😀`, y `😀b` tiene un límite entre los dos. Una marca combinante va con el carácter de
 * antes: no abre ni cierra nada. Para una RegExp con la bandera `u` (#207).
 */
const EMOJI_CHAR = '(?:(?![\\x00-\\xff])\\p{Emoji})';
const WORD_ONLY = `(?:(?!${EMOJI_CHAR})${WORD_CLASS})`;
// Las marcas que se miran atrás tienen un tope: con `\p{M}*`, una fila de miles de acentos hacía cuadrática cada
// búsqueda (4 s con 10 000). Vim tampoco guarda más que unas pocas marcas por carácter (`MAX_MCO`).
const MARKS_BEHIND = '\\p{M}{0,8}';
export const WORD_START = [WORD_ONLY, EMOJI_CHAR].map((c) => `(?<!${c}${MARKS_BEHIND})(?=${c})`).join('|');
export const WORD_END = [WORD_ONLY, EMOJI_CHAR]
  .map((c) => `(?<=${c}${MARKS_BEHIND})(?!\\p{M}|${c})`)
  .join('|');

/**
 * 0 = blanco (o fin de línea), 1 = puntuación, 2 = carácter de palabra, 3 = emoji. Con `big`, todo lo no blanco es 2.
 * Un emoji es una clase aparte, como en `utf_class` de Vim (desde U+0100): `😀b` son dos palabras y `😀😀` una sola, y
 * `😀,` tampoco se junta (#207). La tabla de Vim se mira antes que la de palabra: así entran también las letras
 * regionales de las banderas (🇨🇱), los tonos de piel (👍🏽) y ℹ. `ch` es el carácter entero: con un emoji, sus dos
 * mitades (ver `charAt`).
 */
export function charClass(ch: string | undefined, big: boolean): number {
  if (ch === undefined || ch === '' || ch === ' ' || ch === '\t') return 0;
  if (big) return 2;
  if (ch.codePointAt(0)! >= 0x100 && EMOJI.test(ch)) return 3;
  return WORD_CHAR.test(ch) ? 2 : 1;
}

/** El carácter entero que ocupa la columna `col`: con un emoji, sus dos mitades, también desde la segunda. */
export function charAt(line: string, col: number): string | undefined {
  if (col < 0 || col >= line.length) return undefined;
  const start = charStart(line, col);
  return line.slice(start, start + widthAt(line, start));
}

/**
 * La columna justo después del carácter de `col` y de las marcas combinantes que lo siguen (el FE0F de ❤️), como
 * `utfc_ptr2len` de Vim.
 */
export function afterCluster(line: string, col: number): number {
  let c = col + widthAt(line, col);
  while (c < line.length && MARK.test(charAt(line, c) ?? '')) c += widthAt(line, c);
  return c;
}

/** La clase (ver `charClass`) del carácter que ocupa la columna `col` de la línea. */
export function classAtCol(line: string, col: number, big: boolean): number {
  // Una marca combinante (U+FE0F de ❤️, U+20E3 de 1️⃣, un acento suelto) va pegada al carácter de antes, como en Vim:
  // toma su clase, y `dw` sobre ❤️ no deja el FE0F suelto.
  return charClass(charAt(line, clusterStart(line, col)), big);
}

/** Cuántos caracteres hay en `text` como los cuenta Vim: un emoji es uno, y una marca combinante va con el de antes. */
export function charCount(text: string): number {
  let n = 0;
  for (let c = 0; c < text.length; c = afterCluster(text, c)) n++;
  return n;
}

/** La columna del carácter al que va pegada la marca combinante de `col` (o `col`, si no es una marca). */
export function clusterStart(line: string, col: number): number {
  let c = col;
  while (c > 0 && MARK.test(charAt(line, c) ?? '')) c = charStart(line, c - 1);
  return c;
}

function classAt(lines: string[], [r, c]: Pos, big: boolean): number {
  return classAtCol(lines[r], c, big);
}

/** Avanza un carácter (un emoji entero, con sus marcas combinantes), cruzando líneas. Devuelve null al final del buffer. */
function next(lines: string[], [r, c]: Pos): Pos | null {
  if (c < lines[r].length) return [r, afterCluster(lines[r], c)];
  if (r + 1 < lines.length) return [r + 1, 0];
  return null;
}

/** Retrocede un carácter (un emoji entero, con sus marcas combinantes), cruzando líneas. Devuelve null al principio del buffer. */
function prev(lines: string[], [r, c]: Pos): Pos | null {
  if (c > 0) return [r, clusterStart(lines[r], c - widthBefore(lines[r], c))];
  if (r > 0) return [r - 1, lines[r - 1].length];
  return null;
}

/** Una posición sobre el salto de línea, llevada al último carácter de su línea, donde queda el cursor del modo normal. */
export function onChar(lines: string[], [r, c]: Pos): Pos {
  return [r, Math.min(c, Math.max(0, lines[r].length - 1))];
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
    while (p[1] < lines[p[0]].length && classAt(lines, p, big) === start) p = [p[0], p[1] + widthAt(lines[p[0]], p[1])];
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
    p = [p[0], p[1] + widthAt(lines[p[0]], p[1])];
  }
}

/**
 * `e`: el final de la palabra (la actual si no está ya en su final, si no la siguiente). Si no hay más palabras,
 * devuelve el final del buffer (la posición del último salto de línea).
 */
export function wordEnd(lines: string[], pos: Pos, big: boolean, stayIfAtEnd = false): Pos {
  let p: Pos = pos;
  if (stayIfAtEnd && classAt(lines, p, big) !== 0) {
    const after: Pos = [p[0], afterCluster(lines[p[0]], p[1])];
    if (classAt(lines, after, big) !== classAt(lines, p, big)) return p;
  }
  const first = next(lines, p);
  if (first === null) return p;
  p = first;
  while (classAt(lines, p, big) === 0) {
    const n = next(lines, p);
    // Sin otra palabra adelante, se queda al final del buffer (en el último salto de línea): Vim deja ahí el cursor
    // en visual y, fuera de visual, en el último carácter (lo ajusta `onChar`).
    if (n === null) return p;
    p = n;
  }
  const cls = classAt(lines, p, big);
  for (;;) {
    const n = afterCluster(lines[p[0]], p[1]);
    if (n >= lines[p[0]].length || classAt(lines, [p[0], n], big) !== cls) break;
    p = [p[0], n];
  }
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
  while (p[1] > 0 && classAt(lines, [p[0], p[1] - 1], big) === cls) p = [p[0], p[1] - widthBefore(lines[p[0]], p[1])];
  return p;
}

/**
 * `ge`: el final de la palabra anterior. Devuelve null si llega al principio del buffer sin encontrarlo: Vim deja ahí
 * el cursor, en [0, 0], y termina sin fallar aunque falten vueltas de la cuenta (`bckend_word`). `ab cd` con `ge`
 * desde la `b` da [0, 0].
 */
export function wordEndBackward(lines: string[], pos: Pos, big: boolean): Pos | null {
  let p: Pos = pos;
  const cls = classAt(lines, p, big);
  if (cls !== 0) {
    while (p[1] > 0 && classAt(lines, [p[0], p[1] - 1], big) === cls) p = [p[0], p[1] - widthBefore(lines[p[0]], p[1])];
  }
  let q = prev(lines, p);
  if (q === null) return null;
  while (classAt(lines, q, big) === 0) {
    if (isEmptyLine(lines, q)) return q;
    const n = prev(lines, q);
    if (n === null) return null;
    q = n;
  }
  return q;
}

/**
 * Lo que buscan `*` y `#`, como `find_ident_at_pos` de Vim: la palabra bajo el cursor o la primera que le sigue en la
 * línea; si no queda ninguna, la cadena que no es palabra (puntuación) bajo el cursor o después. Un emoji cuenta como
 * palabra (su clase es mayor que 2). Devuelve el inicio, el fin (excluido) y si es palabra; null si no hay nada (#207).
 * Con `word` en false, todo lo que hay entre dos blancos (`<C-r><C-a>` en la línea de comandos).
 */
export function identUnderCursor(line: string, col: number, word = true): { start: number; end: number; keyword: boolean } | null {
  // Los caracteres como los ve Vim: un emoji entero, con sus marcas combinantes pegadas.
  const cells: { start: number; cls: number }[] = [];
  for (let c = 0; c < line.length; c += widthAt(line, c)) {
    if (cells.length > 0 && MARK.test(charAt(line, c) ?? '')) continue;
    cells.push({ start: c, cls: classAtCol(line, c, false) });
  }
  const end = (k: number) => (k + 1 < cells.length ? cells[k + 1].start : line.length);
  const from = cells.findIndex((_, k) => end(k) > col);
  if (from < 0) return null;
  for (const keyword of word ? [true, false] : [false]) {
    let j = from;
    // 1. Hasta el principio de una palabra (o, en la segunda vuelta, de algo que no sea blanco).
    while (j < cells.length && (cells[j].cls === 0 || (keyword && cells[j].cls === 1))) j++;
    if (j === cells.length) continue;
    // 2. Atrás, hasta el principio de esa palabra o cadena.
    const cls = cells[j].cls;
    while (j > 0 && (word ? cells[j - 1].cls === cls : cells[j - 1].cls !== 0)) j--;
    // 3. Adelante, hasta su fin: la palabra, mientras siga su clase; la cadena, hasta un blanco.
    let k = j;
    while (k + 1 < cells.length && (keyword ? cells[k + 1].cls === cls : cells[k + 1].cls !== 0)) k++;
    return { start: cells[j].start, end: end(k), keyword };
  }
  return null;
}

// ── `aw` e `iw` con cuenta ─────────────────────────────────────────────────────
// Una copia de `current_word` de Vim (textobject.c), con sus ayudantes. El cursor puede quedar sobre el fin de una
// línea (la columna `length`, el NUL de Vim), que cuenta como blanco.

interface Cursor {
  r: number;
  c: number;
}

const clsOf = (L: string[], p: Cursor, big: boolean) => classAtCol(L[p.r], p.c, big);

/** `inc()` de Vim (un carácter con sus marcas combinantes): 0 si avanzó en la línea, 2 si quedó en su fin, 1 si pasó a la siguiente y -1 al final del buffer. */
function inc(L: string[], p: Cursor): number {
  if (p.c < L[p.r].length) {
    p.c = afterCluster(L[p.r], p.c);
    return p.c < L[p.r].length ? 0 : 2;
  }
  if (p.r + 1 < L.length) {
    p.r++;
    p.c = 0;
    return 1;
  }
  return -1;
}

/** `incl()`: como `inc`, sin quedarse en el fin de una línea con texto. */
function incl(L: string[], p: Cursor): number {
  let r = inc(L, p);
  if (r >= 1 && p.c) r = inc(L, p);
  return r;
}

function dec(L: string[], p: Cursor): number {
  if (p.c > 0) {
    p.c = clusterStart(L[p.r], p.c - widthBefore(L[p.r], p.c));
    return 0;
  }
  if (p.r > 0) {
    p.r--;
    p.c = L[p.r].length;
    return 1;
  }
  return -1;
}

function decl(L: string[], p: Cursor): number {
  let r = dec(L, p);
  if (r === 1 && p.c) r = dec(L, p);
  return r;
}

/** Un carácter adelante (`incl` de Vim) o atrás (`decl`), sin quedarse en el fin de una línea con texto (lo usa `gn`). */
export function stepChar(lines: string[], [r, c]: Pos, forward: boolean): Pos {
  const p = { r, c };
  if (forward) incl(lines, p);
  else decl(lines, p);
  return [p.r, p.c];
}

function oneLeft(L: string[], p: Cursor): boolean {
  if (p.c === 0) return false;
  p.c = clusterStart(L[p.r], p.c - widthBefore(L[p.r], p.c));
  return true;
}

/** Al principio de la palabra o de los blancos del cursor, sin salir de la línea. */
function backInLine(L: string[], p: Cursor, big: boolean): void {
  const start = clsOf(L, p, big);
  while (p.c > 0) {
    p.c = clusterStart(L[p.r], p.c - widthBefore(L[p.r], p.c));
    if (clsOf(L, p, big) !== start) {
      p.c = afterCluster(L[p.r], p.c);
      return;
    }
  }
}

/** `skip_chars()`: avanza (o retrocede) mientras siga la misma clase; true si se acabó el buffer. */
function skipClass(L: string[], p: Cursor, cls: number, big: boolean, back = false): boolean {
  while (clsOf(L, p, big) === cls) if ((back ? dec(L, p) : inc(L, p)) === -1) return true;
  return false;
}

/** `end_word()` de una palabra, con `stop` y `empty`: al final de una palabra se queda ahí. */
function endWordOnce(L: string[], p: Cursor, big: boolean): boolean {
  const start = clsOf(L, p, big);
  if (inc(L, p) === -1) return false;
  if (clsOf(L, p, big) === start && start !== 0) {
    if (skipClass(L, p, start, big)) return false;
  } else if (start === 0) {
    while (clsOf(L, p, big) === 0) {
      if (p.c === 0 && L[p.r].length === 0) return true;
      if (inc(L, p) === -1) return false;
    }
    if (skipClass(L, p, clsOf(L, p, big), big)) return false;
  }
  dec(L, p);
  return true;
}

/** `fwd_word()` de una palabra que se detiene en el fin de la línea. */
function fwdWordOnce(L: string[], p: Cursor, big: boolean): boolean {
  const start = clsOf(L, p, big);
  const lastLine = p.r === L.length - 1;
  let i = inc(L, p);
  if (i === -1 || (i >= 1 && lastLine)) return false;
  if (i >= 1) return true;
  if (start !== 0) {
    while (clsOf(L, p, big) === start) {
      i = inc(L, p);
      if (i !== 0) return true;
    }
  }
  while (clsOf(L, p, big) === 0) {
    if (p.c === 0 && L[p.r].length === 0) break;
    i = inc(L, p);
    if (i !== 0) return true;
  }
  return true;
}

/** Lo que arma `wordObjectCount`: el rango, o dónde quedó el cursor si no había tantas palabras. */
export type WordObject = { start: Pos; end: Pos; inclusive: boolean } | { failedAt: Pos };

/**
 * El rango de `{count}aw` o `{count}iw` desde el cursor, como lo arma Vim: con `iw`, cada palabra y cada tramo de
 * blancos cuenta por uno; con `aw`, cada palabra con sus blancos. Puede cruzar líneas. Si no hay tantas, falla, y
 * como en Vim el cursor queda donde llegó buscándolas.
 */
export function wordObjectCount(L: string[], [r, c]: Pos, big: boolean, around: boolean, count: number): WordObject {
  const p: Cursor = { r, c };
  const failed = (): WordObject => ({ failedAt: [p.r, p.c] });
  backInLine(L, p, big);
  let start: Pos = [p.r, p.c];
  let inclusive = true;
  let includeWhite = false;
  if ((clsOf(L, p, big) === 0) === around) {
    if (!endWordOnce(L, p, big)) return failed();
  } else {
    fwdWordOnce(L, p, big);
    if (p.c === 0) decl(L, p);
    else oneLeft(L, p);
    includeWhite = around;
  }
  for (let n = count - 1; n > 0; n--) {
    inclusive = true;
    if (incl(L, p) === -1) return failed();
    if (around !== (clsOf(L, p, big) === 0)) {
      if (!fwdWordOnce(L, p, big) && n > 1) return failed();
      // Si quedó justo pasado un salto de línea, el primer carácter de esa línea no entra.
      if (!oneLeft(L, p)) inclusive = false;
    } else if (!endWordOnce(L, p, big)) return failed();
  }
  // Sin blancos al final, `aw` se lleva los de antes (no la sangría): así `daw` en la última palabra de una frase
  // no deja un blanco de más.
  if (includeWhite && (clsOf(L, p, big) !== 0 || (p.c === 0 && !inclusive))) {
    const q: Cursor = { r: start[0], c: start[1] };
    if (oneLeft(L, q)) {
      backInLine(L, q, big);
      if (clsOf(L, q, big) === 0 && q.c > 0) start = [q.r, q.c];
    }
  }
  return { start, end: [p.r, p.c], inclusive };
}

/** `bck_word()` de una palabra, con `stop`: al principio de una palabra va al principio de la anterior. */
function bckWordOnce(L: string[], p: Cursor, big: boolean): boolean {
  const start = clsOf(L, p, big);
  if (dec(L, p) === -1) return false;
  if (start === clsOf(L, p, big) || start === 0) {
    while (clsOf(L, p, big) === 0) {
      if (p.c === 0 && L[p.r].length === 0) return true;
      if (dec(L, p) === -1) return true;
    }
    if (skipClass(L, p, clsOf(L, p, big), big, true)) return true;
  }
  inc(L, p);
  return true;
}

/**
 * `bckend_word()` de una palabra, con `eol`: al fin de la palabra anterior, sin pasar a la línea de arriba. Falla
 * solo si ya estaba al principio del buffer.
 */
function bckendWordOnce(L: string[], p: Cursor, big: boolean): boolean {
  const start = clsOf(L, p, big);
  let i = dec(L, p);
  if (i === -1) return false;
  if (i === 1) return true;
  if (start !== 0) {
    while (clsOf(L, p, big) === start) {
      i = dec(L, p);
      if (i !== 0) return true;
    }
  }
  while (clsOf(L, p, big) === 0) {
    if (p.c === 0 && L[p.r].length === 0) return true;
    i = dec(L, p);
    if (i !== 0) return true;
  }
  return true;
}

const cmpPos = (a: Pos, b: Pos): number => a[0] - b[0] || a[1] - b[1];

/**
 * Lo que arma `wordObjectVisual`: la selección nueva. Si falló, el cursor quedó donde llegó buscando, y el ancla ya
 * puede haber pasado al principio del primer objeto, como en Vim.
 */
export type WordSelection = { anchor: Pos; cursor: Pos; failed: boolean };

/**
 * `aw` e `iw` en visual, como `current_word` de Vim con 'selection' inclusive. Si la selección es de un solo
 * carácter, elige el objeto bajo el cursor (como con un operador) y cuenta uno; si no, cada cuenta agrega un objeto
 * hacia donde está el cursor: adelante si está después del ancla, atrás si está antes. El cursor puede quedar sobre
 * el salto de línea. Si no hay tantos objetos, falla (ver `WordSelection`).
 */
export function wordObjectVisual(
  L: string[],
  anchor: Pos,
  cursor: Pos,
  big: boolean,
  around: boolean,
  count: number,
): WordSelection {
  const p: Cursor = { r: cursor[0], c: cursor[1] };
  let a: Pos = anchor;
  const failed = (): WordSelection => ({ anchor: a, cursor: [p.r, p.c], failed: true });
  let start: Pos = anchor;
  let inclusive = true;
  let includeWhite = false;
  let n = count;
  if (cmpPos(cursor, anchor) === 0) {
    backInLine(L, p, big);
    start = [p.r, p.c];
    if ((clsOf(L, p, big) === 0) === around) {
      if (!endWordOnce(L, p, big)) return failed();
    } else {
      fwdWordOnce(L, p, big);
      if (p.c === 0) decl(L, p);
      else oneLeft(L, p);
      includeWhite = around;
    }
    a = start;
    n--;
  }
  for (; n > 0; n--) {
    inclusive = true;
    if (cmpPos([p.r, p.c], a) < 0) {
      // Con el cursor al principio de la selección, se agranda hacia atrás.
      if (decl(L, p) === -1) return failed();
      if (around !== (clsOf(L, p, big) !== 0)) {
        if (!bckWordOnce(L, p, big)) return failed();
      } else {
        if (!bckendWordOnce(L, p, big)) return failed();
        incl(L, p);
      }
    } else {
      if (incl(L, p) === -1) return failed();
      if (around !== (clsOf(L, p, big) === 0)) {
        if (!fwdWordOnce(L, p, big) && n > 1) return failed();
        if (!oneLeft(L, p)) inclusive = false;
      } else if (!endWordOnce(L, p, big)) return failed();
    }
  }
  if (includeWhite && (clsOf(L, p, big) !== 0 || (p.c === 0 && !inclusive))) {
    const q: Cursor = { r: start[0], c: start[1] };
    if (oneLeft(L, q)) {
      backInLine(L, q, big);
      if (clsOf(L, q, big) === 0 && q.c > 0) a = [q.r, q.c];
    }
  }
  return { anchor: a, cursor: [p.r, p.c], failed: false };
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

/** Si el carácter de la columna `col` tiene delante un número impar de `\` seguidos. */
function isEscaped(line: string, col: number): boolean {
  let n = 0;
  while (col - n - 1 >= 0 && line[col - n - 1] === '\\') n++;
  return n % 2 === 1;
}

export function bracketPair(ch: string): [string, string] | null {
  return PAIRS[ch] ?? null;
}

/**
 * Desde un paréntesis, el que le corresponde (para `%` y para cerrar `i(`). Sigue a `findmatchlimit` de Vim con
 * 'cpoptions' sin `%`: lo que está entre comillas dobles no cuenta, salvo que la línea tenga un número impar de
 * ellas (no se sabe qué está adentro) o que se parta de adentro de unas; una comilla precedida de un número impar de
 * `\` no abre ni cierra, y una línea que termina en `\` sigue en la siguiente. Los caracteres entre comillas
 * simples (`'('`, `'\)'`) se saltan. Sin `M` en 'cpoptions', un paréntesis escapado (`\(`, con un número impar de `\`)
 * solo empareja con otro escapado: `escaped` dice cuál se busca (para `%`, el del punto de partida; para `i(`, no).
 */
export function matchBracket(lines: string[], pos: Pos, escaped = isEscaped(lines[pos[0]], pos[1])): Pos | null {
  const ch = lines[pos[0]][pos[1]];
  const pair = PAIRS[ch];
  if (!pair || ch === 'b' || ch === 'B') return null;
  return scanBracket(lines, pos, pair[0], pair[1], ch === pair[1], escaped);
}

/**
 * El primer `open` (hacia atrás) o `close` (hacia adelante) sin pareja desde `pos`, sin mirar lo que hay en `pos`:
 * `[(`, `[{`, `])` y `]}` de Vim, que llaman a `findmatchlimit` con el carácter que buscan. Cuenta y salta lo mismo
 * que `%`, y salta los escapados (`\(`), como Vim cuando no parte de un paréntesis.
 */
export function unmatchedBracket(lines: string[], pos: Pos, open: string, close: string, backwards: boolean): Pos | null {
  return scanBracket(lines, pos, open, close, backwards, false);
}

function scanBracket(lines: string[], pos: Pos, open: string, close: string, backwards: boolean, escaped: boolean): Pos | null {
  // Lo que suma uno a la cuenta: el mismo carácter del que parte `%`; el que se busca vale cuando la cuenta es cero.
  const ch = backwards ? close : open;
  let [r, c] = pos;
  let line = lines[r];
  let doQuotes = -1; // -1: la línea todavía no se contó; 1: número par de comillas; 0: impar
  let inquote = false;
  let startInQuotes: boolean | null = null; // null: todavía no se sabe (el MAYBE de Vim)
  let count = 0;
  for (;;) {
    if (backwards) {
      if (c === 0) {
        if (r === 0) return null;
        line = lines[--r];
        c = line.length;
        doQuotes = -1;
      } else c--;
    } else if (c >= line.length) {
      if (r === lines.length - 1) return null;
      line = lines[++r];
      c = 0;
      doQuotes = -1;
    } else c++;

    if (doQuotes === -1) {
      // Cuenta las comillas de la línea, sin las de `\"` ni `'"'`. `atStart` copia a Vim tal cual: vale 1 si hasta el
      // punto de partida hay un número par (su cuenta parte de -1), y -1 si no llegó a mirarlo.
      let quotes = 0;
      let atStart = -1;
      for (let i = 0; i < line.length; i++) {
        if (i === c + (backwards ? 1 : 0)) atStart = quotes % 2 === 0 ? 1 : 0;
        if (line[i] === '"' && (i === 0 || line[i - 1] !== "'" || line[i + 1] !== "'")) quotes++;
        if (line[i] === '\\' && i + 1 < line.length) i++;
      }
      doQuotes = quotes % 2 === 0 ? 1 : 0;
      if (!doQuotes) {
        inquote = false;
        if (line.endsWith('\\')) {
          doQuotes = 1;
          if (startInQuotes === null) {
            inquote = true;
            startInQuotes = true;
          } else if (backwards) inquote = true;
        }
        if (r > 0 && lines[r - 1].endsWith('\\')) {
          doQuotes = 1;
          if (startInQuotes === null) {
            inquote = atStart !== 0;
            if (inquote) startInQuotes = true;
          } else if (!backwards) inquote = true;
        }
      }
    }
    if (startInQuotes === null) startInQuotes = false;

    const k = line[c];
    if (k === undefined) {
      // Fin de línea sin `\`: se sale de las comillas.
      if (c === 0 || line[c - 1] !== '\\') {
        inquote = false;
        startInQuotes = false;
      }
    } else if (k === '"') {
      if (doQuotes) {
        let b = c - 1;
        while (b >= 0 && line[b] === '\\') b--;
        if ((c - 1 - b) % 2 === 0) {
          inquote = !inquote;
          startInQuotes = false;
        }
      }
    } else if (k === "'") {
      if (backwards) {
        if (c > 1) {
          if (line[c - 2] === "'") c -= 2;
          else if (line[c - 2] === '\\' && c > 2 && line[c - 3] === "'") c -= 3;
        }
      } else if (c + 1 < line.length) {
        if (line[c + 1] === '\\' && c + 2 < line.length && line[c + 3] === "'") c += 3;
        else if (line[c + 2] === "'") c += 2;
      }
    } else if ((!inquote || startInQuotes) && (k === open || k === close) && isEscaped(line, c) === escaped) {
      if (k === ch) count++;
      else if (count === 0) return [r, c];
      else count--;
    }
  }
}

/** El par de paréntesis que encierra al cursor (o, si no hay, el siguiente), para `i(`, `a{`, etc. */
export function enclosingPair(
  lines: string[],
  pos: Pos,
  open: string,
  close: string,
  count = 1,
  exclude = false,
  forward = true,
): [Pos, Pos] | null {
  // Como `current_block`, que busca con 'cpoptions' en `%`: las comillas no cuentan, pero un paréntesis escapado
  // (`\(`) no es de los que se buscan.
  const at = (q: Pos) => (isEscaped(lines[q[0]], q[1]) ? '' : lines[q[0]][q[1]]);
  let p: Pos | null = pos;
  let depth = 0;
  let start: Pos | null = null;
  // Sobre una apertura escapada (`\(`), Vim avanza una columna igual que sobre una que no lo está, y busca desde ahí:
  // hacia atrás, sin contar el `\(`; hacia adelante, sin ver el `(` que lo sigue.
  const escapedOpen = lines[pos[0]][pos[1]] === open && at(pos) !== open;
  if (escapedOpen) pos = [pos[0], pos[1] + 1];
  // Si el cursor está sobre la apertura, ya está; sobre el cierre, se busca hacia atrás sin contarlo: la primera
  // apertura sin cerrar es la suya (antes se contaba dos veces y salía el par de afuera).
  // Con `exclude` (desde una selección visual), lo que está en `pos` no cuenta, como en `findmatch` de Vim.
  if (!exclude && !escapedOpen && at(pos) === open) start = pos;
  else {
    if (exclude || lines[pos[0]][pos[1]] === close) p = prev(lines, pos);
    while (p !== null) {
      const c = at(p);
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
  const enclosed = start !== null;
  // Con cuenta, el que encierra a ese, y así: `d2i(` vacía el paréntesis de afuera.
  for (let n = 1; start !== null && n < count; n++) {
    let q = prev(lines, start);
    let level = 0;
    start = null;
    for (; q !== null; q = prev(lines, q)) {
      const c = at(q);
      if (c === close) level++;
      else if (c === open) {
        if (level === 0) {
          start = q;
          break;
        }
        level--;
      }
    }
  }
  // Si ninguno lo encierra, Vim 9.1 (`current_block`) busca hacia adelante el siguiente que abre, también en otras
  // líneas: un cierre suelto en el camino empareja la próxima apertura, que no cuenta. Con cuenta, cada búsqueda
  // parte de la apertura anterior, así que `d2i(` vacía el siguiente que viene, adentro o al lado.
  if (!enclosed) {
    if (!forward) return null;
    let from: Pos = pos;
    for (let n = 0; n < count; n++) {
      let q = next(lines, from);
      let level = 0;
      start = null;
      for (; q !== null; q = next(lines, q)) {
        const c = at(q);
        if (c === close) level++;
        else if (c === open) {
          if (level === 0) {
            start = q;
            break;
          }
          level--;
        }
      }
      if (start === null) return null;
      from = start;
    }
  }
  const end = start === null ? null : matchBracket(lines, start, false);
  if (start === null || end === null) return null;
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

/** El primer carácter que no es espacio ni tab (`skipwhite` de Vim: un salto de página o un espacio duro sí cuentan). */
export function firstNonBlank(line: string): number {
  const m = /[^ \t]/.exec(line);
  return m ? m.index : Math.max(0, line.length - 1);
}

export function indentOf(line: string): string {
  return /^[ \t]*/.exec(line)![0];
}

/**
 * Cuántas unidades UTF-16 ocupa el carácter que termina justo antes de `col`: 2 si es un carácter fuera del plano
 * básico (un emoji, un par sustituto), 1 si no. Las columnas del motor van en UTF-16, y Vim nunca deja el cursor entre
 * las dos mitades de un carácter.
 */
export function widthBefore(line: string, col: number): number {
  return col > 1 && /[\uDC00-\uDFFF]/.test(line[col - 1]) && /[\uD800-\uDBFF]/.test(line[col - 2]) ? 2 : 1;
}

/** Cuántas unidades UTF-16 ocupa el carácter que empieza en `col` (ver `widthBefore`). */
export function widthAt(line: string, col: number): number {
  return /[\uD800-\uDBFF]/.test(line[col] ?? '') && /[\uDC00-\uDFFF]/.test(line[col + 1] ?? '') ? 2 : 1;
}

/**
 * La columna del carácter que se ve en la columna `screen` de la pantalla, desde 0, como `coladvance` de Vim: un tab
 * llega hasta el próximo múltiplo de 8 y un emoji ocupa dos. Si la línea no llega tan lejos, su largo.
 */
export function colAtScreen(line: string, screen: number): number {
  let seen = 0;
  for (let c = 0; c < line.length; c += widthAt(line, c)) {
    seen += cellsAt(line, c, seen);
    if (seen > screen) return c;
  }
  return line.length;
}

/** La columna de la pantalla, desde 0, donde empieza el carácter `col`; con `end`, la última que ocupa. */
export function screenAt(line: string, col: number, end = false): number {
  let seen = 0;
  let c = 0;
  for (; c < Math.min(col, line.length); c += widthAt(line, c)) seen += cellsAt(line, c, seen);
  return end && c < line.length ? seen + cellsAt(line, c, seen) - 1 : seen;
}

/** Lo que un bloque de columnas `left` a `right` (de la pantalla, incluidas) toma de una línea. */
export interface BlockSlice {
  /** Los caracteres que el bloque toca, enteros: `line.slice(from, to)`. */
  from: number;
  to: number;
  /** Las columnas de ese primer carácter que quedan antes del bloque, y las del último que quedan después. */
  before: number;
  after: number;
  /** La línea termina antes del bloque. */
  short: boolean;
  /** Los caracteres que empiezan dentro del bloque y, si se copian, los espacios que valen los que quedan a medias. */
  inner: [number, number];
  pad: [number, number];
}

/**
 * Como `block_prep` de Vim: un tab o un emoji a medias dentro del bloque cuenta entero para borrar o reemplazar (lo que
 * sobra queda en espacios) y, para copiar, vale espacios.
 */
export function blockSlice(line: string, left: number, right: number): BlockSlice {
  let c = 0;
  let seen = 0;
  let cells = 0;
  while (c < line.length && (cells = cellsAt(line, c, seen)) + seen <= left) {
    seen += cells;
    c += widthAt(line, c);
  }
  const width = right - left + 1;
  if (c >= line.length) {
    return { from: c, to: c, before: 0, after: 0, short: seen < left, inner: [c, c], pad: [seen < left ? width : 0, 0] };
  }
  const from = c;
  const before = left - seen;
  let start = from;
  let lead = 0;
  if (before > 0) {
    // El primer carácter empieza antes del bloque: adentro solo está el resto.
    lead = Math.min(seen + cells - 1, right) - left + 1;
    start = afterCluster(line, from);
  }
  let end = start;
  let last = from;
  while (c < line.length && seen <= right) {
    last = c;
    cells = cellsAt(line, c, seen);
    seen += cells;
    c = afterCluster(line, c);
    if (seen - 1 <= right) end = Math.max(start, c);
  }
  const after = Math.max(0, seen - 1 - right);
  const tail = after > 0 && last >= start ? cells - after : 0;
  return { from, to: c, before, after, short: false, inner: [start, end], pad: [lead, tail] };
}

/**
 * Mete `text` en la columna `screen` de la pantalla, como `block_insert` de Vim: rellena una línea corta y parte en
 * espacios un tab que cae a medias. Un emoji no se puede partir: el texto va antes de él, con los espacios que falten.
 */
export function insertAtScreen(line: string, screen: number, text: string): string {
  const at = colAtScreen(line, screen);
  const start = screenAt(line, at);
  const head = line.slice(0, at) + ' '.repeat(screen - start) + text;
  if (start === screen || line[at] !== '\t') return head + line.slice(at);
  return head + ' '.repeat(screenAt(line, at, true) + 1 - screen) + line.slice(at + 1);
}

/**
 * Lo que `do_put` de Vim cree que mide una pieza de un bloque al calcular los espacios que la completan: cuenta por bytes,
 * así que un tab vale ocho y cada byte de más de un carácter, cuatro (como se vería suelto, `<a9>`). Por eso en Vim una
 * pieza con una `é` o un emoji casi nunca lleva espacios.
 */
export function putCells(piece: string): number {
  let cells = 0;
  for (const ch of piece) cells += ch === '\t' ? 8 : cellsAt(ch, 0, 0) + 4 * (new TextEncoder().encode(ch).length - 1);
  return cells;
}

/** Los caracteres que ocupan dos columnas: los emojis y las letras de Asia oriental. */
const WIDE = /^(?:\p{Emoji_Presentation}|(?=[\u{1f000}-\u{1ffff}])\p{Extended_Pictographic}|[\u{20000}-\u{3fffd}\u1100-\u115f\u2e80-\u303e\u3041-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6])/u;

const CONTROL = /[\x00-\x08\x0a-\x1f\x7f-\x9f]/;

/** Los caracteres de control de un texto, como los muestra Vim: Esc es `^[` y el de una tecla especial, `<80>`. */
export function showControl(text: string): string {
  return text.replace(new RegExp(CONTROL, 'g'), (ch) => {
    const code = ch.charCodeAt(0);
    return code >= 0x80 ? `<${code.toString(16)}>` : `^${String.fromCharCode(code ^ 0x40)}`;
  });
}

/** Cuántas columnas de la pantalla ocupa el carácter `col` si empieza en la columna `screen`. */
export function cellsAt(line: string, col: number, screen: number): number {
  if (line[col] === '\t') return 8 - (screen % 8);
  if (CONTROL.test(line[col] ?? '')) return showControl(line[col]).length;
  // Una marca combinante no ocupa columna: se dibuja sobre el carácter de antes (`j` y el borde de un bloque no caen en
  // el FE0F de ❤️, #207).
  if (col > 0 && MARK.test(line[col])) return 0;
  return line[col] >= '\u1100' && WIDE.test(line.slice(col, col + 2)) ? 2 : 1;
}

/** La columna donde empieza el carácter que ocupa `col`: una menos si `col` cae en la segunda mitad de un emoji. */
export function charStart(line: string, col: number): number {
  return col > 0 && col < line.length && widthAt(line, col - 1) === 2 ? col - 1 : col;
}

/**
 * La columna `n` caracteres después de `col`, sin pasar del final de la línea. Un emoji es un carácter, no dos, y las
 * marcas combinantes van con el carácter de antes (el FE0F de ❤️, un acento suelto), como `utfc_ptr2len` de Vim: `l`
 * no se detiene sobre ellas y `x` no las deja sueltas (#207).
 */
export function charsAfter(line: string, col: number, n: number): number {
  let c = col;
  for (let i = 0; i < n && c < line.length; i++) c = afterCluster(line, c);
  return Math.min(c, line.length);
}

/** La columna `n` caracteres antes de `col`, sin pasar de la columna 0 (con sus marcas, como `charsAfter`). */
export function charsBefore(line: string, col: number, n: number): number {
  let c = col;
  for (let i = 0; i < n && c > 0; i++) c = clusterStart(line, c - widthBefore(line, c));
  return Math.max(0, c);
}
