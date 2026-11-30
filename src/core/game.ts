// Las reglas del juego, sin React ni almacenamiento: XP, niveles del jugador, estrellas, rachas, desbloqueos
// y logros. Todo es puro (recibe el progreso y devuelve uno nuevo) para poder probarlo sin navegador.

import type { Level, Track } from './types';

export interface LevelRecord {
  stars: number;
  completions: number;
  firstAt: string;
  lastAt: string;
}

export interface Progress {
  version: 1;
  xp: number;
  /** Clave: `pista/nivel`. Solo están los niveles terminados al menos una vez. */
  levels: Record<string, LevelRecord>;
  streak: { count: number; best: number; lastDay: string | null };
  daily: { day: string; xp: number };
  dailyGoal: number;
  /** Clave: id del logro; valor: cuándo se ganó. */
  achievements: Record<string, string>;
  stats: { perfectLevels: number; underPar: number; correct: number; bosses: number };
  lastTrack: string | null;
}

export function emptyProgress(): Progress {
  return {
    version: 1,
    xp: 0,
    levels: {},
    streak: { count: 0, best: 0, lastDay: null },
    daily: { day: '', xp: 0 },
    dailyGoal: 50,
    achievements: {},
    stats: { perfectLevels: 0, underPar: 0, correct: 0, bosses: 0 },
    lastTrack: null,
  };
}

export const levelKey = (trackId: string, levelId: string) => `${trackId}/${levelId}`;

// ── Nivel del jugador ─────────────────────────────────────────────────────────

const TITLES = [
  'Novato',
  'Aprendiz',
  'Iniciado',
  'Programador',
  'Depurador',
  'Hacker',
  'Artesano',
  'Arquitecto',
  'Maestro',
  'Sabio',
  'Leyenda',
  'Políglota',
];

/** XP total para llegar al nivel `n`: 0, 60, 180, 360, 600… (cada nivel pide 60 XP más que el anterior). */
export function xpForLevel(n: number): number {
  return 30 * (n - 1) * n;
}

export function playerLevel(xp: number): { level: number; into: number; needed: number; title: string } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  return {
    level,
    into: xp - base,
    needed: xpForLevel(level + 1) - base,
    title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 2))],
  };
}

// ── Días y rachas ─────────────────────────────────────────────────────────────

/** La fecha local como `AAAA-MM-DD`: la racha se cuenta en días del calendario de quien juega. */
export function dayOf(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d - 1));
}

/** La racha vigente: si el último día jugado no es hoy ni ayer, ya se cortó. */
export function currentStreak(p: Progress, now: Date): number {
  const today = dayOf(now);
  const { lastDay, count } = p.streak;
  return lastDay === today || lastDay === previousDay(today) ? count : 0;
}

export function dailyXp(p: Progress, now: Date): number {
  return p.daily.day === dayOf(now) ? p.daily.xp : 0;
}

// ── Puntuación de un nivel ────────────────────────────────────────────────────

export interface LevelOutcome {
  trackId: string;
  levelId: string;
  boss: boolean;
  exercises: number;
  /** Respuestas equivocadas (cada una costó una vida). */
  mistakes: number;
  /** Retos de Vim resueltos con más teclas que el par. */
  overPar: number;
  /** Retos de Vim resueltos con menos teclas que el par. */
  underPar: number;
  /** La mejor seguidilla de aciertos. */
  maxCombo: number;
}

/** 3 estrellas sin errores; cada error o reto sobre el par quita una, hasta un mínimo de 1. */
export function starsFor(o: Pick<LevelOutcome, 'mistakes' | 'overPar'>): number {
  return Math.max(1, 3 - o.mistakes - o.overPar);
}

/** XP de una partida. Repetir un nivel da la mitad, salvo que se mejoren las estrellas. */
export function xpFor(o: LevelOutcome, stars: number, previous: LevelRecord | undefined): number {
  const base = 10 * o.exercises + 5 * stars + 2 * Math.max(0, o.maxCombo - 2) + (o.boss ? 25 : 0);
  if (!previous || stars > previous.stars) return base;
  return Math.ceil(base / 2);
}

// ── Desbloqueos ───────────────────────────────────────────────────────────────

export function allLevels(track: Track): Level[] {
  return track.worlds.flatMap((w) => w.levels);
}

export function isCompleted(p: Progress, trackId: string, levelId: string): boolean {
  return levelKey(trackId, levelId) in p.levels;
}

/** Un nivel se abre al terminar el anterior de su pista; el primero está siempre abierto. */
export function isUnlocked(p: Progress, track: Track, levelId: string): boolean {
  const levels = allLevels(track);
  const i = levels.findIndex((l) => l.id === levelId);
  if (i <= 0) return i === 0;
  return isCompleted(p, track.id, levels[i - 1].id) || isCompleted(p, track.id, levelId);
}

