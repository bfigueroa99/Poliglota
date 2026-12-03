// @vitest-environment jsdom
// La práctica en el camino: al final de cada mundo del mapa, un nodo que abre la práctica de ese mundo, a la medida y
// sin vidas, con lo ya jugado ahí. Se abre al jugar un nivel del mundo; la práctica vuelve al mapa. En cada pantalla,
// axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import type { LevelRecord } from '../core/game';
import { axeViolations, renderApp, seedProgress } from '../test/utils';

const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
const [first, second] = python.worlds;
const at = '2026-11-01T12:00:00.000Z';
const rec: LevelRecord = { stars: 2, completions: 1, firstAt: at, lastAt: at, mastery: 2 };
// jsdom junta el texto del nodo sin el espacio que lo separa del texto para lectores de pantalla (el navegador sí lo
// deja): de ahí el \s*.
const practice = (title: string, state: 'abierta' | 'bloqueada') => new RegExp(`^Práctica\\s*de «${title}» \\(${state}\\)`);

describe('la práctica en el camino', () => {
  it('cada mundo termina en su práctica: cerrada hasta jugar uno de sus niveles, abierta después', async () => {
    seedProgress({ levels: { [`python/${first.levels[0].id}`]: rec } });
    renderApp('#pista-python');
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();

    const open = screen.getByRole('link', { name: practice(first.title, 'abierta') });
    expect(open).toHaveAttribute('href', '#practica-python--0');
    expect(within(open).getByText('A tu medida · sin vidas')).toBeInTheDocument();
    // Va después del jefe: es lo último del camino del mundo.
    const path = open.closest('ol')!;
    expect(within(path).getAllByRole('listitem').at(-1)).toContainElement(open);

    // La del segundo mundo no es un enlace todavía, y dice qué falta.
    expect(screen.queryByRole('link', { name: practice(second.title, 'bloqueada') })).not.toBeInTheDocument();
    const locked = screen.getByText(`de «${second.title}» (bloqueada)`, { exact: false }).closest('.path-link');
    expect(locked).toHaveAttribute('title', 'Juega un nivel de este mundo para abrirla');
    expect(await axeViolations()).toEqual([]);
  });

  it('la práctica de un mundo se juega sin vidas, lo dice y vuelve al mapa', async () => {
    seedProgress({ levels: { [`python/${first.levels[0].id}`]: rec } });
    const user = userEvent.setup();
    renderApp('#practica-python--0');
    expect(await screen.findByRole('progressbar', { name: 'Avance' })).toBeInTheDocument();
    expect(document.querySelector('.session-tag')).toHaveTextContent(`Práctica de «${first.title}» · Python`);
    expect(screen.queryByRole('img', { name: /vidas?/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Salir de la práctica' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();
  });

  it('solo trae lo de ese mundo: con nada jugado ahí, no hay qué practicar aunque la pista tenga', async () => {
    seedProgress({ levels: { [`python/${first.levels[0].id}`]: rec } });
    renderApp('#practica-python--1');
    expect(await screen.findByRole('heading', { level: 1, name: `Todavía no hay nada para practicar en «${second.title}»` })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver el mapa' })).toHaveAttribute('href', '#pista-python');
    expect(await axeViolations()).toEqual([]);
  });

  it('un mundo que no existe lo dice', async () => {
    seedProgress({ levels: { [`python/${first.levels[0].id}`]: rec } });
    renderApp('#practica-python--99');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré ese mundo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver el mapa' })).toHaveAttribute('href', '#pista-python');
  });
});
