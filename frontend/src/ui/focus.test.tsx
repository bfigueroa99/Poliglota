// @vitest-environment jsdom
// El foco al cambiar de pantalla (ui/focus.ts): App lo manda al título en el cuadro siguiente, salvo que la pantalla
// ya lo haya puesto en el ejercicio. Ese cuadro puede llegar justo después del commit que muestra la pantalla y
// antes de los efectos pasivos de React (useEffect): un ejercicio que se enfoca en un useEffect todavía no tiene el
// foco ahí, y el foco pasa por el título antes de volver al ejercicio (un lector de pantalla anuncia los dos).

import { screen } from '@testing-library/react';
import { useLayoutEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Exercise } from '../core/types';
import { Player } from '../screens/Player';
import { renderWithGame, seedProgress } from '../test/utils';
import { focusScreenTitle } from './focus';

/**
 * El cuadro de App, en el peor momento: el efecto de diseño (useLayoutEffect) de un padre corre después del commit y
 * de los efectos de diseño de sus hijos, y antes de cualquier efecto pasivo.
 */
function FrameRightAfterCommit({ children }: { children: ReactNode }) {
  useLayoutEffect(focusScreenTitle, []);
  return children;
}

const EXERCISES: [string, Exercise, () => HTMLElement][] = [
  [
    'el editor Vim',
    { kind: 'vim', prompt: 'Borra la primera palabra', explain: '`dw` borra una palabra.', start: 'hola mundo', target: 'mundo', par: 2, solution: 'dw' },
    () => screen.getByRole('textbox', { name: /Editor Vim/ }),
  ],
  [
    'la mecanografía',
    { kind: 'typing', prompt: 'Escribe la fila base', explain: 'Los índices van en la f y la j.', text: 'asdf ñ', targetWpm: 1 },
    () => screen.getByRole('textbox', { name: 'Escribe el texto' }),
  ],
  [
    'la respuesta escrita',
    { kind: 'input', prompt: '¿Qué comando guarda?', explain: '`:w` guarda.', answers: [':w'] },
    () => screen.getByRole('textbox', { name: 'Tu respuesta' }),
  ],
  [
    'la consigna de una pregunta',
    { kind: 'choice', prompt: '¿Qué tecla baja una línea?', explain: '`j` baja.', options: ['j', 'k'], answer: 0 },
    () => screen.getByRole('heading', { level: 2, name: '¿Qué tecla baja una línea?' }),
  ],
];

const focused: Element[] = [];
const onFocusIn = (e: FocusEvent) => focused.push(e.target as Element);

afterEach(() => {
  document.removeEventListener('focusin', onFocusIn);
  focused.length = 0;
});

describe('al abrir una sesión, el foco va al ejercicio sin pasar por el título', () => {
  it.each(EXERCISES)('%s ya tiene el foco cuando llega el cuadro que enfoca el título', (_, exercise, target) => {
    seedProgress();
    document.addEventListener('focusin', onFocusIn);
    renderWithGame(
      <FrameRightAfterCommit>
        <Player
          spec={{
            mode: 'review',
            title: 'Repaso del día',
            color: 'var(--accent)',
            items: [{ exercise, key: 'vim/nivel/0', trackId: 'vim', levelId: 'nivel', syntax: 'plain' }],
            hearts: null,
            backHref: '#practica',
            backLabel: 'Volver a Práctica',
          }}
        />
      </FrameRightAfterCommit>,
    );
    expect(target()).toHaveFocus();
    expect(focused).not.toContain(screen.getByRole('heading', { level: 1, name: 'Repaso del día' }));
  });
});
