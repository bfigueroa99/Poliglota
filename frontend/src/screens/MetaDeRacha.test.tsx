// @vitest-environment jsdom
// La meta de racha (core/streakGoal.ts) desde el lado del jugador: se elige con un toque en el inicio, se ve cuánto
// lleva, se cambia o se quita en el perfil y el cierre de la partida que la cumple lo celebra. En cada pantalla, axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dayOf } from '../core/game';
import { addDays } from '../core/review';
import type { ChoiceExercise } from '../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const today = dayOf(new Date());
const yesterday = addDays(today, -1);
const streakOf = (count: number) => ({ count, best: count, lastDay: today });

describe('la meta de racha', () => {
  it('en el inicio se elige con un toque, entre las que la racha no alcanza, y después dice cuánto lleva', async () => {
    seedProgress({ streak: streakOf(3) });
    const user = userEvent.setup();
    renderApp('');
    const group = await screen.findByRole('group', { name: 'Ponte una meta de racha:' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['7 días', '14 días', '30 días']);
    expect(await axeViolations()).toEqual([]);

    await user.click(within(group).getByRole('button', { name: '14 días' }));
    expect(savedProgress().streakGoal).toEqual({ days: 14 });
    const title = screen.getByText('Meta de racha: 3 de 14 días');
    // El botón ya no está: el foco queda en lo que lo reemplazó.
    expect(title).toHaveFocus();
    expect(screen.getByRole('progressbar', { name: 'Meta de racha' })).toHaveAttribute('aria-valuetext', '3 de 14 días');
    expect(await axeViolations()).toEqual([]);
  });

  it('cumplida, lo dice y ofrece las siguientes', async () => {
    seedProgress({ streak: streakOf(8), streakGoal: { days: 7, reached: today } });
    const user = userEvent.setup();
    renderApp('');
    const group = await screen.findByRole('group', { name: '¡Cumpliste tu meta de 7 días! Ponte otra:' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['14 días', '30 días', '50 días']);
    await user.click(within(group).getByRole('button', { name: '30 días' }));
    expect(savedProgress().streakGoal).toEqual({ days: 30 });
  });

  it('en el perfil se cambia o se quita', async () => {
    seedProgress({ streak: streakOf(10), streakGoal: { days: 7, reached: today } });
    const user = userEvent.setup();
    renderApp('#perfil');
    const select = await screen.findByRole('combobox', { name: 'Meta de racha' });
    // La puesta sigue en la lista (cumplida); las demás son las que la racha todavía no alcanza.
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Sin meta', '7 días (cumplida)', '14 días', '30 días', '50 días', '100 días', '365 días']);
    expect(select).toHaveValue('7');
    await user.selectOptions(select, '50');
    expect(savedProgress().streakGoal).toEqual({ days: 50 });
    await user.selectOptions(select, '');
    expect('streakGoal' in savedProgress()).toBe(false);
    expect(await axeViolations()).toEqual([]);
  });

  it('el cierre de la partida que la cumple lo celebra', async () => {
    seedProgress({ streak: { count: 6, best: 6, lastDay: yesterday }, streakGoal: { days: 7 } });
    const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.' };
    const spec: PlaySpec = {
      mode: 'level',
      title: 'Nivel de prueba',
      color: '#3366cc',
      items: [{ exercise: suma, key: 'vim/prueba/0', trackId: 'vim', levelId: 'prueba', syntax: 'plain', difficulty: 0 }],
      hearts: 3,
      backHref: '#pista-vim',
      backLabel: 'Volver al mapa',
      lesson: { markdown: 'Una idea.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
      level: { trackId: 'vim', levelId: 'prueba', boss: false },
    };
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('¡Cumpliste tu meta de racha: 7 días seguidos!')).toBeInTheDocument();
    expect(savedProgress().streakGoal).toEqual({ days: 7, reached: today });
    expect(await axeViolations()).toEqual([]);
  });
});
