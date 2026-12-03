// @vitest-environment jsdom
// El repaso rápido de un nivel terminado, como el de Duolingo al tocar un nodo ya hecho: desde el mapa, pocos
// ejercicios de ese nivel, a la medida y sin vidas, que vuelven al mapa. No está en un nivel sin jugar ni en el que
// sigue (ahí toca jugar la ronda que falta). En cada pantalla, axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import type { LevelRecord } from '../core/game';
import { QUICK_SIZE } from '../core/rounds';
import { axeViolations, renderApp, seedProgress } from '../test/utils';

const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
const [done, next, later] = python.worlds[0].levels;
const at = '2026-11-01T12:00:00.000Z';
// Dos rondas: abre el siguiente, así que el que sigue es `next`.
const rec: LevelRecord = { stars: 2, completions: 2, firstAt: at, lastAt: at, mastery: 2 };
const quick = (title: string) => ({ name: `Repaso rápido de «${title}»` });

describe('el repaso rápido de un nivel', () => {
  it('el mapa lo ofrece en cada nivel terminado, junto al nodo; no en el que sigue ni en uno sin jugar', async () => {
    seedProgress({ levels: { [`python/${done.id}`]: rec } });
    renderApp('#pista-python');
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();
    const link = screen.getByRole('link', quick(done.title));
    expect(link).toHaveAttribute('href', `#repaso-rapido-python--${done.id}`);
    expect(link).toHaveAttribute('title', `${QUICK_SIZE} ejercicios del nivel, a tu medida y sin vidas`);
    // Va en la fila del nivel, al lado de su nodo.
    expect(link.closest('li')).toContainElement(screen.getByRole('link', { name: new RegExp(`^${done.title}`) }));
    expect(screen.queryByRole('link', quick(next.title))).not.toBeInTheDocument();
    expect(screen.queryByRole('link', quick(later.title))).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('se juega sin vidas, con pocos ejercicios, lo dice y vuelve al mapa', async () => {
    seedProgress({ levels: { [`python/${done.id}`]: rec } });
    const user = userEvent.setup();
    renderApp(`#repaso-rapido-python--${done.id}`);
    const bar = await screen.findByRole('progressbar', { name: 'Avance' });
    expect(bar).toHaveAttribute('aria-valuetext', `0 de ${QUICK_SIZE} ejercicios`);
    expect(document.querySelector('.session-tag')).toHaveTextContent(`Repaso rápido de «${done.title}» · Python`);
    expect(document.title).toBe(`Repaso rápido: ${done.title} · Python · Políglota`);
    expect(screen.queryByRole('img', { name: /vidas?/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Salir de la práctica' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();
  });

  it('de un nivel sin jugar, lleva a jugarlo', async () => {
    seedProgress({ levels: { [`python/${done.id}`]: rec } });
    renderApp(`#repaso-rapido-python--${next.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: `Todavía no jugaste «${next.title}»` })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jugar el nivel' })).toHaveAttribute('href', `#nivel-python--${next.id}`);
    expect(await axeViolations()).toEqual([]);
  });

  it('un nivel que no existe lo dice', async () => {
    seedProgress({ levels: { [`python/${done.id}`]: rec } });
    renderApp('#repaso-rapido-python--no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré ese nivel' })).toBeInTheDocument();
    expect(within(document.body).getByRole('link', { name: 'Ver el mapa' })).toHaveAttribute('href', '#pista-python');
  });
});
