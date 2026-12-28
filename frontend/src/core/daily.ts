// El reto del día: un reto de Vim, un texto de mecanografía y un ejercicio de la pista del día, elegidos con la fecha
// y un hash entre lo que ya existe en las semillas validadas. Sin servidor: cada dispositivo lo calcula, y quienes van
// en el mismo punto ven el mismo. La dificultad sigue al jugador: cada parte sale de los dos mundos más avanzados que
// abrió en esa pista antes de hoy. Puro y con tests; cerrarlo (XP, racha, repaso) es `applyDaily` en game.ts.

import { addDays, dayOf, daysBetween, isUnlocked, type DailyPartResult, type LevelRecord, type Progress } from './game';
import { exerciseKey, fnv1a, type DueExercise } from './review';
import type { Exercise, SyntaxId, Track, TypingExercise, VimExercise, World } from './types';
import { typingVerdict } from './typing';

export const DAILY_VIM_TRACK = 'vim';
export const DAILY_TYPING_TRACK = 'mecanografia';
/** Lo que puede tocar de la pista del día: Vim y mecanografía ya tienen su parte. */
const TRACK_KINDS: ReadonlySet<Exercise['kind']> = new Set(['choice', 'input', 'order', 'bug', 'fix', 'match', 'trap']);

/** Una parte del reto: el ejercicio, su clave del repaso y lo que la pantalla necesita para mostrarlo. */
export interface DailyPart<E extends Exercise = Exercise> extends DueExercise {
  exercise: E;
  trackName: string;
  syntax: SyntaxId;
}

export interface DailyChallenge {
  day: string;
  /** null si la pista no está cargada o no tiene de ese tipo. */
  vim: DailyPart<VimExercise> | null;
  typing: DailyPart<TypingExercise> | null;
  track: DailyPart | null;
}

/**
 * La pista del día para la tercera parte. Las que no son Vim ni mecanografía se turnan, un día cada una, en el orden
 * de la app: así es la misma para todos, nunca se repite dos días seguidos y a cada una le toca cada tantos días.
 */
export function dailyTrackId(day: string, trackIds: readonly string[]): string | null {
  const candidates = trackIds.filter((id) => id !== DAILY_VIM_TRACK && id !== DAILY_TYPING_TRACK);
  if (candidates.length === 0) return null;
  const n = candidates.length;
  return candidates[((daysBetween('1970-01-01', day) % n) + n) % n];
}

/** Las pistas completas que hay que cargar para armar el reto del día. */
export function dailyTrackIds(day: string, trackIds: readonly string[]): string[] {
  const track = dailyTrackId(day, trackIds);
  return [DAILY_VIM_TRACK, DAILY_TYPING_TRACK, ...(track ? [track] : [])].filter((id) => trackIds.includes(id));
}

/**
 * Un índice de 0 a n − 1 para esta semilla. FNV-1a reparte mal sus bits bajos (días seguidos daban índices
 * parecidos con `% n`), así que el hash pasa por la mezcla final de MurmurHash3.
 */
export function pick(seed: string, n: number): number {
  let h = fnv1a(seed);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) % n;
}

/** Empezado antes de hoy. Una fecha que no se entiende cuenta como vieja: el nivel ya estaba. */
function startedBefore(record: LevelRecord, today: string): boolean {
  const t = Date.parse(record.firstAt);
  return Number.isNaN(t) || dayOf(new Date(t)) < today;
}

/**
 * El nivel como estaba antes de hoy, para lo que abre: si abrió el siguiente hoy (`unlockedAt`), antes tenía el dominio
 * de una ronda, que no abre nada.
 */
function asBefore(record: LevelRecord, today: string): LevelRecord {
  if (record.unlockedAt === undefined || startedBefore({ ...record, firstAt: record.unlockedAt }, today)) return record;
  return { ...record, mastery: 1 };
}

/** El mundo más avanzado que está abierto (su primer nivel se puede jugar); el primero siempre lo está. */
function frontier(p: Progress, track: Track): number {
  let last = 0;
  track.worlds.forEach((w, i) => {
    if (w.levels.length > 0 && isUnlocked(p, track, w.levels[0].id)) last = i;
  });
  return last;
}

