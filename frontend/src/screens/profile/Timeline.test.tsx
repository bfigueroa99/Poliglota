// @vitest-environment jsdom
// «Lo que terminaste» en el perfil (issue #314): la línea de tiempo como lista ordenada, de lo más nuevo a lo más viejo,
// con cada fecha en <time>, de a 20 con «Ver más» (el foco pasa a lo nuevo), y que pasa axe con la letra «muy grande».

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { levelKey } from '../../core/game';
import { ALL_PUZZLE_KEYS } from '../../puzzles/catalog';
import { axeViolations, renderWithGame, seedProgress } from '../../test/utils';
import { Profile } from '../Profile';

const at = (day: string) => `${day}T12:00:00Z`;
const level = (day: string) => ({ stars: 2, completions: 1, firstAt: at(day), lastAt: at(day) });
const region = () => screen.getByRole('region', { name: 'Lo que terminaste' });

describe('«Lo que terminaste»', () => {
  it('sin nada terminado, dice qué va a aparecer', async () => {
    seedProgress({ xp: 10 });
    renderWithGame(<Profile />);
    expect(within(region()).queryByRole('list')).not.toBeInTheDocument();
    expect(within(region()).getByText(/Aquí aparece, con su fecha, cada mundo/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('muestra el mundo, su jefe y la certificación, lo más nuevo primero, con la fecha en <time>', async () => {
    seedProgress({
      xp: 400,
      levels: {
        [levelKey('vim', 'modos')]: level('2026-03-01'),
        [levelKey('vim', 'hjkl')]: level('2026-03-02'),
        [levelKey('vim', 'insertar-y-corregir')]: level('2026-03-03'),
        [levelKey('vim', 'jefe-primeros-pasos')]: level('2026-03-04'),
      },
      certificates: { vim: { at: at('2026-05-20'), name: 'Ana Pérez' } },
      reading: { size: 'xlarge', motion: 'auto', at: at('2026-03-01') },
    });
    renderWithGame(<Profile />);
    expect(document.documentElement.dataset.textSize).toBe('xlarge');
    const list = within(region()).getByRole('list');
    expect(list.tagName).toBe('OL');
    const items = within(list).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('.timeline-text')?.textContent)).toEqual([
      'Ganaste la certificación de Vim',
      'Terminaste el mundo «Primeros pasos» de Vim',
      'Venciste a «Jefe: el primer día» en Vim',
    ]);
    const time = items[1].querySelector('time');
    expect(time).toHaveAttribute('dateTime', '2026-03-04');
    expect(time).toHaveTextContent('4 de marzo de 2026');
    // El certificado no lleva el nombre de la persona: es su perfil, pero no hace falta.
    expect(region()).not.toHaveTextContent('Ana');
    expect(within(region()).queryByRole('button', { name: /Ver más/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('va de a 20: «Ver más» muestra el resto, lleva el foco a lo nuevo y desaparece cuando no queda nada', async () => {
    const keys = ALL_PUZZLE_KEYS.slice(0, 25);
    expect(keys).toHaveLength(25);
    // Un puzzle por día de enero: el del 25 es el más nuevo.
    seedProgress({
      xp: 500,
      puzzles: Object.fromEntries(keys.map((k, i) => [k, { stars: 1 as const, at: at(`2026-01-${String(i + 1).padStart(2, '0')}`) }])),
    });
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const list = within(region()).getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    expect(within(list).getAllByRole('listitem')[0].querySelector('time')).toHaveAttribute('dateTime', '2026-01-25');

    const more = within(region()).getByRole('button', { name: 'Ver más (quedan 5)' });
    more.focus();
    await user.keyboard('{Enter}');
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(25);
    expect(items[20]).toHaveFocus();
    expect(items[24].querySelector('time')).toHaveAttribute('dateTime', '2026-01-01');
    expect(within(region()).queryByRole('button', { name: /Ver más/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
