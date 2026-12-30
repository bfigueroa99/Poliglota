// Las reglas del juego, sin React ni almacenamiento: XP, niveles del jugador, estrellas, rachas, desbloqueos
// y logros. Todo es puro (recibe el progreso y devuelve uno nuevo) para poder probarlo sin navegador.

import { ALL_PUZZLE_KEYS, PUZZLE_KIND_IDS } from '../puzzles/catalog';
import { addFrozenDays, addToHistory, gapDays, isDay, mergeFrozenDays, mergeHistory, mergeOffStreakDays } from './history';
import {
  advanceQuests,
  BOOST_SESSIONS,
  boostsLeft,
  clampBoosts,
  mergeMonthly,
  mergeQuests,
  MONTHLY_TARGET,
  monthOf,
  NO_ACTIVITY,
  QUEST_XP,
  questsFor,
  sessionSeconds,
  type Activity,
  type MonthRecord,
  type Quest,
  type QuestState,
} from './quests';
import {
  addDays,
  capLearned,
  markLearned,
  markMissed,
  mergeLearned,
  mergeReview,
  pruneLearned,
  renameLearnedKeys,
  renameReviewKeys,
  scheduleReview,
  type Learned,
  type ReviewItem,
} from './review';
import { mergeAbility, updateAbility, type Ability, type AbilityAnswer } from './ability';
import { gradeCount, medalGrades, type MedalGrade } from './medals';
import { coinsEarned, type ShopItemId } from './coins';
import type { Look } from './cosmetics';
import { EXAM_PASS_XP, mergeCertificates, mergeExams, passMark, type CertificateRecord, type ExamRecord } from './exams';
import type { TrackLike } from './types';
import { mergeGoalTimes, newerGoal, type GoalTimes } from './goalTimes';
import { newerKeyboard, type KeyboardChoice } from './keyboardLayout';
import { newerReading, type Reading } from './reading';
import { chooseGoal, mergeGoals, reachGoal, type StreakGoal } from './streakGoal';
import { mergeRepairs, REPAIR_SESSIONS, repairOffer, stepRepair, type StreakRepair } from './streakRepair';
import { newlyUnlocked, type LevelUnlocks } from './unlocks';
import { mergeWorkshops, WORKSHOP_STEP_WEIGHT, workshopStepXp, type WorkshopRecord } from './workshops';
import type { WorkshopKind } from '../workshops/types';

export interface LevelRecord {
  stars: number;
  completions: number;
  /** Desde cuándo está el nivel en el progreso, jugado o saltado con la prueba (lo usa el reto del día). */
  firstAt: string;
  lastAt: string;
  /** Se dio por sabido con la prueba para saltar mundos, sin jugarlo. */
  skipped?: boolean;
  /** Se superó en modo legendario: sin lección, sin ayudas, sin errores y dentro del par. */
  legendary?: boolean;
  /**
   * El dominio del nivel, de 1 a MASTERY_MAX: cuánto sumaron sus rondas (una ronda, 1; una limpia, 2). Con
   * MASTERY_TO_UNLOCK se abre el siguiente. Falta en lo jugado antes de que hubiera rondas (ver `masteryOf`).
   */
  mastery?: number;
  /**
   * Cuándo el dominio llegó a MASTERY_TO_UNLOCK y abrió el nivel siguiente. El reto del día cuenta lo abierto antes de
   * hoy (`daily.ts`): sin esto, una ronda de hoy que abre un mundo cambiaba el reto de hoy. Falta en lo que se abrió
   * antes de que existiera, en lo saltado con la prueba (lo dice `firstAt`) y en lo que todavía no abre nada.
   */
  unlockedAt?: string;
  /**
   * Cuándo se jugó de verdad la primera vez, si no fue cuando llegó: solo en un nivel saltado con la prueba y jugado
   * después (`firstAt` sigue siendo el del salto, que usa el reto del día). Sin esto, «Tu año» (core/year.ts) no lo
   * contaba como nuevo el año en que se jugó. En lo demás falta: lo jugado sin saltar se jugó en `firstAt`.
   */
  playedAt?: string;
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
  /** El repaso espaciado. Clave: `pista/nivel/xxxxxxxx` (ver review.ts). */
  review?: Record<string, ReviewItem>;
  /** Lo que salió del repaso por aprendido en los últimos LEARNED_DAYS días, con el día (`Learned` en review.ts). */
  learned?: Learned;
  /** Protectores de racha ganados (uno cada 7 días seguidos, hasta 2): cubren un día sin jugar. */
  freezes?: number;
  /** La meta de racha que se eligió (streakGoal.ts): cuántos días seguidos y, si se cumplió, cuándo. */
  streakGoal?: StreakGoal;
  /** Cuándo se eligieron la meta diaria y la de racha (goalTimes.ts). Solo aparece al elegir una. */
  goalsAt?: GoalTimes;
  /** La racha cortada que se está recuperando hoy, jugando (streakRepair.ts). Se guarda con la primera partida del día. */
  streakRepair?: StreakRepair;
  /** Ya vio la bienvenida. */
  onboarded?: boolean;
  /** El último día (`AAAA-MM-DD`) en que se terminó el reto del día: así se sabe si hoy ya se hizo. */
  challengeDay?: string;
  /** El último día en que se resolvió el reto de código del reto del día (opcional, aparte de las otras tres partes). */
  codeDay?: string;
  /** Los días cuyo reto de código se resolvió, el mismo día o después desde «Días anteriores» (#313). */
  codeDays?: string[];
  /** Las misiones del día (ver quests.ts). */
  quests?: QuestState;
  /** El desafío de cada mes. Clave: `AAAA-MM`. */
  monthly?: Record<string, MonthRecord>;
  /** Partidas que quedan con XP doble, por cumplir las tres misiones de un día. */
  boosts?: number;
  /** Aciertos acumulados del repaso y errores encontrados en «Encuentra el error»: lo que cuentan sus logros. */
  counts?: { review: number; bugs: number };
  /** XP de cada día del último año. Clave: `AAAA-MM-DD`. Un día con entrada es un día jugado (salvo `offStreakDays`). */
  history?: Record<string, number>;
  /** Días del último año que cubrió un protector de racha, `AAAA-MM-DD`. */
  frozenDays?: string[];
  /** Días del último año que se recuperaron jugando (streakRepair.ts), `AAAA-MM-DD`. */
  repairedDays?: string[];
  /**
   * Días del último año que dieron XP sin sumar a la racha (repetir un nivel de otro día, una misión), `AAAA-MM-DD`.
   * Están en `history` por su XP, pero el calendario de la racha no los marca como jugados. Un día sale de aquí en
   * cuanto algo suma a la racha ese día.
   */
  offStreakDays?: string[];
  /** Los puzzles resueltos. Clave: `tipo/id` (puzzles/catalog.ts). Solo están los resueltos al menos una vez. */
  puzzles?: Record<string, PuzzleRecord>;
  /** Lo comprado en la tienda, con cuándo y a qué precio. Solo aparece al comprar algo. */
  purchases?: Partial<Record<ShopItemId, { at: string; price: number }>>;
  /** Lo que el jugador tiene puesto (tema, mascota, medalla destacada). Solo aparece al elegir algo. */
  look?: Look;
  /** Los talleres empezados (workshops/). Clave: el id del taller. Solo aparece al aprobar el primer paso. */
  workshops?: Record<string, WorkshopRecord>;
  /** El examen de la certificación de cada pista (core/exams.ts). Clave: el id de la pista. */
  exams?: Record<string, ExamRecord>;
  /** Los certificados reclamados. Clave: el id de la pista. */
  certificates?: Record<string, CertificateRecord>;
  /** La habilidad en cada pista (core/ability.ts): con ella se eligen los ejercicios a la medida. Clave: el id de la pista. */
  ability?: Record<string, Ability>;
  /** Los ajustes de lectura (reading.ts): tamaño del texto, reducir movimiento y contraste. Solo aparece al cambiar uno. */
  reading?: Reading;
  /** La distribución del teclado de la mecanografía (keyboardLayout.ts). Solo aparece al elegir una. */
  keyboard?: KeyboardChoice;
}

/** Un puzzle resuelto: sus mejores estrellas y cuándo se resolvió la primera vez (fecha ISO). */
export interface PuzzleRecord {
  stars: 1 | 2 | 3;
  at: string;
}

export const MAX_FREEZES = 2;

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

/** Días del calendario entre dos fechas `AAAA-MM-DD` (negativo si `to` va antes). */
/**
 * Cuántos días puede ir adelantado el último día de la racha respecto de hoy: entre los husos extremos (UTC−12 y
 * UTC+14) hay 26 horas, así que otro dispositivo puede ir hasta dos fechas adelante.
 */
const MAX_DAYS_AHEAD = 2;

export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** La racha vigente: sigue viva si se jugó hoy o ayer, o si los días perdidos los cubren los protectores. */
export function currentStreak(p: Progress, now: Date): number {
  const today = dayOf(now);
  const { lastDay, count } = p.streak;
  if (!isDay(lastDay)) return 0;
  const gap = daysBetween(lastDay, today);
  if (gap < -MAX_DAYS_AHEAD) return 0;
  return gap <= 1 || gap - 1 <= (p.freezes ?? 0) ? count : 0;
}

/**
 * Suma el día de hoy a la racha. Los días perdidos se cubren con protectores si alcanzan; cada 7 días seguidos
 * se gana uno (hasta MAX_FREEZES). Nunca se compran: se ganan jugando.
 */
