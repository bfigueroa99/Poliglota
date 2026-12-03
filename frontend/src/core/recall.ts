// Las tarjetas de recuerdo al cerrar una ronda. Duolingo las sumó en octubre de 2026 al final de la lección: decir la
// palabra sin opciones; la que se falla vuelve más tarde y al cierre se muestran las que costaron. Aquí son preguntas
// de opciones de la ronda, sin sus opciones: se piensa la respuesta, se da vuelta la tarjeta y uno dice si la sabía.
// Reconocer entre opciones es más fácil que recordar sin ayuda, y recordar es lo que más fija. No dan XP ni quitan
// vidas: son para uno. Puro y con tests.

import type { ChoiceExercise, Exercise } from './types';

/** Cuántas tarjetas trae una tanda, y con cuántas, como mínimo, vale la pena ofrecerla. */
export const RECALL_SIZE = 3;
export const RECALL_MIN = 2;
/** Una respuesta más larga que esto no se recuerda de una vez: es para elegirla entre otras. */
const MAX_ANSWER = 60;

/**
 * Consignas que se responden mirando las opciones: «¿cuál de estas…?», «¿cuál es falsa?», «¿qué llamada no
 * compila?». Sin las opciones no hay nada que recordar.
 */
// Con `u` y `\p{L}` como borde de palabra: `\b` solo entiende letras ASCII, y en «Qué» o «Sí» no ve el final.
const NEEDS_OPTIONS = [
  /(?<!\p{L})(estas|estos|siguientes|opción|opciones|alternativas?)(?!\p{L})/iu,
  /¿\s*(cuál|cuáles)\s+de(?!\p{L})/iu,
  /(?<!\p{L})(falsa|verdadera|correcta|incorrecta)s?\s*\?/iu,
  /¿\s*(qué|cuál|cuáles)(?!\p{L})[^?]*(?<!\p{L})no(?!\p{L})[^?]*\?/iu,
  /¿\s*(qué|cuál|cuáles)\s+(\S+\s+)?(es|son)\s+(más|menos|mejor|peor)(?!\p{L})/iu,
  /¿\s*(qué|cuál|cuáles)\s+(versión|versiones|variante|variantes)(?!\p{L})/iu,
];

/** Respuestas que solo se entienden junto a las otras opciones. */
const RELATIVE_ANSWER = /^(sí|no|verdadero|falso|ambas|ambos|todas|todos|ninguna|ninguno|las dos|los dos)(?!\p{L})/iu;

/** Una pregunta de opciones que se puede hacer sin ellas. */
export function recallable(ex: Exercise): ex is ChoiceExercise {
  if (ex.kind !== 'choice') return false;
  const answer = ex.options[ex.answer];
  if (answer === undefined || answer.includes('\n') || answer.length > MAX_ANSWER || RELATIVE_ANSWER.test(answer.trim())) return false;
  return !NEEDS_OPTIONS.some((re) => re.test(ex.prompt));
}

export interface RecallCard {
  key: string;
  exercise: ChoiceExercise;
}

/**
 * Las tarjetas de una ronda: las primeras `n` preguntas que se pueden hacer sin opciones, en el orden en que se
 * jugaron y sin repetir. Con menos de RECALL_MIN, ninguna: una sola tarjeta no es una tanda.
 */
export function pickRecallCards(items: readonly { key: string; exercise: Exercise }[], n: number = RECALL_SIZE): RecallCard[] {
  const seen = new Set<string>();
  const cards: RecallCard[] = [];
  for (const it of items) {
    if (cards.length >= n) break;
    if (seen.has(it.key) || !recallable(it.exercise)) continue;
    seen.add(it.key);
    cards.push({ key: it.key, exercise: it.exercise });
  }
  return cards.length >= RECALL_MIN ? cards : [];
}

/** Por dónde va la tanda: las tarjetas que faltan (índices, la primera es la que se ve) y las que costaron. */
export interface RecallState {
  queue: number[];
  missed: number[];
}

export function startRecall(count: number): RecallState {
  return { queue: Array.from({ length: count }, (_, i) => i), missed: [] };
}

/**
 * Responde la tarjeta que se ve. Sabida, sale. No sabida, queda entre las que costaron y vuelve al final, una vez:
 * si tampoco sale la segunda vez, se termina igual (al cierre se muestra con su respuesta).
 */
export function answerRecall(state: RecallState, known: boolean): RecallState {
  const [current, ...rest] = state.queue;
  if (current === undefined) return state;
  if (known) return { ...state, queue: rest };
  if (state.missed.includes(current)) return { ...state, queue: rest };
  return { queue: [...rest, current], missed: [...state.missed, current] };
}
