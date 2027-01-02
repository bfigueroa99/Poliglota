// Los puzzles del Planificador: procesos con su llegada y su duración (y a veces su prioridad o su plazo), una CPU de
// uno o dos núcleos y una lista de metas. En unos se elige la política (y el quantum); en otros se escribe el plan a
// mano. puzzles.test.ts recorre entero lo que se puede escribir en cada uno: cuántas respuestas lo resuelven, que cada
// meta falle con alguna, que la espera del par sea la mejor posible donde la meta la pide, y que la referencia en Python
// (casos_planificador.py, con estos mismos procesos y metas) cuente lo mismo.

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';
import { measure, POLICIES, runPlan, simulate, type PlanError, type Policy, type Proc, type Slice, type Stats } from './model';

export type Goal =
  /** La espera promedio, en ms, a lo más `max`. */
  | { kind: 'avgWait'; max: number }
  /** A lo más `max` cambios de contexto. */
  | { kind: 'switches'; max: number }
  /** Ninguno de `procs` (o nadie, sin `procs`) pasa más de `max` ms seguidos sin CPU después de llegar. */
  | { kind: 'stretch'; max: number; procs?: string[] }
  /** Cada uno de `procs` espera, en total, a lo más `max` ms. */
  | { kind: 'wait'; procs: string[]; max: number }
  /** Todos terminan a más tardar en su plazo. */
  | { kind: 'deadlines' };

export interface PlanificadorDef extends PuzzleDef {
  /** Lo que pasa en esta CPU, en mini-markdown. */
  story: string;
  cores: 1 | 2;
  procs: Proc[];
  /** `plan`: el jugador escribe el orden en cada núcleo. `policy`: elige la política y el quantum. */
  mode: 'plan' | 'policy';
  /** En un plan de un núcleo: se puede partir un proceso en tramos (`A2`). */
  split?: boolean;
  goals: Goal[];
  /** Una respuesta que cumple todas las metas: `core1`, `core2`, o `policy` y `quantum`. */
  solution: Record<string, string>;
  hint: string;
  /** Lo que se explica al resolverlo. */
  explain: string;
}

const proc = (id: string, arrival: number, burst: number, extra: { priority?: number; deadline?: number } = {}): Proc => ({ id, arrival, burst, ...extra });

