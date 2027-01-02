// Los puzzles del Planificador: la solución guardada cumple las metas y lo vacío no cuenta; y una búsqueda por fuerza
// bruta recorre entero lo que se puede escribir en cada uno (cada política con cada quantum de 1 a 20, cada orden, cada
// reparto entre dos núcleos, y cada forma de partir los procesos en tramos de 1 ms o más: lo que da la misma línea de
// tiempo va una vez). Con eso comprueba que la referencia en Python cuente lo mismo, que solo resuelva lo que se quiere
// enseñar, que cada meta falle con alguna respuesta y haga falta, y que donde la meta es la espera promedio de un plan,
// su tope sea la mejor espera posible (el par es el óptimo).

import { describe, expect, it } from 'vitest';
import casos from './planificador.casos.json';
import { measure, POLICIES, runPlan, simulate, type Slice } from './model';
import { checkGoal, emptyFields, evaluate, MAX_QUANTUM, PLANIFICADOR, policiesOf, type Goal, type PlanificadorDef } from './puzzles';

interface Ref {
  id: string;
  cores: number;
  mode: string;
  split: boolean;
  procs: unknown[];
  goals: unknown[];
  total: number;
  solving: number;
  solvers: string[];
  failing: number[];
  bestWait: number;
}
const REF = (casos as unknown as { puzzles: Ref[] }).puzzles;
const byId = (id: string) => PLANIFICADOR.find((p) => p.id === id)!;

/** Cada respuesta posible de un puzzle, con su línea de tiempo y cómo se escribiría. */
function* everything(p: PlanificadorDef): Generator<{ key: string; values: Record<string, string>; slices: Slice[] }> {
  if (p.mode === 'policy') {
    for (const policy of policiesOf(p)) {
      for (const q of policy === 'rr' ? Array.from({ length: MAX_QUANTUM }, (_, k) => k + 1) : [null]) {
        const values: Record<string, string> = q === null ? { policy } : { policy, quantum: String(q) };
        yield { key: q === null ? policy : `${policy}/${q}`, values, slices: simulate(p.procs, policy, q ?? 1, p.cores) };
      }
    }
    return;
  }
  const ids = p.procs.map((x) => x.id);
  if (p.split) {
    // Cada orden de los ms de CPU (una letra por ms), con los seguidos juntos: `A1 B2 A5`.
    const left = new Map(p.procs.map((x) => [x.id, x.burst]));
    const order: string[] = [];
    const total = p.procs.reduce((n, x) => n + x.burst, 0);
    function* walk(): Generator<string> {
      if (order.length === total) {
        const parts: [string, number][] = [];
        for (const id of order) {
          const last = parts[parts.length - 1];
          if (last && last[0] === id) last[1]++;
          else parts.push([id, 1]);
        }
        yield parts.map(([id, n]) => `${id}${n}`).join(' ');
        return;
      }
      for (const id of ids) {
        if (left.get(id)! === 0) continue;
        left.set(id, left.get(id)! - 1);
        order.push(id);
        yield* walk();
        order.pop();
        left.set(id, left.get(id)! + 1);
      }
    }
    for (const text of walk()) {
      const r = runPlan(p.procs, [text], true);
      if ('error' in r) throw new Error(text);
      yield { key: text, values: { core1: text }, slices: r.slices };
    }
    return;
  }
  for (const perm of permutations(ids)) {
    const cuts = p.cores === 1 ? [ids.length] : Array.from({ length: ids.length - 1 }, (_, k) => k + 1);
    for (const k of cuts) {
      const texts = p.cores === 1 ? [perm.join(' ')] : [perm.slice(0, k).join(' '), perm.slice(k).join(' ')];
      const r = runPlan(p.procs, texts, false);
      if ('error' in r) throw new Error(texts.join(' | '));
      yield { key: texts.join(' | '), values: p.cores === 1 ? { core1: texts[0] } : { core1: texts[0], core2: texts[1] }, slices: r.slices };
    }
  }
}

function permutations<T>(xs: readonly T[]): T[][] {
  if (xs.length <= 1) return [[...xs]];
  return xs.flatMap((x, k) => permutations([...xs.slice(0, k), ...xs.slice(k + 1)]).map((rest) => [x, ...rest]));
}

interface Search {
  total: number;
  solvers: string[];
  failing: number[];
  bestWait: number;
  /** Cuántas resuelven si se quita cada meta. */
  without: number[];
}

