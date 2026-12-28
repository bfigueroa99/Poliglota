// La ronda contra el reloj de Vim (Práctica, «Vim libre»): cinco retos al azar de los niveles ya jugados, sin vidas ni
// XP, y la mejor marca de este dispositivo. Vim Adventures y VimMaster tienen modos parecidos; aquí solo se compite con
// la marca propia, porque un ranking o un tope de tiempo empujan a apurarse (docs/DISEÑO.md). Puro y con tests.

import { allLevels, levelKey, type LevelRecord } from './game';
import type { Track, VimExercise } from './types';

/** Los retos de una ronda: los que caben en un par de minutos. */
export const ROUND_SIZE = 5;

/** Cómo salió un reto de la ronda. */
export interface ChallengeRun {
  ms: number;
  keys: number;
  par: number;
  /** Se pidió ver la solución antes de resolverlo. */
  sawSolution: boolean;
}

/** Una ronda completa, o la mejor: el tiempo y las teclas de los cinco retos. */
export interface VimRecord {
  /** En milisegundos, redondeado a la décima de segundo que se muestra. */
  ms: number;
  keys: number;
}

/** Qué pasó con la marca al terminar una ronda. */
export type RoundOutcome =
  | { kind: 'first'; run: VimRecord }
  | { kind: 'beaten'; run: VimRecord; previous: VimRecord }
  | { kind: 'kept'; run: VimRecord; record: VimRecord }
  /** Con una solución a la vista se copia, no se compite: la ronda no cuenta para la marca. */
  | { kind: 'assisted'; run: VimRecord };

/** Los retos de Vim de los niveles ya jugados (los saltados con la prueba cuentan, como en la práctica libre). */
export function playedVimExercises(track: Track, levels: Record<string, LevelRecord>): VimExercise[] {
  return allLevels(track)
    .filter((l) => levelKey(track.id, l.id) in levels)
    .flatMap((l) => l.exercises.filter((e): e is VimExercise => e.kind === 'vim'));
}

/**
 * Los retos de una ronda: uno al azar de cada quinto de los disponibles, ordenados por su par, y de corto a largo. Con
 * cinco al azar de todos, una ronda de retos cortos daría una marca que ninguna otra puede alcanzar; así todas cuestan
 * parecido y la marca mide a quien juega. Vacía si no alcanzan. `random` da un número en [0, 1), como Math.random.
 */
export function pickRound(pool: readonly VimExercise[], random: () => number): VimExercise[] {
  if (pool.length < ROUND_SIZE) return [];
  const byPar = [...pool].sort((a, b) => a.par - b.par);
  const edge = (i: number) => Math.floor((i * byPar.length) / ROUND_SIZE);
  return Array.from({ length: ROUND_SIZE }, (_, i) => byPar[edge(i) + Math.floor(random() * (edge(i + 1) - edge(i)))]);
}

const TENTH = 100;

/** El total de la ronda. Al menos una décima: 0 no es un tiempo. */
function total(runs: readonly ChallengeRun[]): VimRecord {
  const ms = runs.reduce((s, r) => s + r.ms, 0);
  return { ms: Math.max(TENTH, Math.round(ms / TENTH) * TENTH), keys: runs.reduce((s, r) => s + r.keys, 0) };
}

/** Gana el menor tiempo y, a igual tiempo, la de menos teclas. */
function beats(a: VimRecord, b: VimRecord): boolean {
  return a.ms < b.ms || (a.ms === b.ms && a.keys < b.keys);
}

/**
 * La mejor de dos marcas, o la que haya. Empatadas, la primera: así, con la guardada primero, no se vuelve a escribir.
 * Sirve para juntar la guardada con la de la sesión: con el almacenamiento lleno la guardada no avanza, y la otra
 * pestaña puede haber dejado una mejor.
 */
export function bestRecord(a: VimRecord | null, b: VimRecord | null): VimRecord | null {
  if (!a || !b) return a ?? b;
  return beats(b, a) ? b : a;
}

/** La marca después de una ronda completa: gana el menor tiempo y, a igual tiempo, la de menos teclas. */
export function recordRound(previous: VimRecord | null, runs: readonly ChallengeRun[]): { record: VimRecord | null; outcome: RoundOutcome } {
  if (runs.length !== ROUND_SIZE) throw new Error(`Una ronda son ${ROUND_SIZE} retos, no ${runs.length}`);
  const run = total(runs);
  if (runs.some((r) => r.sawSolution)) return { record: previous, outcome: { kind: 'assisted', run } };
  if (!previous) return { record: run, outcome: { kind: 'first', run } };
  return beats(run, previous) ? { record: run, outcome: { kind: 'beaten', run, previous } } : { record: previous, outcome: { kind: 'kept', run, record: previous } };
}

/** Un tiempo para leer: «42,3 s» o «1 min 5,3 s». */
export function formatTime(ms: number): string {
  const tenths = Math.round(ms / TENTH);
  const minutes = Math.floor(tenths / 600);
  const rest = tenths % 600;
  const seconds = `${Math.floor(rest / 10)},${rest % 10} s`;
  return minutes > 0 ? `${minutes} min ${seconds}` : seconds;
}
