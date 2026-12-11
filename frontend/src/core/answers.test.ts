import { describe, expect, it } from 'vitest';
import { checkInput, normalizeAnswer } from './answers';

describe('respuestas escritas', () => {
  it('acepta la misma respuesta en Unicode compuesto o descompuesto', () => {
    const ex = { kind: 'input', prompt: 'Escribe café', explain: 'Café.', answers: ['café'] } as const;
    expect(checkInput({ ...ex, answers: [...ex.answers] }, 'cafe\u0301')).toBe(true);
    expect(normalizeAnswer('a\u0301 b')).toBe('á b');
  });

  it('no borra acentos ni ignora mayúsculas cuando son parte de la respuesta', () => {
    expect(normalizeAnswer('A\u0301  =  1;', true)).toBe('Á=1;');
    expect(normalizeAnswer('Á', true)).not.toBe(normalizeAnswer('á', true));
    expect(normalizeAnswer('café')).not.toBe(normalizeAnswer('cafe'));
  });
});
