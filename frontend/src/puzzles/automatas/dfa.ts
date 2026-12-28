// Los autómatas finitos deterministas del puzzle Autómatas, en funciones puras: correr una cadena, comparar el del
// jugador con el de referencia (y dar la cadena más corta en que difieren) y contar sus estados útiles y los del
// mínimo, que es el par.
//
// Un autómata puede ser parcial: una transición que falta (`null`) rechaza la cadena, como si fuera a un estado trampa
// que no se dibuja. Por eso los estados se cuentan sin el trampa: el par de «empieza con a» es 2 y no 3, y escribir el
// trampa a mano no cuesta estrellas.

import { plural } from '../../ui/plural';
import type { PuzzleResult } from '../types';

export interface Dfa {
  /** Los símbolos, de un carácter cada uno, en el orden de las columnas de la tabla. */
  alphabet: readonly string[];
  /** El estado inicial (los estados son 0, 1, 2…, y se muestran como q0, q1, q2…). */
  start: number;
  /** Si cada estado acepta. Su largo es el número de estados. */
  accepting: readonly boolean[];
  /** `delta[estado][i]`: a qué estado lleva el símbolo `alphabet[i]`, o `null` si falta (rechaza). */
  delta: readonly (readonly (number | null)[])[];
}

/** El de partida: un solo estado, inicial, que no acepta y sin transiciones. */
export function emptyDfa(alphabet: readonly string[]): Dfa {
  return { alphabet: [...alphabet], start: 0, accepting: [false], delta: [alphabet.map(() => null)] };
}

export const stateName = (s: number) => `q${s}`;

export interface Run {
  /** Los estados por los que pasa, desde el inicial. */
  path: number[];
  accepted: boolean;
  /** Se detuvo antes del final: faltaba la transición o el símbolo no es del alfabeto. */
  stuck: boolean;
}

export function run(dfa: Dfa, word: string): Run {
  let state = dfa.start;
  const path = [state];
  for (const ch of word) {
    const i = dfa.alphabet.indexOf(ch);
    const next = i < 0 ? null : dfa.delta[state]?.[i] ?? null;
    if (next === null) return { path, accepted: false, stuck: true };
    state = next;
    path.push(state);
  }
  return { path, accepted: !!dfa.accepting[state], stuck: false };
}

export const accepts = (dfa: Dfa, word: string) => run(dfa, word).accepted;

/** El estado trampa implícito de un autómata parcial: el número que sigue al último estado. */
const sink = (dfa: Dfa) => dfa.accepting.length;
const step = (dfa: Dfa, s: number, i: number) => (s === sink(dfa) ? s : dfa.delta[s]?.[i] ?? sink(dfa));
const acceptsAt = (dfa: Dfa, s: number) => s !== sink(dfa) && !!dfa.accepting[s];

export interface Difference {
  /** La cadena más corta (y, entre las más cortas, la primera en el orden del alfabeto) que uno acepta y el otro no. */
  word: string;
  acceptedBy: 'first' | 'second';
}

/**
 * Si dos autómatas aceptan lo mismo, `null`; si no, la cadena más corta que los separa. Recorre a lo ancho el autómata
 * producto (pares de estados, con el trampa de cada uno), así que la primera pareja en que uno acepta y el otro no da la
 * cadena más corta. Los dos usan el alfabeto del primero.
 */
export function difference(a: Dfa, b: Dfa): Difference | null {
  const key = (x: number, y: number) => x * (sink(b) + 1) + y;
  const seen = new Map<number, string>([[key(a.start, b.start), '']]);
  const queue: [number, number][] = [[a.start, b.start]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const word = seen.get(key(x, y)) ?? '';
    const inA = acceptsAt(a, x);
    if (inA !== acceptsAt(b, y)) return { word, acceptedBy: inA ? 'first' : 'second' };
    a.alphabet.forEach((ch, i) => {
      const j = b.alphabet.indexOf(ch);
      const nx = step(a, x, i);
      const ny = j < 0 ? sink(b) : step(b, y, j);
      if (seen.has(key(nx, ny))) return;
      seen.set(key(nx, ny), word + ch);
      queue.push([nx, ny]);
    });
  }
  return null;
}

/** Los estados alcanzables desde el inicial. */
function reachable(dfa: Dfa): Set<number> {
  const seen = new Set([dfa.start]);
  const stack = [dfa.start];
  while (stack.length) {
    const s = stack.pop() as number;
    for (const t of dfa.delta[s] ?? []) {
      if (t !== null && !seen.has(t)) {
        seen.add(t);
        stack.push(t);
      }
    }
  }
  return seen;
}

/** Los estados desde los que alguna cadena lleva a aceptar (los demás son trampas). */
function live(dfa: Dfa): Set<number> {
  const alive = new Set<number>();
  dfa.accepting.forEach((acc, s) => acc && alive.add(s));
  for (let grew = true; grew; ) {
    grew = false;
    dfa.delta.forEach((row, s) => {
      if (!alive.has(s) && row.some((t) => t !== null && alive.has(t))) {
        alive.add(s);
        grew = true;
      }
    });
  }
  return alive;
}

/** Los estados que cuentan del autómata del jugador: alcanzables y que todavía pueden llegar a aceptar. */
export function usefulStates(dfa: Dfa): number {
  const alive = live(dfa);
  return [...reachable(dfa)].filter((s) => alive.has(s)).length;
}

/**
 * Los estados útiles del autómata mínimo que acepta lo mismo: el par. Refina particiones (Moore) sobre los alcanzables,
 * con el trampa implícito, hasta que ningún bloque se parte; los trampas quedan todos en un bloque, que no cuenta.
 */
export function minimalStates(dfa: Dfa): number {
  const states = [...reachable(dfa), sink(dfa)];
  let block = new Map(states.map((s) => [s, acceptsAt(dfa, s) ? 1 : 0]));
  for (;;) {
    const signature = (s: number) => [block.get(s), ...dfa.alphabet.map((_, i) => block.get(step(dfa, s, i)))].join(',');
    const ids = new Map<string, number>();
    const next = new Map(states.map((s) => [s, ids.get(signature(s)) ?? (ids.set(signature(s), ids.size), ids.size - 1)]));
    const count = (m: Map<number, number>) => new Set(m.values()).size;
    if (count(next) === count(block)) break;
    block = next;
  }
  const alive = live(dfa);
  return new Set(states.filter((s) => alive.has(s)).map((s) => block.get(s))).size;
}

/** Usar el mínimo de estados vale una estrella y acertar al primer envío otra; nunca menos de una. */
export function automatasResult(states: number, par: number, failed: number): PuzzleResult {
  const stars = (3 - (states > par ? 1 : 0) - (failed > 0 ? 1 : 0)) as 1 | 2 | 3;
  const tries = failed === 0 ? 'al primer envío' : plural(failed, 'envío fallido', 'envíos fallidos');
  return { stars, detail: `${plural(states, 'estado')} (par ${par}), ${tries}` };
}

/** Una cadena como la lee el jugador: entre comillas, y la vacía con su nombre. */
export const showWord = (w: string) => (w === '' ? 'ε (la cadena vacía)' : `«${w}»`);
