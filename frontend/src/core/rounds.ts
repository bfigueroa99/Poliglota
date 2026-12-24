// Armar las rondas de un nivel y la práctica libre a la medida (docs/superpowers/specs/2026-12-02-dominio-design.md).
// Como en Duolingo, un nivel son varias lecciones: Aprender (la lección y sus primeros ejercicios), Practicar (primero
// los del banco, los que Aprender no mostró) y Dominar (los más difíciles). Duolingo acortó en 2026 sus unidades
// porque repetir lo mismo aburría; por eso cada nivel puede traer un banco y cada ronda saca de ahí lo no visto. Desde
// el cuarto nivel de la pista, cada ronda trae ejercicios de repaso de niveles ya jugados, elegidos en el borde de lo
// que se sabe y nunca al principio ni al final. El jefe es el repaso de su mundo, como el de cada unidad de Duolingo:
// además de lo suyo, trae uno de cada nivel del mundo. Al cerrar una ronda limpia, un desafío de difíciles (como Duolingo
// desde 2025, después de una lección perfecta). La práctica sale de lo jugado: de la pista, de un mundo o, en el repaso
// rápido de un nivel terminado, de ese nivel. Todo con una semilla: la misma ronda armada dos veces trae lo mismo,
// así las pruebas no dependen del azar.

import { abilityIn, exerciseDifficulty, HARD_CHANCE, successChance, TARGET_CHANCE, type Ability } from './ability';
import { levelKey, SESSION_MIN_FOR_STREAK, type LevelRecord } from './game';
import { exerciseKey, fnv1a, type ReviewItem } from './review';
import type { Exercise, Track } from './types';

export const ROUND_NAMES = ['Aprender', 'Practicar', 'Dominar'] as const;
export type RoundName = (typeof ROUND_NAMES)[number];
/** Ejercicios de repaso que trae cada ronda (Aprender, Practicar, Dominar). */
export const ROUND_REVIEWS = [1, 2, 3] as const;
/** Desde qué nivel de la pista (contado desde 0) las rondas traen repaso: antes hay muy poco de dónde sacarlo. */
export const REVIEW_FROM_LEVEL = 3;
/**
 * Cuántos ejercicios del nivel trae una ronda: Aprender muestra los primeros de la semilla y lo que pasa de eso es el
 * banco. Son los máximos que ya tenían los niveles (8) y los jefes (10): sin banco, nada cambia.
 */
export const LESSON_SIZE = 8;
export const BOSS_LESSON_SIZE = 10;
/** Ejercicios del desafío que se ofrece al cerrar una ronda limpia. */
export const CHALLENGE_SIZE = 3;
/**
 * El repaso rápido de un nivel terminado, como el de Duolingo («review» en el nodo, junto al legendario): corto, pero
 * lo justo para que sume a la racha.
 */
export const QUICK_SIZE = SESSION_MIN_FOR_STREAK;
/** Una sesión de repaso o de práctica libre: ninguna misión de aciertos seguidos pide más que esto (quests.ts). */
export const SESSION_SIZE = 10;
/** Lo que pesa, al elegir el desafío, que el ejercicio sea del banco del nivel que se acaba de jugar. */
const CHALLENGE_OWN_BONUS = 0.15;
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

/**
 * La semilla con que un nivel arma su ronda: otra cada vez que se juega (las veces que se terminó y el intento de esta
 * visita). Las e2e la usan para saber qué ronda les toca jugar.
 */
export function roundSeed(trackId: string, levelId: string, completions: number, attempt: number): string {
  return `${trackId}/${levelId}/${completions}/${attempt}`;
}

/** Un número estable para desempatar y barajar: el mismo con la misma semilla. */
const tiebreak = (seed: string, key: string) => fnv1a(`${seed}|${key}`);

/** Cuántos ejercicios del nivel trae cada ronda, según cuántos tiene. */
export function roundLength(count: number, boss: boolean): number {
  return Math.min(count, boss ? BOSS_LESSON_SIZE : LESSON_SIZE);
}