export function advanceStreak(p: Progress, today: string): { streak: Progress['streak']; freezes: number; extended: boolean; usedFreezes: number } {
  const freezes = p.freezes ?? 0;
  const { lastDay, count, best } = p.streak;
  // Un último día posterior a hoy (lo anotó un dispositivo en un huso más adelantado, o se viajó al oeste) ya está
  // contado: como si se hubiera jugado hoy. Antes la brecha negativa reiniciaba la racha a 1. Más adelante de lo que
  // permiten los husos, o algo que no es fecha, no se puede creer: se reinicia, como antes.
  if (isDay(lastDay) && lastDay >= today && daysBetween(today, lastDay) <= MAX_DAYS_AHEAD) {
    return { streak: p.streak, freezes, extended: false, usedFreezes: 0 };
  }
  let next = 1;
  let used = 0;
  if (lastDay) {
    const gap = daysBetween(lastDay, today);
    if (gap === 1) next = count + 1;
    else if (gap > 1 && gap - 1 <= freezes) {
      used = gap - 1;
      next = count + 1;
    }
  }
  const earned = next % 7 === 0 ? 1 : 0;
  return {
    streak: { count: next, best: Math.max(best, next), lastDay: today },
    freezes: Math.min(MAX_FREEZES, freezes - used + earned),
    extended: true,
    usedFreezes: used,
  };
}

/**
 * Pone la meta de racha (`null` la quita), con la racha de ahora: solo una que todavía no alcanza (streakGoal.ts).
 * Si no se puede, el progreso queda igual.
 */
export function setStreakGoal(p: Progress, days: number | null, now: Date): Progress {
  const goal = chooseGoal(p.streakGoal, days, currentStreak(p, now));
  if (goal === p.streakGoal) return p;
  const next = { ...p, goalsAt: { ...p.goalsAt, streak: now.toISOString() } };
  if (goal) next.streakGoal = goal;
  else delete next.streakGoal;
  return next;
}

/** Pone la meta diaria (XP al día) y anota cuándo, para que valga en los demás dispositivos. */
export function setDailyGoal(p: Progress, xp: number, now: Date): Progress {
  return { ...p, dailyGoal: xp, goalsAt: { ...p.goalsAt, daily: now.toISOString() } };
}

/** La meta diaria de dos dispositivos: la última que se eligió. Sin fechas (de antes de anotarlas), una elegida le gana a la de entrada. */
function mergeDailyGoal(a: Progress, b: Progress): number {
  const from = newerGoal(a.goalsAt, b.goalsAt, 'daily') ?? (a.dailyGoal === emptyProgress().dailyGoal ? 'b' : 'a');
  return (from === 'a' ? a : b).dailyGoal;
}

/**
 * La meta de racha de dos dispositivos: la última que se eligió, también si fue quitarla. Si es la misma, queda cumplida
 * aunque se cumpliera en el otro, salvo que eso fuera antes de volver a elegirla. Sin fechas, la de `mergeGoals`.
 */
function mergeStreakGoal(a: Progress, b: Progress): StreakGoal | undefined {
  const from = newerGoal(a.goalsAt, b.goalsAt, 'streak');
  if (!from) return mergeGoals(a.streakGoal, b.streakGoal);
  const [last, other] = from === 'a' ? [a.streakGoal, b.streakGoal] : [b.streakGoal, a.streakGoal];
  if (!last || !other?.reached || other.days !== last.days) return last;
  const [chosen, before] = from === 'a' ? [a.goalsAt?.streak, b.goalsAt?.streak] : [b.goalsAt?.streak, a.goalsAt?.streak];
  const counts = chosen === before || other.reached >= dayOf(new Date(chosen!));
  return counts ? mergeGoals(last, other) : last;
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
  /** Ejercicios que costaron (error, pedir ayuda, ver la solución, pasarse del par): van al repaso. */
  missed?: string[];
  /** Algunos ejercicios acertados sin ayuda, para recordarlos más adelante. */
  learned?: string[];
  /** Ejercicios acertados al primer intento (para las estadísticas). */
  firstTry?: number;
  /** Segundos jugando, con tope (quests.ts, sessionSeconds): para la misión de tiempo. */
  seconds?: number;
  /** Ejercicios «Encuentra el error» acertados sin ayuda en la partida. */
  bugs?: number;
  /** Cada ejercicio con su dificultad y si salió bien al primer intento: corrigen la habilidad (core/ability.ts). */
  answers?: AbilityAnswer[];
}

/** 3 estrellas sin errores; cada error o reto sobre el par quita una, hasta un mínimo de 1. */
export function starsFor(o: Pick<LevelOutcome, 'mistakes' | 'overPar'>): number {
  return Math.max(1, 3 - o.mistakes - o.overPar);
}

/**
 * XP de una partida. Repetir un nivel da la mitad la primera vez del día y nada después, salvo que se mejoren
 * las estrellas: se premia practicar sin que convenga repetir lo fácil para juntar XP. El día es el del calendario
 * local, como `today` (`dayOf`): `lastAt` es un instante en UTC y se pasa a ese día antes de comparar.
 */
export function xpFor(o: LevelOutcome, stars: number, previous: LevelRecord | undefined, today?: string): number {
  const base = 10 * o.exercises + 5 * stars + 2 * Math.max(0, o.maxCombo - 2) + (o.boss ? 25 : 0);
  if (!previous || previous.skipped || stars > previous.stars) return base;
  if (today !== undefined && dayOf(new Date(previous.lastAt)) === today && previous.completions > 0) return 0;
  return Math.ceil(base / 2);
}

// ── Desbloqueos ───────────────────────────────────────────────────────────────

export function allLevels<L extends { id: string }>(track: { worlds: { levels: L[] }[] }): L[] {
  return track.worlds.flatMap((w) => w.levels);
}

export function isCompleted(p: Progress, trackId: string, levelId: string): boolean {
  return levelKey(trackId, levelId) in p.levels;
}

// ── Dominio por rondas ────────────────────────────────────────────────────────
// Como los niveles de Duolingo, que son varias lecciones (docs/superpowers/specs/2026-12-02-dominio-design.md): un
// nivel se juega en rondas (Aprender, Practicar, Dominar) y el siguiente se abre al llegar a MASTERY_TO_UNLOCK. Una
// ronda limpia vale por dos: quien lo hace perfecto avanza con una; quien se equivoca juega otra antes de seguir.

/** Las rondas de un nivel: lo más que llega su dominio. */
export const MASTERY_MAX = 3;
/** El dominio que abre el nivel siguiente. */
export const MASTERY_TO_UNLOCK = 2;

/**
 * El dominio de un nivel: 0 si no se jugó; MASTERY_TO_UNLOCK si se saltó con la prueba o se jugó antes de que hubiera
 * rondas (ya tenía abierto el siguiente y no se le vuelve a cerrar); si no, el guardado.
 */
export function masteryOf(rec: LevelRecord | undefined): number {
  if (!rec) return 0;
  if (rec.skipped || rec.mastery === undefined) return MASTERY_TO_UNLOCK;
  return Math.min(MASTERY_MAX, Math.max(1, rec.mastery));
}

/**
 * Desde cuándo abre el siguiente un nivel que queda con este dominio: lo guardado si ya lo abría, el instante de la
 * ronda si esta lo abre, y nada si todavía no lo abre o lo abría desde antes de que esto se guardara.
 */
function opensAt(before: LevelRecord | undefined, mastery: number, iso: string): string | undefined {
  if (mastery < MASTERY_TO_UNLOCK) return undefined;
  if (before && masteryOf(before) >= MASTERY_TO_UNLOCK) return before.skipped ? undefined : before.unlockedAt;
  return iso;
}

/** El registro con su `unlockedAt` al día (ver `opensAt`). */
function withOpensAt(record: LevelRecord, before: LevelRecord | undefined, iso: string): LevelRecord {
  const at = opensAt(before, masteryOf(record), iso);
  const out = { ...record };
  if (at) out.unlockedAt = at;
  else delete out.unlockedAt;
  return out;
}

/**
 * Una ronda limpia: sin errores, sin pasarse del par ni quedar bajo la meta, sin pedir ayuda ni ver la solución (nada
 * fue al repaso). Es la misma regla para el dominio (`masteryGain`) y para el desafío que ofrece el resultado.
 */
export function isCleanRound(o: Pick<LevelOutcome, 'mistakes' | 'overPar' | 'missed'>): boolean {
  return o.mistakes === 0 && o.overPar === 0 && (o.missed?.length ?? 0) === 0;
}

/** Lo que suma una ronda: 2 si fue limpia (`isCleanRound`) y 1 si no. */
export function masteryGain(o: Pick<LevelOutcome, 'mistakes' | 'overPar' | 'missed'>): number {
  return isCleanRound(o) ? 2 : 1;
}

/** La ronda que toca jugar en un nivel (1, 2 o 3): la que sigue a su dominio; dominado, la última. */
export function roundFor(p: Progress, trackId: string, levelId: string): 1 | 2 | 3 {
  return Math.min(MASTERY_MAX, masteryOf(p.levels[levelKey(trackId, levelId)]) + 1) as 1 | 2 | 3;
}

/** Un nivel se abre cuando el anterior de su pista llega a MASTERY_TO_UNLOCK (o si ya se jugó); el primero, siempre. */
export function isUnlocked(p: Progress, track: TrackLike, levelId: string): boolean {
  const levels = allLevels(track);
  const i = levels.findIndex((l) => l.id === levelId);
  if (i <= 0) return i === 0;
  return masteryOf(p.levels[levelKey(track.id, levels[i - 1].id)]) >= MASTERY_TO_UNLOCK || isCompleted(p, track.id, levelId);
}

