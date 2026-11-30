// El Laberinto Vim, sin React: el laberinto es el texto del editor y el motor Vim de verdad (`vim/engine.ts`) mueve
// el cursor. Aquí se decide qué tecla vale, qué es un choque, qué moneda se recoge y cuándo se termina.
//
// Las reglas (las mismas que cuenta `howTo`):
// - Solo cuenta dónde queda el cursor después de cada tecla. Un salto (`5l`, `w`, `f*`, `%`, `G`) pasa por encima
//   de lo que haya en medio: no choca con las paredes que vuela ni recoge las monedas que sobrevuela.
// - Si una tecla dejaría el cursor sobre una pared, es un choque: la tecla no se aplica y no cuenta. El choque se
//   anota aparte; no quita estrellas.
// - Solo se mueve: una tecla que no está en la lista del laberinto, o que editaría el texto, no se aplica.

import type { Pos } from '../../core/types';
import { plural } from '../../ui/plural';
import { Vim } from '../../vim/engine';
import type { PuzzleDef, PuzzleResult } from '../types';

export const WALL = '#';
export const COIN = '*';
export const EXIT = 'S';

export interface LaberintoDef extends PuzzleDef {
  /**
   * El laberinto, una fila por elemento y todas del mismo largo: `#` pared; espacio o `.` camino; `*` moneda;
   * `S` la salida (una sola). Cualquier otro carácter es camino (los paréntesis, por ejemplo, para `%`).
   */
  rows: string[];
  /** Dónde empieza el cursor: [fila, columna], desde 0. */
  cursor: Pos;
  /** Las teclas de la mejor solución: las pruebas comprueban con un buscador que no hay una más corta. */
  par: number;
  /** Una solución de `par` teclas, en la notación de Vim de la app (`3jf*;G`). Las pruebas la juegan. */
  solution: string;
  /**
   * Las teclas que valen en modo normal. Los dígitos `1`…`9` habilitan los conteos (y con ellos el `0` de `10j`);
   * el `0` suelto, el que va al comienzo de la línea, se habilita aparte. Esc y el carácter que piden `f` y `t`
   * valen siempre.
   */
  allowed: string[];
  /** Una frase para el jugador: qué practica este laberinto. Mini-markdown. */
  tip: string;
}

/** El laberinto ya leído: el texto del editor y dónde está cada cosa. */
export interface Maze {
  text: string;
  lines: string[];
  cursor: Pos;
  exit: Pos;
  /** Las monedas, de arriba abajo y de izquierda a derecha. El bit i de `Run.got` es la moneda i. */
  coins: Pos[];
}

export function parseMaze(def: Pick<LaberintoDef, 'rows' | 'cursor'>): Maze {
  const coins: Pos[] = [];
  let exit: Pos = [-1, -1];
  def.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === COIN) coins.push([r, c]);
      if (ch === EXIT) exit = [r, c];
    });
  });
  return { text: def.rows.join('\n'), lines: def.rows, cursor: def.cursor, exit, coins };
}

export const cellAt = (maze: Maze, [r, c]: Pos): string | undefined => maze.lines[r]?.[c];
export const isWall = (maze: Maze, pos: Pos): boolean => cellAt(maze, pos) === WALL;
export const samePos = (a: Pos, b: Pos): boolean => a[0] === b[0] && a[1] === b[1];
export const allCoins = (maze: Maze): number => 2 ** maze.coins.length - 1;

/** Las monedas recogidas después de quedar en `pos`. */
export function collect(maze: Maze, got: number, pos: Pos): number {
  const i = maze.coins.findIndex((c) => samePos(c, pos));
  return i < 0 ? got : got | (1 << i);
}

/** Cuántas monedas quedan por recoger. */
export function coinsLeft(maze: Maze, got: number): number {
  return maze.coins.filter((_, i) => !(got & (1 << i))).length;
}

const TAKES_ARG = new Set(['f', 'F', 't', 'T']);
const isDigit = (k: string | undefined) => k !== undefined && /^[0-9]$/.test(k);

