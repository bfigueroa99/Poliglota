// Cuándo se eligió cada meta (la diaria y la de racha): al fusionar dos dispositivos gana la elección más nueva, como en
// el look, los ajustes de lectura y el teclado. Va aparte de las metas porque quitar la de racha también es elegir, y
// ahí no queda nada donde anotarlo. Puro y con tests.

import { isInstant } from './history';

export interface GoalTimes {
  /** Cuándo se eligió la meta diaria (ISO). */
  daily?: string;
  /** Cuándo se eligió la meta de racha, o se quitó (ISO). */
  streak?: string;
}

/** Los de un progreso leído: solo las fechas que el servidor acepta. Undefined si no queda ninguna. */
export function parseGoalTimes(data: unknown): GoalTimes | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const { daily, streak } = data as Record<string, unknown>;
  const ok = (at: unknown): at is string => typeof at === 'string' && at.length <= 40 && isInstant(at);
  const out: GoalTimes = { ...(ok(daily) ? { daily } : {}), ...(ok(streak) ? { streak } : {}) };
  return out.daily || out.streak ? out : undefined;
}

/** De quién vale una meta: del que la eligió después, o null si ninguno anotó cuándo. Con la misma fecha, la de `a`. */
export function newerGoal(a: GoalTimes | undefined, b: GoalTimes | undefined, goal: keyof GoalTimes): 'a' | 'b' | null {
  const [at, bt] = [a?.[goal], b?.[goal]];
  if (!at && !bt) return null;
  return (bt ?? '') > (at ?? '') ? 'b' : 'a';
}

/** Las fechas de los dos: de cada meta, la más nueva. */
export function mergeGoalTimes(a: GoalTimes | undefined, b: GoalTimes | undefined): GoalTimes {
  const out: GoalTimes = {};
  for (const goal of ['daily', 'streak'] as const) {
    const from = newerGoal(a, b, goal);
    if (from) out[goal] = (from === 'a' ? a : b)![goal];
  }
  return out;
}
