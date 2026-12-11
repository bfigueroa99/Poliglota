// Recuperar una racha perdida jugando. Si la racha se corta (faltaron más días de los que cubren los protectores),
// el día de la vuelta se puede recuperar: con REPAIR_SESSIONS partidas que sumen a la racha ese mismo día, vuelve a
// contar como si los días perdidos los hubiera cubierto un protector (la de antes más hoy). Duolingo la vende en
// gemas o con Super, y en junio de 2026 la dio gratis por tres lecciones seguidas; aquí siempre se gana jugando y
// nunca se compra. Vale para una racha que ya era algo (REPAIR_MIN días o más) y para una ausencia corta
// (REPAIR_MAX_MISSED días o menos), y solo el día de la vuelta: la racha mide un hábito, no una deuda que se paga
// cuando sea. Puro y con tests.

import { gapDays, isDay } from './history';
import { addDays } from './review';

/** La racha más corta que se puede recuperar: la del logro «En llamas». */
export const REPAIR_MIN = 3;
/** Los días sin jugar que se pueden recuperar: un fin de semana largo. */
export const REPAIR_MAX_MISSED = 3;
/** Las partidas del día de vuelta que la recuperan, la que la cortó incluida: las tres lecciones de Duolingo. */
export const REPAIR_SESSIONS = 3;

/** La oferta del día de la vuelta: se guarda con la primera partida que suma a la racha ese día. */
export interface StreakRepair {
  /** El día de la vuelta (`AAAA-MM-DD`): la oferta dura solo ese día. */
  day: string;
  /** Los días de la racha que se cortó. */
  count: number;
  /** El último día que jugó en esa racha. */
  lastDay: string;
  /** Las partidas de ese día que ya sumaron a la racha. */
  sessions: number;
}

type Streak = { count: number; best: number; lastDay: string | null };

interface StreakState {
  streak: Streak;
  freezes?: number;
  streakRepair?: StreakRepair;
}

/**
 * La racha que se puede recuperar hoy, si hay: la guardada con la primera partida de hoy o, antes de jugar, la que
 * esa partida va a cortar (faltaron más días que los protectores, pero no más de REPAIR_MAX_MISSED).
 */
export function repairOffer(p: StreakState, today: string): StreakRepair | null {
  const saved = p.streakRepair;
  // Vale mientras la racha de hoy siga siendo la nueva: otro dispositivo pudo haberla recuperado ya.
  if (saved?.day === today) return p.streak.lastDay === today && p.streak.count <= saved.count ? saved : null;
  const { count, lastDay } = p.streak;
  if (!isDay(lastDay) || count < REPAIR_MIN) return null;
  // Las mismas cuentas que `advanceStreak`: se corta si los días perdidos son más que los protectores.
  if (today <= addDays(lastDay, (p.freezes ?? 0) + 1) || today > addDays(lastDay, REPAIR_MAX_MISSED + 1)) return null;
  return { day: today, count, lastDay, sessions: 0 };
}

/**
 * Una partida que suma a la racha, con la oferta de antes de jugarla y la racha que dejó `advanceStreak`. Suma la
 * partida a la oferta; con REPAIR_SESSIONS, la racha vuelve (la perdida más hoy) y `repaired` son los días que se
 * recuperaron. Sin oferta, todo queda igual.
 */
export function stepRepair(offer: StreakRepair | null, streak: Streak, today: string): { offer: StreakRepair | undefined; streak: Streak; repaired: string[] } {
  if (!offer) return { offer: undefined, streak, repaired: [] };
  const sessions = offer.sessions + 1;
  if (sessions < REPAIR_SESSIONS) return { offer: { ...offer, sessions }, streak, repaired: [] };
  const count = offer.count + 1;
  return { offer: undefined, streak: { count, best: Math.max(streak.best, count), lastDay: today }, repaired: gapDays(offer.lastDay, today) };
}

/** La oferta de dos dispositivos: la del día más reciente; del mismo día, la que lleva más partidas. */
export function mergeRepairs(a: StreakRepair | undefined, b: StreakRepair | undefined): StreakRepair | undefined {
  if (!a || !b) return a ?? b;
  if (a.day !== b.day) return a.day > b.day ? a : b;
  return a.sessions >= b.sessions ? a : b;
}

/** La oferta de un progreso leído: lo que el servidor rechazaría se lee como ninguna. */
export function parseRepair(data: unknown): StreakRepair | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const { day, count, lastDay, sessions, ...rest } = data as Record<string, unknown>;
  if (Object.keys(rest).length > 0 || !isDay(day) || !isDay(lastDay)) return undefined;
  if (!Number.isInteger(count) || (count as number) < 1) return undefined;
  if (!Number.isInteger(sessions) || (sessions as number) < 0 || (sessions as number) > REPAIR_SESSIONS) return undefined;
  return { day, count: count as number, lastDay, sessions: sessions as number };
}
