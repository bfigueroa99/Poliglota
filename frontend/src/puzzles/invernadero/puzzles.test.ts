// Los puzzles del Invernadero: que estén bien armados, que su solución de referencia cumpla la meta justo en el par
// y que el par del último sea el mejor posible (un buscador prueba todos los órdenes).

import { describe, expect, it } from 'vitest';
import { INVERNADERO } from './puzzles';
import { runProgram } from './run';
import { Bay, CROPS, GROW, SOIL } from './sim';

describe('los puzzles del Invernadero', () => {
  it('tienen ids únicos en kebab-case y van de fácil a difícil', () => {
    const ids = INVERNADERO.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const levels = INVERNADERO.map((p) => p.difficulty);
    expect([...levels].sort()).toEqual(levels);
    expect(INVERNADERO).toHaveLength(8);
  });

  it.each(INVERNADERO.map((p) => [p.id, p] as const))('%s: el mapa es válido y la meta se puede pedir', (_id, p) => {
    const bay = new Bay(p);
    expect(bay.width).toBeGreaterThan(0);
    for (const cell of bay.cells) if (cell.crop) expect(cell.floor).toBe(SOIL[cell.crop]);
    for (const crop of CROPS) expect(p.goal[crop] ?? 0).toBeGreaterThanOrEqual(0);
    expect(p.par).toBeLessThan(p.battery);
    expect(p.ages?.length ?? p.rows.length).toBe(p.rows.length);
  });

  it.each(INVERNADERO.map((p) => [p.id, p] as const))('%s: la solución de referencia gana justo en el par', async (_id, p) => {
    const run = await runProgram(p, 'javascript', p.solution);
    expect(run.error).toBeNull();
    expect(run.status).toBe('won');
    expect(run.actions.length).toBe(p.par);
  });
});

describe('Ruta entre pilares', () => {
  const p = INVERNADERO.find((q) => q.id === 'ruta-entre-pilares')!;

  it('todas las lechugas se alcanzan y el par es el recorrido más corto que existe', () => {
    const bay = new Bay(p);
    const open = (x: number, y: number) => bay.at(x, y) !== undefined && bay.at(x, y)!.floor !== 'pillar';
    const distFrom = (sx: number, sy: number) => {
      const dist = new Map<string, number>([[`${sx},${sy}`, 0]]);
      const queue = [[sx, sy]];
      while (queue.length) {
        const [x, y] = queue.shift()!;
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const k = `${x + dx},${y + dy}`;
          if (open(x + dx, y + dy) && !dist.has(k)) {
            dist.set(k, dist.get(`${x},${y}`)! + 1);
            queue.push([x + dx, y + dy]);
          }
        }
      }
      return dist;
    };
    const targets: [number, number][] = [];
    bay.cells.forEach((c, i) => {
      if (c.crop && c.age >= GROW[c.crop]) targets.push([i % bay.width, Math.floor(i / bay.width)]);
    });
    const points: [number, number][] = [[p.start.x, p.start.y], ...targets];
    const d = points.map(([x, y]) => distFrom(x, y));
    for (const [x, y] of targets) expect(d[0].has(`${x},${y}`)).toBe(true);
    let best = Infinity;
    const go = (at: number, left: number[], len: number) => {
      if (left.length === 0) best = Math.min(best, len);
      for (const n of left) go(n, left.filter((m) => m !== n), len + d[at].get(`${points[n][0]},${points[n][1]}`)!);
    };
    go(0, targets.map((_, i) => i + 1), 0);
    // Cada lechuga cuesta además una cosecha.
    expect(p.par).toBe(best + targets.length);
  });
});
