// Los crucigramas: bien armados, de dificultad creciente y con una sola solución sobre la A–Z, que es la
// guardada. La unicidad la busca solver.ts por fuerza bruta con poda.

import { describe, expect, it } from 'vitest';
import regex from '.';
import { ALPHABET, compile, isSolved, patternChunks, size, type RegexPuzzle } from './logic';
import { REGEX_PUZZLES } from './puzzles';
import { lineCandidates, solutions } from './solver';

const clue = (pattern: string) => ({ pattern, explain: 'algo.' });
const allClues = (p: RegexPuzzle) => [...p.rows, ...p.cols].flat();
const patterns = (p: RegexPuzzle) => allClues(p).map((c) => c.pattern);

describe('el tipo regex', () => {
  it('trae su lista y su componente', () => {
    expect(regex.id).toBe('regex');
    expect(regex.name).toBe('Crucigrama de regex');
    expect(regex.puzzles).toBe(REGEX_PUZZLES);
    expect(regex.howTo).toMatch(/Revelar una casilla/);
    expect(typeof regex.Component).toBe('function');
  });
});

describe('la lista', () => {
  it('son 11, con ids únicos en kebab-case', () => {
    expect(REGEX_PUZZLES).toHaveLength(11);
    const ids = REGEX_PUZZLES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('4 fáciles, 4 medios y 3 difíciles, en ese orden', () => {
    expect(REGEX_PUZZLES.map((p) => p.difficulty)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
  });

  it('los fáciles son de 2×2 y 2×3; los medios, de 3×3; los difíciles, de 3×3 o 4×4', () => {
    const dims = (d: number) => REGEX_PUZZLES.filter((p) => p.difficulty === d).map((p) => `${size(p).rows}×${size(p).cols}`);
    expect(new Set(dims(1))).toEqual(new Set(['2×2', '2×3']));
    expect(new Set(dims(2))).toEqual(new Set(['3×3']));
    for (const d of dims(3)) expect(['3×3', '4×4']).toContain(d);
    expect(dims(3)).toContain('4×4');
  });
});

describe.each(REGEX_PUZZLES)('$id', (puzzle) => {
  const { rows, cols } = size(puzzle);

  it('cada línea tiene una o dos pistas, y cada pista su explicación', () => {
    for (const line of [...puzzle.rows, ...puzzle.cols]) {
      expect(line.length).toBeGreaterThanOrEqual(1);
      expect(line.length).toBeLessThanOrEqual(2);
    }
    for (const c of allClues(puzzle)) {
      expect(c.pattern.trim()).toBe(c.pattern);
      expect(c.explain).toMatch(/^\S.*\.$/);
    }
    expect(puzzle.title.trim()).not.toBe('');
    expect(puzzle.focus.trim()).not.toBe('');
  });

  it('las pistas son RegExp válidas y sin banderas', () => {
    for (const pattern of patterns(puzzle)) {
      expect(() => new RegExp(pattern)).not.toThrow();
      expect(compile(pattern).flags).toBe('');
    }
  });

  it('los tramos para cortar una pista, juntos, son la pista', () => {
    for (const pattern of patterns(puzzle)) expect(patternChunks(pattern).join('')).toBe(pattern);
  });

  it('la solución guardada tiene el tamaño del tablero, letras de la A a la Z, y cumple todas las pistas', () => {
    expect(puzzle.solution).toHaveLength(rows);
    for (const word of puzzle.solution) {
      expect(word).toHaveLength(cols);
      for (const ch of word) expect(ALPHABET).toContain(ch);
    }
    expect(isSolved(puzzle, puzzle.solution.map((w) => [...w]))).toBe(true);
  });

  it('tiene exactamente una solución, la guardada', () => {
    expect(solutions(puzzle, { limit: 2 })).toEqual([puzzle.solution]);
  });
});

describe('lo que practica cada dificultad', () => {
  const by = (d: number) => REGEX_PUZZLES.filter((p) => p.difficulty === d).flatMap(patterns);

  it('los fáciles: solo letras, clases, el punto y la barra', () => {
    for (const p of by(1)) expect(p).toMatch(/^[A-Z.|[\]]+$/);
  });

  it('los medios: cuantificadores, rangos y negaciones, sin grupos', () => {
    const medium = by(2);
    for (const p of medium) expect(p).not.toMatch(/[()\\]/);
    for (const needed of [/\+/, /\*/, /\?/, /\[\^?[A-Z]-[A-Z]\]/, /\[\^/]) expect(medium.some((p) => needed.test(p))).toBe(true);
  });

  it('los difíciles: grupos y retrorreferencias en cada uno', () => {
    for (const puzzle of REGEX_PUZZLES.filter((p) => p.difficulty === 3)) {
      expect(patterns(puzzle).some((p) => /\(.*\).*\\1/.test(p))).toBe(true);
    }
    expect(by(3)).toContain('(..)\\1');
  });
});

describe('el buscador', () => {
  it('arma las candidatas de una línea con todas sus pistas', () => {
    expect(lineCandidates(['[AB]C?'], 2)).toEqual(['AC', 'BC']);
    expect(lineCandidates(['[AB].', '.[CD]', '[^B]+'], 2)).toEqual(['AC', 'AD']);
  });

  it('encuentra más de una solución cuando las pistas no alcanzan', () => {
    const loose: RegexPuzzle = {
      id: 'suelto',
      title: 'Suelto',
      difficulty: 1,
      focus: 'probar',
      rows: [[clue('[AB]X')], [clue('Y[CD]')]],
      cols: [[clue('[AB]Y')], [clue('X[CD]')]],
      solution: ['AX', 'YC'],
    };
    expect(solutions(loose, { limit: 10 })).toEqual([
      ['AX', 'YC'],
      ['AX', 'YD'],
      ['BX', 'YC'],
      ['BX', 'YD'],
    ]);
    expect(solutions({ ...loose, cols: [[clue('AY')], [clue('XD')]] })).toEqual([['AX', 'YD']]);
  });

  it('busca sobre el alfabeto que se le da', () => {
    const p: RegexPuzzle = {
      id: 'alfabeto',
      title: 'Alfabeto',
      difficulty: 1,
      focus: 'probar',
      rows: [[clue('.')]],
      cols: [[clue('.')]],
      solution: ['A'],
    };
    expect(solutions(p, { limit: 100 })).toHaveLength(26);
    expect(solutions(p, { alphabet: 'AB', limit: 100 })).toEqual([['A'], ['B']]);
  });
});