function search(p: PlanificadorDef): Search {
  const out: Search = { total: 0, solvers: [], failing: p.goals.map(() => 0), bestWait: Infinity, without: p.goals.map(() => 0) };
  for (const { key, slices } of everything(p)) {
    out.total++;
    const stats = measure(p.procs, slices);
    out.bestWait = Math.min(out.bestWait, stats.totalWait);
    const ok = p.goals.map((g) => checkGoal(p, stats, g).holds);
    for (const [k, v] of ok.entries()) if (!v) out.failing[k]++;
    for (const k of ok.keys()) if (ok.every((v, j) => v || j === k)) out.without[k]++;
    if (ok.every(Boolean)) out.solvers.push(key);
  }
  return out;
}

const SEARCH = new Map(PLANIFICADOR.map((p) => [p.id, search(p)]));

describe('los puzzles del Planificador', () => {
  it('son ocho, de fácil a difícil, con ids únicos', () => {
    expect(PLANIFICADOR.map((p) => p.id)).toEqual(['el-convoy', 'elige-la-politica', 'por-turnos', 'la-alarma', 'el-que-menos-falta', 'nadie-se-queda-atras', 'dos-nucleos', 'a-tiempo']);
    expect(PLANIFICADOR.map((p) => p.difficulty)).toEqual([1, 1, 2, 2, 2, 3, 2, 3]);
  });

  it('los datos: cada proceso dura 1 ms o más, las letras no se repiten, y solo un plan de un núcleo se puede partir', () => {
    for (const p of PLANIFICADOR) {
      for (const x of p.procs) expect(Number.isInteger(x.burst) && x.burst >= 1 && /^[A-Z]$/.test(x.id), `${p.id}/${x.id}`).toBe(true);
      expect(new Set(p.procs.map((x) => x.id)).size, p.id).toBe(p.procs.length);
      if (p.split) expect({ mode: p.mode, cores: p.cores }, p.id).toEqual({ mode: 'plan', cores: 1 });
    }
  });

  it('la solución guardada resuelve cada uno, por el mismo camino que la pantalla', () => {
    for (const p of PLANIFICADOR) {
      expect(emptyFields(p, p.solution), p.id).toEqual([]);
      expect(evaluate(p, p.solution).solved, p.id).toBe(true);
    }
  });

  it('con algo vacío no se prueba, y el quantum solo hace falta en round robin', () => {
    expect(emptyFields(byId('el-convoy'), {})).toEqual(['El orden en la CPU']);
    expect(emptyFields(byId('a-tiempo'), { core1: 'B A', core2: ' ' })).toEqual(['El orden en el núcleo 2']);
    expect(emptyFields(byId('por-turnos'), {})).toEqual(['La política']);
    expect(emptyFields(byId('por-turnos'), { policy: 'rr' })).toEqual(['Quantum (solo round robin)']);
    expect(emptyFields(byId('por-turnos'), { policy: 'sjf' })).toEqual([]);
    expect(evaluate(byId('por-turnos'), { policy: 'rr', quantum: '0' }).problem).toBe('El quantum es un número entero de ms, de 1 a 20.');
    expect(evaluate(byId('por-turnos'), { policy: 'rr', quantum: '2 ms' }).solved).toBe(true);
  });

  it('las políticas de prioridad solo aparecen donde los procesos la tienen', () => {
    expect(policiesOf(byId('elige-la-politica'))).toEqual(['fifo', 'sjf', 'srtf', 'rr']);
    expect(policiesOf(byId('la-alarma'))).toEqual(POLICIES);
    expect(evaluate(byId('elige-la-politica'), { policy: 'prio' }).problem).toBe('Elige una de las políticas de la lista.');
  });
});