/**
 * Si el laberinto deja usar la tecla, con `pending` las teclas de un comando a medio escribir. Esc vale siempre
 * (cancela lo que haya a medias) y el carácter que piden `f` y `t`, también.
 */
export function keyAllowed(allowed: readonly string[], pending: readonly string[], key: string): boolean {
  if (key === 'Esc') return true;
  const last = pending[pending.length - 1];
  if (last !== undefined && TAKES_ARG.has(last)) return [...key].length === 1;
  // Después de un dígito, el 0 es parte del conteo (`10j`), no el movimiento al comienzo de la línea.
  if (key === '0' && isDigit(last)) return allowed.includes('1');
  return allowed.includes(key);
}

/** El motor en el estado que dejan esas teclas, desde el comienzo del laberinto. */
export function replay(maze: Maze, keys: readonly string[]): Vim {
  const vim = new Vim(maze.text, maze.cursor);
  for (const k of keys) vim.feed(k);
  return vim;
}

/** Una partida: lo que el jugador lleva hecho. */
export interface Run {
  /** Las teclas aceptadas, en orden: son las que recibió el motor del editor (y las que cuentan contra el par). */
  keys: string[];
  /** Las monedas recogidas, un bit por moneda en el orden de `Maze.coins`. */
  got: number;
  bumps: number;
  cursor: Pos;
  /** Quedó en modo normal, sin comando a medias, con todas las monedas y sobre la salida. */
  solved: boolean;
}

/** Qué pasó con una tecla. */
export type Outcome =
  /** Se aplicó. `coin`: recogió una moneda nueva. `moved`: el cursor cambió de casilla. */
  | { kind: 'move'; coin: boolean; moved: boolean }
  /** Dejaría el cursor sobre una pared (en `pos`): no se aplica, no cuenta y suma un choque. */
  | { kind: 'wall'; pos: Pos }
  /** No vale en este laberinto (o editaría el texto): no se aplica ni cuenta. */
  | { kind: 'blocked' };

export function startRun(maze: Maze): Run {
  return { keys: [], got: collect(maze, 0, maze.cursor), bumps: 0, cursor: maze.cursor, solved: false };
}

/**
 * Una tecla, con las reglas del laberinto. Se prueba en una copia del motor (rearmada con las teclas ya aceptadas)
 * antes de dársela al editor: así una tecla que chocaría con una pared no llega a moverlo.
 */
export function press(maze: Maze, allowed: readonly string[], run: Run, key: string): { run: Run; outcome: Outcome } {
  if (run.solved) return { run, outcome: { kind: 'blocked' } };
  const sim = replay(maze, run.keys);
  if (!keyAllowed(allowed, sim.pendingKeys, key)) return { run, outcome: { kind: 'blocked' } };
  sim.feed(key);
  if (sim.mode !== 'normal' || sim.text !== maze.text) return { run, outcome: { kind: 'blocked' } };
  const cursor = sim.cursor;
  if (isWall(maze, cursor)) return { run: { ...run, bumps: run.bumps + 1 }, outcome: { kind: 'wall', pos: cursor } };
  const got = collect(maze, run.got, cursor);
  const solved = sim.pendingKeys.length === 0 && got === allCoins(maze) && samePos(cursor, maze.exit);
  return {
    run: { keys: [...run.keys, key], got, bumps: run.bumps, cursor, solved },
    outcome: { kind: 'move', coin: got !== run.got, moved: !samePos(cursor, run.cursor) },
  };
}

/** Cuántas teclas de más dan todavía dos estrellas: un cuarto del par, y al menos dos. */
export function slack(par: number): number {
  return Math.max(2, Math.ceil(par / 4));
}

export function starsFor(keys: number, par: number): 1 | 2 | 3 {
  if (keys <= par) return 3;
  if (keys <= par + slack(par)) return 2;
  return 1;
}

export function resultFor(keys: number, par: number, bumps: number): PuzzleResult {
  const crashes = bumps === 0 ? 'sin choques' : plural(bumps, 'choque');
  return { stars: starsFor(keys, par), detail: `${plural(keys, 'tecla')} (par ${par}), ${crashes}` };
}
