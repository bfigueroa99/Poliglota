// La ronda de katas contra el reloj (Práctica, «Código», #316): tres katas del Banco de pruebas, las mismas para todos
// ese día, sin XP, y la mejor marca de cada lenguaje en este dispositivo. Como la de Vim (vimRound.ts), se compite solo
// con la marca propia: sin ranking y sin tope de tiempo (docs/DISEÑO.md). Puro y con tests.

import { pick } from './daily';
import { formatTime } from './vimRound';

/** Las dificultades de una ronda, en orden: dos fáciles y una media. Con tres fáciles saldrían siempre las mismas. */
export const KATA_ROUND = [1, 1, 2] as const;

/**
 * Lo que suma rendirse en una kata. Tiene que costar más que resolverla con calma: si no, la mejor marca sería la de
 * quien se rinde en todas.
 */
export const GIVE_UP_MS = 10 * 60_000;

export const KATA_ROUND_LANGS = ['javascript', 'python'] as const;
export type KataRoundLang = (typeof KATA_ROUND_LANGS)[number];

/** Cómo salió una kata de la ronda. `ms` es lo que se tardó, sin el castigo. */
export interface KataRun {
  ms: number;
  gaveUp: boolean;
}

/** La mejor marca de cada lenguaje, en milisegundos redondeados a la décima que se muestra. */
export type KataRecords = Partial<Record<KataRoundLang, number>>;

export type KataRoundOutcome =
  | { kind: 'first'; ms: number }
  | { kind: 'beaten'; ms: number; previous: number }
  | { kind: 'kept'; ms: number; record: number }
  /** Se rindió en todas: no hay nada que medir. */
  | { kind: 'blank'; ms: number };

/** Las katas de la ronda de un día: las elige su fecha, sin repetir. Vacía si el catálogo no alcanza. */
export function kataRoundOf<K extends { id: string; difficulty: number }>(catalog: readonly K[], day: string): K[] {
  const round: K[] = [];
  KATA_ROUND.forEach((difficulty, i) => {
    const pool = catalog.filter((k) => k.difficulty === difficulty && !round.includes(k));
    if (pool.length > 0) round.push(pool[pick(`${day}|ronda-de-katas|${i}`, pool.length)]);
  });
  return round.length === KATA_ROUND.length ? round : [];
}

/** El tiempo de una kata, con su castigo si se rindió. */
export const runTime = (r: KataRun) => r.ms + (r.gaveUp ? GIVE_UP_MS : 0);

const TENTH = 100;

/** El total de la ronda. Al menos una décima: 0 no es un tiempo. */
export function roundTime(runs: readonly KataRun[]): number {
  return Math.max(TENTH, Math.round(runs.reduce((s, r) => s + runTime(r), 0) / TENTH) * TENTH);
}

/** La marca después de una ronda completa: gana el menor tiempo, y un empate deja la que había. */
export function recordKataRound(previous: number | undefined, runs: readonly KataRun[]): { record: number | undefined; outcome: KataRoundOutcome } {
  if (runs.length !== KATA_ROUND.length) throw new Error(`Una ronda son ${KATA_ROUND.length} katas, no ${runs.length}`);
  const ms = roundTime(runs);
  if (runs.every((r) => r.gaveUp)) return { record: previous, outcome: { kind: 'blank', ms } };
  if (previous === undefined) return { record: ms, outcome: { kind: 'first', ms } };
  return ms < previous ? { record: ms, outcome: { kind: 'beaten', ms, previous } } : { record: previous, outcome: { kind: 'kept', ms, record: previous } };
}

/** Qué pasó con la marca, en una frase. */
export function kataRoundLine(o: KataRoundOutcome, langName: string): string {
  switch (o.kind) {
    case 'first':
      return `Primera marca en ${langName}: ${formatTime(o.ms)}.`;
    case 'beaten':
      return `¡Nueva marca en ${langName}! ${formatTime(o.ms)} (antes, ${formatTime(o.previous)}).`;
    case 'kept':
      return `Esta vez, ${formatTime(o.ms)}. Tu marca en ${langName} sigue en ${formatTime(o.record)}.`;
    case 'blank':
      return `Esta vez, ${formatTime(o.ms)}. No cuenta para la marca porque te rendiste en las tres.`;
  }
}
