// @vitest-environment jsdom
// Recuperar una racha perdida jugando (core/streakRepair.ts) desde el lado del jugador: el día de la vuelta el inicio
// dice de cuántos días era y cuántas partidas faltan, el cierre de cada partida lo cuenta y celebra la que la recupera,
// y el calendario del perfil marca aparte los días recuperados. En cada pantalla, axe.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dayOf } from '../core/game';
import { addDays } from '../core/review';
import type { ChoiceExercise } from '../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const today = dayOf(new Date());
/** Una racha de 12 días que se cortó: el último día fue hace tres (faltaron dos, sin protectores). */
const broken = { count: 12, best: 12, lastDay: addDays(today, -3) };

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

/** Juega el nivel de prueba hasta el cierre: un nivel nuevo suma a la racha. */
async function playLevel() {
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec} />);
  await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
  await user.click(screen.getByRole('button', { name: '4' }));
  await user.keyboard('{Enter}');
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
}

describe('recuperar la racha', () => {
  it('el día de la vuelta, el inicio dice de cuántos días era y cuántas partidas faltan', async () => {
    seedProgress({ streak: broken });
    renderApp('');
    expect(await screen.findByText('Recupera tu racha de 12 días')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Partidas para recuperar la racha' })).toHaveAttribute('aria-valuetext', '0 de 3 partidas');
    expect(screen.getByText('Solo hoy: juega 3 partidas que sumen a la racha.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con una partida ya jugada, dice las que faltan; al día siguiente ya no está', async () => {
    seedProgress({ streak: { count: 1, best: 12, lastDay: today }, streakRepair: { day: today, count: 12, lastDay: broken.lastDay, sessions: 1 } });
    const { unmount } = renderApp('');
    expect(await screen.findByText('Solo hoy: te faltan 2 partidas que sumen a la racha.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Partidas para recuperar la racha' })).toHaveAttribute('aria-valuetext', '1 de 3 partidas');
    unmount();
    seedProgress({ streak: { count: 1, best: 12, lastDay: addDays(today, -1) }, streakRepair: { day: addDays(today, -1), count: 12, lastDay: broken.lastDay, sessions: 1 } });
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/Recupera tu racha/)).not.toBeInTheDocument();
  });

  it('la partida que corta la racha lo dice y cuántas faltan para recuperarla', async () => {
    seedProgress({ streak: broken });
    await playLevel();
    expect(await screen.findByText(/Tu racha de 12 días se cortó\. Recupérala hoy: te faltan\s+2 partidas que sumen a la racha\./)).toBeInTheDocument();
    expect(screen.queryByText('¡Empezaste una racha!')).not.toBeInTheDocument();
    expect(savedProgress().streakRepair).toEqual({ day: today, count: 12, lastDay: broken.lastDay, sessions: 1 });
    expect(await axeViolations()).toEqual([]);
  });

  it('la tercera partida del día la recupera', async () => {
    seedProgress({ streak: { count: 1, best: 12, lastDay: today }, streakRepair: { day: today, count: 12, lastDay: broken.lastDay, sessions: 2 } });
    await playLevel();
    expect(await screen.findByText('¡Recuperaste tu racha: 13 días!')).toBeInTheDocument();
    const saved = savedProgress();
    expect(saved.streak).toEqual({ count: 13, best: 13, lastDay: today });
    expect(saved.repairedDays).toEqual([addDays(today, -2), addDays(today, -1)]);
    expect('streakRepair' in saved).toBe(false);
    expect(await axeViolations()).toEqual([]);
  });

  it('el calendario del perfil marca aparte los días recuperados', async () => {
    // El primero del mes: siempre está en el mes que muestra el calendario.
    const first = `${today.slice(0, 8)}01`;
    seedProgress({ repairedDays: [first] });
    renderApp('#perfil');
    expect(await screen.findByText('1: la recuperaste jugando')).toBeInTheDocument();
    expect(screen.getByText('La recuperaste jugando')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
