// @vitest-environment jsdom
// Repasar por adelantado: con el repaso de hoy vacío, los que vencen antes se juegan como práctica. Un acierto no
// mueve la fecha (no rompe los intervalos) y un error devuelve el ejercicio a mañana.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { loadBundledTrack } from '../content';
import { addDays, dayOf, PRACTICE_XP } from '../core/game';
import { exerciseKey } from '../core/review';
import type { InputExercise, Track } from '../core/types';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';

/** Dos ejercicios de escribir la respuesta, de verdad, con su clave del repaso. */
async function twoInputs() {
  const rust = (await loadBundledTrack('rust')) as Track;
  const found = rust.worlds.flatMap((w) =>
    w.levels.flatMap((l) => l.exercises.filter((e): e is InputExercise => e.kind === 'input').map((ex) => ({ ex, key: exerciseKey('rust', l.id, ex) }))),
  );
  return [found[0], found[1]];
}

const button = (name: string) => screen.getByRole('button', { name });

describe('repasar por adelantado', () => {
  it('desde el repaso vacío: acertar deja la fecha y fallar lo trae mañana', async () => {
    const today = dayOf(new Date());
    const [later, sooner] = await twoInputs();
    seedProgress({
      review: {
        [later.key]: { box: 3, due: addDays(today, 5), misses: 0 },
        [sooner.key]: { box: 2, due: addDays(today, 2), misses: 0 },
      },
    });
    const user = userEvent.setup();
    renderApp('#repaso');

    expect(await screen.findByRole('heading', { level: 1, name: 'Nada que repasar hoy' })).toBeInTheDocument();
    expect(screen.getByText('Si aciertas, el ejercicio vuelve en su fecha de siempre; si fallas, vuelve mañana.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('link', { name: 'Repasar por adelantado' }));

    // Primero el que vence antes. Se falla, vuelve al final de la ronda y después se acierta.
    // (El orden se comprueba al final: si no fuera este, el repaso guardado sería otro.)
    expect(await screen.findByRole('textbox', { name: 'Tu respuesta' })).toBeInTheDocument();
    expect(document.querySelector('.session-tag')).toHaveTextContent('Repaso por adelantado · Rust');
    expect(await axeViolations()).toEqual([]);
    const answer = (text: string) => async () => {
      await user.click(screen.getByRole('textbox', { name: 'Tu respuesta' }));
      await user.paste(text);
      await user.keyboard('{Enter}');
      await user.click(button('Continuar'));
    };
    await answer('no me acuerdo')();
    await answer(later.ex.answers[0])();
    await answer(sooner.ex.answers[0])();

    expect(screen.getByRole('heading', { level: 1, name: 'Repaso por adelantado terminado' })).toBeInTheDocument();
    expect(screen.getByText('1 ejercicio vuelve mañana al repaso.')).toBeInTheDocument();
    expect(screen.getByText(`+${PRACTICE_XP} XP`)).toBeInTheDocument();
    expect(savedProgress().review).toEqual({
      [later.key]: { box: 3, due: addDays(today, 5), misses: 0 },
      [sooner.key]: { box: 1, due: addDays(today, 1), misses: 1 },
    });
  });

  it('en el panel Repaso de Práctica, con su regla', async () => {
    const [later] = await twoInputs();
    seedProgress({ review: { [later.key]: { box: 3, due: addDays(dayOf(new Date()), 5), misses: 0 } } });
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Repaso' }));
    const panel = screen.getByRole('tabpanel', { name: 'Repaso' });
    expect(within(panel).getByRole('link', { name: 'Repasar por adelantado' })).toHaveAttribute('href', '#repaso-adelantado');
    expect(within(panel).getByText('Si aciertas, el ejercicio vuelve en su fecha de siempre; si fallas, vuelve mañana.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con repaso pendiente hoy, primero va ese', async () => {
    const [later] = await twoInputs();
    seedProgress({ review: { [later.key]: { box: 1, due: dayOf(new Date()), misses: 1 } } });
    renderApp('#repaso-adelantado');
    expect(await screen.findByRole('heading', { level: 1, name: 'Primero, el repaso de hoy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Repasar ahora' })).toHaveAttribute('href', '#repaso');
  });

  it('sin nada por delante, lo dice', async () => {
    seedProgress();
    renderApp('#repaso-adelantado');
    expect(await screen.findByRole('heading', { level: 1, name: 'No hay nada para repasar por adelantado' })).toBeInTheDocument();
  });
});
