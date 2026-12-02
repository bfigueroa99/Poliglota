// Armar las rondas de un nivel y la práctica libre a la medida (docs/superpowers/specs/2026-12-02-dominio-design.md).
// Como en Duolingo, un nivel son varias lecciones: Aprender (la lección y sus ejercicios), Practicar (los mismos en
// otro orden) y Dominar (los más difíciles). Desde el cuarto nivel de la pista, cada ronda trae ejercicios de repaso de
// niveles ya jugados, elegidos en el borde de lo que se sabe y nunca al principio ni al final. Todo con una semilla:
// la misma ronda armada dos veces trae lo mismo, así las pruebas no dependen del azar.

import { abilityIn, exerciseDifficulty, successChance, TARGET_CHANCE, type Ability } from './ability';
import { levelKey, type LevelRecord } from './game';
import { exerciseKey, fnv1a, type ReviewItem } from './review';
import type { Exercise, Track } from './types';

export const ROUND_NAMES = ['Aprender', 'Practicar', 'Dominar'] as const;
export type RoundName = (typeof ROUND_NAMES)[number];
/** Ejercicios de repaso que trae cada ronda (Aprender, Practicar, Dominar). */
export const ROUND_REVIEWS = [1, 2, 3] as const;
/** Desde qué nivel de la pista (contado desde 0) las rondas traen repaso: antes hay muy poco de dónde sacarlo. */
export const REVIEW_FROM_LEVEL = 3;
/** Cuántos ejercicios del nivel trae Dominar: al menos 4 (o todos, si son menos), o el 70 %. */
const MASTER_SHARE = 0.7;
const MASTER_MIN = 4;
/** Lo que pesa, al elegir el repaso, que el ejercicio ya venza en el repaso espaciado o que esté en él. */
const DUE_BONUS = 0.3;
const QUEUED_BONUS = 0.1;

/** Un ejercicio de la ronda: de qué nivel viene, cuán difícil es y si es de repaso (de otro nivel). */
export interface RoundItem {
  exercise: Exercise;
  key: string;
  levelId: string;
  levelTitle: string;
  difficulty: number;
  review: boolean;
}

export interface RoundPlan {
  round: 1 | 2 | 3;
  name: RoundName;
  items: RoundItem[];
}

/** Lo que una ronda necesita saber del progreso. */
export interface RoundContext {
  levels: Record<string, LevelRecord>;
  review?: Record<string, ReviewItem>;
  ability?: Record<string, Ability>;
  /** Hoy, `AAAA-MM-DD`: para saber qué vence en el repaso. */
  today: string;
  /** La semilla de la mezcla: cada vez que se juega, otra. */
  seed: string;
}

/** Un número estable para desempatar y barajar: el mismo con la misma semilla. */
const tiebreak = (seed: string, key: string) => fnv1a(`${seed}|${key}`);

/** Todos los ejercicios de la pista con su nivel y su dificultad (por su lugar en la pista y si son de un jefe). */
function catalog(track: Track): { index: number; items: RoundItem[] }[] {
  const levels = track.worlds.flatMap((w) => w.levels);
  const last = Math.max(1, levels.length - 1);
  return levels.map((l, index) => ({
    index,
    items: l.exercises.map((exercise) => ({
      exercise,
      key: exerciseKey(track.id, l.id, exercise),
      levelId: l.id,
      levelTitle: l.title,
      difficulty: exerciseDifficulty(exercise, index / last, !!l.boss),
      review: false,
    })),
  }));
}

/**
 * Los que quedan más cerca de la probabilidad que se busca (TARGET_CHANCE), en ese orden. `bonus` resta al puntaje
 * (lo que conviene más, como lo que vence en el repaso); a igual puntaje decide la semilla.
 */
export function pickAtEdge<T>(
  candidates: { item: T; key: string; difficulty: number; bonus?: number }[],
  rating: number,
  n: number,
  seed: string,
): T[] {
  if (n <= 0) return [];
  return candidates
    .map((c) => ({ c, score: Math.abs(successChance(rating, c.difficulty) - TARGET_CHANCE) - (c.bonus ?? 0), tie: tiebreak(seed, c.key) }))
    .sort((x, y) => x.score - y.score || x.tie - y.tie)
    .slice(0, n)
    .map(({ c }) => c.item);
}

