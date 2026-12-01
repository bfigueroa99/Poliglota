// Los puzzles de la Fábrica: que estén bien armados, que la solución de referencia cumpla el pedido a tiempo costando
// justo el par, y que lo que dice cada historia sea cierto (con una mina sola no alcanza, un horno solo no da abasto,
// el par de «Rodear los muros» es el camino más corto que existe).

import { describe, expect, it } from 'vitest';
import { buildFactory } from './layout';
import { FABRICA } from './puzzles';
import { runFactoryProgram } from './run';
import { Factory, type Placement } from './sim';

const byId = (id: string) => FABRICA.find((p) => p.id === id)!;

async function reference(id: string) {
  const p = byId(id);
  const run = await runFactoryProgram(p, 'javascript', p.solution);
  return { p, run, factory: buildFactory(p, run.layout) };
}

describe('los puzzles de la Fábrica', () => {
  it('tienen ids únicos en kebab-case, van de fácil a difícil y son ocho', () => {
    const ids = FABRICA.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const levels = FABRICA.map((p) => p.difficulty);
    expect([...levels].sort()).toEqual(levels);
    expect(FABRICA).toHaveLength(8);
  });

  it.each(FABRICA.map((p) => [p.id, p] as const))('%s: el mapa es válido', (_id, p) => {
    const f = new Factory(p);
    expect(f.width).toBeGreaterThan(0);
    expect(p.rows.join('').split('R')).toHaveLength(2);
  });

  it.each(FABRICA.map((p) => [p.id, p] as const))('%s: la solución de referencia cumple a tiempo y cuesta el par', async (id) => {
    const { p, run, factory } = await reference(id);
    expect(run.error).toBeNull();
    expect(run.refused).toEqual([]);
    expect(factory.cost).toBe(p.par);
    expect(factory.run()).toBe('won');
    expect(factory.tick).toBeLessThanOrEqual(p.ticks);
  });
});

describe('lo que dicen las historias', () => {
  it('Dos minas: con una sola no alcanza el tiempo', async () => {
    const { p, run } = await reference('dos-minas');
    // Sin las dos cintas que traen la mina de arriba.
    const solo = buildFactory(p, run.layout.filter((b) => b.y === 2));
    expect(solo.run()).toBe('out');
  });

  it('Tres minas: un horno solo no da abasto', () => {
    const p = byId('tres-minas');
    // Todo el mineral junto a un horno pegado a la bodega.
    const layout: Placement[] = [
      { kind: 'belt', x: 1, y: 0, dir: 'south' },
      { kind: 'belt', x: 1, y: 1, dir: 'south' },
      { kind: 'belt', x: 1, y: 4, dir: 'north' },
      { kind: 'belt', x: 1, y: 3, dir: 'north' },
      ...[1, 2, 3, 4].map((x): Placement => ({ kind: 'belt', x, y: 2, dir: 'east' })),
      { kind: 'smelter', x: 5, y: 2, dir: 'east' },
    ];
    expect(buildFactory(p, layout).run()).toBe('out');
  });

  it('Rodear los muros: el par es el camino más corto desde la salida de la mina', () => {
    const p = byId('rodear-los-muros');
    const f = new Factory(p);
    const dist = new Map<string, number>([['1,0', 1]]);
    const queue: [number, number][] = [[1, 0]];
    let best = Infinity;
    while (queue.length) {
      const [x, y] = queue.shift()!;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const g = f.ground(x + dx, y + dy);
        const k = `${x + dx},${y + dy}`;
        if (g === 'R') best = Math.min(best, dist.get(`${x},${y}`)!);
        if (g !== '.' || dist.has(k)) continue;
        dist.set(k, dist.get(`${x},${y}`)! + 1);
        queue.push([x + dx, y + dy]);
      }
    }
    expect(p.par).toBe(best);
  });
});