export const PLANIFICADOR: PlanificadorDef[] = [
  {
    id: 'el-convoy',
    title: 'El convoy',
    difficulty: 1,
    story: 'Cuatro trabajos llegan juntos a una CPU de un núcleo. Cada uno corre entero, sin interrupciones, y tú eliges el orden.',
    cores: 1,
    procs: [proc('A', 0, 9), proc('B', 0, 2), proc('C', 0, 5), proc('D', 0, 1)],
    mode: 'plan',
    goals: [{ kind: 'avgWait', max: 3 }],
    solution: { core1: 'D B C A' },
    hint: 'Lo que dura el que va primero lo esperan todos los que vienen detrás.',
    explain:
      'Con `D B C A` esperan 0, 1, 3 y 8 ms: 12 ms entre 4, 3 de promedio. Es SJF, el más corto primero: con todos en t = 0 ningún orden da menos, porque lo que dura el primero se suma a la espera de los otros tres, lo del segundo a la de dos, y así. En el orden de la lista (FIFO) esperan 0, 9, 11 y 16: 9 ms de promedio, el efecto convoy.',
  },
  {
    id: 'elige-la-politica',
    title: 'Elige la política',
    difficulty: 1,
    story:
      'Cuatro procesos llegan uno tras otro. Esta vez no escribes el orden: eliges la política, y la línea de tiempo sale de ella. Cambiar de un proceso a otro cuesta (en este modelo solo se cuenta), así que hay un tope de cambios.',
    cores: 1,
    procs: [proc('A', 0, 7), proc('B', 1, 4), proc('C', 2, 1), proc('D', 3, 2)],
    mode: 'policy',
    goals: [
      { kind: 'avgWait', max: 5 },
      { kind: 'switches', max: 3 },
    ],
    solution: { policy: 'sjf' },
    hint: 'Con cuatro procesos, tres cambios es lo mínimo: cada uno tiene que correr de una sola vez.',
    explain:
      'Con SJF, `A` corre de 0 a 7, porque al empezar es el único que llegó. En t = 7 ya están los otros tres, y van del más corto al más largo: `C` de 7 a 8, `D` de 8 a 10 y `B` de 10 a 14. Esperan 0, 5, 5 y 9 ms: 4,75 de promedio. FIFO da 6. SRTF baja a 2,5, pero interrumpe a `A` y hace 5 cambios; round robin con quantum 2 da 4,75 con 6 cambios.',
  },
  {
    id: 'por-turnos',
    title: 'Por turnos',
    difficulty: 2,
    story:
      '`A` y `B` son dos cálculos largos y `E` es el editor, que llega en t = 1 y necesita 2 ms. Nadie debería quedarse mucho rato sin CPU, pero tampoco se puede cambiar de proceso a cada rato.',
    cores: 1,
    procs: [proc('A', 0, 5), proc('B', 0, 5), proc('E', 1, 2)],
    mode: 'policy',
    goals: [
      { kind: 'stretch', max: 5 },
      { kind: 'switches', max: 6 },
    ],
    solution: { policy: 'rr', quantum: '2' },
    hint: 'Con un quantum muy chico hay demasiados cambios; con uno muy grande, round robin queda igual que FIFO.',
    explain:
      'Con round robin y quantum 2, nadie pasa más de 4 ms seguidos sin CPU y hay 6 cambios; con quantum 3, lo más largo son 5 ms y hay 4 cambios. Con quantum 1 hay 11 cambios. Desde quantum 5, cada uno termina en su primer turno y queda FIFO: `E` pasa 9 ms sin CPU. Round robin no baja la espera promedio (con quantum 2 son 16 ms entre 3; con FIFO, 14): lo que hace es repartirla.',
  },
  {
    id: 'la-alarma',
    title: 'La alarma',
    difficulty: 2,
    story: '`U` es la alarma: llega en t = 3, tiene la prioridad más alta (1) y no puede esperar nada. Los demás ya están en la fila.',
    cores: 1,
    procs: [proc('A', 0, 6, { priority: 2 }), proc('B', 1, 2, { priority: 3 }), proc('C', 2, 1, { priority: 3 }), proc('U', 3, 5, { priority: 1 })],
    mode: 'policy',
    goals: [{ kind: 'wait', procs: ['U'], max: 0 }],
    solution: { policy: 'prio-exp' },
    hint: 'Para que `U` corra en t = 3, el que esté corriendo en ese momento tiene que soltar la CPU.',
    explain:
      'Con prioridad expropiativa, `U` saca a `A` en t = 3 y corre de 3 a 8. Sin expropiar, `U` espera a que `A` termine en t = 6. Tiene un costo: la espera promedio sube a 6,5 ms (26 entre 4), la más alta de todas las políticas, y `B` y `C`, de prioridad 3, corren al final. Si siguieran llegando procesos de prioridad 1, no correrían nunca: es la inanición.',
  },
  {
    id: 'el-que-menos-falta',
    title: 'El que menos falta',
    difficulty: 2,
    story:
      'Ahora se puede interrumpir: escribe cuántos ms corre cada tramo, como `A2`, y una letra sola corre todo lo que le queda. Los procesos llegan mientras otro corre.',
    cores: 1,
    procs: [proc('A', 0, 6), proc('B', 1, 4), proc('C', 3, 1)],
    mode: 'plan',
    split: true,
    goals: [{ kind: 'avgWait', max: 2 }],
    solution: { core1: 'A1 B2 C1 B2 A' },
    hint: 'Cada vez que llega alguien, compara lo que le falta con lo que le falta al que está corriendo.',
    explain:
      'Con `A1 B2 C1 B2 A5`, cada vez que llega uno corre el que tiene menos por delante: es SRTF, la versión que interrumpe de SJF. Esperan 5, 1 y 0 ms, 2 de promedio, y ninguna línea de tiempo da menos. SJF sin interrumpir deja a `A` correr sus 6 ms de una vez y da 3 ms de promedio.',
  },
  {
    id: 'nadie-se-queda-atras',
    title: 'Nadie se queda atrás',
    difficulty: 3,
    story:
      '`H`, `I` y `J` tienen prioridad 1 y llegan uno tras otro; `L` tiene prioridad 2 y está listo desde t = 0. Con prioridad estricta, `L` no corre hasta que terminen los otros tres. Se puede interrumpir: `A2` corre 2 ms de `A`.',
    cores: 1,
    procs: [proc('L', 0, 3, { priority: 2 }), proc('H', 0, 2, { priority: 1 }), proc('I', 2, 2, { priority: 1 }), proc('J', 4, 2, { priority: 1 })],
    mode: 'plan',
    split: true,
    goals: [
      { kind: 'wait', procs: ['H', 'I', 'J'], max: 1 },
      { kind: 'stretch', procs: ['L'], max: 4 },
    ],
    solution: { core1: 'H2 I2 L1 J2 L' },
    hint: '`L` no necesita correr entero de una vez: le basta con un ms entre medio.',
    explain:
      'Por ejemplo `H2 I2 L1 J2 L2`: `L` corre 1 ms entre `I` y `J`, así nunca pasa más de 4 ms seguidos sin CPU, y `J` espera 1 ms. Con prioridad estricta, `L` pasa 6 ms sin CPU, y si los de prioridad 1 llegaran sin pausa no correría nunca: la inanición. El envejecimiento va en la misma dirección: le sube la prioridad a quien lleva mucho esperando, hasta que le toca.',
  },
  {
    id: 'dos-nucleos',
    title: 'Dos núcleos',
    difficulty: 2,
    story: 'Ahora hay dos núcleos. `A` y `B` son largos y llegan primero; `C`, `D` y `E` son cortos y llegan justo después.',
    cores: 2,
    procs: [proc('A', 0, 6), proc('B', 0, 5), proc('C', 1, 1), proc('D', 1, 2), proc('E', 2, 1)],
    mode: 'policy',
    goals: [{ kind: 'avgWait', max: 1 }],
    solution: { policy: 'srtf' },
    hint: 'Si los dos largos se quedan con los dos núcleos, los cortos esperan igual que con uno.',
    explain:
      'Con SRTF, en t = 1 `C` y `D` sacan a `B` y a `A` de los dos núcleos, `E` entra en t = 2 y los largos siguen en t = 3: esperan 2, 2, 0, 0 y 0 ms, 0,8 de promedio. Con FIFO o SJF, los largos tienen los núcleos hasta t = 5 y los cortos esperan 4 o 5 ms (2,6 de promedio). Round robin con quantum 1 llega a 1,2.',
  },
  {
    id: 'a-tiempo',
    title: 'A tiempo',
    difficulty: 3,
    story:
      'Dos núcleos y cinco trabajos, cada uno con su **plazo**: el ms en que tiene que haber terminado. Cada uno corre entero en un núcleo; tú los repartes y los ordenas.',
    cores: 2,
    procs: [
      proc('A', 0, 4, { deadline: 8 }),
      proc('B', 1, 3, { deadline: 6 }),
      proc('C', 0, 2, { deadline: 7 }),
      proc('D', 0, 1, { deadline: 5 }),
      proc('E', 0, 5, { deadline: 8 }),
    ],
    mode: 'plan',
    goals: [{ kind: 'deadlines' }],
    solution: { core1: 'B A', core2: 'C D E' },
    hint: 'Mira cuánto puede esperar cada uno: su plazo, menos lo que dura, menos cuándo llega.',
    explain:
      'Por ejemplo `B A` en un núcleo y `C D E` en el otro: `B` corre de 1 a 4 y `A` de 4 a 8; `C` de 0 a 2, `D` de 2 a 3 y `E` de 3 a 8. `A` y `E` terminan justo en su plazo. Con FIFO, `B` termina en t = 7 y su plazo es 6; con SJF, `E` queda para el final. Con un núcleo, ordenar por el plazo más cercano (EDF) es la regla clásica; con dos, también cuenta cómo se reparten.',
  },
];

