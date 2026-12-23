// El historial: la XP de cada día y los días que cubrió un protector de racha o que se recuperaron jugando. Con eso
// el perfil dibuja la XP de la semana, el calendario de la racha y «Tu año en Políglota» (core/year.ts). Se guarda solo
// un poco más de un año, para que el progreso no crezca sin fin.

import { addDays } from './review';

/**
 * Días que se guardan del historial (hoy incluido). Un año no alcanzaba: en enero, «Tu año en Políglota» perdía los
 * primeros días de enero del año que terminó. Del 1 de enero de un bisiesto al 31 de enero siguiente hay 397 días;
 * con 400 sobra. El servidor acepta hasta MAX_HISTORY (progress/validation.py), con margen.
 */
export const HISTORY_DAYS = 400;

/** Suma XP al día de hoy y olvida lo de hace más de HISTORY_DAYS días. */
export function addToHistory(history: Record<string, number> | undefined, today: string, xp: number): Record<string, number> {
  const out: Record<string, number> = {};
  const oldest = addDays(today, -(HISTORY_DAYS - 1));
  for (const [day, n] of Object.entries(history ?? {})) if (isDay(day) && day >= oldest && day <= today) out[day] = n;
  out[today] = (out[today] ?? 0) + xp;
  return out;
}

/** Los días entre `lastDay` y `today` (sin contar ninguno de los dos): los que cubrieron los protectores. */
export function gapDays(lastDay: string, today: string): string[] {
  const out: string[] = [];
  for (let d = addDays(lastDay, 1); d < today; d = addDays(d, 1)) out.push(d);
  return out;
}

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Una fecha y hora ISO que existe en el calendario. `Date.parse` sola no alcanza: acepta el 30 de febrero (lo pasa al
 * 2 de marzo) y las 24:00, que el servidor rechaza.
 */
export function isInstant(at: string): boolean {
  if (!ISO_TIME.test(at)) return false;
  const [y, mo, d, h, mi, s] = at.split(/[-T:.Z+]/).slice(0, 6).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d && h < 24 && mi < 60 && s < 60;
}

/** Una fecha `AAAA-MM-DD` que existe: el servidor rechaza un 31 de noviembre. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Suma días cubiertos (por un protector, o recuperados jugando), sin repetir y solo de los últimos HISTORY_DAYS días. */
export function addFrozenDays(frozen: string[] | undefined, days: string[], today: string): string[] {
  const oldest = addDays(today, -(HISTORY_DAYS - 1));
  return [...new Set([...(frozen ?? []), ...days])].filter((d) => d >= oldest).sort();
}

export interface DayBar {
  day: string;
  xp: number;
}

/** La XP de los últimos 7 días, del más viejo a hoy. */
export function lastWeek(history: Record<string, number> | undefined, today: string): DayBar[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, xp: history?.[day] ?? 0 };
  });
}

export type CalendarState = 'played' | 'frozen' | 'repaired' | 'offstreak' | 'missed' | 'future' | 'none';

export interface CalendarDay {
  day: string;
  /** Día del mes, desde 1. */
  date: number;
  state: CalendarState;
  xp: number;
}

/**
 * Un mes del calendario de la racha, en semanas de lunes a domingo (`null` es un hueco antes del día 1 o después
 * del último). Un día jugado es uno con entrada en el historial que sumó a la racha: uno que dio XP sin sumar
 * (`offStreak`, por ejemplo repetir un nivel de otro día) se marca aparte (`offstreak`), salvo que lo haya cubierto un
 * protector o se haya recuperado jugando: se jugó, pero la racha no lo cuenta.
 * Los días sin jugar antes del primero que hay en el historial quedan sin marcar (`none`): no se sabe si se jugó. Un día sin jugar puede estar cubierto por un protector
 * (`frozen`) o recuperado jugando (`repaired`, core/streakRepair.ts).
 */
export function monthCalendar(
  history: Record<string, number> | undefined,
  frozen: string[] | undefined,
  month: string,
  today: string,
  repaired: string[] = [],
  offStreak: string[] = [],
): (CalendarDay | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // lunes = 0
  const days = Object.keys(history ?? {}).sort();
  const known = days[0] ?? today;
  const frozenSet = new Set(frozen ?? []);
  const repairedSet = new Set(repaired);
  const offStreakSet = new Set(offStreak);
  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null);
  for (let date = 1; date <= length; date++) {
    const day = `${month}-${String(date).padStart(2, '0')}`;
    const xp = history?.[day] ?? 0;
    const state: CalendarState =
      day > today
        ? 'future'
        : history && day in history && !offStreakSet.has(day)
          ? 'played'
          : frozenSet.has(day)
            ? 'frozen'
            : repairedSet.has(day)
              ? 'repaired'
              : history && day in history
                ? 'offstreak'
                : day < known || day === today
                ? 'none'
                : 'missed';
    cells.push({ day, date, state, xp });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * De cada día, la XP mayor de los dos dispositivos (los dos pueden contar la misma partida). Queda solo el último año
 * contado desde el día más reciente de los dos: un dispositivo que no se usaba hace meses trae su propio año, y la
 * unión de los dos pasaría el tope que acepta el servidor.
 */
export function mergeHistory(a: Record<string, number> = {}, b: Record<string, number> = {}): Record<string, number> {
  const all = Object.fromEntries(Object.entries(b).filter(([day]) => isDay(day)));
  for (const [day, n] of Object.entries(a)) if (isDay(day)) all[day] = Math.max(n, all[day] ?? 0);
  const latest = Object.keys(all).sort().pop();
  if (!latest) return all;
  const oldest = addDays(latest, -(HISTORY_DAYS - 1));
  const out: Record<string, number> = {};
  for (const [day, n] of Object.entries(all)) if (day >= oldest) out[day] = n;
  return out;
}

/** Los días cubiertos de los dos dispositivos, sin repetir y solo del último año (contado desde el más reciente). */
export function mergeFrozenDays(a: string[] = [], b: string[] = []): string[] {
  const all = [...new Set([...a, ...b])].filter(isDay).sort();
  const latest = all[all.length - 1];
  return latest ? all.filter((d) => d >= addDays(latest, -(HISTORY_DAYS - 1))) : all;
}

/**
 * Los días que dieron XP sin sumar a la racha, de dos dispositivos. Un día queda fuera solo si ninguno de los dos lo
 * sumó: en cada uno, o está en su lista o no lo jugó. Si uno lo sumó a la racha, la racha lo cuenta y el calendario
 * también.
 */
export function mergeOffStreakDays(
  a: { history?: Record<string, number>; offStreakDays?: string[] },
  b: { history?: Record<string, number>; offStreakDays?: string[] },
): string[] {
  const off = (p: typeof a, day: string) => (p.offStreakDays ?? []).includes(day) || !(day in (p.history ?? {}));
  return mergeFrozenDays(a.offStreakDays, b.offStreakDays).filter((d) => off(a, d) && off(b, d));
}