/**
 * Mete los extras entre las posiciones del medio, repartidos: nunca entre los dos primeros ni los dos últimos (como
 * los ejercicios de repaso de Duolingo). Con menos de cuatro ejercicios no hay medio, y no se mete nada.
 */
export function interleave<T, U>(main: T[], extra: U[]): (T | U)[] {
  if (main.length < 4 || extra.length === 0) return [...main];
  const total = main.length + extra.length;
  const slots = total - 4;
  const at = new Map(extra.map((x, k) => [2 + Math.floor(((k + 0.5) * slots) / extra.length), x]));
  const out: (T | U)[] = [];
  let m = 0;
  for (let i = 0; i < total; i++) out.push(at.has(i) ? at.get(i)! : main[m++]);
  return out;
}

/** Arma la ronda `round` de un nivel. Un nivel que no está en la pista no arma nada. */
export function buildRound(track: Track, levelId: string, round: 1 | 2 | 3, ctx: RoundContext): RoundPlan {
  const name = ROUND_NAMES[round - 1];
  const all = catalog(track);
  const here = all[track.worlds.flatMap((w) => w.levels).findIndex((l) => l.id === levelId)];
  if (!here) return { round, name, items: [] };
  const seed = `${ctx.seed}|${round}`;
  const own = here.items;

  let main: RoundItem[];
  if (round === 1) {
    // La lección supone el orden del autor.
    main = [...own];
  } else if (round === 2) {
    main = [...own].sort((a, b) => tiebreak(seed, a.key) - tiebreak(seed, b.key));
  } else {
    const n = Math.min(own.length, Math.max(MASTER_MIN, Math.ceil(own.length * MASTER_SHARE)));
    main = [...own]
      .sort((a, b) => b.difficulty - a.difficulty || tiebreak(seed, a.key) - tiebreak(seed, b.key))
      .slice(0, n)
      .sort((a, b) => a.difficulty - b.difficulty || tiebreak(seed, a.key) - tiebreak(seed, b.key));
  }

  if (here.index < REVIEW_FROM_LEVEL) return { round, name, items: main };
  const rating = abilityIn(ctx.ability, track.id).rating;
  const candidates = all
    .filter((l) => l.index < here.index && l.items.length > 0 && levelKey(track.id, l.items[0].levelId) in ctx.levels)
    .flatMap((l) => l.items)
    .map((it) => {
      const queued = ctx.review?.[it.key];
      const bonus = queued ? QUEUED_BONUS + (queued.due <= ctx.today ? DUE_BONUS : 0) : 0;
      return { item: { ...it, review: true }, key: it.key, difficulty: it.difficulty, bonus };
    });
  const reviews = pickAtEdge(candidates, rating, ROUND_REVIEWS[round - 1], seed);
  return { round, name, items: interleave(main, reviews) };
}

/** La dificultad de cada ejercicio de estas pistas, por su clave del repaso: para el repaso y repasar por adelantado. */
export function difficultiesOf(tracks: Track[]): Map<string, number> {
  return new Map(tracks.flatMap((t) => catalog(t).flatMap((l) => l.items.map((it) => [it.key, it.difficulty] as const))));
}

/**
 * La práctica libre de una pista a la medida: `n` ejercicios de los niveles ya jugados, los más cerca de la
 * probabilidad que se busca (lo que vence en el repaso, primero), barajados. Sin nada jugado, ninguno.
 */
export function pickPractice(
  track: Track,
  ctx: { levels: Record<string, LevelRecord>; ability?: Record<string, Ability>; review?: Record<string, ReviewItem>; today?: string },
  n: number,
  seed: string,
): RoundItem[] {
  const rating = abilityIn(ctx.ability, track.id).rating;
  const candidates = catalog(track)
    .filter((l) => l.items.length > 0 && levelKey(track.id, l.items[0].levelId) in ctx.levels)
    .flatMap((l) => l.items)
    .map((it) => {
      const queued = ctx.review?.[it.key];
      const bonus = queued ? QUEUED_BONUS + (ctx.today && queued.due <= ctx.today ? DUE_BONUS : 0) : 0;
      return { item: it, key: it.key, difficulty: it.difficulty, bonus };
    });
  return pickAtEdge(candidates, rating, n, seed).sort((a, b) => tiebreak(`${seed}|orden`, a.key) - tiebreak(`${seed}|orden`, b.key));
}
