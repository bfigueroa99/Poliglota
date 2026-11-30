// El Crucigrama de regex, sin React: qué es una pista, cuándo se cumple, cuándo está resuelto y cuántas estrellas da.
//
// Las reglas (las mismas que cuenta `howTo`):
// - Cada casilla lleva una letra de la A a la Z (`ALPHABET`). Las minúsculas se pasan a mayúsculas y las tildes se
//   quitan; cualquier otra cosa no entra.
// - Una fila se lee de izquierda a derecha y una columna de arriba abajo. Cumple una pista si la calza entera, como
//   `^(?:pista)$` con `RegExp` de JavaScript y sin banderas.
// - Una pista está incompleta mientras a su línea le falte una letra; con todas, se cumple o no se cumple.
// - Está resuelto cuando todas las pistas se cumplen. Cada crucigrama tiene una sola solución (lo revisan las pruebas
//   con `solutions`, en `solver.ts`), así que eso es lo mismo que llegar a la guardada.
// - Estrellas: tres sin revelar casillas, dos con una revelada, una con más.

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';

/** Lo que entra en una casilla. Las pruebas buscan soluciones sobre este mismo alfabeto. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface RegexClue {
  /** La expresión, tal como se muestra. Se calza contra la línea entera. */
  pattern: string;
  /** Qué pide, en lenguaje simple: «una o más consonantes». Se muestra al resolver, tras «`pista` =». */
  explain: string;
}

export interface RegexPuzzle extends PuzzleDef {
  /** Qué practica, en pocas palabras: «alternativas y clases». Se muestra bajo el título. */
  focus: string;
  /** Las pistas de cada fila (una o dos), de arriba abajo. */
  rows: RegexClue[][];
  /** Las pistas de cada columna (una o dos), de izquierda a derecha. */
  cols: RegexClue[][];
  /** La única solución, una cadena por fila. */
  solution: string[];
}

/** Las letras del tablero, por fila. Una casilla vacía es ''. */
export type Grid = string[][];

/** Cumplida, incumplida o incompleta (a su línea le falta alguna letra). */
export type ClueState = 'ok' | 'bad' | 'incomplete';

export type LineKind = 'row' | 'col';

export interface ClueStates {
  rows: ClueState[][];
  cols: ClueState[][];
}

const compiled = new Map<string, RegExp>();

/** La pista como `RegExp` que calza la línea entera. Lanza si la pista no es una expresión válida. */
export function compile(pattern: string): RegExp {
  let re = compiled.get(pattern);
  if (!re) {
    re = new RegExp(`^(?:${pattern})$`);
    compiled.set(pattern, re);
  }
  return re;
}

export function matches(pattern: string, text: string): boolean {
  return compile(pattern).test(text);
}

export function size(puzzle: RegexPuzzle): { rows: number; cols: number } {
  return { rows: puzzle.rows.length, cols: puzzle.cols.length };
}

export function emptyGrid(puzzle: RegexPuzzle): Grid {
  const { rows, cols } = size(puzzle);
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
}

/** Las casillas de una línea, en orden de lectura: la fila de izquierda a derecha, la columna de arriba abajo. */
export function lineCells(grid: Grid, kind: LineKind, index: number): string[] {
  return kind === 'row' ? [...grid[index]] : grid.map((row) => row[index]);
}

export function clueState(pattern: string, cells: string[]): ClueState {
  if (cells.some((c) => c === '')) return 'incomplete';
  return matches(pattern, cells.join('')) ? 'ok' : 'bad';
}

export function clueStates(puzzle: RegexPuzzle, grid: Grid): ClueStates {
  return {
    rows: puzzle.rows.map((clues, r) => clues.map((clue) => clueState(clue.pattern, lineCells(grid, 'row', r)))),
    cols: puzzle.cols.map((clues, c) => clues.map((clue) => clueState(clue.pattern, lineCells(grid, 'col', c)))),
  };
}

/** El estado de una línea con todas sus pistas: incumplida si una falla, incompleta si falta, cumplida si no. */
export function lineState(states: ClueState[]): ClueState {
  if (states.includes('bad')) return 'bad';
  if (states.includes('incomplete')) return 'incomplete';
  return 'ok';
}

