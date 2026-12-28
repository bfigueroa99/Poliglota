// La dificultad a la medida, como la primera versión de Birdbrain de Duolingo (docs/replica/dominio/recon.md): una
// habilidad por pista que se corrige con cada respuesta (una generalización de Elo) y una dificultad estimada para cada
// ejercicio con sus rasgos. Con las dos se predice la probabilidad de acertar, y las rondas y la práctica eligen los
// ejercicios que quedan en el borde de lo que se sabe. Puro y sin dependencias, para que game.ts pueda usarlo.

import type { Exercise } from './types';

/** La habilidad en una pista: el rating (en logits, 0 al empezar) y cuántas respuestas lo formaron. */
export interface Ability {
  rating: number;
  answers: number;
}

/** Una respuesta que corrige la habilidad: de qué pista, cuán difícil era y si salió bien al primer intento. */
export interface AbilityAnswer {
  trackId: string;
  difficulty: number;
  correct: boolean;
}

/**
 * La dificultad de cada tipo de ejercicio, en logits. Reconocer es más fácil que producir (en Duolingo, los niveles
 * van de elegir a escribir): elegir tiene la respuesta a la vista, la trampa también pero con código, ordenar da las
 * piezas, encontrar el error pide leer el código entero, escribir o resolver en el editor Vim no dan nada, y
 * arreglar el error pide las dos cosas: encontrarlo y escribir la línea bien. Emparejar es reconocer, como elegir, pero
 * con varias parejas a la vez: un poco más que una sola opción, menos que ordenar líneas de código.
 */
export const KIND_DIFFICULTY: Record<Exercise['kind'], number> = {
  choice: -1,
  match: -0.7,
  trap: -0.4,
  order: -0.2,
  bug: 0,
  typing: 0.2,
  input: 0.6,
  fix: 0.7,
  vim: 0.6,
};

/** Lo que suma el lugar en la pista: de −1 (el primer nivel) a +1 (el último). */
const POSITION_SPAN = 2;
/** Lo que suma un jefe: mezcla todo el mundo. */
const BOSS_DIFFICULTY = 0.3;
/** Los extremos de la habilidad: más allá, la probabilidad ya casi no cambia y un rating raro no viaja al servidor. */
export const ABILITY_LIMIT = 4;
/** La probabilidad de acertar que se busca al elegir: ni tan fácil que aburra ni tan difícil que desanime. */
export const TARGET_CHANCE = 0.7;
/** Bajo esta probabilidad, el ejercicio se marca como difícil. */
export const HARD_CHANCE = 0.45;

/**
 * La dificultad estimada de un ejercicio: la de su tipo, más la de su lugar en la pista (`position`, de 0 en el primer
 * nivel a 1 en el último) y la de ser de un jefe. Como la v1 de Birdbrain: la suma de la dificultad de sus rasgos.
 */
export function exerciseDifficulty(ex: Exercise, position: number, boss: boolean): number {
  const at = Math.min(1, Math.max(0, Number.isFinite(position) ? position : 0));
  return KIND_DIFFICULTY[ex.kind] + POSITION_SPAN * at - POSITION_SPAN / 2 + (boss ? BOSS_DIFFICULTY : 0);
}

/** La probabilidad de acertar al primer intento: la logística de la habilidad menos la dificultad. */
export function successChance(rating: number, difficulty: number): number {
  return 1 / (1 + Math.exp(difficulty - rating));
}

export const isHard = (rating: number, difficulty: number) => successChance(rating, difficulty) < HARD_CHANCE;

/**
 * Cuánto se mueve la habilidad con una respuesta, según cuántas la formaron: rápido al principio (para encontrar el
 * nivel de quien ya sabe) y cada vez menos, sin llegar a cero (lo que se aprende tiene que seguir notándose).
 */
export function abilityStep(answers: number): number {
  return Math.max(0.08, 0.5 / Math.sqrt(1 + answers / 10));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** La habilidad de una pista, o la de quien empieza. */
export function abilityIn(ability: Record<string, Ability> | undefined, trackId: string): Ability {
  return ability?.[trackId] ?? { rating: 0, answers: 0 };
}

/**
 * Corrige la habilidad con las respuestas de una sesión, una por una: θ ← θ + K·(acierto − p). Un error en uno fácil
 * la baja mucho; un acierto en uno fácil, apenas. Sin respuestas, devuelve lo mismo.
 */
export function updateAbility(ability: Record<string, Ability> | undefined, answers: AbilityAnswer[]): Record<string, Ability> {
  if (answers.length === 0 && ability) return ability;
  const out: Record<string, Ability> = { ...ability };
  for (const a of answers) {
    if (!Number.isFinite(a.difficulty)) continue;
    const { rating, answers: n } = abilityIn(out, a.trackId);
    const p = successChance(rating, a.difficulty);
    const next = rating + abilityStep(n) * ((a.correct ? 1 : 0) - p);
    out[a.trackId] = { rating: Math.min(ABILITY_LIMIT, Math.max(-ABILITY_LIMIT, next)), answers: n + 1 };
  }
  for (const [id, a] of Object.entries(out)) if (a.rating !== round2(a.rating)) out[id] = { ...a, rating: round2(a.rating) };
  return out;
}

/** Une la habilidad de dos dispositivos: de cada pista, la que formaron más respuestas (a igualdad, la de `a`). */
export function mergeAbility(a: Record<string, Ability> = {}, b: Record<string, Ability> = {}): Record<string, Ability> {
  const out: Record<string, Ability> = { ...b };
  for (const [id, x] of Object.entries(a)) {
    const y = out[id];
    if (!y || x.answers >= y.answers) out[id] = x;
  }
  return out;
}

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Tope de respuestas guardadas por pista (el mismo que el servidor). */
export const MAX_ABILITY_ANSWERS = 1_000_000;

/**
 * Lee la habilidad de un progreso guardado o importado: descarta, pista por pista, lo que el servidor rechazaría (un
 * id que no es kebab-case, un rating fuera de ±4, respuestas que no son un entero, campos de más), para no perder el
 * resto del progreso por una entrada rota. Si no queda nada, undefined.
 */
export function parseAbility(raw: unknown): Record<string, Ability> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, Ability> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!KEBAB.test(id) || id.length > 100 || !value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const keys = Object.keys(v);
    if (keys.length !== 2 || !('rating' in v) || !('answers' in v)) continue;
    const { rating, answers } = v;
    if (typeof rating !== 'number' || !Number.isFinite(rating) || Math.abs(rating) > ABILITY_LIMIT) continue;
    if (typeof answers !== 'number' || !Number.isInteger(answers) || answers < 0 || answers > MAX_ABILITY_ANSWERS) continue;
    out[id] = { rating, answers };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
