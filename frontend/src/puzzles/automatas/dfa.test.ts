// La lógica de los autómatas finitos deterministas: correr una cadena, comparar dos autómatas con la cadena más corta
// que los separa, contar los estados útiles del mínimo y las estrellas.

import { describe, expect, it } from 'vitest';
import { accepts, automatasResult, difference, emptyDfa, minimalStates, run, showWord, usefulStates, type Dfa } from './dfa';

/** Termina en `b`, sobre {a, b}: dos estados, completo. */
const endsInB: Dfa = { alphabet: ['a', 'b'], start: 0, accepting: [false, true], delta: [[0, 1], [0, 1]] };

/** Empieza con `a`, sin estado trampa: lo que falta rechaza. */
const startsWithA: Dfa = { alphabet: ['a', 'b'], start: 0, accepting: [false, true], delta: [[1, null], [1, 1]] };

/** Lo mismo, con el estado trampa escrito y un estado de más que repite al de aceptación. */
const startsWithAVerbose: Dfa = {
  alphabet: ['a', 'b'],
  start: 0,
  accepting: [false, true, false, true],
  delta: [
    [1, 2],
    [3, 3],
    [2, 2],
    [1, 1],
  ],
};

/** Todas las cadenas de {a, b} hasta largo n, de la más corta a la más larga. */
function words(alphabet: readonly string[], n: number): string[] {
  const out = [''];
  for (let len = 1, layer = ['']; len <= n; len++) {
    layer = layer.flatMap((w) => alphabet.map((c) => w + c));
    out.push(...layer);
  }
  return out;
}

describe('correr una cadena', () => {
  it('sigue las transiciones y acepta si termina en un estado de aceptación', () => {
    expect(accepts(endsInB, 'ab')).toBe(true);
    expect(accepts(endsInB, 'ba')).toBe(false);
    expect(accepts(endsInB, '')).toBe(false);
    expect(run(endsInB, 'ab')).toEqual({ path: [0, 0, 1], accepted: true, stuck: false });
  });

  it('una transición que falta rechaza la cadena y dice dónde se detuvo', () => {
    expect(run(startsWithA, 'ba')).toEqual({ path: [0], accepted: false, stuck: true });
    expect(accepts(startsWithA, 'abba')).toBe(true);
  });

  it('un símbolo fuera del alfabeto también rechaza', () => {
    expect(run(endsInB, 'abc')).toEqual({ path: [0, 0, 1], accepted: false, stuck: true });
  });

  it('el autómata vacío tiene un estado inicial que no acepta y sin transiciones', () => {
    const d = emptyDfa(['0', '1']);
    expect(d).toEqual({ alphabet: ['0', '1'], start: 0, accepting: [false], delta: [[null, null]] });
    expect(accepts(d, '')).toBe(false);
  });
});

describe('comparar dos autómatas', () => {
  it('equivalentes, aunque uno tenga estados de más o le falten transiciones: no hay cadena que los separe', () => {
    expect(difference(startsWithA, startsWithAVerbose)).toBeNull();
    expect(difference(endsInB, endsInB)).toBeNull();
  });

  it('distintos: la cadena más corta en que difieren, y quién la acepta', () => {
    // «Empieza con a» y «termina en b» se separan ya en «a» (la acepta solo el primero).
    expect(difference(startsWithA, endsInB)).toEqual({ word: 'a', acceptedBy: 'first' });
    expect(difference(endsInB, startsWithA)).toEqual({ word: 'a', acceptedBy: 'second' });
  });

  it('la cadena vacía también separa', () => {
    const all: Dfa = { alphabet: ['a', 'b'], start: 0, accepting: [true], delta: [[0, 0]] };
    expect(difference(all, endsInB)).toEqual({ word: '', acceptedBy: 'first' });
  });

  it('la cadena que devuelve es de verdad la más corta: ninguna más corta los separa, y esa sí', () => {
    // Un número par de a contra un número de a múltiplo de 4: se separan recién en «aa».
    const evenA: Dfa = { alphabet: ['a', 'b'], start: 0, accepting: [true, false], delta: [[1, 0], [0, 1]] };
    const fourA: Dfa = { alphabet: ['a', 'b'], start: 0, accepting: [true, false, false, false], delta: [[1, 0], [2, 1], [3, 2], [0, 3]] };
    const d = difference(evenA, fourA);
    expect(d).toEqual({ word: 'aa', acceptedBy: 'first' });
    for (const w of words(['a', 'b'], 1)) expect(accepts(evenA, w), w).toBe(accepts(fourA, w));
  });

  it('coincide con probar todas las cadenas hasta largo 8', () => {
    const pairs: [Dfa, Dfa][] = [
      [startsWithA, endsInB],
      [startsWithA, startsWithAVerbose],
    ];
    for (const [x, y] of pairs) {
      const first = words(x.alphabet, 8).find((w) => accepts(x, w) !== accepts(y, w));
      expect(difference(x, y)?.word ?? null).toBe(first ?? null);
    }
  });
});

describe('estados útiles', () => {
  it('cuenta los alcanzables desde el inicial que todavía pueden llegar a aceptar', () => {
    expect(usefulStates(startsWithA)).toBe(2);
    // El trampa (2) no cuenta; el 3 sí: es alcanzable y acepta.
    expect(usefulStates(startsWithAVerbose)).toBe(3);
    const unreachable: Dfa = { alphabet: ['a'], start: 0, accepting: [true, true], delta: [[0], [1]] };
    expect(usefulStates(unreachable)).toBe(1);
  });

  it('el mínimo junta los equivalentes y no cuenta el estado trampa', () => {
    expect(minimalStates(startsWithAVerbose)).toBe(2);
    expect(minimalStates(startsWithA)).toBe(2);
    expect(minimalStates(endsInB)).toBe(2);
    expect(minimalStates(emptyDfa(['a', 'b']))).toBe(0);
  });
});

describe('las estrellas', () => {
  it('tres si usa el mínimo y acierta al primer envío; una menos por cada cosa que falta', () => {
    expect(automatasResult(2, 2, 0)).toEqual({ stars: 3, detail: '2 estados (par 2), al primer envío' });
    expect(automatasResult(3, 2, 0)).toEqual({ stars: 2, detail: '3 estados (par 2), al primer envío' });
    expect(automatasResult(2, 2, 1)).toEqual({ stars: 2, detail: '2 estados (par 2), 1 envío fallido' });
    expect(automatasResult(4, 2, 3)).toEqual({ stars: 1, detail: '4 estados (par 2), 3 envíos fallidos' });
    expect(automatasResult(1, 1, 0).detail).toBe('1 estado (par 1), al primer envío');
  });
});

describe('cómo se muestra una cadena', () => {
  it('entre comillas, y la vacía con su nombre', () => {
    expect(showWord('ab')).toBe('«ab»');
    expect(showWord('')).toBe('ε (la cadena vacía)');
  });
});