/** El nivel para seguir: el primero sin terminar, o el último si ya está todo. */
export function nextLevel(p: Progress, track: Track): Level {
  const levels = allLevels(track);
  return levels.find((l) => !isCompleted(p, track.id, l.id)) ?? levels[levels.length - 1];
}

export function trackStats(p: Progress, track: Track): { done: number; total: number; stars: number; maxStars: number } {
  const levels = allLevels(track);
  let done = 0;
  let stars = 0;
  for (const l of levels) {
    const rec = p.levels[levelKey(track.id, l.id)];
    if (rec) {
      done++;
      stars += rec.stars;
    }
  }
  return { done, total: levels.length, stars, maxStars: levels.length * 3 };
}

// ── Logros ────────────────────────────────────────────────────────────────────

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (p: Progress, tracks: Track[]) => boolean;
}

const tracksStarted = (p: Progress) => new Set(Object.keys(p.levels).map((k) => k.split('/')[0])).size;
const trackDone = (p: Progress, tracks: Track[], id: string) => {
  const t = tracks.find((x) => x.id === id);
  return t !== undefined && allLevels(t).every((l) => isCompleted(p, id, l.id));
};
const anyWorldDone = (p: Progress, tracks: Track[]) =>
  tracks.some((t) => t.worlds.some((w) => w.levels.length > 0 && w.levels.every((l) => isCompleted(p, t.id, l.id))));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primer-paso', icon: '👣', title: 'Primer paso', description: 'Termina tu primer nivel.', check: (p) => Object.keys(p.levels).length >= 1 },
  { id: 'impecable', icon: '⭐', title: 'Impecable', description: 'Termina un nivel con 3 estrellas.', check: (p) => p.stats.perfectLevels >= 1 },
  { id: 'perfeccionista', icon: '🌟', title: 'Perfeccionista', description: 'Diez niveles con 3 estrellas.', check: (p) => p.stats.perfectLevels >= 10 },
  { id: 'golfista', icon: '⛳', title: 'Golfista', description: 'Supera el par: un reto de Vim con menos teclas, o mecanografía muy por sobre la meta.', check: (p) => p.stats.underPar >= 1 },
  { id: 'bajo-par', icon: '🏌️', title: 'Bajo par', description: 'Veinte retos bajo el par (Vim o mecanografía).', check: (p) => p.stats.underPar >= 20 },
  { id: 'bilingue', icon: '🗣️', title: 'Bilingüe', description: 'Termina niveles de dos pistas distintas.', check: (p) => tracksStarted(p) >= 2 },
  { id: 'poliglota', icon: '🌍', title: 'Políglota', description: 'Termina niveles de cinco pistas distintas.', check: (p) => tracksStarted(p) >= 5 },
  { id: 'racha-3', icon: '🔥', title: 'En llamas', description: 'Juega tres días seguidos.', check: (p) => p.streak.best >= 3 },
  { id: 'racha-7', icon: '📅', title: 'Una semana', description: 'Juega siete días seguidos.', check: (p) => p.streak.best >= 7 },
  { id: 'racha-30', icon: '🗓️', title: 'Hábito', description: 'Juega treinta días seguidos.', check: (p) => p.streak.best >= 30 },
  { id: 'jefe', icon: '👑', title: 'Cazajefes', description: 'Vence a tu primer nivel jefe.', check: (p) => p.stats.bosses >= 1 },
  { id: 'mundo', icon: '🗺️', title: 'Explorador', description: 'Completa un mundo entero.', check: anyWorldDone },
  { id: 'cien', icon: '💯', title: 'Cien aciertos', description: 'Acierta cien ejercicios.', check: (p) => p.stats.correct >= 100 },
  { id: 'xp-1000', icon: '⚡', title: 'Mil XP', description: 'Junta 1.000 XP.', check: (p) => p.xp >= 1000 },
  { id: 'xp-5000', icon: '🚀', title: 'Cinco mil XP', description: 'Junta 5.000 XP.', check: (p) => p.xp >= 5000 },
  { id: 'vim', icon: '⌨️', title: 'Maestro de Vim', description: 'Termina toda la pista de Vim.', check: (p, t) => trackDone(p, t, 'vim') },
  { id: 'rust', icon: '🦀', title: 'Rustáceo', description: 'Termina toda la pista de Rust.', check: (p, t) => trackDone(p, t, 'rust') },
];

// ── Aplicar el resultado de una partida ───────────────────────────────────────

export interface AppliedResult {
  progress: Progress;
  xp: number;
  stars: number;
  improved: boolean;
  leveledUp: boolean;
  streak: number;
  streakExtended: boolean;
  dailyGoalReached: boolean;
  newAchievements: Achievement[];
}

