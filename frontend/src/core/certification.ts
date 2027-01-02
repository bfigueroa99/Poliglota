// La certificación de una pista: qué pide (todos sus niveles y, si la pista tiene talleres, sus talleres y labs), el
// examen (20 preguntas de toda la pista, 18 para aprobar, otro intento al día siguiente) y el certificado. Puro y con
// tests; cerrar el examen y reclamar el certificado (XP, racha, logros) está en game.ts.

import { notRequired, workshopsRequired } from '../workshops/list';
import type { WorkshopSummary } from '../workshops/types';
import { EXAM_MAX_TYPING, EXAM_SIZE, passMark, type CertificateRecord, type ExamRecord } from './exams';
import { isCompleted, type Progress } from './game';
import { exerciseKey } from './review';
import type { Exercise, Track, TrackLike } from './types';
import { isWorkshopDone } from './workshops';

export interface CertificationStatus {
  /** Niveles terminados de la pista (los saltados con la prueba cuentan: el examen comprueba lo que se sabe). */
  levels: { done: number; total: number };
  /** Los talleres y labs de la pista: los proyectos de la certificación. Sin talleres, `total` es 0. */
  workshops: { done: number; total: number; pending: WorkshopSummary[] };
  /** Los niveles y los proyectos están: se puede rendir el examen. */
  ready: boolean;
  exam: ExamRecord | null;
  passed: boolean;
  /** Lo rindió hoy y no aprobó: el próximo intento es mañana. */
  retryTomorrow: boolean;
  canTakeExam: boolean;
  canClaim: boolean;
  certificate: CertificateRecord | null;
}

/**
 * Desde cuándo (fecha y hora ISO) pide la certificación lo que llegó a una pista que ya certificaba: un mundo entero
 * (`pista/mundo`) o un nivel suelto (`pista/nivel`, la clave del progreso). Quien aprobó el examen antes no lo necesita;
 * quien aprueba después, sí. `null` mientras está solo en `dev`: no se le pide a nadie hasta que `loop.py fechar`, al
 * promover, le pone la fecha (`notRequired`). Es WORLD_SINCE y LEVEL_SINCE en el servidor (progress/certification.py), y
 * el fixture los ata: si no, quien aprobó antes y aún no tenía su código recibía un 409 al pedirlo (#254). Los mundos
 * son los de los Loops 132 a 135, el de C, del 195, el de IA, del 287, el de C++, del 300, el de Git, del 302, el de Java, del 303, los de Kotlin, del 340 y el 345, el de HTML y CSS, del 348, el de Linux, del 349, el de pandas, del 350, el de PostgreSQL, del 361, y el de Node.js, del 363. `progress/tests/fixtures/publicado.json` (lo que ya está en `master`) hace
 * fallar la puerta si un mundo o un nivel nuevo llega sin su entrada aquí.
 */
export const WORLD_SINCE: Readonly<Record<string, string | null>> = {
  'bash/texto-y-procesos': '2026-12-29T00:00:00.000Z',
  'c/bits-enums-y-archivos': '2026-12-29T00:00:00.000Z',
  'cpp/plantillas-y-la-stl': '2026-12-31T00:00:00.000Z',
  'git/investigar-la-historia': '2026-12-31T00:00:00.000Z',
  'html-css/accesible-y-adaptable': null,
  'ia/buscar-en-tus-documentos': '2026-12-29T00:00:00.000Z',
  'java/lambdas-streams-y-optional': '2026-12-31T00:00:00.000Z',
  'javascript/colecciones-y-sintaxis-moderna': '2026-12-29T00:00:00.000Z',
  'kotlin/interfaces-sealed-y-object': null,
  'kotlin/mapas-conjuntos-y-alcance': null,
  'linux/discos-y-tareas': null,
  'nodejs/eventos-streams-y-senales': null,
  'pandas/remodelar': null,
  'postgresql/transacciones-y-concurrencia': null,
  'sql/consultas-de-verdad': '2026-12-29T00:00:00.000Z',
  'typescript/tipos-que-calculan': '2026-12-29T00:00:00.000Z',
};
export const LEVEL_SINCE: Readonly<Record<string, string | null>> = {};

/** Una pista con lo que la certificación mira: sus mundos con su id (para `WORLD_SINCE`) y sus niveles. */
export interface CertificationTrack extends TrackLike {
  worlds: { id: string; levels: { id: string; title: string; boss?: boolean }[] }[];
}

type SinceMap = Readonly<Record<string, string | null>>;

/** Los mundos que la certificación le pide a quien aprobó el examen en `passedAt`, con sus niveles pedidos. */
export function worldsRequired<L extends { id: string }, W extends { id: string; levels: L[] }>(
  track: { id: string; worlds: W[] },
  passedAt?: string,
  since: { worlds: SinceMap; levels: SinceMap } = { worlds: WORLD_SINCE, levels: LEVEL_SINCE },
): W[] {
  const passed = passedAt ? Date.parse(passedAt) : NaN;
  return track.worlds
    .filter((w) => !notRequired(since.worlds[`${track.id}/${w.id}`], passed))
    .map((w) => ({ ...w, levels: w.levels.filter((l) => !notRequired(since.levels[`${track.id}/${l.id}`], passed)) }))
    .filter((w) => w.levels.length > 0);
}

/**
 * Los niveles que la certificación le pide a quien aprobó el examen en `passedAt`: sin los de un mundo o los sueltos que
 * llegaron después (`WORLD_SINCE`, `LEVEL_SINCE`, ver `notRequired`). Sin `passedAt`, todos los publicados. Igual que
 * `levels_of` en el servidor, y que `workshopsRequired` con los proyectos.
 */