/** El nivel para seguir: el primero que todavía no abre el siguiente (sin jugar, o con una ronda que falta), o el último. */
export function nextLevel<L extends { id: string }>(p: Progress, track: { id: string; worlds: { levels: L[] }[] }): L {
  const levels = allLevels(track);
  return levels.find((l) => masteryOf(p.levels[levelKey(track.id, l.id)]) < MASTERY_TO_UNLOCK) ?? levels[levels.length - 1];
}

export function trackStats(p: Progress, track: TrackLike): { done: number; total: number; stars: number; maxStars: number } {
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

/** El avance hacia un logro que se cuenta: lo hecho (sin pasarse) y el objetivo. */
export interface Goal {
  current: number;
  target: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (p: Progress, tracks: TrackLike[]) => boolean;
  /** El avance hacia el logro, para la vitrina («4 de 10»). Solo lo llevan los que se pueden contar (ver `counted`). */
  goal?: (p: Progress, tracks: TrackLike[]) => Goal;
}

/** El avance hacia un objetivo de `target`: lo hecho, sin pasarse del objetivo. */
const toward = (target: number, done: number): Goal => ({ current: Math.min(done, target), target });

/**
 * Un logro que se cuenta: se cumple cuando su avance llega al objetivo. Así el umbral vive en un solo lugar, `goal`, y
 * la vitrina no puede mostrar «10 de 10» con candado si alguien cambia el número de un lado solo.
 */
function counted(a: Omit<Achievement, 'check' | 'goal'> & { goal: NonNullable<Achievement['goal']> }): Achievement {
  return {
    ...a,
    check: (p, tracks) => {
      const g = a.goal(p, tracks);
      return g.current >= g.target;
    },
  };
}

// Para los logros, un nivel saltado con la prueba no cuenta como jugado: los que dicen «Termina…» piden jugarlo, como
// las medallas y las monedas.
/** Las claves `pista/nivel` de los niveles jugados. */
const playedKeys = (p: Progress) => Object.keys(p.levels).filter((k) => !p.levels[k].skipped);
const tracksStarted = (p: Progress) => new Set(playedKeys(p).map((k) => k.split('/')[0])).size;
const played = (p: Progress, trackId: string, levelId: string) => {
  const rec = p.levels[levelKey(trackId, levelId)];
  return rec !== undefined && !rec.skipped;
};
const trackDone = (p: Progress, tracks: TrackLike[], id: string) => {
  const t = tracks.find((x) => x.id === id);
  return t !== undefined && allLevels(t).every((l) => played(p, id, l.id));
};
/** Los niveles jugados de una pista (los saltados con la prueba no cuentan). */
const playedIn = (p: Progress, tracks: TrackLike[], id: string) => {
  const t = tracks.find((x) => x.id === id);
  return t === undefined ? 0 : allLevels(t).filter((l) => played(p, id, l.id)).length;
};
const puzzlesSolvedOf = (p: Progress, kind: string) => Object.keys(p.puzzles ?? {}).filter((k) => k.startsWith(`${kind}/`)).length;
/**
 * El mundo más avanzado (el de mayor fracción jugada; a igualdad, el primero) con sus niveles jugados y totales. Llega
 * a su objetivo cuando algún mundo está jugado entero.
 */
const furthestWorld = (p: Progress, tracks: TrackLike[]): Goal => {
  let best: Goal | undefined;
  for (const t of tracks) {
    for (const w of t.worlds) {
      if (w.levels.length === 0) continue;
      const current = w.levels.filter((l) => played(p, t.id, l.id)).length;
      // Compara las fracciones sin dividir: current/target > best.current/best.target.
      if (!best || current * best.target > best.current * w.levels.length) best = { current, target: w.levels.length };
    }
  }
  return best ?? { current: 0, target: 1 };
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primer-paso', icon: '👣', title: 'Primer paso', description: 'Termina tu primer nivel.', check: (p) => playedKeys(p).length >= 1 },
  { id: 'impecable', icon: '⭐', title: 'Impecable', description: 'Termina un nivel con 3 estrellas.', check: (p) => p.stats.perfectLevels >= 1 },
  counted({ id: 'perfeccionista', icon: '🌟', title: 'Perfeccionista', description: 'Termina diez niveles con 3 estrellas.', goal: (p) => toward(10, p.stats.perfectLevels) }),
  { id: 'golfista', icon: '⛳', title: 'Golfista', description: 'Resuelve un reto de Vim bajo el par o supera con holgura la meta de mecanografía.', check: (p) => p.stats.underPar >= 1 },
  { id: 'bajo-par', icon: '🏌️', title: 'Bajo par', description: 'Resuelve veinte retos bajo el par (Vim o mecanografía).', check: (p) => p.stats.underPar >= 20 },
  { id: 'bilingue', icon: '🗣️', title: 'Bilingüe', description: 'Termina niveles de dos pistas distintas.', check: (p) => tracksStarted(p) >= 2 },
  { id: 'poliglota', icon: '🌍', title: 'Políglota', description: 'Termina niveles de cinco pistas distintas.', check: (p) => tracksStarted(p) >= 5 },
  { id: 'racha-3', icon: '🔥', title: 'En llamas', description: 'Juega tres días seguidos.', check: (p) => p.streak.best >= 3 },
  { id: 'racha-7', icon: '📅', title: 'Una semana', description: 'Juega siete días seguidos.', check: (p) => p.streak.best >= 7 },
  { id: 'racha-30', icon: '🗓️', title: 'Hábito', description: 'Juega treinta días seguidos.', check: (p) => p.streak.best >= 30 },
  { id: 'racha-100', icon: '🏆', title: 'Cien días', description: 'Juega cien días seguidos.', check: (p) => p.streak.best >= 100 },
  { id: 'racha-365', icon: '🎖️', title: 'Un año', description: 'Juega 365 días seguidos.', check: (p) => p.streak.best >= 365 },
  { id: 'jefe', icon: '👑', title: 'Cazajefes', description: 'Vence a tu primer jefe.', check: (p) => p.stats.bosses >= 1 },
  counted({ id: 'mundo', icon: '🗺️', title: 'Explorador', description: 'Juega todos los niveles de un mundo.', goal: furthestWorld }),
  { id: 'cien', icon: '💯', title: 'Cien aciertos', description: 'Acierta cien ejercicios a la primera.', check: (p) => p.stats.correct >= 100 },
  { id: 'xp-1000', icon: '⚡', title: 'Mil XP', description: 'Gana 1000 XP.', check: (p) => p.xp >= 1000 },
  { id: 'xp-5000', icon: '🚀', title: 'Cinco mil XP', description: 'Gana 5000 XP.', check: (p) => p.xp >= 5000 },
  { id: 'vim', icon: '⌨️', title: 'Maestro de Vim', description: 'Juega cada nivel de la pista de Vim.', check: (p, t) => trackDone(p, t, 'vim') },
  { id: 'rust', icon: '🦀', title: 'Rustáceo', description: 'Juega cada nivel de la pista de Rust.', check: (p, t) => trackDone(p, t, 'rust') },
  { id: 'mision', icon: '🎯', title: 'Misión cumplida', description: 'Cumple una misión del día.', check: (p) => Object.values(p.monthly ?? {}).some((m) => m.quests > 0) },
  { id: 'dia-redondo', icon: '🎁', title: 'Día redondo', description: 'Cumple las tres misiones de un día.', check: (p) => !!p.quests && p.quests.list.length > 0 && p.quests.done.length >= p.quests.list.length },
  { id: 'insignia', icon: '🏅', title: 'Constancia', description: `Cumple ${MONTHLY_TARGET} misiones en un mes y gana su insignia.`, check: (p) => Object.values(p.monthly ?? {}).some((m) => !!m.badge) },
  { id: 'leyenda', icon: '💎', title: 'Leyenda', description: 'Supera un nivel en modo legendario.', check: (p) => Object.values(p.levels).some((l) => l.legendary) },
  { id: 'primer-puzzle', icon: '🧩', title: 'Primer puzzle', description: 'Resuelve tu primer puzzle.', check: (p) => Object.keys(p.puzzles ?? {}).length >= 1 },
  {
    id: 'todo-terreno',
    icon: '🧭',
    title: 'Todo terreno',
    description: `Resuelve un puzzle de cada tipo (son ${PUZZLE_KIND_IDS.length}).`,
    check: (p) => PUZZLE_KIND_IDS.every((kind) => Object.keys(p.puzzles ?? {}).some((k) => k.startsWith(`${kind}/`))),
  },
  {
    id: 'mente-maestra',
    icon: '💡',
    title: 'Mente maestra',
    description: `Resuelve los ${ALL_PUZZLE_KEYS.length} puzzles con 3 estrellas.`,
    check: (p) => ALL_PUZZLE_KEYS.every((k) => p.puzzles?.[k]?.stars === 3),
  },
  counted({
    id: 'michi',
    icon: '🐱',
    title: 'Gato en el teclado',
    description: 'Termina diez niveles de Vim.',
    goal: (p, t) => toward(10, playedIn(p, t, 'vim')),
  }),
  counted({
    id: 'tilde',
    icon: '⌨️',
    title: 'Dedos con tilde',
    description: 'Termina cinco niveles de Mecanografía.',
    goal: (p, t) => toward(5, playedIn(p, t, 'mecanografia')),
  }),
  counted({
    id: 'termi',
    icon: '🚰',
    title: 'Fontanero',
    description: 'Resuelve tres puzzles de Tuberías de Bash.',
    goal: (p) => toward(3, puzzlesSolvedOf(p, 'tuberias')),
  }),
  counted({
    id: 'patito',
    icon: '🦆',
    title: 'Pato de goma',
    description: 'Acierta veinte ejercicios en el repaso.',
    goal: (p) => toward(20, countsOf(p).review),
  }),
  counted({
    id: 'bichi',
    icon: '🐛',
    title: 'Cazabichos',
    description: 'Encuentra quince errores en «Encuentra el error».',
    goal: (p) => toward(15, countsOf(p).bugs),
  }),
  {
    id: 'epica',
    icon: '👑',
    title: 'Épica',
    description: 'Gana tu primera medalla épica.',
    check: (p, t) => Object.values(medalGrades(p, t)).includes('epica'),
  },
  {
    id: 'taller',
    icon: '🛠️',
    title: 'Manos a la obra',
    description: 'Termina tu primer taller o lab.',
    check: (p) => Object.values(p.workshops ?? {}).some((w) => !!w.doneAt),
  },
  {
    id: 'certificado',
    icon: '📜',
    title: 'Certificado',
    description: 'Reclama tu primera certificación.',
    check: (p) => Object.keys(p.certificates ?? {}).length >= 1,
  },
];

// ── Aplicar el resultado de una partida ───────────────────────────────────────

export interface AppliedResult {
  progress: Progress;
  /** La XP de la sesión (doble si la XP doble estaba activa), sin los premios de las misiones. */
  xp: number;
  /** La XP de las misiones que se cumplieron con esta sesión. */
  questXp: number;
  /** La XP de la sesión salió doble. */
  boosted: boolean;
  stars: number;
  improved: boolean;
  leveledUp: boolean;
  streak: number;
  streakExtended: boolean;
  /** Protectores de racha gastados para cubrir días sin jugar. */
  usedFreezes: number;
  /** Se ganó un protector (cada 7 días seguidos). */
  earnedFreeze: boolean;
  /** Los días de la meta de racha que se cumplió con esta sesión. */
  streakGoalReached: number | null;
  /** Con esta sesión se recuperó la racha que se había cortado (streakRepair.ts). */
  streakRepaired: boolean;
  /** La racha cortada que todavía se puede recuperar hoy y las partidas que faltan para eso. */
  repairOffer: { count: number; left: number } | null;
  /**
   * La sesión dio XP (de la partida o de misiones) sin sumar a la racha, y hoy todavía no suma: el día queda en
   * `offStreakDays`. El resultado lo dice, para que nadie crea que la racha de hoy ya está.
   */
  offStreak: boolean;
  dailyGoalReached: boolean;
  newAchievements: Achievement[];
  /** Las medallas que subieron de grado con esta sesión: el grado más alto de cada pista. */
  newMedals: { trackId: string; grade: MedalGrade }[];
  /** Las misiones del día que se cumplieron con esta sesión. */
  questsCompleted: Quest[];
  /** Con esta sesión se cumplieron las tres misiones: empieza la XP doble. */
  boostEarned: boolean;
  /** El mes (`AAAA-MM`) cuya insignia se ganó con esta sesión. */
  monthlyBadge: string | null;
  /** Las monedas ganadas con esta sesión (lo ganado después menos lo ganado antes). */
  coins: number;
  /** Los puzzles y talleres que se acaban de abrir en el camino (unlocks.ts). */
  unlocked: LevelUnlocks;
}

/**
 * Lo común a cerrar cualquier sesión: XP doble, misiones del día y desafío del mes, XP del día e historial, racha
 * (si la sesión cuenta), logros y el resultado.
 */
function finish(
  prev: Progress,
  next: Progress,
  baseXp: number,
  countsForStreak: boolean,
  tracks: TrackLike[],
  now: Date,
  extra: { stars: number; improved: boolean },
  activity: Omit<Activity, 'xp'> = NO_ACTIVITY,
): AppliedResult {
  const today = dayOf(now);
  const iso = now.toISOString();
  // La XP doble se gasta en una partida que da XP: repetir lo de hoy (0 XP) no la consume.
  const boosted = baseXp > 0 && boostsLeft(prev) > 0;
  const xp = boosted ? baseXp * 2 : baseXp;

  let streak = prev.streak;
  let freezes = prev.freezes ?? 0;
  let streakExtended = false;
  let usedFreezes = 0;
  let frozenDays = prev.frozenDays;
  let repairedDays = prev.repairedDays;
  // La oferta de recuperar la racha (streakRepair.ts) dura solo su día: una de otro día se olvida.
  let repair = prev.streakRepair?.day === today ? prev.streakRepair : undefined;
  let streakRepaired = false;
  if (countsForStreak) {
    const offer = repairOffer(prev, today);
    const adv = advanceStreak(prev, today);
    streak = adv.streak;
    freezes = adv.freezes;
    streakExtended = adv.extended;
    usedFreezes = adv.usedFreezes;
    if (usedFreezes > 0 && prev.streak.lastDay) frozenDays = addFrozenDays(prev.frozenDays, gapDays(prev.streak.lastDay, today), today);
    const step = stepRepair(offer, streak, today);
    repair = step.offer;
    if (step.repaired.length > 0) {
      streak = step.streak;
      streakRepaired = true;
      repairedDays = addFrozenDays(prev.repairedDays, step.repaired, today);
      // Como al jugar esos días: cada 7 seguidos se gana un protector.
      if (streak.count % 7 === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    }
  }
  // La meta se cumple con una partida que cuenta para la racha: la celebración va junto a la racha que sube.
  const goal = countsForStreak ? reachGoal(prev.streakGoal, streak.count, today) : { goal: prev.streakGoal, reached: null };

  // Las misiones cuentan lo que se hizo en la sesión, no sus propios premios.
  const { state: quests, completed } = advanceQuests(questsFor(prev, today), { ...activity, xp });
  const questXp = completed.length * QUEST_XP;
  const boostEarned = completed.length > 0 && quests.done.length === quests.list.length;
  const month = monthOf(today);
  let monthly = prev.monthly;
  let monthlyBadge: string | null = null;
  if (completed.length > 0) {
    const before = prev.monthly?.[month] ?? { quests: 0 };
    const record: MonthRecord = { ...before, quests: before.quests + completed.length };
    if (!before.badge && record.quests >= MONTHLY_TARGET) {
      record.badge = iso;
      monthlyBadge = month;
    }
    monthly = { ...prev.monthly, [month]: record };
  }

  const gained = xp + questXp;
  const dailyBefore = prev.daily.day === today ? prev.daily.xp : 0;
  const daily = { day: today, xp: dailyBefore + gained };
  const progress: Progress = {
    ...next,
    xp: prev.xp + gained,
    streak,
    freezes,
    daily,
    achievements: { ...prev.achievements },
    quests,
  };
  if (monthly) progress.monthly = monthly;
  if (frozenDays) progress.frozenDays = frozenDays;
  if (repairedDays) progress.repairedDays = repairedDays;
  if (repair) progress.streakRepair = repair;
  else delete progress.streakRepair;
  if (goal.goal) progress.streakGoal = goal.goal;
  const boosts = clampBoosts(boostsLeft(prev) - (boosted ? 1 : 0) + (boostEarned ? BOOST_SESSIONS : 0));
  if (boosts > 0 || prev.boosts !== undefined) progress.boosts = boosts;
  if (gained > 0 || streakExtended) progress.history = addToHistory(prev.history, today, gained);
  // El calendario de la racha marca un día jugado solo si sumó a la racha: uno que solo dio XP se anota aparte. Un
  // último día de hoy o posterior (otro huso, como en `advanceStreak`) ya está contado.
  const offStreak = !countsForStreak && gained > 0 && !(isDay(prev.streak.lastDay) && prev.streak.lastDay >= today);
  if (countsForStreak && prev.offStreakDays?.includes(today)) progress.offStreakDays = prev.offStreakDays.filter((d) => d !== today);
  else if (offStreak) progress.offStreakDays = addFrozenDays(prev.offStreakDays, [today], today);
  const newAchievements = dueAchievements(progress, tracks);
  for (const a of newAchievements) progress.achievements[a.id] = iso;
  const gradesBefore = medalGrades(prev, tracks);
  const newMedals = Object.entries(medalGrades(progress, tracks))
    .filter(([id, grade]) => gradeCount(grade) > gradeCount(gradesBefore[id] ?? null))
    .map(([trackId, grade]) => ({ trackId, grade }));
  return {
    progress,
    xp,
    questXp,
    boosted,
    stars: extra.stars,
    improved: extra.improved,
    leveledUp: playerLevel(progress.xp).level > playerLevel(prev.xp).level,
    streak: streak.count,
    streakExtended,
    usedFreezes,
    earnedFreeze: freezes > (prev.freezes ?? 0) - usedFreezes,
    streakGoalReached: goal.reached,
    streakRepaired,
    repairOffer: countsForStreak && repair ? { count: repair.count, left: REPAIR_SESSIONS - repair.sessions } : null,
    offStreak,
    dailyGoalReached: dailyBefore < prev.dailyGoal && daily.xp >= prev.dailyGoal,
    newAchievements,
    newMedals,
    questsCompleted: completed,
    boostEarned,
    monthlyBadge,
    coins: coinsEarned(progress, tracks) - coinsEarned(prev, tracks),
    unlocked: newlyUnlocked(prev, progress, tracks),
  };
}

/** Los logros que el progreso cumple y todavía no tiene anotados. */
const dueAchievements = (p: Progress, tracks: TrackLike[]) => ACHIEVEMENTS.filter((a) => !(a.id in p.achievements) && a.check(p, tracks));

/**
 * Anota, sin festejo, los logros que el progreso ya cumple y no tiene: los de quien jugó antes de que existieran, o lo
 * que llega al importar un archivo o al fusionar con otro dispositivo. Lo que el progreso ya ganó se abre solo (la
 * vitrina lo marca «Nuevo»), sin esperar a la partida siguiente. Lo ya anotado conserva su fecha. Sin nada que anotar,
 * devuelve el mismo progreso.
 */
export function catchUpAchievements(p: Progress, tracks: TrackLike[], now: Date): Progress {
  const due = dueAchievements(p, tracks);
  if (due.length === 0) return p;
  const iso = now.toISOString();
  return { ...p, achievements: { ...p.achievements, ...Object.fromEntries(due.map((a) => [a.id, iso])) } };
}

/** Los contadores del progreso, con ceros si todavía no hay (`counts` solo aparece cuando algo suma). */
export function countsOf(p: Progress): { review: number; bugs: number } {
  return { review: p.counts?.review ?? 0, bugs: p.counts?.bugs ?? 0 };
}

/** Suma a los contadores; si no hay nada que sumar, devuelve el progreso tal cual (sin crear `counts`). */
function addCounts(p: Progress, add: { review?: number; bugs?: number }): Progress {
  const review = add.review ?? 0;
  const bugs = add.bugs ?? 0;
  if (review === 0 && bugs === 0) return p;
  const c = countsOf(p);
  return { ...p, counts: { review: c.review + review, bugs: c.bugs + bugs } };
}

/** Lo que aporta un nivel terminado a las misiones: cuenta como nivel solo si dio XP (lo nuevo o lo mejorado). */
function levelActivity(o: LevelOutcome, stars: number, xp: number): Omit<Activity, 'xp'> {
  return {
    levels: xp > 0 ? 1 : 0,
    perfect: xp > 0 && stars === 3 ? 1 : 0,
    combo: o.maxCombo,
    right: o.firstTry ?? o.exercises,
    seconds: o.seconds ?? 0,
    practice: 0,
  };
}

/**
 * Cierra una partida de un nivel. La racha solo avanza si la partida enseñó algo nuevo: un nivel nuevo o
 * mejores estrellas (repetir lo ya dominado no la sostiene; para eso está el repaso).
 */
export function applyOutcome(prev: Progress, o: LevelOutcome, tracks: TrackLike[], now: Date): AppliedResult {
  const key = levelKey(o.trackId, o.levelId);
  const before = prev.levels[key];
  const stars = starsFor(o);
  const today = dayOf(now);
  // El dominio sigue desde el guardado; lo jugado antes de las rondas y lo saltado con la prueba, desde 2. Un saltado
  // no vuelve a 0: la pantalla le ofrece la ronda siguiente a esa (`roundFor`), y una ronda con errores lo habría
  // dejado en 1, cerrando lo que la prueba abrió. La XP sí lo cuenta como nuevo (`xpFor`).
  const masteryBefore = masteryOf(before);
  const mastery = Math.min(MASTERY_MAX, masteryBefore + masteryGain(o));
  const masteryUp = mastery > masteryBefore;
  // Una ronda que sube el dominio enseña algo nuevo: da la XP de un nivel nuevo, aunque sea el mismo día.
  const xp = masteryUp ? xpFor(o, stars, undefined) : xpFor(o, stars, before, today);
  const iso = now.toISOString();
  const improved = !before || before.skipped === true || stars > before.stars || masteryUp;

  let review = prev.review ?? {};
  for (const k of o.missed ?? []) review = markMissed(review, k, today);
  for (const k of o.learned ?? []) review = markLearned(review, k, today);

  const played = before && !before.skipped ? before : undefined;
  const record: LevelRecord = {
    stars: Math.max(stars, played ? played.stars : 0),
    completions: (played ? played.completions : 0) + 1,
    // Desde cuándo está el nivel, también si llegó saltado con la prueba: el reto del día cuenta lo abierto antes de
    // hoy (`daily.ts`), y jugar hoy un saltado no debe cambiar el de hoy.
    firstAt: before ? before.firstAt : iso,
    lastAt: iso,
    mastery,
  };
  if (played?.legendary) record.legendary = true;
  // Un saltado que se juega ahora: la primera vez de verdad es hoy, aunque `firstAt` sea la del salto.
  if (played?.playedAt) record.playedAt = played.playedAt;
  else if (before?.skipped) record.playedAt = iso;
  const unlockedAt = opensAt(before, mastery, iso);
  if (unlockedAt) record.unlockedAt = unlockedAt;
  const next: Progress = {
    ...prev,
    levels: { ...prev.levels, [key]: record },
    stats: {
      perfectLevels: prev.stats.perfectLevels + (stars === 3 && (!before || before.skipped || before.stars < 3) ? 1 : 0),
      underPar: prev.stats.underPar + o.underPar,
      correct: prev.stats.correct + (o.firstTry ?? o.exercises),
      bosses: prev.stats.bosses + (o.boss && (!before || before.skipped) ? 1 : 0),
    },
    lastTrack: o.trackId,
    review,
  };
  return finish(prev, withAnswers(addCounts(next, { bugs: o.bugs }), o.answers), xp, improved, tracks, now, { stars, improved }, levelActivity(o, stars, xp));
}

/**
 * Quedarse sin vidas en un nivel (#165): no da XP ni sostiene la racha (el nivel no se terminó), pero lo fallado
 * entra al repaso para mañana, como al terminarlo. «Seguir con lo que falta» conserva lo costado, así que cada vez
 * que se vuelve a quedar sin vidas y al terminar el nivel (`applyOutcome`) se marca otra vez todo: la caja y el día
 * quedan iguales y solo sube `misses`, que nada usa para decidir (`mergeReview` toma el mayor).
 */
export function fileMissed(prev: Progress, keys: readonly string[], now: Date): Progress {
  if (keys.length === 0) return prev;
  const today = dayOf(now);
  let review = prev.review ?? {};
  for (const k of keys) review = markMissed(review, k, today);
  return { ...prev, review };
}

/** Corrige la habilidad con las respuestas de la partida. Sin respuestas, el progreso queda igual (sin crear el campo). */
function withAnswers(p: Progress, answers: AbilityAnswer[] | undefined): Progress {
  if (!answers || answers.length === 0) return p;
  return { ...p, ability: updateAbility(p.ability, answers) };
}

// ── Modo legendario ───────────────────────────────────────────────────────────

/** Vidas del modo legendario: ningún error. */
export const LEGENDARY_HEARTS = 1;
/** XP extra la primera vez que un nivel se supera en modo legendario. */
export const LEGENDARY_BONUS = 20;

/** El modo legendario se abre con las 3 estrellas de un nivel jugado (no saltado con la prueba). */
export function canGoLegendary(p: Progress, trackId: string, levelId: string): boolean {
  const rec = p.levels[levelKey(trackId, levelId)];
  return rec !== undefined && !rec.skipped && rec.stars === 3;
}

/**
 * Cierra una partida legendaria: se supera sin errores y sin pasarse del par en Vim ni quedar bajo la meta en
 * mecanografía (lo que en un nivel normal costaría una estrella). La primera vez da la XP de un nivel nuevo más
 * LEGENDARY_BONUS y sostiene la racha; después, como repetir un nivel. Sin superarla, no cambia nada.
 */
export function applyLegendary(prev: Progress, o: LevelOutcome, tracks: TrackLike[], now: Date): AppliedResult & { passed: boolean } {
  const key = levelKey(o.trackId, o.levelId);
  const before = prev.levels[key];
  const passed = o.mistakes === 0 && o.overPar === 0 && canGoLegendary(prev, o.trackId, o.levelId);
  if (!passed || !before) return { ...finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false }), passed: false };
  const today = dayOf(now);
  const first = !before.legendary;
  const xp = first ? xpFor(o, 3, undefined) + LEGENDARY_BONUS : xpFor(o, 3, before, today);
  let review = prev.review ?? {};
  for (const k of o.learned ?? []) review = markLearned(review, k, today);
  const next: Progress = {
    ...prev,
    // De memoria y sin errores es dominarlo.
    levels: { ...prev.levels, [key]: withOpensAt({ ...before, completions: before.completions + 1, lastAt: now.toISOString(), legendary: true, mastery: MASTERY_MAX }, before, now.toISOString()) },
    stats: {
      ...prev.stats,
      underPar: prev.stats.underPar + o.underPar,
      correct: prev.stats.correct + (o.firstTry ?? o.exercises),
    },
    lastTrack: o.trackId,
    review,
  };
  return { ...finish(prev, withAnswers(addCounts(next, { bugs: o.bugs }), o.answers), xp, first, tracks, now, { stars: 3, improved: first }, levelActivity(o, 3, xp)), passed: true };
}

