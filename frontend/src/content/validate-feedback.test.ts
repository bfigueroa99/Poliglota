import { expect, it } from 'vitest';
import type { Track } from '../core/types';
import { validateTrack } from './validate';

it('rechaza una clave de feedback no canónica que la pantalla no puede leer', () => {
  const track: Track = {
    id: 'prueba',
    name: 'Prueba',
    glyph: 'P',
    color: '#123456',
    tagline: 'Validación',
    syntax: 'plain',
    worlds: [{
      id: 'uno',
      title: 'Uno',
      description: '',
      levels: [{
        id: 'nivel',
        title: 'Nivel',
        lesson: 'La lección explica por qué esta es la solución del ejercicio.',
        exercises: [
          { kind: 'choice', prompt: 'A', explain: 'A.', options: ['Sí', 'No'], answer: 0, feedback: { '01': 'No se recupera con el índice 1.' } },
          { kind: 'input', prompt: 'B', explain: 'B.', answers: ['b'] },
          { kind: 'input', prompt: 'C', explain: 'C.', answers: ['c'] },
        ],
      }],
    }],
  };
  expect(validateTrack(track).some((e) => e.includes('feedback: «01» no es un índice válido'))).toBe(true);
});