export interface StateChange {
  kind: LineKind;
  /** La fila o la columna, desde 0. */
  line: number;
  clue: RegexClue;
  state: ClueState;
}

/**
 * Las pistas que pasaron a cumplirse o a no cumplirse: lo que se anuncia después de una letra. Que una pista vuelva a
 * estar incompleta (al borrar) no se anuncia.
 */
export function stateChanges(puzzle: RegexPuzzle, before: ClueStates, after: ClueStates): StateChange[] {
  const out: StateChange[] = [];
  for (const kind of ['row', 'col'] as const) {
    const lines = kind === 'row' ? puzzle.rows : puzzle.cols;
    const was = kind === 'row' ? before.rows : before.cols;
    const now = kind === 'row' ? after.rows : after.cols;
    lines.forEach((clues, line) =>
      clues.forEach((clue, k) => {
        const state = now[line][k];
        if (state !== was[line][k] && state !== 'incomplete') out.push({ kind, line, clue, state });
      }),
    );
  }
  return out;
}

export function isSolved(puzzle: RegexPuzzle, grid: Grid): boolean {
  const states = clueStates(puzzle, grid);
  return [...states.rows, ...states.cols].every((line) => line.every((s) => s === 'ok'));
}

/**
 * Una tecla o lo que escribió el teclado del teléfono, como letra de la casilla: en mayúscula y sin tilde
 * (`á` → `A`, `ñ` → `N`). Lo que no es una letra de la A a la Z devuelve null.
 */
export function normalizeLetter(input: string): string | null {
  const plain = input.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  return plain.length === 1 && ALPHABET.includes(plain) ? plain : null;
}

export function starsFor(reveals: number): 1 | 2 | 3 {
  if (reveals <= 0) return 3;
  return reveals === 1 ? 2 : 1;
}

export function resultFor(reveals: number): PuzzleResult {
  return {
    stars: starsFor(reveals),
    detail: reveals === 0 ? 'sin revelar casillas' : plural(reveals, 'casilla revelada', 'casillas reveladas'),
  };
}

/**
 * La casilla que «Revelar una casilla» llena: la preferida (la última que tuvo el foco) si todavía no tiene su letra;
 * si no, la primera en orden de lectura que no la tenga. Las ya reveladas no cuentan. Null si no queda ninguna.
 */
export function cellToReveal(
  puzzle: RegexPuzzle,
  grid: Grid,
  revealed: boolean[][],
  preferred?: [number, number],
): [number, number] | null {
  const pending = (r: number, c: number) => !revealed[r][c] && grid[r][c] !== puzzle.solution[r][c];
  if (preferred && pending(preferred[0], preferred[1])) return preferred;
  const { rows, cols } = size(puzzle);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (pending(r, c)) return [r, c];
  return null;
}

/**
 * Los tramos de una pista entre los que puede cortarse el renglón: después de cada `]`, `)`, `|` o cuantificador,
 * nunca dentro de una clase ni de un grupo. En una columna angosta, `[AEIOU]+[^A-V]` se parte en `[AEIOU]+` y
 * `[^A-V]`, no en cualquier letra.
 */
export function patternChunks(pattern: string): string[] {
  const chunks: string[] = [];
  let current = '';
  let inClass = false;
  let depth = 0;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    // También se puede cortar antes de una clase o un grupo que empieza después de una letra suelta: `I[^AEIOU]`.
    if (!inClass && depth === 0 && (ch === '[' || ch === '(') && current !== '') {
      chunks.push(current);
      current = '';
    }
    current += ch;
    if (ch === '\\' && i + 1 < pattern.length) {
      current += pattern[++i];
      continue;
    }
    if (inClass) {
      if (ch === ']') inClass = false;
      else continue;
    } else if (ch === '[') {
      inClass = true;
      continue;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
    }
    if (depth > 0) continue;
    // Un cuantificador queda pegado a lo que repite: se corta después de él, no antes.
    const next = pattern[i + 1];
    if (next && '+*?'.includes(next)) continue;
    if (ch === ']' || ch === ')' || ch === '|' || '+*?'.includes(ch)) {
      chunks.push(current);
      current = '';
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
