// El motor del Planificador: una CPU de 1 o 2 núcleos, procesos que llegan con su duración (y a veces su prioridad o su
// plazo), y dos formas de armar la línea de tiempo: con una política (FIFO, SJF, SRTF, round robin o por prioridad) o con
// un plan escrito a mano. Todo en ms enteros y sin DOM. Las reglas, con sus empates, son las que dice el «Cómo se juega»
// (index.ts), y una referencia escrita aparte en Python (casos_planificador.py) saca los casos con que model.test.ts lo
// compara. El cambio de contexto no cuesta tiempo en este modelo: solo se cuenta.

export interface Proc {
  /** Una letra mayúscula. */
  id: string;
  /** En qué ms llega (desde ahí está listo). */
  arrival: number;
  /** Cuántos ms de CPU necesita. */
  burst: number;
  /** 1 es la más alta. Solo en los puzzles con prioridades. */
  priority?: number;
  /** El ms en que tiene que haber terminado, a más tardar. */
  deadline?: number;
}

export type Policy = 'fifo' | 'sjf' | 'srtf' | 'rr' | 'prio' | 'prio-exp';

export const POLICIES: readonly Policy[] = ['fifo', 'sjf', 'srtf', 'rr', 'prio', 'prio-exp'];

export const POLICY_NAMES: Readonly<Record<Policy, string>> = {
  fifo: 'FIFO',
  sjf: 'SJF',
  srtf: 'SRTF',
  rr: 'Round robin',
  prio: 'Prioridad',
  'prio-exp': 'Prioridad expropiativa',
};

/** Un tramo de la línea de tiempo: en el núcleo `core` (desde 0) corre `proc` de `start` a `end`. */
export interface Slice {
  core: number;
  proc: string;
  start: number;
  end: number;
}

/** Tope de ms de una simulación: los puzzles terminan en menos de 40; esto solo corta un error. */
export const MAX_TIME = 500;
/** Lo más largo que se lee de un campo del plan. */
export const MAX_PLAN = 60;

/** La línea de tiempo que sale de una política. Con dos núcleos, un núcleo libre toma el siguiente; primero el 1. */
export function simulate(procs: readonly Proc[], policy: Policy, quantum: number, cores: number): Slice[] {
  const rem = procs.map((p) => p.burst);
  const arrived = procs.map(() => false);
  const queue: number[] = [];
  const running: (number | null)[] = Array.from({ length: cores }, () => null);
  const used: number[] = running.map(() => 0);
  const units: { t: number; core: number; i: number }[] = [];
  const preemptive = policy === 'srtf' || policy === 'prio-exp';
  const prio = (i: number) => procs[i].priority ?? 1;
  assertBursts(procs);

  for (let t = 0; rem.some((r) => r > 0); t++) {
    if (t > MAX_TIME) throw new Error('la simulación no termina');
    // Los que llegan en este ms entran a la fila, en el orden de la lista.
    for (const [i, p] of procs.entries()) {
      if (!arrived[i] && p.arrival === t) {
        arrived[i] = true;
        queue.push(i);
      }
    }
    // El que terminó suelta su núcleo; en round robin, el que agotó su quantum vuelve al final de la fila, detrás de
    // los que acaban de llegar.
    for (let c = 0; c < cores; c++) {
      const i = running[c];
      if (i === null) continue;
      if (rem[i] === 0) running[c] = null;
      else if (policy === 'rr' && used[c] === quantum) {
        queue.push(i);
        running[c] = null;
      }
    }
    if (preemptive) {
      // Los mejores, tantos como núcleos; con empate sigue el que ya corre, después el que llegó antes, después la lista.
      // (Lo que le queda al que corre solo baja y la prioridad no cambia, así que un empate con el que corre casi siempre
      // se resuelve igual por la llegada; la regla está para que el «Cómo se juega» la diga entera.)
      const first = (i: number) => (policy === 'srtf' ? rem[i] : prio(i));
      const key = (i: number) => [first(i), running.includes(i) ? 0 : 1, procs[i].arrival, i];
      const candidates = [...queue, ...running.filter((i): i is number => i !== null)];
      candidates.sort((a, b) => compare(key(a), key(b)));
      const chosen = candidates.slice(0, cores);
      for (let c = 0; c < cores; c++) {
        const i = running[c];
        if (i !== null && !chosen.includes(i)) {
          queue.push(i);
          running[c] = null;
        }
      }
      for (const i of chosen) {
        if (running.includes(i)) continue;
        queue.splice(queue.indexOf(i), 1);
        const c = running.indexOf(null);
        running[c] = i;
        used[c] = 0;
      }
    } else {
      for (let c = 0; c < cores; c++) {
        if (running[c] !== null || queue.length === 0) continue;
        let i: number;
        if (policy === 'fifo' || policy === 'rr') i = queue.shift()!;
        else {
          const by = (j: number) => [policy === 'sjf' ? procs[j].burst : prio(j), procs[j].arrival, j];
          i = queue.reduce((best, j) => (compare(by(j), by(best)) < 0 ? j : best));
          queue.splice(queue.indexOf(i), 1);
        }
        running[c] = i;
        used[c] = 0;
      }
    }
    for (let c = 0; c < cores; c++) {
      const i = running[c];
      if (i === null) continue;
      units.push({ t, core: c, i });
      rem[i]--;
      used[c]++;
    }
  }
  return join(units.map((u) => ({ core: u.core, proc: procs[u.i].id, start: u.t, end: u.t + 1 })));
}

