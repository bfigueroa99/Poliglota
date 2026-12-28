// El enlace de «Reportar un error» (issue #170): la dirección del issue nuevo y la respuesta elegida en palabras.

import { describe, expect, it } from 'vitest';
import type { BugExercise, FixExercise, InputExercise, MatchExercise, OrderExercise, TrapExercise, TypingExercise, VimExercise } from '../core/types';
import { chosenAnswerText, exerciseCode, reportUrl } from './ReportLink';

const bodyOf = (url: string) => new URL(url).searchParams.get('body')!;

describe('reportUrl', () => {
  it('corta un texto largo sin partir un emoji: un surrogate suelto hacía fallar encodeURIComponent', () => {
    const answer = `${'a'.repeat(399)}😀 y más`;
    const url = reportUrl({ trackId: 't', levelId: 'l', exercise: { key: 't/l/x', prompt: 'p', answer } });
    expect(bodyOf(url)).toContain(`${'a'.repeat(399)}😀…`);
  });

  it('trae el código que ve el jugador, en su bloque', () => {
    const url = reportUrl({ trackId: 't', levelId: 'l', exercise: { key: 't/l/x', prompt: 'p', code: 'print(1)' } });
    expect(bodyOf(url)).toContain('**Código:**\n```\nprint(1)\n```');
  });
});

describe('chosenAnswerText', () => {
  const base = { prompt: 'p', explain: 'e' };
  it('nombra la opción de la trampa, la línea del error, el orden y lo escrito', () => {
    const trap = { ...base, kind: 'trap', code: 'x = ___', options: ['1', '2'], answer: 0, outputs: ['a', 'b'] } as unknown as TrapExercise;
    expect(chosenAnswerText(trap, { kind: 'choice', index: 1 })).toBe('2');
    const bug: BugExercise = { ...base, kind: 'bug', code: ['a = 1', '  b = a +'], answer: 1 };
    expect(chosenAnswerText(bug, { kind: 'bug', line: 1 })).toBe('Línea 2: b = a +');
    const fix: FixExercise = { ...base, kind: 'fix', code: ['a = 1', '  b = a +'], answer: 1, answers: ['b = a'] };
    expect(chosenAnswerText(fix, { kind: 'fix', line: 1, text: 'b = a ' })).toBe('Línea 2: b = a');
    expect(chosenAnswerText(fix, { kind: 'fix', line: null, text: '' })).toBeUndefined();
    expect(exerciseCode(fix)).toBe('a = 1\n  b = a +');
    const match: MatchExercise = { ...base, kind: 'match', pairs: [['a', '1'], ['b', '2'], ['c', '3']] };
    // Las uniones que hizo, en el orden de la izquierda; las que faltan no se inventan.
    expect(chosenAnswerText(match, { kind: 'match', links: [1, null, 0] })).toBe('a → 2\nc → 1');
    expect(chosenAnswerText(match, { kind: 'match', links: [null, null, null] })).toBeUndefined();
    expect(exerciseCode(match)).toBeUndefined();
    const order: OrderExercise = { ...base, kind: 'order', lines: ['uno', 'dos'] };
    expect(chosenAnswerText(order, { kind: 'order', picked: [1, 0] })).toBe('dos\nuno');
    const input = { ...base, kind: 'input', answers: [':w'] } as InputExercise;
    expect(chosenAnswerText(input, { kind: 'input', text: ':q' })).toBe(':q');
    expect(chosenAnswerText(input, { kind: 'input', text: '  ' })).toBeUndefined();
  });

  it('en Vim y en mecanografía no hay respuesta que elegir: lo dice, en vez de «ninguna todavía»', () => {
    const vim = { ...base, kind: 'vim' } as unknown as VimExercise;
    const typing = { ...base, kind: 'typing' } as unknown as TypingExercise;
    expect(chosenAnswerText(vim, null)).toBe('(no aplica: reto de teclado)');
    expect(chosenAnswerText(typing, null)).toBe('(no aplica: reto de teclado)');
  });

  it('el código del ejercicio: el de la pregunta, el de la trampa o las líneas del error', () => {
    const bug: BugExercise = { ...base, kind: 'bug', code: ['a', 'b'], answer: 1 };
    expect(exerciseCode(bug)).toBe('a\nb');
    const order: OrderExercise = { ...base, kind: 'order', lines: ['uno'] };
    expect(exerciseCode(order)).toBeUndefined();
  });
});
