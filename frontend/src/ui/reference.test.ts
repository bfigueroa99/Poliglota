// La hoja de referencia de un mundo (#443): de cada lección, solo su código y sus consejos, en el orden en que vienen.

import { describe, expect, it } from 'vitest';
import { hrefFor, parseRoute } from '../state';
import { referenceSheet } from './reference';

describe('la hoja de referencia de un mundo', () => {
  it('un nivel con dos bloques y un consejo da esos tres, en orden; uno sin código ni consejo da solo su título', () => {
    const sheet = referenceSheet([
      {
        id: 'listas',
        title: 'Listas',
        lesson: 'Una lista guarda varios valores.\n\n```python\nxs = [1, 2]\n```\n\n- un punto\n\n> Cuenta desde **0**.\n\nDespués:\n\n```\nxs.append(3)\n```',
      },
      { id: 'postura', title: 'Postura', lesson: 'Siéntate derecho.\n\n- los pies en el suelo' },
    ]);
    expect(sheet).toEqual([
      {
        id: 'listas',
        title: 'Listas',
        items: [
          { kind: 'code', lang: 'python', code: 'xs = [1, 2]' },
          { kind: 'tip', text: 'Cuenta desde **0**.' },
          { kind: 'code', lang: '', code: 'xs.append(3)' },
        ],
      },
      { id: 'postura', title: 'Postura', items: [] },
    ]);
  });

  it('su dirección se puede compartir: `#referencia-python--2`', () => {
    expect(hrefFor({ name: 'reference', trackId: 'python', worldIndex: 2 })).toBe('#referencia-python--2');
    expect(parseRoute('#referencia-python--2')).toEqual({ name: 'reference', trackId: 'python', worldIndex: 2 });
    expect(parseRoute('#referencia-teoria-de-la-computacion--3')).toEqual({ name: 'reference', trackId: 'teoria-de-la-computacion', worldIndex: 3 });
    for (const hash of ['#referencia-', '#referencia-vim', '#referencia-vim--', '#referencia-vim--x', '#referencia--1']) expect(parseRoute(hash)).toEqual({ name: 'home' });
  });
});
