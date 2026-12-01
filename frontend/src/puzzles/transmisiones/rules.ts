// Las reglas de las Transmisiones, sin pantalla: la entrada de cada dispositivo, cómo se compara una respuesta, las
// estrellas y lo que se recuerda de un día a medio resolver.
//
// La entrada sale de una semilla del dispositivo (se crea al azar la primera vez y queda en este navegador): no hay
// servidor que reparta entradas, y la respuesta se calcula aquí mismo con la solución de referencia. Que cada uno
// tenga la suya es parte del juego (no sirve copiar la respuesta de otro), no una defensa: nada se gana con trampa
// salvo XP de puzzles, que tiene su tope.

import { dayOf } from '../../core/game';
import { plural } from '../../ui/plural';
import { Rng, seedOf } from '../codigo/rng';
import type { PuzzleResult } from '../types';
import type { Answer, TransmisionDef } from './types';

const SEED_KEY = 'poliglota.transmisiones.semilla';

/** Si no hay almacenamiento (navegación privada), una semilla para mientras la página esté abierta. */
let sessionSeed: string | null = null;

function randomSeed(): string {
  const n = new Uint32Array(2);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(n);
  else n.set([Math.floor(Math.random() * 2 ** 32), Math.floor(Math.random() * 2 ** 32)]);
  return `${n[0].toString(36)}${n[1].toString(36)}`;
}

/** La semilla de este dispositivo: la misma cada vez que se vuelve. */
export function deviceSeed(): string {
  try {
    const saved = window.localStorage.getItem(SEED_KEY);
    if (saved && /^[a-z0-9]{1,32}$/.test(saved)) return saved;
    const seed = randomSeed();
    window.localStorage.setItem(SEED_KEY, seed);
    return seed;
  } catch {
    sessionSeed ??= randomSeed();
    return sessionSeed;
  }
}

/** La entrada de un día para una semilla. */
export function inputFor(def: TransmisionDef, seed: string): string {
  return def.generate(new Rng(seedOf(`${seed}|${def.id}`)));
}

/**
 * Compara lo que escribió el jugador con la respuesta. Se ignoran los espacios de los extremos; en una respuesta
 * numérica, también los separadores que alguien escribiría para leerla mejor («1 234 567», «1_234_567»), pero no un
 * punto o una coma, que pueden ser decimales.
 */
export function sameAnswer(given: string, expected: Answer): boolean {
  const g = given.trim();
  if (typeof expected === 'number') return g.replace(/[\s_  ]/g, '') === String(expected);
  return g === expected;
}

/** 3 sin respuestas equivocadas; 2 con una o dos; 1 con más. */
export function transmisionResult(wrong: number): PuzzleResult {
  if (wrong === 0) return { stars: 3, detail: 'sin respuestas equivocadas' };
  return { stars: wrong <= 2 ? 2 : 1, detail: `con ${plural(wrong, 'respuesta equivocada', 'respuestas equivocadas')}` };
}

/** Lo que se recuerda de un día en este navegador: si la primera parte ya salió y cuántas respuestas fallaron. */
export interface DayState {
  /** La semilla con que se jugó: si cambia (otro almacenamiento), el día empieza de nuevo. */
  seed: string;
  part1: boolean;
  part2: boolean;
  wrong: number;
}

const dayKey = (id: string) => `poliglota.transmisiones.${id}`;

export function loadDay(id: string, seed: string): DayState {
  const fresh: DayState = { seed, part1: false, part2: false, wrong: 0 };
  try {
    const raw = JSON.parse(window.localStorage.getItem(dayKey(id)) ?? 'null') as Partial<DayState> | null;
    if (!raw || raw.seed !== seed) return fresh;
    const wrong = typeof raw.wrong === 'number' && Number.isInteger(raw.wrong) && raw.wrong >= 0 ? Math.min(raw.wrong, 999) : 0;
    return { seed, part1: raw.part1 === true, part2: raw.part1 === true && raw.part2 === true, wrong };
  } catch {
    return fresh;
  }
}

export function saveDay(id: string, state: DayState) {
  try {
    window.localStorage.setItem(dayKey(id), JSON.stringify(state));
  } catch {
    // Sin almacenamiento: el día se recuerda mientras la página esté abierta.
  }
}

/** El código con que empieza el editor del navegador. */
export function starterFor(lang: 'javascript' | 'typescript' | 'python'): string {
  if (lang === 'python') {
    return [
      '# Tu entrada está en INPUT, un texto (también llega por la entrada estándar: input() y sys.stdin).',
      '# Imprime la respuesta con print: la última línea que imprimas es la que se propone como respuesta.',
      'lines = INPUT.splitlines()',
      'print(len(lines))',
      '',
    ].join('\n');
  }
  const decl = lang === 'typescript' ? 'const lines: string[]' : 'const lines';
  return [
    '// Tu entrada está en INPUT, un texto. Imprime la respuesta con console.log:',
    '// la última línea que imprimas es la que se propone como respuesta.',
    `${decl} = INPUT.split('\\n');`,
    'console.log(lines.length);',
    '',
  ].join('\n');
}

/** «5 de diciembre»: cuándo llega un día que todavía no se abre. */
export function openingText(opensOn: string): string {
  const [, month, day] = opensOn.split('-').map(Number);
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${day} de ${months[month - 1]}`;
}

/** Hoy, como lo escribe `opensOn`. */
export const todayKey = (now: Date) => dayOf(now);
