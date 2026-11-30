// Las reglas del Crucigrama de regex, sin pantalla: el calce de filas y columnas, el estado de cada pista, las
// estrellas y qué casilla se revela.

import { describe, expect, it } from 'vitest';
import {
  cellToReveal,
  clueState,
  clueStates,
  emptyGrid,
  isSolved,
  lineCells,
  lineState,
  matches,
  normalizeLetter,
  patternChunks,
  resultFor,
  starsFor,
  stateChanges,
  type Grid,
  type RegexPuzzle,
} from './logic';

const clue = (pattern: string) => ({ pattern, explain: 'algo.' });

/** GO / JS: filas `GO|NO` y `[JT]S`, columnas `G[JK]` y `.S`. */
const puzzle: RegexPuzzle = {
  id: 'prueba',
  title: 'Prueba',
  difficulty: 1,
  focus: 'probar',
  rows: [[clue('GO|NO')], [clue('[JT]S'), clue('.S')]],
  cols: [[clue('G[JK]')], [clue('.S')]],
  solution: ['GO', 'JS'],
};

const gridOf = (...rows: string[]): Grid => rows.map((r) => [...r].map((ch) => (ch === '_' ? '' : ch)));
const noneRevealed = () => [
  [false, false],
  [false, false],
];

describe('el calce', () => {
  it('pide la línea entera, también con alternativas', () => {
    expect(matches('GO|NO', 'GO')).toBe(true);
    expect(matches('GO|NO', 'NO')).toBe(true);
    // Sin el grupo, ^GO|NO$ aceptaría «GOX» y «XNO».
    expect(matches('GO|NO', 'GOX')).toBe(false);
    expect(matches('GO|NO', 'XNO')).toBe(false);
    expect(matches('[JT]S', 'JSS')).toBe(false);
  });

  it('distingue mayúsculas: sin banderas', () => {
    expect(matches('GO', 'go')).toBe(false);
  });

  it('las retrorreferencias repiten lo que atrapó el grupo', () => {
    expect(matches('(..)\\1', 'JAJA')).toBe(true);
    expect(matches('(..)\\1', 'JAAJ')).toBe(false);
  });

  it('lee las filas de izquierda a derecha y las columnas de arriba abajo', () => {
    const grid = gridOf('GO', 'JS');
    expect(lineCells(grid, 'row', 1)).toEqual(['J', 'S']);
    expect(lineCells(grid, 'col', 0)).toEqual(['G', 'J']);
    expect(lineCells(grid, 'col', 1).join('')).toBe('OS');
  });
});

describe('el estado de cada pista', () => {
  it('está incompleta mientras falte una letra; con todas, cumple o no cumple', () => {
    expect(clueState('GO|NO', ['G', ''])).toBe('incomplete');
    expect(clueState('GO|NO', ['G', 'O'])).toBe('ok');
    expect(clueState('GO|NO', ['G', 'X'])).toBe('bad');
  });

  it('cada pista de una línea tiene el suyo', () => {
    const states = clueStates(puzzle, gridOf('GO', 'TX'));
    expect(states.rows).toEqual([['ok'], ['bad', 'bad']]);
    expect(states.cols).toEqual([['bad'], ['bad']]);
    expect(clueStates(puzzle, gridOf('G_', 'TS')).rows).toEqual([['incomplete'], ['ok', 'ok']]);
    expect(clueStates(puzzle, gridOf('G_', 'TS')).cols).toEqual([['bad'], ['incomplete']]);
  });

  it('una línea falla si una pista falla, y está incompleta si a alguna le faltan letras', () => {
    expect(lineState(['ok', 'bad'])).toBe('bad');
    expect(lineState(['incomplete', 'bad'])).toBe('bad');
    expect(lineState(['ok', 'incomplete'])).toBe('incomplete');
    expect(lineState(['ok', 'ok'])).toBe('ok');
  });

  it('se anuncia lo que pasa a cumplirse o a fallar, no lo que vuelve a quedar incompleto', () => {
    const before = clueStates(puzzle, gridOf('G_', '__'));
    const after = clueStates(puzzle, gridOf('GO', '__'));
    expect(stateChanges(puzzle, before, after).map((ch) => [ch.kind, ch.line, ch.clue.pattern, ch.state])).toEqual([['row', 0, 'GO|NO', 'ok']]);
    expect(stateChanges(puzzle, after, before)).toEqual([]);
    const wrong = clueStates(puzzle, gridOf('GX', '__'));
    expect(stateChanges(puzzle, after, wrong).map((ch) => ch.state)).toEqual(['bad']);
  });

  it('está resuelto cuando todas las pistas se cumplen', () => {
    expect(isSolved(puzzle, gridOf('GO', 'JS'))).toBe(true);
    expect(isSolved(puzzle, gridOf('GO', 'TS'))).toBe(false);
    expect(isSolved(puzzle, gridOf('GO', 'J_'))).toBe(false);
    expect(isSolved(puzzle, emptyGrid(puzzle))).toBe(false);
  });
});