describe('la búsqueda por fuerza bruta, contra la referencia en Python', () => {
  it('la referencia tiene los mismos procesos y metas que cada puzzle', () => {
    expect(REF.map((r) => r.id)).toEqual(PLANIFICADOR.map((p) => p.id));
    for (const p of PLANIFICADOR) {
      const r = REF.find((x) => x.id === p.id)!;
      expect({ cores: r.cores, mode: r.mode, split: r.split, procs: r.procs, goals: r.goals }, p.id).toEqual({
        cores: p.cores,
        mode: p.mode,
        split: p.split === true,
        procs: p.procs,
        goals: p.goals,
      });
    }
  });

  it('cuenta lo mismo que Python: cuántas respuestas hay, cuáles resuelven, cuántas fallan cada meta y la mejor espera', () => {
    for (const p of PLANIFICADOR) {
      const r = REF.find((x) => x.id === p.id)!;
      const s = SEARCH.get(p.id)!;
      expect({ total: s.total, solving: s.solvers.length, failing: s.failing, bestWait: s.bestWait }, p.id).toEqual({
        total: r.total,
        solving: r.solving,
        failing: r.failing,
        bestWait: r.bestWait,
      });
      if (r.solvers.length) expect([...s.solvers].sort(), p.id).toEqual([...r.solvers].sort());
    }
  });

  it('lo que el plan acepta escrito de otra forma cae en una línea de tiempo ya contada: la búsqueda no deja nada fuera', () => {
    const key = (slices: Slice[]) => JSON.stringify(slices);
    const random = (() => {
      let s = 520;
      return (n: number) => ((s = (s * 1664525 + 1013904223) >>> 0), s % n);
    })();
    for (const p of PLANIFICADOR.filter((x) => x.mode === 'plan')) {
      const known = new Set([...everything(p)].map((x) => key(x.slices)));
      const texts = (vs: Record<string, string>) => (p.cores === 1 ? [vs.core1] : [vs.core1, vs.core2]);
      const lands = (ts: string[], what: string) => {
        const r = runPlan(p.procs, ts, p.split === true);
        if ('slices' in r) expect(known.has(key(r.slices)), `${p.id}: ${what} ${JSON.stringify(ts)}`).toBe(true);
        return 'slices' in r;
      };
      // En minúsculas, con comas, flechas y espacios duros.
      const sol = texts(p.solution);
      for (const f of [(t: string) => t.toLowerCase(), (t: string) => t.replace(/ /g, ', '), (t: string) => t.replace(/ /g, ' -> '), (t: string) => t.replace(/ /g, '\u00a0')]) {
        expect(lands(sol.map(f), 'escrito de otra forma'), p.id).toBe(true);
      }
      if (p.split) {
        // Un proceso partido en tramos seguidos (`A2 A2 A2` es `A6`) y un proceso puesto antes de llegar (el núcleo lo espera).
        expect(lands([p.procs.flatMap((x) => Array.from({ length: x.burst }, () => `${x.id}1`)).join(' ')], 'en tramos de 1 ms'), p.id).toBe(true);
        expect(lands([[...p.procs].reverse().map((x) => x.id).join(' ')], 'el último en llegar primero'), p.id).toBe(true);
      }
      // Y miles al azar: todo lo que corre cae en lo contado.
      let ran = 0;
      for (let k = 0; k < 3000; k++) {
        let ts: string[];
        if (p.split) {
          // Tramos al azar que gastan justo lo de cada uno; el último de cada proceso, a veces sin número.
          const left = new Map(p.procs.map((x) => [x.id, x.burst]));
          const parts: string[] = [];
          while ([...left.values()].some((v) => v > 0)) {
            const open = [...left.keys()].filter((id) => left.get(id)! > 0);
            const id = open[random(open.length)];
            const d = 1 + random(left.get(id)!);
            left.set(id, left.get(id)! - d);
            const name = random(5) ? id : id.toLowerCase();
            parts.push(left.get(id) === 0 && random(2) ? name : `${name}${d}`);
          }
          ts = [parts.join(' ')];
        } else {
          // Sin partir: un orden al azar, a veces en minúsculas, repartido al azar entre los núcleos.
          const order = [...p.procs].map((x) => (random(5) ? x.id : x.id.toLowerCase()));
          for (let i = order.length - 1; i > 0; i--) {
            const j = random(i + 1);
            [order[i], order[j]] = [order[j], order[i]];
          }
          const cut = 1 + random(order.length - 1);
          ts = p.cores === 1 ? [order.join(' ')] : [order.slice(0, cut).join(' '), order.slice(cut).join(' ')];
        }
        if (lands(ts, 'al azar')) ran++;
      }
      expect(ran, p.id).toBeGreaterThan(5);
    }
  });

  it('solo resuelve lo que cada uno enseña', () => {
    const solvers = (id: string) => SEARCH.get(id)!.solvers;
    expect(solvers('el-convoy')).toEqual(['D B C A']);
    expect(solvers('elige-la-politica')).toEqual(['sjf']);
    expect(solvers('por-turnos')).toEqual(['rr/2', 'rr/3']);
    expect(solvers('la-alarma')).toEqual(['prio-exp']);
    expect(solvers('el-que-menos-falta')).toEqual(['A1 B2 C1 B2 A5']);
    expect([...solvers('nadie-se-queda-atras')].sort()).toEqual(['H2 I1 L1 I1 J2 L2', 'H2 I2 L1 J2 L2', 'H2 L1 I2 J2 L2']);
    expect(solvers('dos-nucleos')).toEqual(['srtf']);
    // En «A tiempo», ocho repartos: cuatro, y los mismos con los núcleos al revés.
    expect(solvers('a-tiempo')).toHaveLength(8);
    const swap = (k: string) => k.split(' | ').reverse().join(' | ');
    expect(new Set(solvers('a-tiempo'))).toEqual(new Set(solvers('a-tiempo').map(swap)));
  });

  it('cada meta falla con alguna respuesta, y hace falta: sin ella, resuelven más', () => {
    for (const p of PLANIFICADOR) {
      const s = SEARCH.get(p.id)!;
      for (const [k, g] of p.goals.entries()) {
        expect(s.failing[k], `${p.id}: ${g.kind}`).toBeGreaterThan(0);
        expect(s.without[k], `${p.id} sin ${g.kind}`).toBeGreaterThan(s.solvers.length);
      }
    }
  });

  it('donde un plan pide la espera promedio, el tope es la mejor espera posible: el par es el óptimo', () => {
    const plans = PLANIFICADOR.filter((p) => p.mode === 'plan' && p.goals.some((g) => g.kind === 'avgWait'));
    expect(plans.map((p) => p.id)).toEqual(['el-convoy', 'el-que-menos-falta']);
    for (const p of plans) {
      const g = p.goals.find((x): x is Extract<Goal, { kind: 'avgWait' }> => x.kind === 'avgWait')!;
      expect(g.max * p.procs.length, p.id).toBe(SEARCH.get(p.id)!.bestWait);
    }
  });

  it('lo que dicen las explicaciones', () => {
    const total = (id: string, policy: (typeof POLICIES)[number], q = 1) => {
      const p = byId(id);
      return measure(p.procs, simulate(p.procs, policy, q, p.cores));
    };
    // El convoy: en el orden de la lista esperan 0, 9, 11 y 16.
    expect(total('el-convoy', 'fifo').procs.map((s) => s.wait)).toEqual([0, 9, 11, 16]);
    // Elige la política: SJF 19 (4,75), FIFO 24 (6), SRTF 10 con 5 cambios, round robin 2 con 19 y 6 cambios.
    expect([total('elige-la-politica', 'sjf').totalWait, total('elige-la-politica', 'fifo').totalWait]).toEqual([19, 24]);
    expect([total('elige-la-politica', 'srtf').totalWait, total('elige-la-politica', 'srtf').switches]).toEqual([10, 5]);
    expect([total('elige-la-politica', 'rr', 2).totalWait, total('elige-la-politica', 'rr', 2).switches]).toEqual([19, 6]);
    // Por turnos: round robin no baja la espera promedio; desde quantum 5 es FIFO.
    expect([total('por-turnos', 'rr', 2).totalWait, total('por-turnos', 'fifo').totalWait]).toEqual([16, 14]);
    expect(total('por-turnos', 'rr', 1).switches).toBe(11);
    expect(simulate(byId('por-turnos').procs, 'rr', 5, 1)).toEqual(simulate(byId('por-turnos').procs, 'fifo', 1, 1));
    // La alarma: la expropiativa da la espera promedio más alta de todas.
    const alarma = [...everything(byId('la-alarma'))].map((x) => measure(byId('la-alarma').procs, x.slices).totalWait);
    expect(total('la-alarma', 'prio-exp').totalWait).toBe(26);
    expect(Math.max(...alarma)).toBe(26);
    expect(alarma.filter((w) => w === 26)).toHaveLength(1);
    expect(total('la-alarma', 'prio').procs.find((s) => s.id === 'U')?.wait).toBe(3);
    // El que menos falta: SJF sin interrumpir da 3 de promedio.
    expect(total('el-que-menos-falta', 'sjf').totalWait).toBe(9);
    // Nadie se queda atrás: con prioridad estricta, L pasa 6 ms sin CPU.
    expect(total('nadie-se-queda-atras', 'prio-exp').procs.find((s) => s.id === 'L')?.longest).toBe(6);
    // Dos núcleos: SRTF 4 (0,8), FIFO y SJF 13 (2,6), round robin con quantum 1, 6 (1,2).
    expect(['srtf', 'fifo', 'sjf'].map((x) => total('dos-nucleos', x as 'fifo').totalWait)).toEqual([4, 13, 13]);
    expect(total('dos-nucleos', 'rr', 1).totalWait).toBe(6);
    // A tiempo: con FIFO, B termina en 7; con SJF, E termina tarde.
    const late = (policy: 'fifo' | 'sjf') => {
      const p = byId('a-tiempo');
      const s = measure(p.procs, simulate(p.procs, policy, 1, 2));
      return p.procs.filter((x) => s.procs.find((y) => y.id === x.id)!.finish > x.deadline!).map((x) => x.id);
    };
    expect([late('fifo'), late('sjf')]).toEqual([['B'], ['E']]);
  });
});