/** XP por ejercicio acertado en un repaso o en una práctica libre. Nunca se reduce: repasar siempre vale. */
export const REVIEW_XP = 10;
export const PRACTICE_XP = 5;
/** Una sesión de repaso o práctica sostiene la racha si tuvo al menos esto, o si vació el repaso del día. */
export const SESSION_MIN_FOR_STREAK = 5;

/**
 * Cierra una sesión de repaso o de práctica libre: cada ejercicio acertado sube de caja (o sale del repaso)
 * y cada error vuelve a la caja 1.
 */
export function applySession(
  prev: Progress,
  results: { key: string; correct: boolean; trackId: string; difficulty?: number }[],
  kind: 'review' | 'practice',
  tracks: TrackLike[],
  now: Date,
  emptiedQueue = false,
  extra: { combo?: number; seconds?: number; bugs?: number } = {},
): AppliedResult {
  const today = dayOf(now);
  let review = prev.review ?? {};
  let learned = prev.learned ?? {};
  for (const r of results) {
    const queued = r.key in review;
    review = kind === 'review' || !r.correct ? scheduleReview(review, r.key, r.correct, today) : review;
    if (queued && !(r.key in review)) learned = { ...learned, [r.key]: today };
  }
  learned = pruneLearned(learned, today);
  const right = results.filter((r) => r.correct).length;
  const xp = right * (kind === 'review' ? REVIEW_XP : PRACTICE_XP);
  // Solo el repaso de verdad suma al contador del repaso: la práctica libre y repasar por adelantado, no.
  const next: Progress = addCounts(
    {
      ...prev,
      review,
      stats: { ...prev.stats, correct: prev.stats.correct + right },
      lastTrack: results[0]?.trackId ?? prev.lastTrack,
    },
    { review: kind === 'review' ? right : 0, bugs: extra.bugs },
  );
  if (Object.keys(learned).length > 0) next.learned = learned;
  else delete next.learned;
  // Los ejercicios con su dificultad (los de las pistas que se cargaron) corrigen la habilidad.
  const answers = results.flatMap((r) => (r.difficulty === undefined ? [] : [{ trackId: r.trackId, difficulty: r.difficulty, correct: r.correct }]));
  const counts = results.length >= SESSION_MIN_FOR_STREAK || (kind === 'review' && emptiedQueue && results.length > 0);
  const activity = { ...NO_ACTIVITY, combo: extra.combo ?? 0, right, practice: right, seconds: extra.seconds ?? 0 };
  return finish(prev, withAnswers(next, answers), xp, counts, tracks, now, { stars: 0, improved: false }, activity);
}

