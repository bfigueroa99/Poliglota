import { describe, expect, it } from 'vitest';
import { misterioResult, partOfName, sameName } from './rules';

describe('sameName', () => {
  it('no mira mayúsculas, tildes ni espacios de más', () => {
    expect(sameName('elena torres', 'Elena Torres')).toBe(true);
    expect(sameName('  Inés   ROJAS ', 'Inés Rojas')).toBe(true);
    expect(sameName('Ines Rojas', 'Inés Rojas')).toBe(true);
  });

  it('pide el nombre completo: el nombre solo, o el de otra persona, no es la respuesta', () => {
    expect(sameName('Elena', 'Elena Torres')).toBe(false);
    expect(sameName('Elena Torre', 'Elena Torres')).toBe(false);
    expect(sameName('Bruno Salas', 'Elena Torres')).toBe(false);
  });
});

describe('partOfName', () => {
  it('reconoce el nombre o el apellido solos, para pedir el completo sin contarlo', () => {
    expect(partOfName('Elena', 'Elena Torres')).toBe(true);
    expect(partOfName(' torres ', 'Elena Torres')).toBe(true);
    expect(partOfName('Ines', 'Inés Rojas')).toBe(true);
  });

  it('no lo es el nombre completo, otro nombre ni un pedazo de palabra', () => {
    expect(partOfName('Elena Torres', 'Elena Torres')).toBe(false);
    expect(partOfName('Bruno', 'Elena Torres')).toBe(false);
    expect(partOfName('Elena Salas', 'Elena Torres')).toBe(false);
    expect(partOfName('Ele', 'Elena Torres')).toBe(false);
    expect(partOfName('', 'Elena Torres')).toBe(false);
  });
});

describe('misterioResult', () => {
  it('3 estrellas a la primera; cada acusación equivocada quita una, nunca menos de una', () => {
    expect(misterioResult(0)).toEqual({ stars: 3, detail: 'acusaste a la primera' });
    expect(misterioResult(1)).toEqual({ stars: 2, detail: '1 acusación equivocada' });
    expect(misterioResult(2)).toEqual({ stars: 1, detail: '2 acusaciones equivocadas' });
    expect(misterioResult(7)).toEqual({ stars: 1, detail: '7 acusaciones equivocadas' });
  });
});
