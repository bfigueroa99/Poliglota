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

  it('acepta el punto final que pone el teclado del teléfono en una respuesta de palabras', () => {
    // El doble espacio de iOS y de Gboard escribe «. »: «negarte» llega como «negarte.».
    const ex = { kind: 'input', prompt: 'Responde con un verbo.', explain: 'Negarte.', answers: ['negarte', 'negarte a participar'] } as const;
    const input = { ...ex, answers: [...ex.answers] };
    expect(checkInput(input, 'negarte.')).toBe(true);
    expect(checkInput(input, 'Negarte a participar. ')).toBe(true);
    expect(checkInput({ ...input, answers: ['3'] }, '3.')).toBe(true);
    // Uno solo, y sin dejar pasar una respuesta que no está.
    expect(checkInput(input, 'negarte..')).toBe(false);
    expect(checkInput(input, '.')).toBe(false);
    expect(checkInput(input, 'callar.')).toBe(false);
  });

  it('no ignora el punto final en el código, en una orden ni cuando alguna respuesta lleva punto', () => {
    // En un hueco de código, `5.` es otro valor que `5` (un float en Rust).
    const code = { kind: 'input', prompt: 'Completa', explain: 'Cinco.', code: 'let x = ___;', answers: ['5'] } as const;
    expect(checkInput({ ...code, answers: [...code.answers] }, '5.')).toBe(false);
    // Con un punto en alguna respuesta, el punto es parte de lo que se pregunta: van todas las variantes escritas.
    const dots = { kind: 'input', prompt: 'Nombre', explain: 'FQDN.', answers: ['db', 'db.svc'] } as const;
    expect(checkInput({ ...dots, answers: [...dots.answers] }, 'db.')).toBe(false);
    // Una orden con símbolos, o una de Vim (`caseSensitive`), no se escribe con punto final.
    const ls = { kind: 'input', prompt: '¿Qué comando?', explain: 'ls.', answers: ['ls -a'] } as const;
    expect(checkInput({ ...ls, answers: [...ls.answers] }, 'ls -a.')).toBe(false);
    const vim = { kind: 'input', prompt: '¿Qué tecla?', explain: 'dd.', answers: ['dd'], caseSensitive: true } as const;
    expect(checkInput({ ...vim, answers: [...vim.answers] }, 'dd.')).toBe(false);
  });
});
