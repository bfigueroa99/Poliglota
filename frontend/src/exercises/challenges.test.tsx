// @vitest-environment jsdom
// Los retos que se resuelven solos (Vim y mecanografía), jugados dentro del reproductor con teclas de verdad.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Exercise, TypingExercise, VimExercise } from '../core/types';
import { Player, type PlaySpec } from '../screens/Player';
import { axeViolations, renderWithGame, seedProgress } from '../test/utils';

const borrarPalabra: VimExercise = {
  kind: 'vim',
  prompt: 'Borra la primera palabra',
  explain: '`dw` borra hasta el comienzo de la palabra siguiente.',
  start: 'hola mundo',
  target: 'mundo',
  par: 2,
  solution: 'dw',
  allowed: ['d', 'w'],
};

const filaBase: TypingExercise = {
  kind: 'typing',
  prompt: 'Tipea la fila base',
  explain: 'Los índices descansan en la f y la j.',
  text: 'asdf ñ',
  targetWpm: 1,
};

function spec(exercise: Exercise, patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Reto',
    color: '#3366cc',
    items: [{ exercise, key: 'vim/reto/0', trackId: 'vim', levelId: 'reto', syntax: 'plain' }],
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    level: { trackId: 'vim', levelId: 'reto', boss: false },
    ...patch,
  };
}

function play(exercise: Exercise, patch: Partial<PlaySpec> = {}) {
  seedProgress();
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec(exercise, patch)} />);
  return user;
}

describe('un reto de Vim', () => {
  it('se resuelve solo al llegar a la meta, y cuenta las teclas contra el par', async () => {
    const user = play(borrarPalabra);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    expect(editor).toHaveFocus();
    expect(editor).toHaveAccessibleDescription(/Meta: que el texto quede así: línea 1: mundo/);
    expect(await axeViolations()).toEqual([]);

    await user.keyboard('dw');
    expect(screen.getByText('¡En el par! 2 teclas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();
  });

  it('las teclas fuera de las permitidas no hacen nada', async () => {
    const user = play(borrarPalabra);
    await user.keyboard('x');
    expect(screen.getByRole('textbox', { name: /Editor Vim/ })).toHaveAccessibleDescription(/línea 1: hola mundo/);
    // La nota del reto, y el editor que lo repite al rechazar la tecla.
    expect(screen.getAllByText('En este reto solo valen: d w')).toHaveLength(2);
  });

  it('ver la solución cuesta una vida en un nivel', async () => {
    const user = play(borrarPalabra);
    await user.click(screen.getByRole('button', { name: 'Ver solución (−1 vida)' }));
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    expect(screen.getByText('Una solución:')).toBeInTheDocument();
  });

  it('en el repaso, sin vidas, ver la solución no promete costar una', async () => {
    play(borrarPalabra, { mode: 'review', title: 'Repaso', hearts: null, level: undefined });
    expect(screen.getByRole('button', { name: 'Ver solución' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /vida/ })).not.toBeInTheDocument();
  });
});

describe('un ejercicio de mecanografía', () => {
  it('un error no avanza, dice qué tecla toca, y al terminar da la precisión', async () => {
    const user = play(filaBase);
    const input = screen.getByRole('textbox', { name: 'Escribe el texto' });
    expect(input).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.keyboard('asdx');
    expect(screen.getByText('Error: toca «f»')).toBeInTheDocument();
    expect(screen.getByText('error')).toBeInTheDocument();

    await user.keyboard('f ñ');
    // 6 caracteres bien y 1 error: 86 % de precisión, bajo la meta del 95 %. (La velocidad depende del reloj:
    // tipeado en un instante, la app no la calcula y también falta.)
    expect(screen.getByText(/86 % de precisión: a la meta le faltó/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();
  });
});
