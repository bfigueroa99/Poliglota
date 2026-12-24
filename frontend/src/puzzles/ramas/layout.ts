// Dónde va cada commit en el dibujo, como en `git log --graph`: uno por fila, el más nuevo arriba, y los caminos en
// carriles. El de `main` es siempre el primero, para que no salte de lugar cuando otra rama avanza.

import type { Repo } from './repo';

export interface Row {
  id: string;
  lane: number;
}

/** La línea de un commit a uno de sus padres: sale de su carril, baja por `via` y llega al del padre. */
export interface Edge {
  from: { row: number; lane: number };
  via: number;
  to: { row: number; lane: number };
}

export function layout(repo: Repo): { rows: Row[]; edges: Edge[]; lanes: number } {
  const newest = [...repo.commits].reverse();
  // Qué commit espera cada carril hacia abajo.
  const waiting: (string | null)[] = [repo.branches.main ?? null];
  const free = () => {
    const i = waiting.indexOf(null);
    return i >= 0 ? i : waiting.push(null) - 1;
  };
  const rows: Row[] = [];
  const pending: { row: number; lane: number; via: number; parent: string }[] = [];
  let lanes = 1;
  newest.forEach((c, row) => {
    const expected = waiting.indexOf(c.id);
    const lane = expected >= 0 ? expected : free();
    for (let i = 0; i < waiting.length; i++) if (waiting[i] === c.id) waiting[i] = null;
    rows.push({ id: c.id, lane });
    c.parents.forEach((parent, i) => {
      // El primer padre sigue por el carril del commit; el otro (un merge), por el que ya lo espera o por uno libre.
      let via = lane;
      if (i > 0) {
        const there = waiting.indexOf(parent);
        via = there >= 0 ? there : free();
      }
      waiting[via] = parent;
      pending.push({ row, lane, via, parent });
    });
    lanes = Math.max(lanes, waiting.length, lane + 1);
  });
  const at = new Map(rows.map((r, row) => [r.id, { row, lane: r.lane }]));
  return { rows, lanes, edges: pending.map((e) => ({ from: { row: e.row, lane: e.lane }, via: e.via, to: at.get(e.parent)! })) };
}
