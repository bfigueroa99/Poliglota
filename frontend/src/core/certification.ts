// La certificación de una pista: qué pide (todos sus niveles y, si la pista tiene talleres, sus talleres y labs), el
// examen (20 preguntas de toda la pista, 18 para aprobar, otro intento al día siguiente) y el certificado. Puro y con
// tests; cerrar el examen y reclamar el certificado (XP, racha, logros) está en game.ts.

import { workshopsRequired } from '../workshops/list';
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
 * quien aprueba después, sí. Es WORLD_SINCE y LEVEL_SINCE en el servidor (progress/certification.py), y el fixture los
 * ata: si no, quien aprobó antes y aún no tenía su código recibía un 409 al pedirlo (#254). Los cuatro mundos son los de
 * los Loops 132 a 135.
 */
export const WORLD_SINCE: Readonly<Record<string, string>> = {
  'bash/texto-y-procesos': '2026-12-24T00:00:00.000Z',
  'javascript/colecciones-y-sintaxis-moderna': '2026-12-24T00:00:00.000Z',
  'sql/consultas-de-verdad': '2026-12-24T00:00:00.000Z',
  'typescript/tipos-que-calculan': '2026-12-24T00:00:00.000Z',
};
export const LEVEL_SINCE: Readonly<Record<string, string>> = {};

/** Una pista con lo que la certificación mira: sus mundos con su id (para `WORLD_SINCE`) y sus niveles. */
export interface CertificationTrack extends TrackLike {
  worlds: { id: string; levels: { id: string; title: string; boss?: boolean }[] }[];
}

/** Llegó después de que aprobó el examen. Sin `passedAt` (todavía no aprueba), nada: se pide todo. */
const arrivedAfter = (since: string | undefined, passed: number) => since !== undefined && passed < Date.parse(since);

/**
 * Los niveles que la certificación le pide a quien aprobó el examen en `passedAt`: sin los de un mundo o los sueltos que
 * llegaron después (`WORLD_SINCE`, `LEVEL_SINCE`). Sin `passedAt`, todos. Igual que `levels_of` en el servidor, y que
 * `workshopsRequired` con los proyectos.
 */
export function levelsRequired<L extends { id: string }>(
  track: { id: string; worlds: { id: string; levels: L[] }[] },
  passedAt?: string,
  since: { worlds: Readonly<Record<string, string>>; levels: Readonly<Record<string, string>> } = { worlds: WORLD_SINCE, levels: LEVEL_SINCE },
): L[] {
  const passed = passedAt ? Date.parse(passedAt) : NaN;
  return track.worlds
    .filter((w) => !arrivedAfter(since.worlds[`${track.id}/${w.id}`], passed))
    .flatMap((w) => w.levels)
    .filter((l) => !arrivedAfter(since.levels[`${track.id}/${l.id}`], passed));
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
