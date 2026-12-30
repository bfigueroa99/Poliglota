// Los puzzles de Autómatas: cada referencia acepta exactamente el lenguaje de su enunciado (escrito aquí como
// función y probado en todas las cadenas hasta largo 10), es mínima, y los ejemplos del enunciado dicen la verdad.

import { describe, expect, it } from 'vitest';
import { automatas } from '.';
import { accepts, difference, minimalStates, usefulStates } from './dfa';
import { AUTOMATAS } from './puzzles';

/** El lenguaje de cada puzzle, como función: lo que dice el enunciado, sin pasar por un autómata. */
const LANGUAGE: Record<string, (w: string) => boolean> = {
  'termina-en-b': (w) => w.endsWith('b'),
  'empieza-con-a': (w) => w.startsWith('a'),
  'a-par': (w) => [...w].filter((c) => c === 'a').length % 2 === 0,
  'contiene-ab': (w) => w.includes('ab'),
  'sin-aa': (w) => !w.includes('aa'),
  'a-y-b-pares': (w) => [...w].filter((c) => c === 'a').length % 2 === 0 && [...w].filter((c) => c === 'b').length % 2 === 0,
  'penultimo-es-1': (w) => w.length >= 2 && w[w.length - 2] === '1',
  'multiplo-de-3': (w) => (w === '' ? 0 : parseInt(w, 2)) % 3 === 0,
  'largo-par': (w) => w.length % 2 === 0,
  'termina-en-abb': (w) => w.endsWith('abb'),
  'contiene-101': (w) => w.includes('101'),
  'multiplo-de-5': (w) => (w === '' ? 0 : parseInt(w, 2)) % 5 === 0,
};

/** Lo que afirma cada enunciado con ejemplos: las que sí y las que no. */
const CLAIMS: Record<string, { yes: string[]; no: string[] }> = {
  'termina-en-b': { yes: ['b', 'ab', 'aab'], no: ['ba', ''] },
  'empieza-con-a': { yes: ['a', 'ab', 'abba'], no: ['ba', ''] },
  'a-par': { yes: ['', 'bb', 'aba'], no: ['a', 'ab'] },
  'contiene-ab': { yes: ['ab', 'bab', 'aaba'], no: ['ba', 'bbaa', ''] },
  'sin-aa': { yes: ['aba', 'bab', ''], no: ['aa', 'baab'] },
  'a-y-b-pares': { yes: ['abab', 'bb', ''], no: ['ab', 'aab'] },
  'penultimo-es-1': { yes: ['10', '11', '0110'], no: ['01', '1', ''] },
  'multiplo-de-3': { yes: ['11', '110', '1001', ''], no: ['101'] },
  'largo-par': { yes: ['', 'ab', 'bbba'], no: ['b', 'aba'] },
  'termina-en-abb': { yes: ['abb', 'aabb', 'babb'], no: ['abba', 'abbb', 'bb'] },
  'contiene-101': { yes: ['101', '1101', '01010'], no: ['1001', '110', ''] },
  'multiplo-de-5': { yes: ['', '101', '1010', '1111'], no: ['110', '1000'] },
};

function words(alphabet: readonly string[], n: number): string[] {
  const out = [''];
  for (let len = 1, layer = ['']; len <= n; len++) {
    layer = layer.flatMap((w) => alphabet.map((c) => w + c));
    out.push(...layer);
  }
  return out;
}

describe('el tipo automatas', () => {
  it('trae su lista y su componente', () => {
    expect(automatas.id).toBe('automatas');
    expect(automatas.name).toBe('Autómatas');
    expect(automatas.puzzles).toBe(AUTOMATAS);
    expect(typeof automatas.Component).toBe('function');
  });
});

describe('la lista', () => {
  it('son 12, de fácil a difícil, con ids únicos en kebab-case', () => {
    expect(AUTOMATAS.map((p) => p.difficulty)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3]);
    const ids = AUTOMATAS.map((p) => p.id);
    expect(new Set(ids).size).toBe(12);
    expect(Object.keys(LANGUAGE).sort()).toEqual([...ids].sort());
  });

  it('los pares, que salen del autómata mínimo', () => {
    expect(Object.fromEntries(AUTOMATAS.map((p) => [p.id, minimalStates(p.solution)]))).toEqual({
      'termina-en-b': 2,
      'empieza-con-a': 2,
      'a-par': 2,
      'contiene-ab': 3,
      'sin-aa': 2,
      'a-y-b-pares': 4,
      'penultimo-es-1': 4,
      'multiplo-de-3': 3,
      'largo-par': 2,
      'termina-en-abb': 4,
      'contiene-101': 4,
      'multiplo-de-5': 5,
    });
  });
});

describe.each(AUTOMATAS)('$id', (p) => {
  it('la referencia acepta exactamente su lenguaje, en todas las cadenas hasta largo 10', () => {
    for (const w of words(p.alphabet, 10)) expect(accepts(p.solution, w), `«${w}»`).toBe(LANGUAGE[p.id](w));
  });

  it('la referencia es mínima: usa el par, sin estados de más', () => {
    expect(usefulStates(p.solution)).toBe(minimalStates(p.solution));
    expect(p.solution.accepting).toHaveLength(minimalStates(p.solution));
  });

  it('la referencia es equivalente a sí misma (la prueba que la acepta) y sus ejemplos del enunciado son verdad', () => {
    expect(difference(p.solution, p.solution)).toBeNull();
    for (const w of CLAIMS[p.id].yes) expect(accepts(p.solution, w), `«${w}» sí`).toBe(true);
    for (const w of CLAIMS[p.id].no) expect(accepts(p.solution, w), `«${w}» no`).toBe(false);
    for (const w of [...CLAIMS[p.id].yes, ...CLAIMS[p.id].no].filter(Boolean)) expect(p.statement).toContain(`\`${w}\``);
  });

  it('«Probar» trae aceptadas y rechazadas, del alfabeto del puzzle', () => {
    const results = p.examples.map((w) => accepts(p.solution, w));
    expect(results).toContain(true);
    expect(results).toContain(false);
    for (const w of p.examples) for (const c of w) expect(p.alphabet).toContain(c);
  });
});
