// La certificación de una pista: qué pide (todos sus niveles y, si la pista tiene talleres, sus talleres y labs), el
// examen (20 preguntas de toda la pista, 18 para aprobar, otro intento al día siguiente) y el certificado. Puro y con
// tests; cerrar el examen y reclamar el certificado (XP, racha, logros) está en game.ts.

import { workshopsRequired } from '../workshops/list';
import type { WorkshopSummary } from '../workshops/types';
import { EXAM_MAX_TYPING, EXAM_SIZE, passMark, type CertificateRecord, type ExamRecord } from './exams';
import { allLevels, isCompleted, type Progress } from './game';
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

export function certificationStatus(p: Progress, track: TrackLike, today: string): CertificationStatus {
  const levels = allLevels(track);
  const levelsDone = levels.filter((l) => isCompleted(p, track.id, l.id)).length;
  const exam = p.exams?.[track.id] ?? null;
  // Un proyecto que llegó después de que aprobó el examen no se le pide (workshopsRequired).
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
    // Con un proyecto pendiente, el servidor no daría el código: primero se muestra qué falta.
    canClaim: passed && !certificate && pending.length === 0,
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