/** Un proceso de 0 ms no corre nunca y la simulación no terminaría: los datos tienen que tener 1 ms o más. */
function assertBursts(procs: readonly Proc[]): void {
  for (const p of procs) if (!Number.isInteger(p.burst) || p.burst < 1) throw new Error(`${p.id} tiene que durar 1 ms o más`);
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] - b[k];
  return 0;
}

/** Junta los tramos seguidos del mismo proceso en el mismo núcleo y los ordena por inicio (y núcleo). */
function join(pieces: readonly Slice[]): Slice[] {
  const sorted = [...pieces].sort((a, b) => a.core - b.core || a.start - b.start);
  const out: Slice[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last && last.core === s.core && last.proc === s.proc && last.end === s.start) last.end = s.end;
    else out.push({ ...s });
  }
  return out.sort((a, b) => a.start - b.start || a.core - b.core);
}

/** Lo que impide correr un plan. Los códigos son los de la referencia en Python. */
export type PlanError =
  | { code: 'vacio'; core: number }
  | { code: 'largo-texto'; core: number }
  | { code: 'token'; core: number; token: string }
  | { code: 'desconocido'; core: number; token: string }
  | { code: 'entero'; core: number; token: string }
  | { code: 'repetido'; core: number; proc: string }
  | { code: 'termino'; core: number; proc: string }
  | { code: 'cero'; core: number; token: string }
  | { code: 'largo'; core: number; proc: string; asked: number; left: number }
  | { code: 'falta'; procs: { id: string; left: number }[] };

// El espacio duro (U+00A0) también separa: lo pegan algunos teclados y al copiar de una página.
const SEPARATOR = /[ \t\u00a0,]+|->|→|>/;
const TOKEN = /^([A-Za-z])([0-9]{1,2})?$/;

/** Las partes de un campo del plan: letras con o sin sus ms, separadas por espacios, comas o flechas. */
export const planTokens = (text: string): string[] => text.split(SEPARATOR).filter((s) => s !== '');

/**
 * Un plan escrito a mano: en cada núcleo, los procesos en el orden en que corren. Sin `split`, cada uno corre entero y
 * una sola vez; con `split` (un núcleo), `A2` corre 2 ms de `A` y `A` corre lo que le queda. Cada tramo empieza cuando
 * el núcleo queda libre o cuando el proceso llega, lo que pase después.
 */
