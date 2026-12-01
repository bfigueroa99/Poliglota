// Las reglas de los talleres, sin React ni almacenamiento: cuánto da cada paso, cuándo un taller está terminado y cómo
// se juntan dos dispositivos. Cerrar un paso (con la XP, la racha y las misiones) está en game.ts, `applyWorkshopStep`.

import type { WorkshopKind } from '../workshops/types';

/** Un taller empezado: cuántos pasos aprobó (siempre los primeros: se avanza en orden) y cuándo. */
export interface WorkshopRecord {
  /** Pasos aprobados, desde el primero. */
  steps: number;
  /** Cuándo aprobó el primer paso (fecha y hora ISO). */
  at: string;
  /** Cuándo aprobó el último paso, la primera vez. */
  doneAt?: string;
}

/** XP por cada paso aprobado por primera vez. */
export const WORKSHOP_STEP_XP = 5;
/** XP extra al terminar un taller o un lab por primera vez: un lab vale más porque es sin guía. */
export const WORKSHOP_DONE_XP: Record<WorkshopKind, number> = { taller: 20, lab: 40 };
/** Para la misión de tiempo, un paso vale por dos ejercicios y un lab por seis (quests.ts, `sessionSeconds`). */
export const WORKSHOP_STEP_WEIGHT: Record<WorkshopKind, number> = { taller: 2, lab: 6 };

/** Los pasos aprobados de un taller (0 si no lo empezó). */
export function stepsDone(workshops: Record<string, WorkshopRecord> | undefined, id: string): number {
  return workshops?.[id]?.steps ?? 0;
}

/** Si el taller está terminado: aprobó todos sus pasos. */
export function isWorkshopDone(workshops: Record<string, WorkshopRecord> | undefined, w: { id: string; steps: number }): boolean {
  return stepsDone(workshops, w.id) >= w.steps;
}

/**
 * El paso que toca de un taller: el primero sin aprobar, o el último si ya está terminado. Es el que se abre al entrar
 * y el más lejano al que se puede ir (los pasos se hacen en orden).
 */
export function currentStep(workshops: Record<string, WorkshopRecord> | undefined, w: { id: string; steps: number }): number {
  return Math.min(stepsDone(workshops, w.id), w.steps - 1);
}

/** La XP de aprobar el paso `step` (desde 0): solo da si es el que tocaba. */
export function workshopStepXp(before: WorkshopRecord | undefined, w: { kind: WorkshopKind; steps: number }, step: number): number {
  const done = before?.steps ?? 0;
  if (step !== done) return 0;
  return WORKSHOP_STEP_XP + (step === w.steps - 1 ? WORKSHOP_DONE_XP[w.kind] : 0);
}

/** Junta los talleres de dos dispositivos: de cada uno, los más pasos y las fechas más tempranas. */
export function mergeWorkshops(a: Record<string, WorkshopRecord> | undefined, b: Record<string, WorkshopRecord> | undefined): Record<string, WorkshopRecord> {
  const out: Record<string, WorkshopRecord> = { ...b };
  for (const [id, ra] of Object.entries(a ?? {})) {
    const rb = out[id];
    if (!rb) {
      out[id] = ra;
      continue;
    }
    const merged: WorkshopRecord = { steps: Math.max(ra.steps, rb.steps), at: ra.at < rb.at ? ra.at : rb.at };
    const done = [ra.doneAt, rb.doneAt].filter((d): d is string => !!d).sort()[0];
    if (done) merged.doneAt = done;
    out[id] = merged;
  }
  return out;
}
