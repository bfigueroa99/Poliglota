// El motor del Planificador. Primero, los ejemplos de la pista Sistemas operativos con cada política: las esperas que
// dicen sus lecciones. Después, contra la referencia en Python: planificador.casos.json trae cientos de casos al azar
// (con semilla; casos_planificador.py) de simulaciones con cada política, en uno y dos núcleos, y de planes escritos a
// mano, también rotos, y el motor tiene que dar los mismos tramos, las mismas medidas y el mismo problema.

import { describe, expect, it } from 'vitest';
import casos from './planificador.casos.json';
import { measure, runPlan, simulate, type Policy, type Proc, type Slice } from './model';

type Row = [string, number, number, number];
interface Casos {
  simulaciones: { procs: Row[]; policy: Policy; quantum: number; cores: number; slices: [number, string, number, number][]; stats: number[][]; switches: number }[];
  planes: { procs: Row[]; cores: number; split: boolean; texts: string[]; error?: string; slices?: [number, string, number, number][]; stats?: number[][]; switches?: number }[];
}
const C = casos as unknown as Casos;

const procsOf = (rows: Row[]): Proc[] => rows.map(([id, arrival, burst, priority]) => ({ id, arrival, burst, priority }));
const flat = (slices: Slice[]) => slices.map((s) => [s.core, s.proc, s.start, s.end]);
const statsOf = (procs: Proc[], slices: Slice[]) => {
  const m = measure(procs, slices);
  return { stats: m.procs.map((s) => [s.start, s.finish, s.wait, s.turnaround, s.longest]), switches: m.switches };
};
const waits = (procs: Proc[], slices: Slice[]) => Object.fromEntries(measure(procs, slices).procs.map((s) => [s.id, s.wait]));
const at0 = (...xs: [string, number][]): Proc[] => xs.map(([id, burst]) => ({ id, arrival: 0, burst }));