/** Las políticas que ofrece un puzzle: las de prioridad, solo si los procesos la tienen. */
export const policiesOf = (p: PlanificadorDef): Policy[] =>
  POLICIES.filter((x) => !x.startsWith('prio') || p.procs.every((q) => q.priority !== undefined));

export const MAX_QUANTUM = 20;

/** Los campos que llena el jugador, con su nombre, en el orden de la pantalla. */
export function fieldsOf(p: PlanificadorDef): { key: string; label: string }[] {
  if (p.mode === 'policy') return [{ key: 'policy', label: 'La política' }, { key: 'quantum', label: 'Quantum (solo round robin)' }];
  return p.cores === 1 ? [{ key: 'core1', label: 'El orden en la CPU' }] : [{ key: 'core1', label: 'El orden en el núcleo 1' }, { key: 'core2', label: 'El orden en el núcleo 2' }];
}

/** Los nombres de lo que falta llenar: con algo vacío, Probar no cuenta. */
export function emptyFields(p: PlanificadorDef, values: Readonly<Record<string, string>>): string[] {
  const blank = (k: string) => (values[k] ?? '').trim() === '';
  if (p.mode === 'policy') {
    if (blank('policy')) return ['La política'];
    return values.policy === 'rr' && blank('quantum') ? ['Quantum (solo round robin)'] : [];
  }
  return fieldsOf(p)
    .filter((f) => blank(f.key))
    .map((f) => f.label);
}