describe('las letras', () => {
  it('pasa a mayúsculas y quita las tildes; lo demás no entra', () => {
    expect(normalizeLetter('a')).toBe('A');
    expect(normalizeLetter('Z')).toBe('Z');
    expect(normalizeLetter('á')).toBe('A');
    expect(normalizeLetter('Ñ')).toBe('N');
    expect(normalizeLetter('1')).toBeNull();
    expect(normalizeLetter(' ')).toBeNull();
    expect(normalizeLetter('*')).toBeNull();
    expect(normalizeLetter('ab')).toBeNull();
  });
});

describe('las estrellas', () => {
  it('tres sin revelar, dos con una, una con más', () => {
    expect(starsFor(0)).toBe(3);
    expect(starsFor(1)).toBe(2);
    expect(starsFor(2)).toBe(1);
    expect(starsFor(9)).toBe(1);
  });

  it('el detalle dice cuántas casillas se revelaron', () => {
    expect(resultFor(0)).toEqual({ stars: 3, detail: 'sin revelar casillas' });
    expect(resultFor(1)).toEqual({ stars: 2, detail: '1 casilla revelada' });
    expect(resultFor(3)).toEqual({ stars: 1, detail: '3 casillas reveladas' });
  });
});

describe('revelar una casilla', () => {
  it('prefiere la última casilla con el foco, si todavía no tiene su letra', () => {
    expect(cellToReveal(puzzle, gridOf('__', '__'), noneRevealed(), [1, 1])).toEqual([1, 1]);
    expect(cellToReveal(puzzle, gridOf('__', '_X'), noneRevealed(), [1, 1])).toEqual([1, 1]);
  });

  it('si la preferida ya está bien, toma la primera que falte o esté mal, sin repetir reveladas', () => {
    expect(cellToReveal(puzzle, gridOf('GO', '_S'), noneRevealed(), [0, 0])).toEqual([1, 0]);
    expect(cellToReveal(puzzle, gridOf('GX', 'JS'), noneRevealed(), [0, 0])).toEqual([0, 1]);
    const revealed = [
      [true, false],
      [false, false],
    ];
    expect(cellToReveal(puzzle, gridOf('__', '__'), revealed)).toEqual([0, 1]);
  });

  it('no hay nada que revelar si todo está en su lugar', () => {
    expect(cellToReveal(puzzle, gridOf('GO', 'JS'), noneRevealed(), [0, 0])).toBeNull();
  });
});

describe('los tramos de una pista', () => {
  it('se cortan después de una clase, un grupo, una barra o un cuantificador', () => {
    expect(patternChunks('[AEIOU]+[^A-V]')).toEqual(['[AEIOU]+', '[^A-V]']);
    expect(patternChunks('(..)\\1')).toEqual(['(..)', '\\1']);
    expect(patternChunks('[S-W](G|O)+A')).toEqual(['[S-W]', '(G|O)+', 'A']);
    expect(patternChunks('GO|NO')).toEqual(['GO|', 'NO']);
  });

  it('y antes de una clase o un grupo que sigue a letras sueltas', () => {
    expect(patternChunks('[D-F]I[^AEIOU]')).toEqual(['[D-F]', 'I', '[^AEIOU]']);
    expect(patternChunks('.(A).\\1')).toEqual(['.', '(A)', '.\\1']);
  });

  it('nunca dentro de una clase ni de un grupo', () => {
    expect(patternChunks('[A+B]')).toEqual(['[A+B]']);
    expect(patternChunks('(A|B)')).toEqual(['(A|B)']);
    expect(patternChunks('A\\)B')).toEqual(['A\\)B']);
  });
});
