// La meta de racha: comprometerse a jugar N días seguidos, como la que Duolingo pide al empezar (7, 14, 30 o 50
// días). Una meta concreta ayuda a sostener el hábito; cumplirla se celebra y se ofrece la siguiente. Si la racha se
// corta, la meta sigue en pie y se vuelve a juntar desde cero: sin castigo. No da premios que se compren ni se
// apuesta nada (en Duolingo, el desafío de racha se apuesta en gemas). Puro y con tests.

/** Las metas que se pueden elegir: las de Duolingo, más las de los logros de racha (100 y 365 días). */
export const STREAK_GOALS = [7, 14, 30, 50, 100, 365] as const;

export interface StreakGoal {
  /** Los días seguidos que se busca juntar: uno de STREAK_GOALS. */
  days: number;
  /** El día (`AAAA-MM-DD`) en que la racha llegó a la meta. */
  reached?: string;
}

export function isGoalDays(days: unknown): days is number {
  return typeof days === 'number' && (STREAK_GOALS as readonly number[]).includes(days);
}

/** Las metas que se pueden elegir con esta racha: las que todavía no alcanza (una alcanzada no sería una meta). */
export function goalChoices(streak: number): number[] {
  return STREAK_GOALS.filter((d) => d > streak);
}

/**
 * La meta nueva, con la racha de ahora: `null` la quita. Una que no está entre `goalChoices` no cambia nada y devuelve
 * la de antes.
 */
export function chooseGoal(current: StreakGoal | undefined, days: number | null, streak: number): StreakGoal | undefined {
  if (days === null) return undefined;
  return goalChoices(streak).includes(days) ? { days } : current;
}

/** Cómo va la meta: cuántos días lleva de ella y cuántos le faltan. Cumplida, lleva todos. */
export function goalStatus(goal: StreakGoal | undefined, streak: number): { days: number; current: number; left: number; reached: boolean } | null {
  if (!goal) return null;
  const reached = goal.reached !== undefined;
  const current = reached ? goal.days : Math.min(streak, goal.days);
  return { days: goal.days, current, left: goal.days - current, reached };
}

/** Al cerrar una partida con la racha nueva: si llegó a la meta, queda cumplida hoy y se dice cuántos días eran. */
export function reachGoal(goal: StreakGoal | undefined, streak: number, today: string): { goal: StreakGoal | undefined; reached: number | null } {
  if (!goal || goal.reached !== undefined || streak < goal.days) return { goal, reached: null };
  return { goal: { ...goal, reached: today }, reached: goal.days };
}

/** La meta de dos dispositivos: la más larga, el compromiso mayor. Con la misma, la cumplida, con la primera fecha. */
export function mergeGoals(a: StreakGoal | undefined, b: StreakGoal | undefined): StreakGoal | undefined {
  if (!a || !b) return a ?? b;
  if (a.days !== b.days) return a.days > b.days ? a : b;
  const days = [a.reached, b.reached].filter((d): d is string => d !== undefined).sort();
  return days.length > 0 ? { days: a.days, reached: days[0] } : { days: a.days };
}

/** La meta de un progreso leído: lo que el servidor rechazaría se lee como ninguna. */
export function parseGoal(data: unknown): StreakGoal | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const { days, reached, ...rest } = data as Record<string, unknown>;
  if (!isGoalDays(days) || Object.keys(rest).length > 0) return undefined;
  return isDay(reached) ? { days, reached } : { days };
}

/** Una fecha `AAAA-MM-DD` que existe: el servidor rechaza un 31 de noviembre. */
function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
