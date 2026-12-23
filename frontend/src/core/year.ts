// «Tu año en Políglota»: el resumen de un año, armado con lo que el progreso ya guarda (la XP de cada día del último
// año, los días cubiertos y los niveles con su fecha). Sin servidor y puro, con sus pruebas en year.test.ts. Como el
// historial guarda solo HISTORY_DAYS días, el resumen de un año cubre lo que quedó de él: en enero, el año que terminó
// entero; el resto del año, lo que va.

import { allLevels, dayOf, firstPlayed, levelKey, type LevelRecord, type Progress } from './game';
import { gradeCount, medalGrade, type MedalGrade } from './medals';
import { monthName } from './quests';
import { addDays } from './review';

interface YearTrack {
  id: string;
  name: string;
  worlds: { levels: { id: string; title: string; boss?: boolean }[] }[];
}

/**
 * Lo más alto del año: una certificación reclamada ese año o, si no hay, la mejor medalla que subió de grado ese año (la
 * de esa pista al 31 de diciembre es mejor que la del 1 de enero).
 */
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
  /** Niveles jugados por primera vez en el año (`firstPlayed`: un saltado con la prueba cuenta el año en que se jugó). */
  levels: number;
  /** Pistas que se terminaron en el año: todos sus niveles jugados al 31 de diciembre y no al 1 de enero. */
  tracks: string[];
  highlight: YearHighlight | null;
}

/**
 * El día (`AAAA-MM-DD`, hora local) de una fecha y hora ISO, o `null` si no se entiende. Con el huso de hoy, no el de
 * cuando se jugó: quien jugó a las 23:30 y después viajó puede ver ese nivel en el día de al lado, y en el borde del año,
 * en el año de al lado. El progreso no guarda el huso de cada partida, y la diferencia es de un nivel.
 */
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

/**
 * Los niveles como estaban antes de `day`: lo jugado después se quita, y lo saltado antes y jugado después vuelve a
 * estar saltado. Las estrellas y el modo legendario quedan como hoy (el progreso no guarda cuándo se ganaron): una medalla
 * de oro o épica puede salir un año antes de lo que fue, si sus estrellas se subieron después.
 */
function levelsBefore(p: Progress, day: string): Progress {
  const levels: Record<string, LevelRecord> = {};
  for (const [key, r] of Object.entries(p.levels)) {
    const arrived = localDay(r.firstAt) ?? '';
    if (!r.skipped && (localDay(firstPlayed(r)) ?? '') < day) levels[key] = r;
    else if (arrived < day) levels[key] = { ...r, skipped: true };
  }
  return { ...p, levels };
}

/** Todos los niveles de la pista jugados (no saltados con la prueba). */
function complete(p: Progress, t: YearTrack): boolean {
  return allLevels(t).every((l) => {
    const r = p.levels[levelKey(t.id, l.id)];
    return r !== undefined && !r.skipped;
  });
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
  const start = levelsBefore(p, `${year}-01-01`);
  const end = levelsBefore(p, `${year + 1}-01-01`);
  const finished = tracks.filter((t) => allLevels(t).length > 0 && complete(end, t) && !complete(start, t));

  const certified = tracks.filter((t) => inYear(p.certificates?.[t.id]?.at));
  let highlight: YearHighlight | null = certified.length > 0 ? { kind: 'certificate', trackName: certified[0].name } : null;
  if (!highlight) {
    let best = 0;
    for (const t of tracks) {
      const grade = medalGrade(end, t);
      if (grade && gradeCount(grade) > gradeCount(medalGrade(start, t)) && gradeCount(grade) > best) {
        best = gradeCount(grade);
        highlight = { kind: 'medal', grade, trackName: t.name };
      }
    }
  }

  return {
    year,
    daysPlayed: days.length,
    xp: days.reduce((s, [, xp]) => s + xp, 0),
    bestMonth,
    longestStreak: longestStreakIn(p, year),
    levels: played.filter((r) => inYear(firstPlayed(r))).length,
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
