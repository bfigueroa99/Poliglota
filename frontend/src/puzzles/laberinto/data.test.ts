// Los ocho laberintos: que estén bien armados, que su solución los resuelva en el motor real sin chocar y dentro
// del par, y que nadie pueda hacerlo con menos teclas (un buscador recorre todos los caminos posibles).

import { describe, expect, it } from 'vitest';
import { parseKeys } from '../../vim/keys';
import { HOW_TO, LABERINTOS } from './data';
import { laberinto } from './index';
import {
  COIN,
  EXIT,
  isWall,
  parseMaze,
  press,
  samePos,
  startRun,
  WALL,
  type LaberintoDef,
  type Outcome,
} from './logic';
import { solve } from './solver';

const COUNTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const HJKL = ['h', 'j', 'k', 'l'];
/** Lo que puede usar cada dificultad, y lo que la distingue (al menos una de esas teclas). */
const KEYS: Record<1 | 2 | 3, { may: string[]; featured: string[] }> = {
  1: { may: [...HJKL, ...COUNTS], featured: HJKL },
  2: { may: [...HJKL, ...COUNTS, 'w', 'b', 'e', '0', '$'], featured: ['w', 'b', 'e', '0', '$'] },
  3: { may: [...HJKL, ...COUNTS, 'f', 't', ';', '%', 'g', 'G'], featured: ['f', 't', ';', '%', 'g', 'G'] },
};

/** Juega una secuencia con las reglas del laberinto y devuelve la partida y lo que pasó con cada tecla. */
function playAll(def: LaberintoDef, keys: string[]) {
  const maze = parseMaze(def);
  let run = startRun(maze);
  const outcomes: Outcome['kind'][] = [];
  for (const key of keys) {
    const step = press(maze, def.allowed, run, key);
    run = step.run;
    outcomes.push(step.outcome.kind);
  }
  return { maze, run, outcomes };
}

describe('el tipo laberinto', () => {
  it('trae los ocho laberintos, su cómo se juega y su componente', () => {
    expect(laberinto.id).toBe('laberinto');
    expect(laberinto.name).toBe('Laberinto Vim');
    expect(laberinto.puzzles).toBe(LABERINTOS);
    expect(laberinto.howTo).toBe(HOW_TO);
    expect(HOW_TO).toMatch(/Solo cuenta dónde queda el cursor/);
    expect(LABERINTOS).toHaveLength(8);
  });

  it('van de fácil a difícil: tres fáciles, tres medios y dos difíciles', () => {
    expect(LABERINTOS.map((p) => p.difficulty)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
  });

  it('ids únicos en kebab-case y títulos únicos', () => {
    const ids = LABERINTOS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(new Set(LABERINTOS.map((p) => p.title)).size).toBe(ids.length);
  });

  it('entre los medios se practican w, b, e, 0 y $; entre los difíciles, f, t, ;, %, gg y G', () => {
    const used = (d: 1 | 2 | 3) => new Set(LABERINTOS.filter((p) => p.difficulty === d).flatMap((p) => p.allowed));
    for (const k of KEYS[2].featured) expect(used(2)).toContain(k);
    for (const k of KEYS[3].featured) expect(used(3)).toContain(k);
  });
});

describe.each(LABERINTOS.map((p) => [p.title, p] as const))('%s', (_title, def) => {
  const maze = parseMaze(def);

  it('está bien armado: filas parejas, una salida, monedas y un comienzo sobre camino', () => {
    expect(def.rows.length).toBeGreaterThan(1);
    expect(new Set(def.rows.map((r) => r.length)).size).toBe(1);
    // Que entre en un teléfono sin desplazarse (con los números de línea al lado).
    expect(def.rows[0].length).toBeLessThanOrEqual(26);
    expect(def.rows.join('').split(EXIT)).toHaveLength(2);
    expect(maze.coins.length).toBeGreaterThan(0);
    const [r, c] = def.cursor;
    expect(def.rows[r]?.[c]).toBeDefined();
    expect(isWall(maze, def.cursor)).toBe(false);
    expect(def.rows[r][c]).not.toBe(COIN);
    expect(samePos(def.cursor, maze.exit)).toBe(false);
    expect(def.tip.trim()).not.toBe('');
  });

  it('solo deja usar las teclas de su dificultad, sin repetir, y practica las que la distinguen', () => {
    const { may, featured } = KEYS[def.difficulty];
    expect(new Set(def.allowed).size).toBe(def.allowed.length);
    for (const k of def.allowed) expect(may).toContain(k);
    expect(def.allowed.some((k) => featured.includes(k))).toBe(true);
    // Los conteos van completos o no van.
    const digits = def.allowed.filter((k) => COUNTS.includes(k));
    expect([0, 9]).toContain(digits.length);
  });

  it('su solución lo resuelve en el par, con todas las monedas y sin pisar nunca una pared', () => {
    const keys = parseKeys(def.solution);
    expect(keys).toHaveLength(def.par);
    const { run, outcomes } = playAll(def, keys);
    expect(outcomes.every((o) => o === 'move')).toBe(true);
    expect(run.bumps).toBe(0);
    expect(run.got).toBe(2 ** maze.coins.length - 1);
    expect(run.cursor).toEqual(maze.exit);
    expect(run.solved).toBe(true);
    expect(def.rows[run.cursor[0]][run.cursor[1]]).not.toBe(WALL);
  });

  it('el par es el óptimo: el buscador no encuentra un camino más corto, y el suyo también vale', () => {
    const best = solve(def);
    expect(best).not.toBeNull();
    expect(best!.cost).toBe(def.par);
    const { run, outcomes } = playAll(def, best!.keys);
    expect(outcomes.every((o) => o === 'move')).toBe(true);
    expect(run.solved).toBe(true);
    expect(run.keys).toHaveLength(def.par);
  });
});

describe('el buscador', () => {
  const tiny = (rows: string[], allowed: string[]): LaberintoDef => ({
    id: 'prueba',
    title: 'Prueba',
    difficulty: 1,
    tip: 'x',
    rows,
    cursor: [0, 0],
    allowed,
    par: 0,
    solution: '',
  });

  it('cuenta las teclas de los conteos y usa los saltos por encima de las paredes', () => {
    // Caminando son tres teclas (`lll` no puede: hay una pared); con un conteo, dos.
    expect(solve(tiny([' #*S', '    '], [...HJKL, ...COUNTS]))).toEqual({ cost: 3, keys: ['2', 'l', 'l'] });
    expect(solve(tiny([' #*S', '    '], HJKL))).toEqual({ cost: 5, keys: ['j', 'l', 'l', 'k', 'l'] });
  });

  it('dice que no hay salida si una moneda queda encerrada', () => {
    expect(solve(tiny([' #*S'], HJKL))).toBeNull();
  });

  it('sigue a `;`, que repite la última búsqueda', () => {
    expect(solve(tiny([' * * *S'], ['f', ';']))).toEqual({ cost: 6, keys: ['f', '*', ';', ';', 'f', 'S'] });
  });
});