export function levelsRequired<L extends { id: string }>(
  track: { id: string; worlds: { id: string; levels: L[] }[] },
  passedAt?: string,
  since?: { worlds: SinceMap; levels: SinceMap },
): L[] {
  return worldsRequired(track, passedAt, since).flatMap((w) => w.levels);
}

export function certificationStatus(p: Progress, track: CertificationTrack, today: string): CertificationStatus {
  const exam = p.exams?.[track.id] ?? null;
  // Un nivel o un proyecto que llegó después de que aprobó el examen no se le pide (levelsRequired, workshopsRequired).
  const levels = levelsRequired(track, exam?.passedAt);
  const levelsDone = levels.filter((l) => isCompleted(p, track.id, l.id)).length;
  const projects = workshopsRequired(track.id, exam?.passedAt);
  const pending = projects.filter((w) => !isWorkshopDone(p.workshops, w));
  const ready = levels.length > 0 && levelsDone === levels.length && pending.length === 0;
  const passed = !!exam?.passedAt;
  const retryTomorrow = !!exam && !passed && exam.lastDay >= today;
  const certificate = p.certificates?.[track.id] ?? null;
  return {
    levels: { done: levelsDone, total: levels.length },
    workshops: { done: projects.length - pending.length, total: projects.length, pending },
    ready,
    exam,
    passed,
    retryTomorrow,
    canTakeExam: ready && !passed && !retryTomorrow,
    // Con un nivel o un proyecto pendiente, el servidor no daría el código: primero se muestra qué falta.
    canClaim: passed && !certificate && levelsDone === levels.length && pending.length === 0,
    certificate,
  };
}

/** Una pregunta del examen, con de dónde viene (la clave del repaso). */
export interface ExamItem {
  exercise: Exercise;
  key: string;
  levelId: string;
}

/**
 * Las preguntas del examen de una pista: EXAM_SIZE ejercicios de todos sus mundos, repartidos por turnos (uno de cada
 * mundo, y otra vuelta) para que no salgan todos del primero, al azar dentro de cada mundo y con a lo más
 * EXAM_MAX_TYPING textos de mecanografía. Si la pista tiene menos, entran todos. `random` es para las pruebas.
 */
export function examItems(track: Track, random: () => number = Math.random): ExamItem[] {
  const pools = track.worlds.map((w) =>
    shuffle(
      w.levels.flatMap((l) => l.exercises.map((exercise) => ({ exercise, key: exerciseKey(track.id, l.id, exercise), levelId: l.id }))),
      random,
    ),
  );
  const out: ExamItem[] = [];
  let typing = 0;
  while (out.length < EXAM_SIZE && pools.some((pool) => pool.length > 0)) {
    for (const pool of pools) {
      if (out.length >= EXAM_SIZE) break;
      // Del mundo, el siguiente que cabe: si ya hay bastantes textos, se salta los de mecanografía.
      const i = pool.findIndex((it) => it.exercise.kind !== 'typing' || typing < EXAM_MAX_TYPING);
      if (i < 0) {
        pool.length = 0;
        continue;
      }
      const [item] = pool.splice(i, 1);
      if (item.exercise.kind === 'typing') typing++;
      out.push(item);
    }
  }
  return shuffle(out, random);
}

/** Un mundo de la pista para el desglose del examen: su título y los niveles que le pertenecen. */
export interface ExamWorld {
  title: string;
  levelIds: string[];
}

/** Cómo le fue a un mundo en el examen. `worldIndex` es su lugar en la pista (el de su práctica en el mapa). */
export interface ExamWorldScore {
  worldIndex: number;
  title: string;
  right: number;
  total: number;
}

/** Los mundos de una pista, livianos, para que la pantalla del examen arme el desglose sin la pista entera. */
export function examWorlds(track: { worlds: readonly { title: string; levels: readonly { id: string }[] }[] }): ExamWorld[] {
  return track.worlds.map((w) => ({ title: w.title, levelIds: w.levels.map((l) => l.id) }));
}

/**
 * El desglose del examen (#413): cada mundo con cuántas de sus preguntas salieron bien (`right` son los índices de
 * `items`), del más flojo al mejor, para que quien reprueba sepa qué repasar. Va por proporción; a igual proporción,
 * primero el que más preguntas perdió, y después el orden de la pista. Un mundo sin preguntas en el examen no sale.
 */
export function examByWorld(worlds: readonly ExamWorld[], items: readonly { levelId: string }[], right: ReadonlySet<number>): ExamWorldScore[] {
  const worldOf = new Map<string, number>();
  worlds.forEach((w, i) => w.levelIds.forEach((id) => worldOf.set(id, i)));
  const scores = worlds.map((w, worldIndex) => ({ worldIndex, title: w.title, right: 0, total: 0 }));
  items.forEach((it, i) => {
    const w = worldOf.get(it.levelId);
    if (w === undefined) return;
    scores[w].total++;
    if (right.has(i)) scores[w].right++;
  });
  return scores
    .filter((s) => s.total > 0)
    .sort((a, b) => a.right * b.total - b.right * a.total || b.total - b.right - (a.total - a.right) || a.worldIndex - b.worldIndex);
}

/** Lo que pide aprobar un examen de estas preguntas. */
export const examPassMark = (items: readonly unknown[]) => passMark(items.length);

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