export function applyOutcome(prev: Progress, o: LevelOutcome, tracks: Track[], now: Date): AppliedResult {
  const key = levelKey(o.trackId, o.levelId);
  const before = prev.levels[key];
  const stars = starsFor(o);
  const xp = xpFor(o, stars, before);
  const today = dayOf(now);
  const iso = now.toISOString();

  let streak = prev.streak;
  let streakExtended = false;
  if (streak.lastDay !== today) {
    const count = streak.lastDay === previousDay(today) ? streak.count + 1 : 1;
    streak = { count, best: Math.max(streak.best, count), lastDay: today };
    streakExtended = true;
  }

  const dailyBefore = prev.daily.day === today ? prev.daily.xp : 0;
  const daily = { day: today, xp: dailyBefore + xp };

  const progress: Progress = {
    ...prev,
    xp: prev.xp + xp,
    levels: {
      ...prev.levels,
      [key]: {
        stars: Math.max(stars, before?.stars ?? 0),
        completions: (before?.completions ?? 0) + 1,
        firstAt: before?.firstAt ?? iso,
        lastAt: iso,
      },
    },
    streak,
    daily,
    stats: {
      perfectLevels: prev.stats.perfectLevels + (stars === 3 && (before?.stars ?? 0) < 3 ? 1 : 0),
      underPar: prev.stats.underPar + o.underPar,
      correct: prev.stats.correct + o.exercises,
      bosses: prev.stats.bosses + (o.boss && !before ? 1 : 0),
    },
    lastTrack: o.trackId,
    achievements: { ...prev.achievements },
  };

  const newAchievements = ACHIEVEMENTS.filter((a) => !(a.id in prev.achievements) && a.check(progress, tracks));
  for (const a of newAchievements) progress.achievements[a.id] = iso;

  return {
    progress,
    xp,
    stars,
    improved: !before || stars > before.stars,
    leveledUp: playerLevel(progress.xp).level > playerLevel(prev.xp).level,
    streak: streak.count,
    streakExtended,
    dailyGoalReached: dailyBefore < prev.dailyGoal && daily.xp >= prev.dailyGoal,
    newAchievements,
  };
}

// ── Fusionar el progreso de dos dispositivos ──────────────────────────────────

/**
 * Une el progreso de este navegador con el guardado en el servidor, sin perder lo ganado en ninguno: de cada
 * nivel quedan las mejores estrellas, se suman los logros, y los contadores toman el mayor. La XP no se suma
 * (los dos pueden contar la misma historia): queda la mayor.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const levels: Record<string, LevelRecord> = { ...b.levels };
  for (const [key, ra] of Object.entries(a.levels)) {
    const rb = levels[key];
    levels[key] = rb
      ? {
          stars: Math.max(ra.stars, rb.stars),
          completions: Math.max(ra.completions, rb.completions),
          firstAt: ra.firstAt < rb.firstAt ? ra.firstAt : rb.firstAt,
          lastAt: ra.lastAt > rb.lastAt ? ra.lastAt : rb.lastAt,
        }
      : ra;
  }
  const achievements: Record<string, string> = { ...b.achievements };
  for (const [id, at] of Object.entries(a.achievements)) {
    if (!(id in achievements) || at < achievements[id]) achievements[id] = at;
  }
  const later = (x: string | null, y: string | null) => (x ?? '') >= (y ?? '');
  const streakSrc = later(a.streak.lastDay, b.streak.lastDay) ? a : b;
  const other = streakSrc === a ? b : a;
  const sameDay = a.streak.lastDay === b.streak.lastDay;
  const latest = (p: Progress) => Object.values(p.levels).reduce((m, l) => (l.lastAt > m ? l.lastAt : m), '');
  return {
    version: 1,
    xp: Math.max(a.xp, b.xp),
    levels,
    streak: {
      count: sameDay ? Math.max(a.streak.count, b.streak.count) : streakSrc.streak.count,
      best: Math.max(a.streak.best, b.streak.best, streakSrc.streak.count),
      lastDay: streakSrc.streak.lastDay ?? other.streak.lastDay,
    },
    daily:
      a.daily.day === b.daily.day
        ? { day: a.daily.day, xp: Math.max(a.daily.xp, b.daily.xp) }
        : a.daily.day > b.daily.day
          ? a.daily
          : b.daily,
    dailyGoal: a.dailyGoal,
    achievements,
    stats: {
      perfectLevels: Math.max(a.stats.perfectLevels, b.stats.perfectLevels),
      underPar: Math.max(a.stats.underPar, b.stats.underPar),
      correct: Math.max(a.stats.correct, b.stats.correct),
      bosses: Math.max(a.stats.bosses, b.stats.bosses),
    },
    lastTrack: latest(a) >= latest(b) ? (a.lastTrack ?? b.lastTrack) : (b.lastTrack ?? a.lastTrack),
  };
}