/** XP por cada parte del reto del día que salió bien: lo de un ejercicio de repaso (ver `applyDaily`). */
export const DAILY_XP = REVIEW_XP;

/** Una parte jugada del reto del día, ya calificada (`gradeDaily` en daily.ts). */
export interface DailyPartResult {
  /** La clave del ejercicio en el repaso. */
  key: string;
  trackId: string;
  /** Salió bien: Vim dentro del par, mecanografía en la meta, el ejercicio de la pista al primer intento; sin pedir ayuda. */
  ok: boolean;
  /** Vim bajo el par o mecanografía muy sobre la meta (cuenta para «Golfista»). */
  underPar: boolean;
}

/**
 * Cierra el reto del día. Solo cuenta la primera vez del día (después no cambia nada): da `DAILY_XP` por parte que
 * salió bien y sostiene la racha, aunque sean tres ejercicios, porque mezcla lo que se está aprendiendo en tres
 * pistas. Lo que salió mal entra al repaso para mañana; lo que salió bien no mueve el repaso (es una práctica, no un
 * repaso). No cambia la pista para seguir: la del reto la eligió el día, no el jugador.
 */
export function applyDaily(
  prev: Progress,
  parts: DailyPartResult[],
  tracks: TrackLike[],
  now: Date,
  extra: { combo?: number; seconds?: number } = {},
): AppliedResult {
  const today = dayOf(now);
  if (parts.length === 0 || prev.challengeDay === today) return finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false });
  let review = prev.review ?? {};
  for (const r of parts) if (!r.ok) review = markMissed(review, r.key, today);
  const right = parts.filter((r) => r.ok).length;
  const next: Progress = {
    ...prev,
    review,
    stats: {
      ...prev.stats,
      correct: prev.stats.correct + right,
      underPar: prev.stats.underPar + parts.filter((r) => r.underPar).length,
    },
    challengeDay: today,
  };
  // Para las misiones del día cuenta como una práctica: sus aciertos, su tiempo y su mejor seguidilla.
  const activity = { ...NO_ACTIVITY, combo: extra.combo ?? 0, right, practice: right, seconds: extra.seconds ?? 0 };
  return finish(prev, next, right * DAILY_XP, true, tracks, now, { stars: 0, improved: false }, activity);
}

