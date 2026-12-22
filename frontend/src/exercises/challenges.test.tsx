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

// Sin teclas prohibidas: se puede pasar del par.
const borrarDos: VimExercise = {
  kind: 'vim',
  prompt: 'Borra «dos»',
  explain: '`w` salta a la palabra siguiente y `dw` la borra.',
  start: 'uno dos tres',
  target: 'uno tres',
  par: 3,
  solution: 'wdw',
};

const espacio: VimExercise = {
  kind: 'vim',
  prompt: 'Separa las letras',
  explain: '`a` escribe después del cursor.',
  start: 'ab',
  target: 'a b',
  par: 4,
  solution: 'a <Esc>',
};

const filaBase: TypingExercise = {
  kind: 'typing',
  prompt: 'Escribe la fila base',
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

  it('resuelto sobre el par, muestra tus teclas junto a la solución y dónde se separan', async () => {
    const user = play(borrarDos);
    await user.keyboard('lllldw');
    expect(screen.getByText('Resuelto en 6 teclas; el par es 3: ¿ves un camino más corto?')).toBeInTheDocument();
    const compare = screen.getByRole('group', { name: 'Tus teclas junto a una solución' });
    expect(compare).toHaveTextContent('Tus teclas (6)lllldw');
    expect(compare).toHaveTextContent('Una solución (3)wdw');
    expect(compare).toHaveTextContent('Se separan en la tecla 1: donde tú usaste «l l l l» (4 teclas), la solución usa «w» (1 tecla).');
    // Lo que difiere va marcado en las dos filas; lo común, no.
    const marked = compare.querySelectorAll('.key-split');
    expect([...marked].map((m) => m.textContent)).toEqual(['llll', 'w']);
    expect(screen.queryByText('Una solución:')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('la frase nombra las teclas como se dibujan: un espacio y un Esc se leen, no quedan en notación de Vim', async () => {
    const user = play(espacio);
    await user.keyboard('a  {Escape}x');
    const compare = screen.getByRole('group', { name: 'Tus teclas junto a una solución' });
    expect(compare).toHaveTextContent('Se separan en la tecla 3: donde tú usaste «Espacio Esc x» (3 teclas), la solución usa «Esc» (1 tecla).');
  });

  // Estas dos pasan también sin la comparación: son guardas de los casos en que no debe aparecer.
  it('en el par, o tras ver la solución, no compara: muestra la solución sola', async () => {
    const user = play(borrarDos);
    await user.keyboard('wdw');
    expect(screen.getByText('¡En el par! 3 teclas')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tus teclas junto a una solución' })).not.toBeInTheDocument();
    expect(screen.getByText('Una solución:')).toBeInTheDocument();
  });

  it('si viste la solución antes de resolver, no compara aunque pases del par', async () => {
    const user = play(borrarDos);
    await user.click(screen.getByRole('button', { name: 'Ver solución (−1 vida)' }));
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('lllldw');
    expect(screen.getByText('Resuelto tras ver la solución (6 teclas)')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tus teclas junto a una solución' })).not.toBeInTheDocument();
    expect(screen.getByText('Una solución:')).toBeInTheDocument();
  });

  it('ver la solución cuesta una vida en un nivel', async () => {
    const user = play(borrarPalabra);
    await user.click(screen.getByRole('button', { name: 'Ver solución (−1 vida)' }));
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    expect(screen.getByText('Una solución:')).toBeInTheDocument();
  });

  it('con la última vida, ver la solución lo dice así y no repite la solución en notación cruda', async () => {
    const user = play(borrarPalabra, { hearts: 1 });
    await user.click(screen.getByRole('button', { name: 'Ver solución (−1 vida)' }));
    expect(screen.getByText('Viste la solución')).toBeInTheDocument();
    expect(screen.getByText('Una solución:')).toBeInTheDocument();
    expect(screen.queryByText('Respuesta correcta:')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver resultado' })).toHaveFocus();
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
    expect(screen.getByText('Error: la tecla es «f»')).toBeInTheDocument();
    expect(screen.getByText('error')).toBeInTheDocument();

    await user.keyboard('f ñ');
    // 6 caracteres bien y 1 error: 86 % de precisión, bajo la meta del 95 %. (La velocidad depende del reloj:
    // escrito en un instante, la app no la calcula y también falta.)
    expect(screen.getByText(/86 % de precisión: te faltó velocidad para la meta$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();
  });

  it('un texto bajo la meta cuesta una estrella, y el resultado lo nombra como texto, no como reto sobre el par', async () => {
    const user = play(filaBase);
    // Sin errores, pero escrito en un instante: la velocidad no llega a calcularse y queda bajo la meta.
    await user.keyboard('asdf ñ');
    expect(screen.getByText(/100 % de precisión: te faltó velocidad para la meta$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('Perdiste 1 estrella por 1 texto bajo la meta.')).toBeInTheDocument();
  });
});