describe('las políticas con los ejemplos de la pista Sistemas operativos', () => {
  // «Planificar la CPU»: A 8 ms, B 4 ms y C 2 ms, todos en t = 0.
  const abc = at0(['A', 8], ['B', 4], ['C', 2]);

  it('FIFO: A de 0 a 8, B de 8 a 12 y C de 12 a 14; esperan 0, 8 y 12 (efecto convoy)', () => {
    const s = simulate(abc, 'fifo', 1, 1);
    expect(flat(s)).toEqual([[0, 'A', 0, 8], [0, 'B', 8, 12], [0, 'C', 12, 14]]);
    expect(waits(abc, s)).toEqual({ A: 0, B: 8, C: 12 });
  });

  it('SJF: C, B y A; esperan 0, 2 y 6', () => {
    expect(waits(abc, simulate(abc, 'sjf', 1, 1))).toEqual({ A: 6, B: 2, C: 0 });
  });

  it('round robin con quantum 2: C termina en 6, B en 10 y A en 14; esperan 6, 6 y 4 (≈ 5,3 de promedio)', () => {
    const s = simulate(abc, 'rr', 2, 1);
    expect(flat(s)).toEqual([[0, 'A', 0, 2], [0, 'B', 2, 4], [0, 'C', 4, 6], [0, 'A', 6, 8], [0, 'B', 8, 10], [0, 'A', 10, 14]]);
    expect(waits(abc, s)).toEqual({ A: 6, B: 6, C: 4 });
    expect(measure(abc, s).switches).toBe(5);
  });

  it('con todos en t = 0, SRTF da lo mismo que SJF', () => {
    expect(simulate(abc, 'srtf', 1, 1)).toEqual(simulate(abc, 'sjf', 1, 1));
  });

  it('el jefe: SJF sin interrumpir, con P1 (0, 7), P2 (2, 4) y P3 (4, 1), da esperas 0, 6 y 3; SRTF las baja a 5, 1 y 0', () => {
    const p: Proc[] = [
      { id: 'P', arrival: 0, burst: 7 },
      { id: 'Q', arrival: 2, burst: 4 },
      { id: 'R', arrival: 4, burst: 1 },
    ];
    expect(waits(p, simulate(p, 'sjf', 1, 1))).toEqual({ P: 0, Q: 6, R: 3 });
    const s = simulate(p, 'srtf', 1, 1);
    expect(flat(s)).toEqual([[0, 'P', 0, 2], [0, 'Q', 2, 4], [0, 'R', 4, 5], [0, 'Q', 5, 7], [0, 'P', 7, 12]]);
    expect(waits(p, s)).toEqual({ P: 5, Q: 1, R: 0 });
  });

  it('el jefe: round robin con quantum 3, A (5) y B (2): A espera 2 ms y su retorno es 7', () => {
    const p = at0(['A', 5], ['B', 2]);
    const m = measure(p, simulate(p, 'rr', 3, 1));
    expect(m.procs[0]).toMatchObject({ id: 'A', wait: 2, turnaround: 7 });
  });

  it('el jefe: A (6), B (1) y C (3) en t = 0 dan, de menor a mayor espera promedio, SJF, round robin con quantum 1 y FIFO', () => {
    const p = at0(['A', 6], ['B', 1], ['C', 3]);
    const total = (policy: Policy) => measure(p, simulate(p, policy, 1, 1)).totalWait;
    expect([total('sjf'), total('rr'), total('fifo')]).toEqual([5, 9, 13]);
  });

  it('el jefe: con dos núcleos ocupados por dos largos, el corto espera detrás de ellos; SRTF lo hace correr apenas llega', () => {
    const p: Proc[] = [
      { id: 'A', arrival: 0, burst: 6 },
      { id: 'B', arrival: 0, burst: 5 },
      { id: 'C', arrival: 1, burst: 1 },
    ];
    expect(waits(p, simulate(p, 'fifo', 1, 2))).toEqual({ A: 0, B: 0, C: 4 });
    expect(waits(p, simulate(p, 'srtf', 1, 2)).C).toBe(0);
  });

  it('round robin: el que agota su quantum vuelve detrás del que llega en ese mismo ms', () => {
    const p: Proc[] = [
      { id: 'A', arrival: 0, burst: 4 },
      { id: 'B', arrival: 2, burst: 1 },
    ];
    expect(flat(simulate(p, 'rr', 2, 1))).toEqual([[0, 'A', 0, 2], [0, 'B', 2, 3], [0, 'A', 3, 5]]);
  });

  it('prioridad: la expropiativa saca al que corre; con empate, sigue el que ya corre', () => {
    const p: Proc[] = [
      { id: 'A', arrival: 0, burst: 4, priority: 2 },
      { id: 'U', arrival: 1, burst: 2, priority: 1 },
      { id: 'B', arrival: 1, burst: 1, priority: 2 },
    ];
    expect(flat(simulate(p, 'prio', 1, 1))).toEqual([[0, 'A', 0, 4], [0, 'U', 4, 6], [0, 'B', 6, 7]]);
    expect(flat(simulate(p, 'prio-exp', 1, 1))).toEqual([[0, 'A', 0, 1], [0, 'U', 1, 3], [0, 'A', 3, 6], [0, 'B', 6, 7]]);
  });

  it('con dos núcleos, el núcleo 1 toma primero; si nadie está listo, el núcleo queda libre', () => {
    const p: Proc[] = [
      { id: 'A', arrival: 0, burst: 2 },
      { id: 'B', arrival: 0, burst: 3 },
      { id: 'C', arrival: 5, burst: 1 },
    ];
    expect(flat(simulate(p, 'fifo', 1, 2))).toEqual([[0, 'A', 0, 2], [1, 'B', 0, 3], [0, 'C', 5, 6]]);
  });
});

