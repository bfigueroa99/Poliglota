// Las misiones del día, el desafío del mes y la XP doble: tres metas chicas que cambian cada día, para que haya
// siempre algo concreto que hacer hoy. Cumplir una da XP; cumplir las tres, XP doble en las 3 partidas siguientes;
// y cada misión cumplida suma al desafío del mes, que con 30 da la insignia de ese mes. Todo es puro y con tests.
//
// La XP doble se cuenta en partidas, no en minutos: un premio con reloj empieza en el acto y empuja a apurarse
// (es una de las quejas sobre los «boosts» con tiempo de otras apps). Así se usa cuando uno quiera.

import type { Progress } from './game';

/** Lo que mide una misión. `time` va en segundos; `combo` es la mejor seguidilla del día, no una suma. */
export type QuestMetric = 'xp' | 'levels' | 'perfect' | 'combo' | 'right' | 'time' | 'practice';

export const QUEST_METRICS: QuestMetric[] = ['xp', 'levels', 'perfect', 'combo', 'right', 'time', 'practice'];

export interface Quest {
  metric: QuestMetric;
  target: number;
}

export interface QuestState {
  /** El día de estas misiones, `AAAA-MM-DD`. Al cambiar el día, todo vuelve a cero. */
  day: string;
  list: Quest[];
  /** Cuánto se avanzó hoy en cada métrica. */
  counts: Partial<Record<QuestMetric, number>>;
  /** Las misiones ya cumplidas hoy (por su métrica): cada una se premia una sola vez. */
  done: QuestMetric[];
}

/** Lo que aportó una sesión terminada a las misiones. */
export interface Activity {
  /** La XP de la sesión, con la XP doble si estaba activa y sin los premios de las misiones. */
  xp: number;
  /** Niveles terminados que dieron XP (repetir lo de hoy no cuenta: no da XP ni enseña). */
  levels: number;
  /** De esos, los terminados con 3 estrellas. */
  perfect: number;
  /** La mejor seguidilla de aciertos. */
  combo: number;
  /** Ejercicios acertados a la primera. */
  right: number;
  /** Segundos jugando, con tope (ver `sessionSeconds`). */
  seconds: number;
  /** Aciertos en el repaso o en la práctica libre. */
  practice: number;
}

export const NO_ACTIVITY: Activity = { xp: 0, levels: 0, perfect: 0, combo: 0, right: 0, seconds: 0, practice: 0 };

/** Lo que da cada misión cumplida. */
export const QUEST_XP = 10;
/** Cumplir las tres misiones del día da XP doble en esta cantidad de partidas (las que den XP). */
export const BOOST_SESSIONS = 3;
/**
 * Las partidas con XP doble que se pueden tener guardadas. Lo mismo valida el servidor (`MAX_BOOSTS` en
 * progress/validation.py): con más, rechaza entero el progreso.
 */
export const MAX_BOOSTS = 30;
/** Misiones cumplidas en un mes para ganar su insignia (son 3 al día: alcanza con 10 días completos). */
export const MONTHLY_TARGET = 30;

// Metas por dificultad (fácil, media, difícil). Un nivel nuevo da unos 50 a 100 XP y tiene de 5 a 10 ejercicios.
const TARGETS: Record<QuestMetric, [number, number, number]> = {
  xp: [30, 60, 100],
  levels: [1, 2, 3],
  perfect: [1, 1, 2],
  // La difícil cabe en una sesión de práctica entera (SESSION_SIZE, rounds.ts): con 12 había que jugar un jefe o un
  // examen (una ronda trae a lo más 10 ejercicios), y quien todavía no llegaba a ellos no podía cumplir las tres del día.
  combo: [5, 8, 10],
  right: [8, 15, 25],
  time: [300, 600, 900],
  practice: [5, 10, 15],
};

/** FNV-1a de 32 bits: la semilla del día. */
function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Mulberry32: un generador chico y determinista, para que el mismo día dé las mismas misiones en todos lados. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Las tres misiones de un día: siempre una de XP y otras dos al azar (con la semilla del día), una fácil, una
 * media y una difícil. La de práctica solo sale si ya hay algo que practicar (un nivel terminado).
 */
export function generateQuests(day: string, canPractice: boolean): Quest[] {
  const rand = random(seedOf(`misiones:${day}`));
  const pool = QUEST_METRICS.filter((m) => m !== 'xp' && (canPractice || m !== 'practice'));
  const metrics: QuestMetric[] = ['xp', ...shuffled(pool, rand).slice(0, 2)];
  const levels = shuffled([0, 1, 2], rand);
  return metrics.map((metric, i) => ({ metric, target: TARGETS[metric][levels[i]] }));
}

/** Las misiones de hoy: las guardadas si son de hoy; si no, las nuevas del día, sin avance. */
export function questsFor(p: Pick<Progress, 'quests' | 'levels'>, today: string): QuestState {
  if (p.quests?.day === today) return p.quests;
  return { day: today, list: generateQuests(today, Object.keys(p.levels).length > 0), counts: {}, done: [] };
}