/**
 * Cierra el reto de código del día, la cuarta parte del reto, que es opcional: da `DAILY_XP` la primera vez que pasa
 * sus cinco pruebas en el día y nada las demás. Se juega aparte de las otras tres (no las cierra ni las necesita) y
 * cuenta como jugar hoy, como un paso de un taller. No hacerlo no quita nada: no hay nada que fallar, se intenta hasta
 * que pasa.
 */
export function applyDailyCode(prev: Progress, tracks: TrackLike[], now: Date, extra: { seconds?: number } = {}): AppliedResult {
  const today = dayOf(now);
  if (prev.codeDay === today) return finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false });
  const next: Progress = { ...markCodeDay(prev, today), codeDay: today };
  // Para las misiones, lo de un paso de un taller: un acierto y su tiempo, con un tope de diez minutos.
  const activity = { ...NO_ACTIVITY, right: 1, seconds: Math.max(0, Math.min(Math.round(extra.seconds ?? 0), 600)) };
  return finish(prev, next, DAILY_XP, true, tracks, now, { stars: 0, improved: true }, activity);
}

/**
 * Marca como resuelto el reto de código de un día. Es todo lo que hace uno de un día anterior (#313): sin XP, racha,
 * misiones ni historial, porque se puede jugar un mes entero en una tarde.
 */
export function markCodeDay(p: Progress, day: string): Progress {
  // El último día suelto viene de antes de que se guardara la lista.
  return { ...p, codeDays: mergeFrozenDays(p.codeDays, p.codeDay ? [p.codeDay, day] : [day]) };
}

// ── Puzzles ───────────────────────────────────────────────────────────────────

/** Un puzzle resuelto en la sección Puzzles (puzzles/types.ts, `PuzzleResult`), con lo que la sección sabe de él. */
export interface PuzzleOutcome {
  /** El tipo (`laberinto`, `regex`…) y el id del puzzle: la clave del progreso es `tipo/id`. */
  kind: string;
  puzzleId: string;
  difficulty: 1 | 2 | 3;
  stars: 1 | 2 | 3;
  /** Segundos de la partida, con tope (`puzzleSeconds`): para la misión de tiempo. */
  seconds?: number;
}

/**
 * Lo que vale un puzzle según sus mejores estrellas: 10 × dificultad + 10 por cada estrella después de la primera
 * (fácil: 10, 20 o 30; medio: 20, 30 o 40; difícil: 30, 40 o 50). Lo ganado con un puzzle siempre suma esto, se
 * resuelva perfecto a la primera o mejorando de a poco: así no conviene resolverlo mal para después mejorarlo.
 */
export const puzzleValue = (difficulty: 1 | 2 | 3, stars: 0 | 1 | 2 | 3) => (stars === 0 ? 0 : 10 * difficulty + 10 * (stars - 1));
/** XP por cada estrella nueva al mejorar un puzzle ya resuelto (la diferencia de `puzzleValue`). */
export const PUZZLE_STAR_XP = 10;

/**
 * XP de un puzzle resuelto: lo que sube su valor (`puzzleValue`). La primera vez, su valor entero; después, solo lo
 * que suman las estrellas nuevas. Repetirlo sin mejorar no da nada (se puede jugar cuanto se quiera, pero no
 * conviene repetir para juntar XP).
 */
export function puzzleXp(o: Pick<PuzzleOutcome, 'difficulty' | 'stars'>, before: PuzzleRecord | undefined): number {
  return Math.max(0, puzzleValue(o.difficulty, o.stars) - puzzleValue(o.difficulty, before?.stars ?? 0));
}

/**
 * Los segundos que cuenta un puzzle para la misión de tiempo (`sessionSeconds`): para el tope, un puzzle vale por
 * dos ejercicios por punto de dificultad (4, 8 o 12 minutos). Uno difícil puede tomar sus diez minutos pensando, pero
 * una pestaña olvidada no es estudiar.
 */
export function puzzleSeconds(startedAt: number, endedAt: number, difficulty: 1 | 2 | 3): number {
  return sessionSeconds(startedAt, endedAt, 2 * difficulty);
}

/**
 * Cierra un puzzle resuelto. Guarda las mejores estrellas y la fecha de la primera vez. La racha avanza solo si se
 * aprendió algo (resolverlo por primera vez o mejorar sus estrellas); repetirlo no la sostiene. Para las misiones
 * cuenta como un acierto y su tiempo, como en el resto de la app.
 */
export function applyPuzzle(prev: Progress, o: PuzzleOutcome, tracks: TrackLike[], now: Date): AppliedResult {
  const key = `${o.kind}/${o.puzzleId}`;
  const before = prev.puzzles?.[key];
  const improved = !before || o.stars > before.stars;
  const xp = puzzleXp(o, before);
  const next: Progress = improved ? { ...prev, puzzles: { ...prev.puzzles, [key]: { stars: o.stars, at: before?.at ?? now.toISOString() } } } : prev;
  const activity = { ...NO_ACTIVITY, right: 1, seconds: o.seconds ?? 0 };
  return finish(prev, next, xp, improved, tracks, now, { stars: o.stars, improved }, activity);
}

/** Estrellas y resueltos de una lista de puzzles de un tipo, como `trackStats` para una pista. */
export function puzzleStats(p: Progress, kind: string, ids: readonly string[]): { solved: number; total: number; stars: number; maxStars: number } {
  let solved = 0;
  let stars = 0;
  for (const id of ids) {
    const rec = p.puzzles?.[`${kind}/${id}`];
    if (rec) {
      solved++;
      stars += rec.stars;
    }
  }
  return { solved, total: ids.length, stars, maxStars: ids.length * 3 };
}

/** El puzzle recomendado de un tipo: el primero sin resolver, en orden de dificultad; null si están todos. */
export function nextPuzzle<P extends { id: string }>(p: Progress, kind: string, puzzles: readonly P[]): P | null {
  return puzzles.find((pz) => !p.puzzles?.[`${kind}/${pz.id}`]) ?? null;
}

// ── Talleres ──────────────────────────────────────────────────────────────────