export function runPlan(procs: readonly Proc[], texts: readonly string[], split: boolean): { slices: Slice[] } | { error: PlanError } {
  assertBursts(procs);
  const byId = new Map(procs.map((p) => [p.id, p]));
  const rem = new Map(procs.map((p) => [p.id, p.burst]));
  const seen = new Set<string>();
  const pieces: Slice[] = [];
  for (const [core, text] of texts.entries()) {
    if (text.length > MAX_PLAN) return { error: { code: 'largo-texto', core } };
    const tokens = planTokens(text);
    if (tokens.length === 0) return { error: { code: 'vacio', core } };
    let t = 0;
    for (const token of tokens) {
      const m = TOKEN.exec(token);
      if (!m) return { error: { code: 'token', core, token } };
      const id = m[1].toUpperCase();
      const p = byId.get(id);
      if (!p) return { error: { code: 'desconocido', core, token } };
      if (m[2] !== undefined && !split) return { error: { code: 'entero', core, token } };
      if (!split && seen.has(id)) return { error: { code: 'repetido', core, proc: id } };
      seen.add(id);
      const left = rem.get(id)!;
      if (left === 0) return { error: { code: 'termino', core, proc: id } };
      const d = m[2] === undefined ? left : Number(m[2]);
      if (d === 0) return { error: { code: 'cero', core, token } };
      if (d > left) return { error: { code: 'largo', core, proc: id, asked: d, left } };
      const start = Math.max(t, p.arrival);
      pieces.push({ core, proc: id, start, end: start + d });
      t = start + d;
      rem.set(id, left - d);
    }
  }
  const missing = procs.filter((p) => rem.get(p.id)! > 0).map((p) => ({ id: p.id, left: rem.get(p.id)! }));
  if (missing.length) return { error: { code: 'falta', procs: missing } };
  return { slices: join(pieces) };
}

export interface ProcStats {
  id: string;
  /** Cuándo corre por primera vez. */
  start: number;
  finish: number;
  /** Retorno − duración: todo lo que pasa listo sin CPU. */
  wait: number;
  /** Desde que llega hasta que termina. */
  turnaround: number;
  /** El tramo más largo que pasa listo sin CPU, y desde cuándo (el primero, si hay dos iguales). */
  longest: number;
  longestFrom: number;
}

export interface Stats {
  procs: ProcStats[];
  /** Cada vez que un núcleo pasa a un proceso distinto del último que corrió en él (el primero no cuenta). */
  switches: number;
  totalWait: number;
  totalTurnaround: number;
}

/** Las medidas de una línea de tiempo en la que todos terminan. */
export function measure(procs: readonly Proc[], slices: readonly Slice[]): Stats {
  const stats = procs.map((p): ProcStats => {
    const mine = slices.filter((s) => s.proc === p.id).sort((a, b) => a.start - b.start);
    const finish = mine[mine.length - 1].end;
    let longest = mine[0].start - p.arrival;
    let longestFrom = p.arrival;
    for (let k = 1; k < mine.length; k++) {
      const gap = mine[k].start - mine[k - 1].end;
      if (gap > longest) [longest, longestFrom] = [gap, mine[k - 1].end];
    }
    const turnaround = finish - p.arrival;
    return { id: p.id, start: mine[0].start, finish, wait: turnaround - p.burst, turnaround, longest, longestFrom };
  });
  let switches = 0;
  for (const core of new Set(slices.map((s) => s.core))) {
    const lane = slices.filter((s) => s.core === core).sort((a, b) => a.start - b.start);
    for (let k = 1; k < lane.length; k++) if (lane[k].proc !== lane[k - 1].proc) switches++;
  }
  return {
    procs: stats,
    switches,
    totalWait: stats.reduce((n, s) => n + s.wait, 0),
    totalTurnaround: stats.reduce((n, s) => n + s.turnaround, 0),
  };
}
