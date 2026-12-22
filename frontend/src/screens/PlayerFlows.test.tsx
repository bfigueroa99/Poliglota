// @vitest-environment jsdom
// Auditoría de flujos del reproductor: secuencias de botones que, cada uno bien por separado, juntos dejaban un
// estado malo (volver a la lección sin vidas, una pregunta de salir que sobrevive a «Repetir», la prueba para
// saltar mundos que daba por sabido lo que costó).

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { addDays, dayOf } from '../core/game';
import type { ChoiceExercise, InputExercise } from '../core/types';
import { renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.' };
const guardar: InputExercise = { kind: 'input', prompt: '¿Qué comando guarda el archivo?', answers: [':w'], caseSensitive: true, explain: '`:w` escribe el archivo.' };

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })),
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### La idea\n\nUna idea por nivel.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level: { trackId: 'vim', levelId: 'prueba', boss: false },
    ...patch,
  };
}

function setup(patch: Partial<PlaySpec> = {}) {
  seedProgress();
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec(patch)} />);
  return user;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('flujos del reproductor', () => {
  it('«Releer la lección» tras quedarse sin vidas y luego «Ir a los ejercicios» sigue con lo que falta, con las vidas llenas', async () => {
    const user = setup({ hearts: 1 });
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('4'));
    await user.click(button('Comprobar'));
    await user.click(button('Continuar'));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':q{Enter}');
    await user.click(button('Ver resultado'));
    expect(screen.getByRole('heading', { name: 'Te quedaste sin vidas' })).toBeInTheDocument();

    await user.click(button('Releer la lección'));
    expect(screen.getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
    await user.click(button('Ir a los ejercicios'));

    // Una partida jugable: el ejercicio que faltaba, sin responder, y con su vida.
    expect(screen.getByRole('heading', { level: 2, name: guardar.prompt })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tu respuesta' })).toHaveValue('');
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver resultado' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '1 de 2 ejercicios');
  });

  it('«Repetir» empieza sin la pregunta de salir que quedó abierta en la partida anterior', async () => {
    const user = setup();
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('4'));
    await user.click(button('Comprobar'));
    await user.click(button('Continuar'));
    // Pregunta por salir, pero sigue jugando sin contestarla.
    await user.click(button('Salir del nivel'));
    expect(screen.getByRole('alertdialog', { name: 'Salir del nivel' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();

    await user.click(button('Repetir'));
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('en la prueba para saltar mundos, el ejercicio del jefe que se falló vuelve mañana al repaso', async () => {
    const user = setup({
      mode: 'placement',
      title: 'Prueba para saltar «Mundo 1»',
      items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/jefe/${i}`, trackId: 'vim', levelId: 'jefe', syntax: 'plain' as const })),
      hearts: 2,
      lesson: undefined,
      level: undefined,
      placement: { track: { id: 'vim', worlds: [{ levels: [{ id: 'jefe', title: 'Jefe' }] }] }, worldIndex: 0, worldTitle: 'Mundo 1' },
    });
    await user.click(button('3'));
    await user.click(button('Comprobar'));
    await user.click(button('Continuar'));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    await user.click(button('4'));
    await user.click(button('Comprobar'));
    await user.click(button('Continuar'));

    expect(screen.getByRole('heading', { level: 1, name: '¡Prueba superada!' })).toBeInTheDocument();
    expect(screen.getByText(/^«Mundo 1» queda como sabido, con 1 estrella en cada nivel\./)).toBeInTheDocument();
    const today = dayOf(new Date());
    const review = savedProgress().review ?? {};
    // El que costó un error, a la caja 1 (mañana); el que salió bien, a la caja 2.
    expect(review['vim/jefe/0']).toEqual({ box: 1, due: addDays(today, 1), misses: 1 });
    expect(review['vim/jefe/1']).toEqual({ box: 2, due: addDays(today, 3), misses: 0 });
  });
});