/** Cuánto lleva una misión, sin pasarse de la meta. */
export function questValue(state: QuestState, q: Quest): number {
  return Math.min(q.target, state.counts[q.metric] ?? 0);
}

/** Suma una sesión a las misiones del día. Devuelve el estado nuevo y las misiones que se cumplieron recién. */
export function advanceQuests(state: QuestState, a: Activity): { state: QuestState; completed: Quest[] } {
  const counts = { ...state.counts };
  const add = (m: QuestMetric, n: number) => {
    if (n > 0) counts[m] = (counts[m] ?? 0) + n;
  };
  add('xp', a.xp);
  add('levels', a.levels);
  add('perfect', a.perfect);
  add('right', a.right);
  add('time', a.seconds);
  add('practice', a.practice);
  if (a.combo > (counts.combo ?? 0)) counts.combo = a.combo;
  const completed = state.list.filter((q) => !state.done.includes(q.metric) && (counts[q.metric] ?? 0) >= q.target);
  return { state: { ...state, counts, done: [...state.done, ...completed.map((q) => q.metric)] }, completed };
}

/** Partidas con XP doble que quedan, de 0 a MAX_BOOSTS. */
export function boostsLeft(p: Pick<Progress, 'boosts'>): number {
  return clampBoosts(p.boosts ?? 0);
}

/** Un número de partidas con XP doble dentro de lo que acepta el servidor: lo ganado de más se pierde. */
export function clampBoosts(n: number): number {
  return Math.min(MAX_BOOSTS, Math.max(0, n));
}

/**
 * Los segundos que cuenta una sesión para la misión de tiempo: lo que duró, pero a lo más dos minutos por ejercicio
 * (una pestaña olvidada abierta no es estudiar).
 */
export function sessionSeconds(startedAt: number, endedAt: number, exercises: number): number {
  return Math.max(0, Math.min(Math.round((endedAt - startedAt) / 1000), exercises * 120));
}

/** El texto de una misión, con su meta. */
export function questText(q: Quest): string {
  const n = q.target;
  switch (q.metric) {
    case 'xp':
      return `Gana ${n} XP`;
    case 'levels':
      return n === 1 ? 'Termina un nivel' : `Termina ${n} niveles`;
    case 'perfect':
      return n === 1 ? 'Termina un nivel con 3 estrellas' : `Termina ${n} niveles con 3 estrellas`;
    case 'combo':
      return `Acierta ${n} seguidos`;
    case 'right':
      return `Acierta ${n} ejercicios a la primera`;
    case 'time':
      return `Aprende durante ${Math.round(n / 60)} minutos`;
    case 'practice':
      return `Acierta ${n} en el repaso o la práctica`;
  }
}

/** Cómo se lee el avance de una misión: «20/60», o en minutos la de tiempo. */
export function questProgressText(state: QuestState, q: Quest): string {
  const v = questValue(state, q);
  if (q.metric === 'time') return `${Math.floor(v / 60)}/${Math.round(q.target / 60)} min`;
  return `${v}/${q.target}`;
}

// ── El desafío del mes ────────────────────────────────────────────────────────

export interface MonthRecord {
  /** Misiones cumplidas ese mes. */
  quests: number;
  /** Cuándo se ganó la insignia del mes. */
  badge?: string;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** `AAAA-MM` de un día `AAAA-MM-DD`. */
export const monthOf = (day: string) => day.slice(0, 7);

/** «noviembre de 2026». */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[(m - 1) % 12] ?? month} de ${y}`;
}

// ── Fusionar dos dispositivos ─────────────────────────────────────────────────

/** De dos estados del mismo día, el avance mayor de cada métrica y la unión de lo cumplido; si no, el más nuevo. */
export function mergeQuests(a: QuestState | undefined, b: QuestState | undefined): QuestState | undefined {
  if (!a || !b) return a ?? b;
  if (a.day !== b.day) return a.day > b.day ? a : b;
  // El mismo día da las mismas misiones, salvo que uno no pudiera practicar todavía: queda la lista con más avance.
  const list = a.done.length >= b.done.length ? a.list : b.list;
  const counts: Partial<Record<QuestMetric, number>> = { ...b.counts };
  for (const [m, n] of Object.entries(a.counts) as [QuestMetric, number][]) counts[m] = Math.max(n, counts[m] ?? 0);
  const done = QUEST_METRICS.filter((m) => (a.done.includes(m) || b.done.includes(m)) && list.some((q) => q.metric === m));
  return { day: a.day, list, counts, done };
}

/** De cada mes, las misiones del dispositivo que lleva más, y la insignia más antigua. */
export function mergeMonthly(a: Record<string, MonthRecord> = {}, b: Record<string, MonthRecord> = {}): Record<string, MonthRecord> {
  const out: Record<string, MonthRecord> = { ...b };
  for (const [month, ra] of Object.entries(a)) {
    const rb = out[month];
    if (!rb) {
      out[month] = ra;
      continue;
    }
    const badge = ra.badge && rb.badge ? (ra.badge < rb.badge ? ra.badge : rb.badge) : (ra.badge ?? rb.badge);
    out[month] = { quests: Math.max(ra.quests, rb.quests), ...(badge ? { badge } : {}) };
  }
  return out;
}