/**
 * Una parte del reto: de los dos mundos más avanzados que están abiertos (el último y el anterior; si ahí no hay de
 * ese tipo, de todos los abiertos), el que elige el hash de la fecha.
 */
function partOf<E extends Exercise>(p: Progress, track: Track | undefined, day: string, salt: string, accept: (e: Exercise) => e is E): DailyPart<E> | null {
  if (!track) return null;
  const f = frontier(p, track);
  const from = (worlds: World[]) => worlds.flatMap((w) => w.levels.flatMap((level) => level.exercises.filter(accept).map((exercise) => ({ level, exercise }))));
  let pool = from(track.worlds.slice(Math.max(0, f - 1), f + 1));
  if (pool.length === 0) pool = from(track.worlds.slice(0, f + 1));
  if (pool.length === 0) return null;
  const { level, exercise } = pool[pick(`${day}|${salt}`, pool.length)];
  return { key: exerciseKey(track.id, level.id, exercise), trackId: track.id, levelId: level.id, exercise, trackName: track.name, syntax: track.syntax };
}

/**
 * El reto del día `day` para este jugador. Cuenta solo lo jugado antes de hoy: lo que se abra hoy no cambia el reto
 * de hoy (sí el de mañana). `trackIds` son todas las pistas, en el orden de la app (eligen la pista del día);
 * `tracks`, las completas que ya se cargaron (ver `dailyTrackIds`). Una pista que falta deja su parte en null.
 */
export function dailyChallenge(p: Progress, day: string, trackIds: readonly string[], tracks: readonly Track[]): DailyChallenge {
  const seen: Progress = { ...p, levels: Object.fromEntries(Object.entries(p.levels).filter(([, r]) => startedBefore(r, day)).map(([k, r]) => [k, asBefore(r, day)])) };
  const find = (id: string | null) => (id === null ? undefined : tracks.find((t) => t.id === id));
  return {
    day,
    vim: partOf(seen, find(DAILY_VIM_TRACK), day, 'vim', (e): e is VimExercise => e.kind === 'vim'),
    typing: partOf(seen, find(DAILY_TYPING_TRACK), day, 'mecanografia', (e): e is TypingExercise => e.kind === 'typing'),
    track: partOf(seen, find(dailyTrackId(day, trackIds)), day, 'pista', (e): e is Exercise => TRACK_KINDS.has(e.kind)),
  };
}

/**
 * El reto de código del día, la cuarta parte (opcional): su lugar en el banco (`workshops/daily.ts`, que llega aparte).
 * Es el mismo para todos, sin mirar el progreso, y recorre el banco en orden: no se repite hasta que pasaron todos.
 */
export function dailyCodeIndex(day: string, bankSize: number): number {
  if (bankSize <= 0) return -1;
  return ((daysBetween('1970-01-01', day) % bankSize) + bankSize) % bankSize;
}

/** Hoy ya se resolvió el reto de código. */
export function isDailyCodeDone(p: Progress, today: string): boolean {
  return p.codeDay === today;
}

/** Cuántos días atrás llega «Días anteriores» (#313). */
export const CODE_ARCHIVE_DAYS = 30;

/** Un día (`AAAA-MM-DD`) como se dice: «20 de diciembre», con su año si no es el de `today`. */
export function dayText(day: string, today = day): string {
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('es', { day: 'numeric', month: 'long', year, timeZone: 'UTC' });
}

/** Los días del archivo del reto de código, de ayer hacia atrás. */
export function codeArchiveDays(today: string): string[] {
  return Array.from({ length: CODE_ARCHIVE_DAYS }, (_, i) => addDays(today, -(i + 1)));
}

/** El reto de código de ese día se resolvió, entonces o después desde el archivo. */
export function isCodeDaySolved(p: Progress, day: string): boolean {
  return isDailyCodeDone(p, day) || (p.codeDays ?? []).includes(day);
}

