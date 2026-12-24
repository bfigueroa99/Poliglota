// Los retos de Ramas: la lista del catálogo, que cada solución llegue y que ninguna más corta lo haga (el par es de
// verdad), y el dibujo del grafo.

import { describe, expect, it } from 'vitest';
import { layout } from './layout';
import { RAMAS_LIST } from './list';
import { play, PUZZLES } from './puzzles';
import { compare, run, type Repo } from './repo';

/** Todo lo que se puede escribir desde un estado y sirve para algo, con los nombres de rama del objetivo. */
function moves(repo: Repo, names: string[]): string[] {
  const here = Object.keys(repo.branches);
  const places = [...here, ...repo.commits.map((c) => c.id)];
  const fresh = names.filter((n) => !here.includes(n));
  return [
    'git commit',
    ...here.flatMap((b) => [`git switch ${b}`, `git merge ${b}`, `git merge --no-ff ${b}`, `git rebase ${b}`, `git branch -D ${b}`]),
    ...repo.commits.flatMap((c) => [`git checkout ${c.id}`, `git merge ${c.id}`, `git rebase ${c.id}`]),
    ...here.flatMap((a) => here.filter((b) => b !== a).map((b) => `git rebase ${a} ${b}`)),
    ...fresh.flatMap((n) => places.flatMap((p) => [`git switch -c ${n} ${p}`, `git branch ${n} ${p}`])),
  ];
}

/**
 * Donde se puede bajar del par: `git rebase sonda main` hace en uno el `switch` y el avance de `main`. Vale, y el
 * resultado lo celebra; el par queda en la forma que se enseña.
 */
const UNDER_PAR = ['una-sola-linea', 'tres-en-fila'];

describe('los retos de Ramas', () => {
  it('la lista liviana del catálogo calza con los retos, de fácil a difícil', () => {
    expect(RAMAS_LIST).toEqual(PUZZLES.map((p) => ({ id: p.id, title: p.title, difficulty: p.difficulty })));
    const levels = PUZZLES.map((p) => p.difficulty);
    expect(levels).toEqual([...levels].sort());
  });

  for (const p of PUZZLES) {
    it(`${p.id}: la solución llega, y ninguna más corta${UNDER_PAR.includes(p.id) ? ', salvo por uno' : ''}`, () => {
      const least = p.solution.length - (UNDER_PAR.includes(p.id) ? 1 : 0);
      let found = false;
      const start = play(p.setup);
      const goal = play(p.solution, start);
      const fixed = new Set(start.commits.map((c) => c.id));
      let states = [start];
      const seen = new Set([JSON.stringify(start)]);
      for (let used = 0; used <= least; used++) {
        found = states.some((s) => compare(s, goal, fixed).head);
        if (used < least) expect(found, `con ${used} comandos`).toBe(false);
        if (used === least) break;
        states = states.flatMap((s) =>
          moves(s, Object.keys(goal.branches)).flatMap((line) => {
            const out = run(s, line);
            if (!out.ok || !out.changed) return [];
            const key = JSON.stringify(out.repo);
            if (seen.has(key)) return [];
            seen.add(key);
            return [out.repo];
          }),
        );
      }
      expect(found).toBe(true);
    });
  }
});

describe('el dibujo', () => {
  it('main va siempre en el primer carril, y otra rama sale a su derecha', () => {
    const drawn = layout(play(['git switch -c a', 'git commit', 'git switch main', 'git commit', 'git switch a', 'git commit']));
    expect(drawn.rows).toEqual([{ id: 'c5', lane: 1 }, { id: 'c4', lane: 0 }, { id: 'c3', lane: 1 }, { id: 'c2', lane: 0 }, { id: 'c1', lane: 0 }]);
    expect(drawn.lanes).toBe(2);
  });

  it('en todos los retos, cada línea llega a su padre sin pasar por encima de otro commit', () => {
    for (const p of PUZZLES) {
      for (const repo of [play(p.setup), play(p.solution, play(p.setup))]) {
        const { rows, edges, lanes } = layout(repo);
        expect(edges).toHaveLength(repo.commits.reduce((n, c) => n + c.parents.length, 0));
        for (const e of edges) {
          expect(repo.commits.find((c) => c.id === rows[e.from.row].id)!.parents).toContain(rows[e.to.row].id);
          expect(Math.max(e.via, e.from.lane, e.to.lane)).toBeLessThan(lanes);
          const between = rows.slice(e.from.row + 1, e.to.row);
          expect(between.some((r) => r.lane === e.via), `${p.id}: ${rows[e.from.row].id}`).toBe(false);
        }
      }
    }
  });
});