describe(`contra la referencia en Python (${C.simulaciones.length} simulaciones y ${C.planes.length} planes al azar)`, () => {
  it('cada política, en uno y dos núcleos, da los mismos tramos, las mismas esperas y los mismos cambios de contexto', () => {
    const seen = new Set<string>();
    for (const [k, c] of C.simulaciones.entries()) {
      const procs = procsOf(c.procs);
      const s = simulate(procs, c.policy, c.quantum, c.cores);
      expect(flat(s), `simulación ${k} (${c.policy})`).toEqual(c.slices);
      expect(statsOf(procs, s), `simulación ${k}`).toEqual({ stats: c.stats, switches: c.switches });
      seen.add(`${c.policy}/${c.cores}`);
    }
    // Las seis políticas, con uno y con dos núcleos.
    expect(seen.size).toBe(12);
  });

  it('un plan da los mismos tramos y medidas, o el mismo problema', () => {
    const errors = new Set<string>();
    for (const [k, c] of C.planes.entries()) {
      const procs = procsOf(c.procs);
      const r = runPlan(procs, c.texts, c.split);
      if (c.error) {
        expect('error' in r ? r.error.code : 'corre', `plan ${k}: ${JSON.stringify(c.texts)}`).toBe(c.error);
        errors.add(c.error);
      } else {
        expect('slices' in r, `plan ${k}: ${JSON.stringify(c.texts)}`).toBe(true);
        if ('slices' in r) {
          expect(flat(r.slices), `plan ${k}`).toEqual(c.slices);
          expect(statsOf(procs, r.slices), `plan ${k}`).toEqual({ stats: c.stats, switches: c.switches });
        }
      }
    }
    // Cada problema aparece en los casos, y también muchos planes que corren.
    expect([...errors].sort()).toEqual(['desconocido', 'entero', 'falta', 'largo', 'largo-texto', 'repetido', 'termino', 'token', 'vacio']);
    expect(C.planes.filter((c) => !c.error).length).toBeGreaterThan(200);
  });
});

describe('un plan escrito a mano', () => {
  const p: Proc[] = [
    { id: 'A', arrival: 0, burst: 3 },
    { id: 'B', arrival: 4, burst: 2 },
  ];

  it('un tramo empieza cuando el núcleo queda libre o cuando el proceso llega: antes, el núcleo queda libre', () => {
    const r = runPlan(p, ['A B'], false);
    expect('slices' in r && flat(r.slices)).toEqual([[0, 'A', 0, 3], [0, 'B', 4, 6]]);
    const m = 'slices' in r ? measure(p, r.slices) : null;
    expect(m?.procs.map((s) => s.wait)).toEqual([0, 0]);
  });

  it('acepta comas, flechas y minúsculas; `A1 A2` es lo mismo que `A`', () => {
    for (const text of ['a, b', 'A -> B', 'A→B', 'A > B', 'A\u00a0B']) expect(runPlan(p, [text], false), text).toEqual(runPlan(p, ['A B'], false));
    expect(runPlan(p, ['A1 A2 B'], true)).toEqual(runPlan(p, ['A B'], false));
  });

  it('dice qué impide correrlo', () => {
    const code = (texts: string[], split = false) => {
      const r = runPlan(p, texts, split);
      return 'error' in r ? r.error.code : 'corre';
    };
    expect(code([''])).toBe('vacio');
    expect(code(['A Z'])).toBe('desconocido');
    expect(code(['A2 B'])).toBe('entero');
    expect(code(['A B A'])).toBe('repetido');
    expect(code(['A B A'], true)).toBe('termino');
    expect(code(['A0 A B'], true)).toBe('cero');
    expect(code(['A4 B'], true)).toBe('largo');
    expect(code(['A'])).toBe('falta');
    expect(code(['A-B'])).toBe('token');
    expect(code(['A3'], true) === 'falta' && code(['A 3'], true)).toBe('token');
    expect(code([`${'A '.repeat(30)}B`])).toBe('largo-texto');
  });

  it('un proceso de 0 ms no se acepta: no correría nunca y la simulación no terminaría', () => {
    const q: Proc[] = [
      { id: 'A', arrival: 0, burst: 0 },
      { id: 'B', arrival: 0, burst: 2 },
    ];
    expect(() => simulate(q, 'fifo', 1, 1)).toThrow('A tiene que durar 1 ms o más');
    expect(() => runPlan(q, ['B'], false)).toThrow('A tiene que durar 1 ms o más');
  });

  it('con dos núcleos, cada núcleo lleva su tiempo y un proceso no se repite entre ellos', () => {
    const q: Proc[] = [...p, { id: 'C', arrival: 0, burst: 5 }];
    const r = runPlan(q, ['A B', 'C'], false);
    expect('slices' in r && flat(r.slices)).toEqual([[0, 'A', 0, 3], [1, 'C', 0, 5], [0, 'B', 4, 6]]);
    expect(runPlan(q, ['A B', 'C A'], false)).toEqual({ error: { code: 'repetido', core: 1, proc: 'A' } });
  });
});