/** Todos los ejercicios de la pista con su nivel y su dificultad (por su lugar en la pista y si son de un jefe). */
function catalog(track: Track): { index: number; boss: boolean; items: RoundItem[] }[] {
  const levels = track.worlds.flatMap((w) => w.levels);
  const last = Math.max(1, levels.length - 1);
  return levels.map((l, index) => ({
    index,
    boss: !!l.boss,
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

/** Cada ejercicio de la pista por su clave, con su nivel y su dificultad: para rearmar una partida guardada. */
export function catalogItems(track: Track): Map<string, RoundItem> {
  return new Map(catalog(track).flatMap((l) => l.items.map((it) => [it.key, it] as const)));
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
  target: number = TARGET_CHANCE,
): T[] {
  if (n <= 0) return [];
  return candidates
    .map((c) => ({ c, score: Math.abs(successChance(rating, c.difficulty) - target) - (c.bonus ?? 0), tie: tiebreak(seed, c.key) }))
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
  const size = roundLength(own.length, here.boss);
  const first = lessonPart(own, size);
  const shown = new Set(first.map((it) => it.key));
  const shuffled = (list: RoundItem[]) => [...list].sort((a, b) => tiebreak(seed, a.key) - tiebreak(seed, b.key));

  let main: RoundItem[];
  if (round === 1) {
    // La lección supone el orden del autor.
    main = first;
  } else if (round === 2) {
    // Primero el banco (lo que Aprender no mostró) y después, para completar, los de Aprender; todo barajado.
    const pool = [...shuffled(own.filter((it) => !shown.has(it.key))), ...shuffled(first)];
    main = shuffled(pool.slice(0, size));
  } else {
    // Los más difíciles; entre iguales, los que Aprender no mostró.
    const n = Math.min(size, Math.max(MASTER_MIN, Math.ceil(size * MASTER_SHARE)));
    main = [...own]
      .sort((a, b) => b.difficulty - a.difficulty || Number(shown.has(a.key)) - Number(shown.has(b.key)) || tiebreak(seed, a.key) - tiebreak(seed, b.key))
      .slice(0, n)
      .sort((a, b) => a.difficulty - b.difficulty || tiebreak(seed, a.key) - tiebreak(seed, b.key));
  }

  const rating = abilityIn(ctx.ability, track.id).rating;
  const played = (l: (typeof all)[number]) => l.items.length > 0 && levelKey(track.id, l.items[0].levelId) in ctx.levels;
  const candidates = (levels: typeof all) =>
    levels.flatMap((l) => l.items).map((it) => {
      const queued = ctx.review?.[it.key];
      const bonus = queued ? QUEUED_BONUS + (queued.due <= ctx.today ? DUE_BONUS : 0) : 0;
      return { item: { ...it, review: true }, key: it.key, difficulty: it.difficulty, bonus };
    });

  if (here.boss) {
    // El repaso de la unidad: uno de cada nivel ya jugado de su mundo, en el orden del mundo y a la medida. Cubre todo
    // el mundo en cada ronda, así que no espera a REVIEW_FROM_LEVEL ni sigue ROUND_REVIEWS.
    const reviews = worldOf(track, levelId)
      .map((id) => all.find((l) => l.items[0]?.levelId === id))
      .filter((l): l is (typeof all)[number] => !!l && !l.boss && l.index < here.index && played(l))
      .flatMap((l) => pickAtEdge(candidates([l]), rating, 1, `${seed}|${l.index}`));
    return { round, name, items: interleave(main, reviews) };
  }

  if (here.index < REVIEW_FROM_LEVEL) return { round, name, items: main };
  const reviews = pickAtEdge(candidates(all.filter((l) => l.index < here.index && played(l))), rating, ROUND_REVIEWS[round - 1], seed);
  return { round, name, items: interleave(main, reviews) };
}

/** Los ids de los niveles del mundo de un nivel, en orden. */
function worldOf(track: Track, levelId: string): string[] {
  return track.worlds.find((w) => w.levels.some((l) => l.id === levelId))?.levels.map((l) => l.id) ?? [];
}

/** Lo que muestra Aprender: los primeros `size` en el orden del autor, con la trampa (si la hay) al final. */
function lessonPart(own: RoundItem[], size: number): RoundItem[] {
  const trap = own.find((it) => it.exercise.kind === 'trap');
  const rest = own.filter((it) => it !== trap).slice(0, trap ? size - 1 : size);
  return trap ? [...rest, trap] : rest;
}

/**
 * El desafío que se ofrece al cerrar una ronda limpia: `n` ejercicios difíciles (cerca de HARD_CHANCE para quien
 * juega) del nivel que se acaba de jugar, sin los de esa ronda, o de los niveles ya jugados de la pista. Los del banco
 * del nivel pesan más. Sin candidatos, ninguno.
 */
export function pickChallenge(
  track: Track,
  levelId: string,
  ctx: { levels: Record<string, LevelRecord>; ability?: Record<string, Ability> },
  played: readonly string[],
  seed: string,
  n: number = CHALLENGE_SIZE,
): RoundItem[] {
  const rating = abilityIn(ctx.ability, track.id).rating;
  const skip = new Set(played);
  const all = catalog(track);
  const here = all.find((l) => l.items[0]?.levelId === levelId);
  if (!here) return [];
  const candidates = all
    .filter((l) => l === here || (l.index < here.index && l.items.length > 0 && levelKey(track.id, l.items[0].levelId) in ctx.levels))
    .flatMap((l) => l.items)
    .filter((it) => !skip.has(it.key))
    .map((it) => ({ item: it, key: it.key, difficulty: it.difficulty, bonus: it.levelId === levelId ? CHALLENGE_OWN_BONUS : 0 }));
  return pickAtEdge(candidates, rating, n, `${seed}|desafio`, HARD_CHANCE).sort((a, b) => a.difficulty - b.difficulty || tiebreak(seed, a.key) - tiebreak(seed, b.key));
}

/** La dificultad de cada ejercicio de estas pistas, por su clave del repaso: para el repaso y repasar por adelantado. */
export function difficultiesOf(tracks: Track[]): Map<string, number> {
  return new Map(tracks.flatMap((t) => catalog(t).flatMap((l) => l.items.map((it) => [it.key, it.difficulty] as const))));
}

/**
 * La práctica libre de una pista a la medida: `n` ejercicios de los niveles ya jugados, los más cerca de la
 * probabilidad que se busca (lo que vence en el repaso, primero), barajados. Con `only`, solo de esos niveles (la
 * práctica de un mundo, desde su nodo en el mapa, o el repaso rápido de un nivel). Sin nada jugado, ninguno.
 */
export function pickPractice(
  track: Track,
  ctx: { levels: Record<string, LevelRecord>; ability?: Record<string, Ability>; review?: Record<string, ReviewItem>; today?: string; only?: readonly string[] },
  n: number,
  seed: string,
): RoundItem[] {
  const rating = abilityIn(ctx.ability, track.id).rating;
  const only = ctx.only ? new Set(ctx.only) : null;
  const candidates = catalog(track)
    .filter((l) => l.items.length > 0 && levelKey(track.id, l.items[0].levelId) in ctx.levels && (!only || only.has(l.items[0].levelId)))
    .flatMap((l) => l.items)
    .map((it) => {
      const queued = ctx.review?.[it.key];
      const bonus = queued ? QUEUED_BONUS + (ctx.today && queued.due <= ctx.today ? DUE_BONUS : 0) : 0;
      return { item: it, key: it.key, difficulty: it.difficulty, bonus };
    });
  return pickAtEdge(candidates, rating, n, seed).sort((a, b) => tiebreak(`${seed}|orden`, a.key) - tiebreak(`${seed}|orden`, b.key));
}
