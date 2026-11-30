// La carrera contra el fantasma, sin DOM: dónde va el fantasma a cada momento, quién va adelante, cómo terminó y
// cuántas estrellas da. El avance de quien tipea es el de la mecanografía de la app (core/typing.ts): una tecla
// equivocada cuenta como error y no avanza.

import { startTyping, typeKey, typingStats, type TypingState } from '../../core/typing';
import { plural } from '../../ui/plural';

/**
 * El fantasma. La primera vez es un rival a ritmo fijo; después, la mejor carrera guardada en ese texto: cuándo,
 * en ms desde la primera tecla, quedó bien escrito cada carácter.
 */
export type Ghost = { kind: 'rival'; wpm: number } | { kind: 'record'; times: readonly number[] };

/** Lo que tarda el rival en cada carácter: una palabra son 5 caracteres, como en la mecanografía de la app. */
export const msPerChar = (wpm: number) => 60000 / (wpm * 5);

/**
 * Cuántos caracteres lleva el fantasma a los `elapsedMs` de largar (null: todavía no largó). El rival escribe uno
 * cada `msPerChar`: el primero al terminar el primer intervalo, así llega en `length × msPerChar` y sus PPM, medidas
 * como las de quien tipea, son justo las suyas. Una carrera grabada avanza en los tiempos que se grabaron.
 */
export function ghostPos(ghost: Ghost, length: number, elapsedMs: number | null): number {
  if (elapsedMs === null || elapsedMs < 0) return 0;
  if (ghost.kind === 'rival') return Math.min(length, Math.floor(elapsedMs / msPerChar(ghost.wpm)));
  return Math.min(length, countAtOrBefore(ghost.times, elapsedMs));
}