/** La línea del reto de código en el texto para compartir: solo se suma resuelto, porque se intenta hasta que pasa. */
export const DAILY_CODE_LINE = 'Código ✓';

/** El texto para compartir con la línea del reto de código al final, si no la tenía. */
export function withCodeLine(text: string): string {
  return text.endsWith(` · ${DAILY_CODE_LINE}`) ? text : `${text} · ${DAILY_CODE_LINE}`;
}

/** Hoy ya se terminó el reto del día. */
export function isDailyDone(p: Progress, today: string): boolean {
  return p.challengeDay === today;
}

/** Cómo le fue en cada parte. Una parte sin resultado no se jugó y no cuenta. */
export interface DailyOutcome {
  /** Teclas con que se resolvió el reto de Vim; null si no se resolvió (se rindió o vio la solución). */
  vimKeys?: number | null;
  /** Pidió ayuda en el reto de Vim: aunque quede dentro del par, costó y vuelve al repaso. */
  vimHelp?: boolean;
  typing?: { wpm: number; accuracy: number };
  /** Pidió ayuda en el texto de mecanografía: aunque llegue a la meta, costó y vuelve al repaso. */
  typingHelp?: boolean;
  /** El ejercicio de la pista salió bien al primer intento. */
  trackCorrect?: boolean;
  /** El reto de código ya estaba resuelto hoy: no se califica aquí (`applyDailyCode`), solo suma su línea al texto. */
  code?: boolean;
}

/**
 * Califica cada parte jugada para `applyDaily`: bien es Vim dentro del par, mecanografía en la meta del texto
 * (`typingVerdict`) y el ejercicio de la pista al primer intento, siempre sin pedir ayuda, como en un nivel: lo que
 * costó (un error, pedir ayuda, ver la solución) vuelve al repaso.
 */
export function gradeDaily(c: DailyChallenge, o: DailyOutcome): DailyPartResult[] {
  const out: DailyPartResult[] = [];
  if (c.vim && o.vimKeys !== undefined) {
    const keys = o.vimKeys;
    const par = c.vim.exercise.par;
    out.push({ key: c.vim.key, trackId: c.vim.trackId, ok: keys !== null && keys <= par && !o.vimHelp, underPar: keys !== null && keys < par });
  }
  if (c.typing && o.typing) {
    const verdict = typingVerdict(o.typing, c.typing.exercise);
    out.push({ key: c.typing.key, trackId: c.typing.trackId, ok: verdict !== 'over' && !o.typingHelp, underPar: verdict === 'under' });
  }
  if (c.track && o.trackCorrect !== undefined) {
    out.push({ key: c.track.key, trackId: c.track.trackId, ok: o.trackCorrect, underPar: false });
  }
  return out;
}

/**
 * El texto para copiar y compartir: «Reto del día 30/11 · Vim: 7 teclas (par 9) · Mecanografía: 41 PPM, 98 % · Rust ✓»,
 * y « · Código ✓» si el reto de código ya se resolvió.
 */
export function dailyShareText(c: DailyChallenge, o: DailyOutcome): string {
  const [, month, day] = c.day.split('-');
  const parts = [`Reto del día ${day}/${month}`];
  if (c.vim && o.vimKeys !== undefined) {
    const { trackName } = c.vim;
    const par = c.vim.exercise.par;
    parts.push(o.vimKeys === null ? `${trackName} ✗ (par ${par})` : `${trackName}: ${o.vimKeys} ${o.vimKeys === 1 ? 'tecla' : 'teclas'} (par ${par})${o.vimHelp ? ' con ayuda' : ''}`);
  }
  if (c.typing && o.typing) parts.push(`${c.typing.trackName}: ${Math.round(o.typing.wpm)} PPM, ${Math.round(o.typing.accuracy * 100)} %${o.typingHelp ? ' con ayuda' : ''}`);
  if (c.track && o.trackCorrect !== undefined) parts.push(`${c.track.trackName} ${o.trackCorrect ? '✓' : '✗'}`);
  if (o.code) parts.push(DAILY_CODE_LINE);
  return parts.join(' · ');
}
