// @vitest-environment jsdom
// El inicio de quien ya juega: la mascota que lo recibe, la tarjeta para seguir (con el repaso primero si hay) y las
// pistas en curso, arriba de la lista de todas.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { dayOf, type LevelRecord } from '../core/game';
import { axeViolations, renderApp, seedProgress } from '../test/utils';
import { MASCOT_DEFS } from '../ui/mascots';

const AT = '2026-11-30T12:00:00.000Z';
const track = (id: string) => BUNDLED_TRACKS.find((t) => t.id === id)!;
const levelsOf = (id: string) => track(id).worlds.flatMap((w) => w.levels);

/** Los primeros `n` niveles de una pista jugados, el último `lastAt` el más nuevo. */
function played(id: string, n: number, lastAt = AT): Record<string, LevelRecord> {
  return Object.fromEntries(levelsOf(id).slice(0, n).map((l) => [`${id}/${l.id}`, { stars: 3, completions: 1, firstAt: AT, lastAt }]));
}

it('Empezar lleva el foco a la elección de pista sin cambiar de pantalla', async () => {
  renderApp();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /^Empezar$/ }));
  expect(screen.getByRole('heading', { name: '¿Por dónde empiezas?' })).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Aprende a programar jugando' })).toBeInTheDocument();
});

describe('el inicio de quien ya juega', () => {
  it('la mascota puesta lo recibe con una frase de saludo y la tarjeta lleva al nivel que sigue', async () => {
    seedProgress({ xp: 120, lastTrack: 'vim', levels: played('vim', 2), look: { theme: 'cristal', mascot: 'peuco', medal: null } });
    renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' })).toBeInTheDocument();
    // El saludo es texto de la página, de la mascota puesta (Peuco), no la bienvenida de la primera vez.
    const saludos = MASCOT_DEFS.peuco.lines.saludo;
    expect(screen.getByText((text) => saludos.includes(text))).toBeInTheDocument();
    for (const line of MASCOT_DEFS.peuco.lines.bienvenida) expect(screen.queryByText(line)).not.toBeInTheDocument();

    // Por dónde seguir: la pista y el mundo, el nivel y el botón, que dice con qué nivel sigue.
    const next = levelsOf('vim')[2];
    const seguir = screen.getByRole('link', { name: `Continuar con «${next.title}»` });
    expect(seguir).toHaveAttribute('href', `#nivel-vim--${next.id}`);
    expect(seguir).toHaveClass('primary');
    const card = seguir.closest('.resume-card') as HTMLElement;
    expect(card).toHaveTextContent(`Vim · Mundo 1: ${track('vim').worlds[0].title}`);
    expect(within(card).getByRole('progressbar', { name: 'Avance en Vim' })).toHaveAttribute('aria-valuenow', '2');
    expect(await axeViolations()).toEqual([]);
  });

  it('con repaso pendiente, el repaso es lo principal y seguir queda como secundario', async () => {
    const vim = levelsOf('vim');
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1), review: { [`vim/${vim[0].id}/0`]: { box: 1, due: dayOf(new Date()), misses: 1 } } });
    renderApp();
    expect(await screen.findByRole('link', { name: 'Repasar: 1 ejercicio' })).toHaveClass('primary');
    expect(screen.getByRole('link', { name: `Continuar con «${vim[1].title}»` })).not.toHaveClass('primary');
  });

  it('la meta cumplida se celebra: la mascota del saludo celebra', async () => {
    const today = dayOf(new Date());
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1), dailyGoal: 20, daily: { day: today, xp: 40 }, history: { [today]: 40 } });
    const { container } = renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    expect(container.querySelector('.hero-side svg.mascot')).toHaveClass('is-celebrando');
  });

  it('«En curso»: las otras pistas empezadas, de la más reciente a la más vieja, sin la de la tarjeta ni las terminadas', async () => {
    seedProgress({
      lastTrack: 'vim',
      levels: {
        ...played('vim', 1, '2026-11-30T12:00:00.000Z'),
        ...played('python', 1, '2026-11-28T12:00:00.000Z'),
        ...played('rust', 2, '2026-11-29T12:00:00.000Z'),
        // Bash entera: terminada, no está en curso.
        ...played('bash', levelsOf('bash').length),
      },
    });
    renderApp();
    const enCurso = await screen.findByRole('region', { name: 'En curso' });
    const links = within(enCurso).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#pista-rust', '#pista-python']);
    expect(links[0]).toHaveTextContent(`Sigue: ${levelsOf('rust')[2].title}`);
    expect(within(links[0]).getByRole('progressbar', { name: 'Avance en Rust' })).toHaveAttribute('aria-valuenow', '2');
  });

  it('sin otras pistas empezadas, no hay sección «En curso»', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    expect(screen.queryByRole('region', { name: 'En curso' })).not.toBeInTheDocument();
  });
});