/** Un paso aprobado de un taller (workshops/), con lo que las reglas necesitan saber del taller. */
export interface WorkshopStepOutcome {
  workshopId: string;
  kind: WorkshopKind;
  /** Cuántos pasos tiene el taller. */
  steps: number;
  /** El paso aprobado, desde 0. */
  step: number;
  /** Segundos en el paso, sin tope (aquí se les pone el suyo). */
  seconds?: number;
}

/**
 * Cierra un paso aprobado. Solo cuenta el que tocaba (el primero sin aprobar): da WORKSHOP_STEP_XP, y el último paso
 * además lo de terminar el taller; sostiene la racha, porque es algo nuevo. Volver a aprobar un paso ya hecho no
 * cambia nada. Para las misiones cuenta como un acierto y su tiempo.
 */
export function applyWorkshopStep(prev: Progress, o: WorkshopStepOutcome, tracks: TrackLike[], now: Date): AppliedResult {
  const before = prev.workshops?.[o.workshopId];
  const fresh = o.step === (before?.steps ?? 0) && o.step < o.steps;
  if (!fresh) return finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false });
  const iso = now.toISOString();
  const record: WorkshopRecord = { steps: o.step + 1, at: before?.at ?? iso };
  if (before?.doneAt) record.doneAt = before.doneAt;
  else if (o.step === o.steps - 1) record.doneAt = iso;
  const next: Progress = { ...prev, workshops: { ...prev.workshops, [o.workshopId]: record } };
  const seconds = Math.max(0, Math.min(Math.round(o.seconds ?? 0), WORKSHOP_STEP_WEIGHT[o.kind] * 120));
  const activity = { ...NO_ACTIVITY, right: 1, seconds };
  return finish(prev, next, workshopStepXp(before, o, o.step), true, tracks, now, { stars: 0, improved: true }, activity);
}

// ── Certificación ─────────────────────────────────────────────────────────────

/**
 * Cierra un examen de la certificación de una pista. Cada pregunta que salió bien da lo de una práctica y aprobar por
 * primera vez da EXAM_PASS_XP. Se anota el día (reprobado, el siguiente intento es mañana), la mejor nota y cuándo se
 * aprobó. Lo que salió mal entra al repaso. Sostiene la racha: son veinte ejercicios de toda la pista.
 *
 * Reprobado, el próximo intento es mañana (`retryTomorrow` en certification.ts): un intento que termina el mismo día
 * del reprobado (empezado antes en otra pestaña, que se entera por el evento `storage` de state.tsx) no cuenta y no
 * cambia nada (`counted: false`). Si no, bastaba con abrir el examen dos veces para rendirlo dos veces el mismo día.
 * Entre dispositivos, con cuenta, quien cierra el examen (screens/Player.tsx) trae antes el progreso del servidor y
 * lo junta con el de aquí (#119): un reprobado de hoy en otro dispositivo llega como `before`. Sin red o sin cuenta
 * no hay cómo saberlo.
 */
export function applyExam(
  prev: Progress,
  trackId: string,
  results: { key: string; correct: boolean }[],
  tracks: TrackLike[],
  now: Date,
  extra: { combo?: number; seconds?: number; bugs?: number } = {},
): AppliedResult & { passed: boolean; correct: number; total: number; counted: boolean } {
  const today = dayOf(now);
  const total = results.length;
  const correct = results.filter((r) => r.correct).length;
  const before = prev.exams?.[trackId];
  if (before && !before.passedAt && before.lastDay >= today) {
    return { ...finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false }), passed: false, correct, total, counted: false };
  }
  const passed = total > 0 && correct >= passMark(total);
  const first = passed && !before?.passedAt;
  const better = !before || correct * before.total > before.best * total;
  const record: ExamRecord = { best: better ? correct : before.best, total: better ? total : before.total, lastDay: today };
  if (before?.passedAt) record.passedAt = before.passedAt;
  else if (passed) record.passedAt = now.toISOString();
  let review = prev.review ?? {};
  for (const r of results) if (!r.correct) review = markMissed(review, r.key, today);
  const next: Progress = addCounts(
    { ...prev, review, exams: { ...prev.exams, [trackId]: record }, stats: { ...prev.stats, correct: prev.stats.correct + correct }, lastTrack: trackId },
    { bugs: extra.bugs },
  );
  const xp = correct * PRACTICE_XP + (first ? EXAM_PASS_XP : 0);
  const activity = { ...NO_ACTIVITY, combo: extra.combo ?? 0, right: correct, practice: correct, seconds: extra.seconds ?? 0 };
  return { ...finish(prev, next, xp, total > 0, tracks, now, { stars: 0, improved: first }, activity), passed, correct, total, counted: true };
}

/**
 * Reclama el certificado de una pista con el nombre que llevará (ya limpio: exams.ts, `cleanName`). No da XP: el premio
 * es el certificado (y el logro). Quien decide si se puede es certification.ts (`canClaim`); aquí solo se exige el
 * examen aprobado y que no esté reclamado.
 */
export function applyCertificate(prev: Progress, trackId: string, name: string, tracks: TrackLike[], now: Date): AppliedResult {
  if (!prev.exams?.[trackId]?.passedAt || prev.certificates?.[trackId]) return finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false });
  const next: Progress = { ...prev, certificates: { ...prev.certificates, [trackId]: { at: now.toISOString(), name } } };
  return finish(prev, next, 0, false, tracks, now, { stars: 0, improved: true });
}

/** Junta las compras de dos dispositivos: se unen, y de cada una queda la fecha más temprana. */
export function mergePurchases(a: Progress['purchases'], b: Progress['purchases']): NonNullable<Progress['purchases']> {
  const out: NonNullable<Progress['purchases']> = { ...b };
  for (const [id, pa] of Object.entries(a ?? {}) as [ShopItemId, { at: string; price: number }][]) {
    const pb = out[id];
    out[id] = !pb || pa.at < pb.at ? pa : pb;
  }
  return out;
}

/** Junta los puzzles de dos dispositivos: de cada uno, las mejores estrellas y la primera vez que se resolvió. */
export function mergePuzzles(a: Progress['puzzles'], b: Progress['puzzles']): Record<string, PuzzleRecord> {
  const out: Record<string, PuzzleRecord> = { ...b };
  for (const [key, ra] of Object.entries(a ?? {})) {
    const rb = out[key];
    out[key] = rb ? { stars: ra.stars > rb.stars ? ra.stars : rb.stars, at: ra.at < rb.at ? ra.at : rb.at } : ra;
  }
  return out;
}

/**
 * La prueba para saltar mundos: con a lo más un error en el jefe de un mundo, ese mundo y los anteriores se dan
 * por sabidos (una estrella, marcados como saltados). Los ejercicios del jefe quedan en el repaso: en la caja 2
 * los que salieron bien y, como en un nivel, en la caja 1 los que costaron (`missedKeys`).
 */
export const PLACEMENT_MAX_MISTAKES = 1;

export function applyPlacement(
  prev: Progress,
  track: TrackLike,
  worldIndex: number,
  mistakes: number,
  bossKeys: string[],
  tracks: TrackLike[],
  now: Date,
  missedKeys: string[] = [],
  seconds = 0,
): AppliedResult & { passed: boolean } {
  const passed = mistakes <= PLACEMENT_MAX_MISTAKES;
  if (!passed) return { ...finish(prev, prev, 0, false, tracks, now, { stars: 0, improved: false }), passed };
  const today = dayOf(now);
  const iso = now.toISOString();
  const levels = { ...prev.levels };
  for (const w of track.worlds.slice(0, worldIndex + 1)) {
    for (const l of w.levels) {
      const key = levelKey(track.id, l.id);
      if (!levels[key]) levels[key] = { stars: 1, completions: 1, firstAt: iso, lastAt: iso, skipped: true };
    }
  }
  let review = prev.review ?? {};
  const missed = new Set(missedKeys);
  for (const k of bossKeys) review = missed.has(k) ? markMissed(review, k, today) : markLearned(review, k, today);
  const next: Progress = { ...prev, levels, review, lastTrack: track.id };
  return { ...finish(prev, next, 0, true, tracks, now, { stars: 1, improved: true }, { ...NO_ACTIVITY, seconds }), passed };
}

export { addDays };

// ── Fusionar el progreso de dos dispositivos ──────────────────────────────────

/**
 * Une el progreso de este navegador con el guardado en el servidor, sin perder lo ganado en ninguno: de cada
 * nivel quedan las mejores estrellas, se suman los logros, y los contadores toman el mayor. La XP no se suma
 * (los dos pueden contar la misma historia): queda la mayor.
 */