/** Cuántos tiempos (en orden creciente) son menores o iguales a `t`: una búsqueda binaria. */
function countAtOrBefore(times: readonly number[], t: number): number {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Cuándo llega el fantasma a la meta, en ms desde la largada. */
export function ghostFinishMs(ghost: Ghost, length: number): number {
  if (ghost.kind === 'rival') return length * msPerChar(ghost.wpm);
  return ghost.times[ghost.times.length - 1] ?? 0;
}

/** Las PPM del fantasma, medidas como las de quien tipea. */
export function ghostWpm(ghost: Ghost, length: number): number {
  if (ghost.kind === 'rival') return ghost.wpm;
  const ms = ghostFinishMs(ghost, length);
  return ms > 0 ? length / 5 / (ms / 60000) : 0;
}

// ── La carrera de quien tipea ─────────────────────────────────────────────────

export interface RaceState {
  typing: TypingState;
  /** Cuándo quedó bien escrito cada carácter, en ms enteros desde la primera tecla: el fantasma de la próxima vez. */
  times: number[];
}

export function startRace(): RaceState {
  return { typing: startTyping(), times: [] };
}

/** Una tecla, como en la mecanografía, anotando cuándo avanzó. El reloj corre desde la primera tecla, buena o mala. */
export function raceKey(race: RaceState, text: string, ch: string, now: number): RaceState {
  const typing = typeKey(race.typing, text, ch, now);
  if (typing === race.typing) return race;
  const startedAt = typing.startedAt ?? now;
  const times = typing.pos > race.typing.pos ? [...race.times, Math.max(0, Math.round(now - startedAt))] : race.times;
  return { typing, times };
}

/** Los ms desde la largada, o null si todavía no hubo tecla. Al terminar, se queda en el tiempo final. */
export function raceElapsed(race: RaceState, now: number): number | null {
  const { startedAt, finishedAt } = race.typing;
  if (startedAt === null) return null;
  return Math.max(0, (finishedAt ?? now) - startedAt);
}

// ── Quién va adelante ─────────────────────────────────────────────────────────

/** Caracteres de ventaja: positivo si va adelante quien tipea, negativo si va el fantasma. */
export const leadOf = (playerPos: number, ghostPosition: number) => playerPos - ghostPosition;

export function leader(lead: number): 'player' | 'ghost' | 'tie' {
  return lead > 0 ? 'player' : lead < 0 ? 'ghost' : 'tie';
}

const chars = (n: number) => plural(n, 'carácter', 'caracteres');

/** La ventaja con palabras: lo que se ve arriba del texto y lo que oye, cada tanto, un lector de pantalla. */
export function leadText(lead: number): string {
  if (lead > 0) return `Vas ${chars(lead)} adelante del fantasma`;
  if (lead < 0) return `El fantasma va ${chars(-lead)} adelante`;
  return 'Vas parejo con el fantasma';
}

/** Cada cuánto, en ms de carrera, se anuncia la ventaja a un lector de pantalla (en cada tecla sería ruido). */
export const ANNOUNCE_EVERY_MS = 5000;

// ── El resultado ──────────────────────────────────────────────────────────────

/** Con esta precisión o más, ganarle al fantasma da tres estrellas. */
export const MIN_ACCURACY_3 = 0.95;
/** Perder por poco: llegar a menos de esta fracción del tiempo del fantasma (un 10 %) da dos estrellas. */
export const CLOSE_LOSS = 0.1;

export interface RaceOutcome {
  /** Ganó quien tipea: llegó antes que el fantasma. Un empate no es ganarle. */
  won: boolean;
  /** Por cuánto ganó o perdió, en ms (siempre positivo o cero). */
  marginMs: number;
  /** Perdió, pero a menos del 10 % del tiempo del fantasma. */
  close: boolean;
  stars: 1 | 2 | 3;
  wpm: number;
  accuracy: number;
  elapsedMs: number;
}

/**
 * Las estrellas: tres si le ganó al fantasma con 95 % de precisión o más; dos si le ganó con menos precisión o
 * perdió por poco (a menos de un 10 % del tiempo del fantasma); una por terminar.
 */
export function raceStars(won: boolean, close: boolean, accuracy: number): 1 | 2 | 3 {
  if (won) return accuracy >= MIN_ACCURACY_3 ? 3 : 2;
  return close ? 2 : 1;
}

/** Cómo terminó una carrera completa contra un fantasma que llega a los `ghostMs`. */
export function raceOutcome(typing: TypingState, ghostMs: number): RaceOutcome {
  const finishedAt = typing.finishedAt ?? typing.lastAt ?? 0;
  const stats = typingStats(typing, finishedAt);
  const elapsedMs = stats.elapsedMs;
  const won = elapsedMs < ghostMs;
  const marginMs = Math.abs(ghostMs - elapsedMs);
  const close = !won && elapsedMs - ghostMs <= ghostMs * CLOSE_LOSS;
  return { won, marginMs, close, stars: raceStars(won, close, stats.accuracy), wpm: stats.wpm, accuracy: stats.accuracy, elapsedMs };
}

/** «2,3 s»: los segundos con un decimal y coma decimal. */
export function fmtSeconds(ms: number): string {
  return `${(Math.round(ms / 100) / 10).toFixed(1).replace('.', ',')} s`;
}

/** Por cuánto, sin decir «0,0 s» cuando la diferencia no llega a una décima. */
export function fmtMargin(ms: number): string {
  return ms > 0 && ms < 50 ? 'menos de una décima' : fmtSeconds(ms);
}

/** «97 %». Hacia abajo: con 94,7 % no puede decir «95 %» y negar la tercera estrella. */
export const fmtPct = (x: number) => `${Math.floor(x * 100 + 1e-9)} %`;

/** El titular del resultado. */
export function outcomeTitle(o: Pick<RaceOutcome, 'won' | 'marginMs'>): string {
  if (o.won) return `¡Le ganaste al fantasma por ${fmtMargin(o.marginMs)}!`;
  if (o.marginMs === 0) return 'Empate: llegaste justo con el fantasma';
  return `El fantasma te ganó por ${fmtMargin(o.marginMs)}`;
}

/** Una línea para el jugador, la de `PuzzleResult.detail`: «41 PPM y 97 %: le ganaste al fantasma por 2,3 s». */
export function outcomeDetail(o: RaceOutcome): string {
  const numbers = `${Math.round(o.wpm)} PPM y ${fmtPct(o.accuracy)}`;
  if (o.won) return `${numbers}: le ganaste al fantasma por ${fmtMargin(o.marginMs)}`;
  if (o.marginMs === 0) return `${numbers}: empate con el fantasma`;
  return `${numbers}: el fantasma ganó por ${fmtMargin(o.marginMs)}`;
}

/** Por qué esas estrellas, con palabras. */
export function starsWhy(o: RaceOutcome): string {
  if (o.stars === 3) return 'Tres estrellas: le ganaste con 95 % de precisión o más.';
  if (o.won) return `Dos estrellas: le ganaste, pero con ${fmtPct(o.accuracy)} de precisión (para tres, 95 % o más).`;
  if (o.close) return 'Dos estrellas: perdiste por poco (a menos de un 10 % de su tiempo).';
  return 'Una estrella por terminar. Para dos, llega a menos de un 10 % del tiempo del fantasma.';
}