const ids = (xs: readonly string[]) => listJoin(xs.map((x) => `\`${x}\``));
function listJoin(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** Un número de ms para leer: entero, con dos decimales exactos, o aproximado. */
export function ms(x: number): string {
  if (Number.isInteger(x)) return String(x);
  const two = Math.round(x * 100) / 100;
  const text = two.toFixed(2).replace(/0$/, '').replace('.', ',');
  return Math.abs(two - x) < 1e-9 ? text : `≈ ${text}`;
}

export function goalText(g: Goal): string {
  switch (g.kind) {
    case 'avgWait':
      return `La espera promedio es de ${g.max} ms o menos`;
    case 'switches':
      return `A lo más ${plural(g.max, 'cambio de contexto', 'cambios de contexto')}`;
    case 'stretch':
      return g.procs ? `${ids(g.procs)} nunca pasa${g.procs.length > 1 ? 'n' : ''} más de ${g.max} ms seguidos sin CPU` : `Nadie pasa más de ${g.max} ms seguidos sin CPU`;
    case 'wait':
      if (g.max === 0) return g.procs.length > 1 ? `${ids(g.procs)} no esperan nada: corren apenas llegan` : `${ids(g.procs)} no espera nada: corre apenas llega`;
      return g.procs.length > 1 ? `${ids(g.procs)} esperan ${g.max} ms o menos cada uno` : `${ids(g.procs)} espera ${g.max} ms o menos`;
    case 'deadlines':
      return 'Nadie pasa su plazo';
  }
}

export interface GoalResult {
  holds: boolean;
  /** Por qué se cumple o falla, en mini-markdown. */
  why: string;
}

export function checkGoal(p: PlanificadorDef, s: Stats, g: Goal): GoalResult {
  const byId = new Map(s.procs.map((x) => [x.id, x]));
  switch (g.kind) {
    case 'avgWait': {
      const holds = s.totalWait <= g.max * p.procs.length;
      return { holds, why: `Da ${ms(s.totalWait / p.procs.length)} ms: ${s.totalWait} ms de espera entre ${p.procs.length} procesos.` };
    }
    case 'switches':
      return { holds: s.switches <= g.max, why: s.switches === 0 ? 'No hay ninguno.' : `Hay ${s.switches}.` };
    case 'stretch': {
      const who = (g.procs ?? p.procs.map((x) => x.id)).map((id) => byId.get(id)!);
      const worst = who.reduce((a, b) => (b.longest > a.longest ? b : a));
      const at = `\`${worst.id}\` pasa ${worst.longest} ms seguidos sin CPU, de t = ${worst.longestFrom} a t = ${worst.longestFrom + worst.longest}.`;
      if (worst.longest > g.max) return { holds: false, why: at };
      return { holds: true, why: worst.longest === 0 ? 'Nadie espera: cada uno corre apenas llega.' : `Lo más largo: ${at}` };
    }
    case 'wait': {
      const who = g.procs.map((id) => byId.get(id)!);
      const over = who.filter((x) => x.wait > g.max);
      const list = (xs: typeof who) => listJoin(xs.map((x) => `\`${x.id}\` ${x.wait} ms`));
      if (over.length) return { holds: false, why: `Espera${over.length > 1 ? 'n' : ''}: ${list(over)}.` };
      return { holds: true, why: `Espera${who.length > 1 ? 'n' : ''}: ${list(who)}.` };
    }
    case 'deadlines': {
      const late = p.procs.filter((x) => x.deadline !== undefined && byId.get(x.id)!.finish > x.deadline);
      if (!late.length) return { holds: true, why: 'Todos terminan a tiempo.' };
      return { holds: false, why: listJoin(late.map((x) => `\`${x.id}\` termina en t = ${byId.get(x.id)!.finish} y su plazo es t = ${x.deadline}`)) + '.' };
    }
  }
}

const coreName = (p: PlanificadorDef, core: number) => (p.cores === 1 ? 'el plan' : `el núcleo ${core + 1}`);

/** Lo que dice Probar cuando un plan no se puede correr: qué pasó y cómo se arregla. En texto plano. */
export function planErrorText(p: PlanificadorDef, e: PlanError): string {
  const names = listJoin(p.procs.map((x) => x.id));
  switch (e.code) {
    case 'vacio':
      return `Falta llenar ${coreName(p, e.core)}.`;
    case 'largo-texto':
      return `En ${coreName(p, e.core)} hay más de 60 caracteres.`;
    case 'token':
      return p.split
        ? `«${e.token}» no se lee: escribe una letra, sola o con sus ms, como A2.`
        : `«${e.token}» no se lee: escribe solo las letras, separadas por espacios, como C A B.`;
    case 'desconocido':
      return `«${e.token}» no es ninguno de los procesos: son ${names}.`;
    case 'entero':
      return `«${e.token}»: aquí cada proceso corre entero, así que va solo su letra.`;
    case 'repetido':
      return `${e.proc} aparece dos veces: aquí cada proceso corre entero y una sola vez.`;
    case 'termino':
      return `${e.proc} ya terminó antes de ese tramo.`;
    case 'cero':
      return `«${e.token}» no corre nada: un tramo dura 1 ms o más.`;
    case 'largo':
      return `${e.proc}${e.asked} pide ${e.asked} ms, pero a ${e.proc} le ${e.left === 1 ? 'queda 1' : `quedan ${e.left}`}.`;
    case 'falta':
      return `No corre todo: ${listJoin(e.procs.map((x) => `a ${x.id} le ${x.left === 1 ? 'falta 1 ms' : `faltan ${x.left} ms`}`))}.`;
  }
}

/** El quantum escrito: un entero de 1 a MAX_QUANTUM, con o sin «ms». */
export function readQuantum(text: string): number | null {
  const m = /^[ \t]*([0-9]{1,2})[ \t]*(?:ms)?[ \t]*$/.exec(text);
  const q = m ? Number(m[1]) : NaN;
  return q >= 1 && q <= MAX_QUANTUM ? q : null;
}

export interface Evaluation {
  /** Lo que impide correr la respuesta (no cuenta como prueba fallida), en texto plano. */
  problem: string | null;
  slices: Slice[] | null;
  stats: Stats | null;
  results: GoalResult[] | null;
  solved: boolean;
}

/** La línea de tiempo de una respuesta, o por qué no se puede correr. */
export function scheduleOf(p: PlanificadorDef, values: Readonly<Record<string, string>>): { slices: Slice[] } | { problem: string } {
  if (p.mode === 'policy') {
    const policy = values.policy as Policy;
    if (!policiesOf(p).includes(policy)) return { problem: 'Elige una de las políticas de la lista.' };
    let quantum = 1;
    if (policy === 'rr') {
      const q = readQuantum(values.quantum ?? '');
      if (q === null) return { problem: `El quantum es un número entero de ms, de 1 a ${MAX_QUANTUM}.` };
      quantum = q;
    }
    return { slices: simulate(p.procs, policy, quantum, p.cores) };
  }
  const texts = p.cores === 1 ? [values.core1 ?? ''] : [values.core1 ?? '', values.core2 ?? ''];
  const r = runPlan(p.procs, texts, p.split === true);
  return 'error' in r ? { problem: planErrorText(p, r.error) } : { slices: r.slices };
}

export function evaluate(p: PlanificadorDef, values: Readonly<Record<string, string>>): Evaluation {
  const r = scheduleOf(p, values);
  if ('problem' in r) return { problem: r.problem, slices: null, stats: null, results: null, solved: false };
  const stats = measure(p.procs, r.slices);
  const results = p.goals.map((g) => checkGoal(p, stats, g));
  return { problem: null, slices: r.slices, stats, results, solved: results.every((x) => x.holds) };
}

export function planificadorResult(failed: number): PuzzleResult {
  const stars = failed === 0 ? 3 : failed === 1 ? 2 : 1;
  return { stars, detail: failed === 0 ? 'a la primera' : plural(failed, 'prueba fallida', 'pruebas fallidas') };
}