/** Cuándo se jugó de verdad la primera vez un nivel jugado (no saltado): `playedAt` o, si falta, `firstAt`. */
export function firstPlayed(r: LevelRecord): string {
  return r.playedAt ?? r.firstAt;
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const learned = mergeLearned(renameLearnedKeys(a.learned ?? {}), renameLearnedKeys(b.learned ?? {}));
  const levels: Record<string, LevelRecord> = { ...b.levels };
  for (const [key, ra] of Object.entries(a.levels)) {
    const rb = levels[key];
    if (!rb) {
      levels[key] = ra;
      continue;
    }
    const merged: LevelRecord = {
      stars: Math.max(ra.stars, rb.stars),
      completions: Math.max(ra.completions, rb.completions),
      firstAt: ra.firstAt < rb.firstAt ? ra.firstAt : rb.firstAt,
      lastAt: ra.lastAt > rb.lastAt ? ra.lastAt : rb.lastAt,
    };
    // Si en un dispositivo se jugó de verdad, ya no está "saltado".
    if (ra.skipped && rb.skipped) merged.skipped = true;
    // La primera vez que se jugó de verdad, la más vieja de las dos; si es la misma que `firstAt`, no hace falta.
    const playedAt = [ra, rb].filter((r) => !r.skipped).map(firstPlayed).sort()[0];
    if (playedAt !== undefined && playedAt !== merged.firstAt) merged.playedAt = playedAt;
    if (ra.legendary || rb.legendary) merged.legendary = true;
    // El dominio, el mayor. Uno de antes de las rondas cuenta como lo que vale (masteryOf): ya tenía abierto el
    // siguiente, y la fusión no lo vuelve a cerrar.
    if (ra.mastery !== undefined || rb.mastery !== undefined) {
      const m = Math.max(masteryOf(ra), masteryOf(rb));
      if (!merged.skipped) merged.mastery = m;
    }
    // Desde cuándo abre el siguiente: lo antes que lo abrió alguno. Si uno lo abría sin fecha (de antes, o saltado),
    // no hay fecha: se abrió antes.
    const opening = [ra, rb].filter((r) => masteryOf(r) >= MASTERY_TO_UNLOCK);
    if (!merged.skipped && opening.length > 0 && opening.every((r) => r.unlockedAt !== undefined)) {
      merged.unlockedAt = opening.map((r) => r.unlockedAt!).sort()[0];
    }
    levels[key] = merged;
  }
  const achievements: Record<string, string> = { ...b.achievements };
  for (const [id, at] of Object.entries(a.achievements)) {
    if (!(id in achievements) || at < achievements[id]) achievements[id] = at;
  }
  const later = (x: string | null, y: string | null) => (x ?? '') >= (y ?? '');
  const streakSrc = later(a.streak.lastDay, b.streak.lastDay) ? a : b;
  const other = streakSrc === a ? b : a;
  const sameDay = a.streak.lastDay === b.streak.lastDay;
  const streakGoal = mergeStreakGoal(a, b);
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
    dailyGoal: mergeDailyGoal(a, b),
    achievements,
    stats: {
      perfectLevels: Math.max(a.stats.perfectLevels, b.stats.perfectLevels),
      underPar: Math.max(a.stats.underPar, b.stats.underPar),
      correct: Math.max(a.stats.correct, b.stats.correct),
      bosses: Math.max(a.stats.bosses, b.stats.bosses),
    },
    lastTrack: latest(a) >= latest(b) ? (a.lastTrack ?? b.lastTrack) : (b.lastTrack ?? a.lastTrack),
    // Con las claves al día: el progreso del servidor puede traer las de un ejercicio que se reescribió.
    ...(a.review || b.review ? { review: mergeReview(renameReviewKeys(a.review ?? {}), renameReviewKeys(b.review ?? {}), learned) } : {}),
    // Con el tope: lo de los dos dispositivos junta el doble. Para fusionar el repaso sirvió entero.
    ...(Object.keys(learned).length > 0 ? { learned: capLearned(learned) } : {}),
    // Los protectores van con la racha: los de la más reciente (si se gastó uno sin conexión, la copia vieja no
    // lo devuelve). Si las dos terminan el mismo día, las dos están al día y quedan los más.
    ...(a.freezes !== undefined || b.freezes !== undefined
      ? { freezes: sameDay ? Math.max(a.freezes ?? 0, b.freezes ?? 0) : (streakSrc.freezes ?? 0) }
      : {}),
    ...(streakGoal ? { streakGoal } : {}),
    ...(a.goalsAt || b.goalsAt ? { goalsAt: mergeGoalTimes(a.goalsAt, b.goalsAt) } : {}),
    // La oferta de recuperar la racha se mira con la racha fusionada (repairOffer): si otro dispositivo ya la
    // recuperó, no se ofrece de nuevo.
    ...(a.streakRepair || b.streakRepair ? { streakRepair: mergeRepairs(a.streakRepair, b.streakRepair) } : {}),
    ...(a.onboarded || b.onboarded ? { onboarded: true } : {}),
    // Del reto del día, el día más reciente: si se hizo hoy en cualquiera de los dos, hoy ya está hecho.
    ...(a.challengeDay || b.challengeDay ? { challengeDay: (a.challengeDay ?? '') > (b.challengeDay ?? '') ? a.challengeDay : b.challengeDay } : {}),
    ...(a.codeDay || b.codeDay ? { codeDay: (a.codeDay ?? '') > (b.codeDay ?? '') ? a.codeDay : b.codeDay } : {}),
    // Con el último día de cada uno: uno guardado antes de que hubiera lista lo trae solo ahí.
    ...(a.codeDays || b.codeDays || (a.codeDay && b.codeDay && a.codeDay !== b.codeDay)
      ? { codeDays: mergeFrozenDays([...(a.codeDays ?? []), a.codeDay ?? ''], [...(b.codeDays ?? []), b.codeDay ?? '']) }
      : {}),
    ...(a.quests || b.quests ? { quests: mergeQuests(a.quests, b.quests) } : {}),
    ...(a.monthly || b.monthly ? { monthly: mergeMonthly(a.monthly, b.monthly) } : {}),
    // Las partidas con XP doble: las del que tiene más. Si una se gastó sin conexión, puede volver una vez; es
    // mejor eso que perder un premio ganado en el otro dispositivo.
    ...(a.boosts !== undefined || b.boosts !== undefined ? { boosts: Math.max(boostsLeft(a), boostsLeft(b)) } : {}),
    // Son contadores que solo suben: de cada uno, el mayor.
    ...(a.counts || b.counts ? { counts: { review: Math.max(countsOf(a).review, countsOf(b).review), bugs: Math.max(countsOf(a).bugs, countsOf(b).bugs) } } : {}),
    ...(a.history || b.history ? { history: mergeHistory(a.history, b.history) } : {}),
    ...(a.frozenDays || b.frozenDays ? { frozenDays: mergeFrozenDays(a.frozenDays, b.frozenDays) } : {}),
    ...(a.repairedDays || b.repairedDays ? { repairedDays: mergeFrozenDays(a.repairedDays, b.repairedDays) } : {}),
    ...(a.offStreakDays || b.offStreakDays ? { offStreakDays: mergeOffStreakDays(a, b) } : {}),
    ...(a.puzzles || b.puzzles ? { puzzles: mergePuzzles(a.puzzles, b.puzzles) } : {}),
    ...(a.purchases || b.purchases ? { purchases: mergePurchases(a.purchases, b.purchases) } : {}),
    ...(a.look || b.look ? { look: newerLook(a.look, b.look) } : {}),
    ...(a.workshops || b.workshops ? { workshops: mergeWorkshops(a.workshops, b.workshops) } : {}),
    ...(a.exams || b.exams ? { exams: mergeExams(a.exams, b.exams) } : {}),
    ...(a.certificates || b.certificates ? { certificates: mergeCertificates(a.certificates, b.certificates) } : {}),
    ...(a.ability || b.ability ? { ability: mergeAbility(a.ability, b.ability) } : {}),
    // Los ajustes de lectura, como el look: la elección más nueva.
    ...(a.reading || b.reading ? { reading: newerReading(a.reading, b.reading) } : {}),
    ...(a.keyboard || b.keyboard ? { keyboard: newerKeyboard(a.keyboard, b.keyboard) } : {}),
  };
}

/**
 * Lo puesto, de dos dispositivos: la elección más nueva (`at`), así lo elegido en uno se ve en el otro. Un look sin
 * `at` (de antes de anotarla) pierde contra uno con `at`; si ninguno la tiene, o es la misma, queda el de `a`.
 */
function newerLook(a: Look | undefined, b: Look | undefined): Look | undefined {
  if (!a || !b) return a ?? b;
  return (b.at ?? '') > (a.at ?? '') ? b : a;
}

type Purchase = NonNullable<Progress['purchases']>[ShopItemId];
const samePurchase = (x: Purchase | undefined, y: Purchase | undefined) => x?.at === y?.at && x?.price === y?.price;
const sameLook = (x: Look | undefined, y: Look | undefined) =>
  x?.theme === y?.theme && x?.mascot === y?.mascot && x?.medal === y?.medal && (x?.accessory ?? null) === (y?.accessory ?? null) && x?.at === y?.at;

/**
 * Lo que el servidor guardó (`saved`) de lo que se le subió (`sent`), llevado al progreso de este navegador (`local`,
 * que pudo cambiar mientras tanto). El servidor no rechaza un progreso por sus compras ni por su look: a cada compra
 * nueva le cobra lo de hoy o la quita si no alcanza, y lo puesto que ya no se tiene lo cambia por lo de entrada
 * (backend/progress/store.py). Sin adoptarlo, el navegador seguiría mostrando y subiendo lo que el servidor no guardó.
 * De las compras y del look solo se adopta lo que no cambió aquí entretanto: lo nuevo se sube después y el servidor
 * lo revisa otra vez. Lo demás (la XP recortada por los topes, por ejemplo) no se adopta. Si no hay nada que adoptar,
 * devuelve `local` tal cual.
 */
export function adoptSaved(local: Progress, sent: Progress, saved: Progress): Progress {
  let purchases = local.purchases;
  for (const id of Object.keys(sent.purchases ?? {}) as ShopItemId[]) {
    const mine = local.purchases?.[id];
    const kept = saved.purchases?.[id];
    if (!samePurchase(mine, sent.purchases?.[id]) || samePurchase(kept, mine)) continue;
    const { [id]: _dropped, ...rest } = purchases ?? {};
    purchases = kept ? { ...rest, [id]: kept } : rest;
  }
  const look = saved.look && sameLook(local.look, sent.look) && !sameLook(saved.look, sent.look) ? saved.look : local.look;
  if (purchases === local.purchases && look === local.look) return local;
  const next: Progress = { ...local, purchases, look };
  // Como lo arma el juego: sin compras, no hay campo.
  if (!purchases || Object.keys(purchases).length === 0) delete next.purchases;
  return next;
}
