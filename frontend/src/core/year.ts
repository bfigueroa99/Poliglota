// «Tu año en Políglota»: el resumen de un año, armado con lo que el progreso ya guarda (la XP de cada día del último
// año, los días cubiertos y los niveles con su fecha). Sin servidor y puro, con sus pruebas en year.test.ts. Como el
// historial guarda solo HISTORY_DAYS días, el resumen de un año cubre lo que quedó de él: en enero, el año que terminó
// entero; el resto del año, lo que va.

import { allLevels, dayOf, levelKey, type Progress } from './game';
import { gradeCount, medalGrade, type MedalGrade } from './medals';
import { monthName } from './quests';
import { addDays } from './review';

interface YearTrack {
  id: string;
  name: string;
  worlds: { levels: { id: string; title: string; boss?: boolean }[] }[];
}

/** Lo más alto del año: una certificación reclamada ese año o, si no hay, la mejor medalla de una pista jugada ese año. */
export type YearHighlight = { kind: 'certificate'; trackName: string } | { kind: 'medal'; grade: MedalGrade; trackName: string };

export interface YearSummary {
  year: number;
  /** Días con XP en el año (también los que no sumaron a la racha: se jugó igual). */
  daysPlayed: number;
  xp: number;
  /** El mes con más XP (`AAAA-MM`); con un empate, el primero. */
  bestMonth: { month: string; xp: number };
  /** La racha más larga dentro del año, en días jugados que sumaron (los cubiertos la sostienen, no la alargan). */
  longestStreak: number;
  /** Niveles jugados por primera vez en el año (no los saltados con la prueba). */
  levels: number;
  /** Pistas que se terminaron en el año: su último nivel pendiente se jugó ese año. */
  tracks: string[];
  highlight: YearHighlight | null;
}

/** El día (`AAAA-MM-DD`, hora local) de una fecha y hora ISO, o `null` si no se entiende. */
function localDay(at: string | undefined): string | null {
  if (!at) return null;
  const t = Date.parse(at);
  return Number.isNaN(t) ? null : dayOf(new Date(t));
}

/**
 * La racha más larga del año. Como en `advanceStreak`: un día jugado que suma la alarga en uno, y un día cubierto por
 * un protector o recuperado jugando la sostiene sin alargarla. Se cuentan solo los días del año: una racha que cruza
 * el 1 de enero se reparte entre los dos años.
 */
function longestStreakIn(p: Progress, year: number): number {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const history = p.history ?? {};
  const off = new Set(p.offStreakDays ?? []);
  const covered = new Set([...(p.frozenDays ?? []), ...(p.repairedDays ?? [])]);
  let best = 0;
  let run = 0;
  for (let d = first; d <= last; d = addDays(d, 1)) {
    if (d in history && !off.has(d)) best = Math.max(best, ++run);
    else if (!covered.has(d)) run = 0;
  }
  return best;
}

/** El resumen de `year`, o `null` si ese año no hay ningún día jugado en el historial. */
export function yearSummary(p: Progress, tracks: YearTrack[], year: number): YearSummary | null {
  const prefix = `${year}-`;
  const days = Object.entries(p.history ?? {}).filter(([day, xp]) => day.startsWith(prefix) && xp >= 0);
  if (days.length === 0) return null;
  const byMonth = new Map<string, number>();
  for (const [day, xp] of days) byMonth.set(day.slice(0, 7), (byMonth.get(day.slice(0, 7)) ?? 0) + xp);
  let bestMonth = { month: '', xp: -1 };
  for (const [month, xp] of [...byMonth].sort(([a], [b]) => (a < b ? -1 : 1))) if (xp > bestMonth.xp) bestMonth = { month, xp };

  const inYear = (at: string | undefined) => localDay(at)?.startsWith(prefix) ?? false;
  const played = Object.values(p.levels).filter((r) => !r.skipped);
  const finished: YearTrack[] = [];
  const touched: YearTrack[] = [];
  for (const t of tracks) {
    const records = allLevels(t).map((l) => p.levels[levelKey(t.id, l.id)]);
    if (records.some((r) => r && !r.skipped && inYear(r.firstAt))) touched.push(t);
    if (records.length === 0 || records.some((r) => !r || r.skipped)) continue;
    const lastDay = records.map((r) => localDay(r.firstAt) ?? '').sort().pop() ?? '';
    if (lastDay.startsWith(prefix)) finished.push(t);
  }

  const certified = tracks.filter((t) => inYear(p.certificates?.[t.id]?.at));
  let highlight: YearHighlight | null = certified.length > 0 ? { kind: 'certificate', trackName: certified[0].name } : null;
  if (!highlight) {
    for (const t of touched) {
      const grade = medalGrade(p, t);
      if (grade && (!highlight || (highlight.kind === 'medal' && gradeCount(grade) > gradeCount(highlight.grade)))) highlight = { kind: 'medal', grade, trackName: t.name };
    }
  }

  return {
    year,
    daysPlayed: days.length,
    xp: days.reduce((s, [, xp]) => s + xp, 0),
    bestMonth,
    longestStreak: longestStreakIn(p, year),
    levels: played.filter((r) => inYear(r.firstAt)).length,
    tracks: finished.map((t) => t.name),
    highlight,
  };
}

/**
 * El año que ofrece el perfil y si lo muestra solo: en diciembre, el que termina; en enero, el que terminó. El resto
 * del año la tarjeta no aparece sola (se abre desde el calendario) y cuenta el año en curso.
 */
export function seasonYear(today: string): { year: number; season: boolean } {
  const [y, m] = today.split('-').map(Number);
  if (m === 12) return { year: y, season: true };
  if (m === 1) return { year: y - 1, season: true };
  return { year: y, season: false };
}

const GRADE_TEXT: Record<MedalGrade, string> = { bronce: 'de bronce', plata: 'de plata', oro: 'de oro', epica: 'épica' };

const n = (x: number, one: string, many: string) => `${x.toLocaleString('es')} ${x === 1 ? one : many}`;

/** Lo más alto del año, en palabras: «certificación de Vim», «medalla de oro en Rust». */
export function highlightText(h: YearHighlight): string {
  return h.kind === 'certificate' ? `certificación de ${h.trackName}` : `medalla ${GRADE_TEXT[h.grade]} en ${h.trackName}`;
}

/** El texto para compartir: sin el nombre de la cuenta, como el del reto del día. */
export function yearShareText(s: YearSummary): string {
  const parts = [
    `Mi ${s.year} en Políglota`,
    n(s.daysPlayed, 'día jugado', 'días jugados'),
    `${s.xp.toLocaleString('es')} XP`,
    `mejor mes: ${monthName(s.bestMonth.month).split(' de ')[0]}`,
    `racha más larga: ${n(s.longestStreak, 'día', 'días')}`,
    n(s.levels, 'nivel nuevo', 'niveles nuevos'),
  ];
  if (s.tracks.length > 0) parts.push(n(s.tracks.length, 'pista terminada', 'pistas terminadas'));
  if (s.highlight) parts.push(highlightText(s.highlight));
  return parts.join(' · ');
}
