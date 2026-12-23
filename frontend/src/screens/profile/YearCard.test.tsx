// @vitest-environment jsdom
// «Tu año en Políglota» en el perfil (issue #236): sola en diciembre y enero, desde el calendario el resto del año,
// y nunca sin días jugados en el año. El texto que se copia no lleva el nombre de la cuenta.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { levelKey } from '../../core/game';
import { axeViolations, renderWithGame, seedProgress } from '../../test/utils';
import { Profile } from '../Profile';

function today(day: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${day}T12:00:00`));
}

afterEach(() => {
  vi.useRealTimers();
});

const at = (day: string) => `${day}T12:00:00Z`;
const year2026 = () =>
  seedProgress({
    xp: 1230,
    history: { '2026-03-01': 1200, '2026-03-02': 30, '2025-12-31': 500 },
    levels: { [levelKey('vim', 'jefe-primeros-pasos')]: { stars: 2, completions: 1, firstAt: at('2026-03-01'), lastAt: at('2026-03-01') } },
    certificates: { vim: { at: at('2026-03-02'), name: 'Ana Pérez' } },
  });

describe('«Tu año en Políglota»', () => {
  it('en diciembre sale sola con las cifras del año, se copia sin el nombre de la cuenta y pasa axe', async () => {
    today('2026-12-23');
    year2026();
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const card = screen.getByRole('region', { name: 'Tu 2026 en Políglota' });
    const value = (term: string) => within(card).getByText(term).nextElementSibling?.textContent;
    // Lo de 2025 no cuenta: dos días, 1230 XP.
    expect(value('Días que jugaste')).toBe('2');
    expect(value('XP del año')).toBe('1230');
    expect(value('Mejor mes')).toBe('Marzo 1230 XP');
    expect(value('Racha más larga')).toBe('2 días');
    expect(value('Lo más alto')).toBe('Certificación de Vim');
    expect(within(card).queryByText('Lo que va del año.')).not.toBeInTheDocument();
    // Ningún botón del calendario para abrirla: ya está a la vista.
    expect(screen.queryByRole('button', { name: /Ver tu 2026/ })).not.toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: /Copiar mi año/ }));
    const copied = await navigator.clipboard.readText();
    expect(copied).toMatch(/^Mi 2026 en Políglota · 2 días jugados · 1230 XP · mejor mes: marzo/);
    expect(copied).not.toContain('Ana');
    expect(within(card).getByRole('status')).toHaveTextContent('Tu año, copiado al portapapeles.');
    expect(await axeViolations()).toEqual([]);
  });

  it('en enero cuenta el año que terminó', () => {
    today('2027-01-15');
    year2026();
    renderWithGame(<Profile />);
    expect(screen.getByRole('region', { name: 'Tu 2026 en Políglota' })).toBeInTheDocument();
  });

  it('el resto del año se abre desde el calendario, con el foco en la tarjeta', async () => {
    today('2026-06-10');
    year2026();
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    expect(screen.queryByRole('region', { name: 'Tu 2026 en Políglota' })).not.toBeInTheDocument();
    const calendar = screen.getByRole('region', { name: 'Calendario de la racha' });
    await user.click(within(calendar).getByRole('button', { name: 'Ver tu 2026 en Políglota' }));
    const card = screen.getByRole('region', { name: 'Tu 2026 en Políglota' });
    expect(within(card).getByRole('heading', { level: 2 })).toHaveFocus();
    expect(within(card).getByText('Lo que va del año.')).toBeInTheDocument();
    // Abierta, el botón ya no hace falta.
    expect(within(calendar).queryByRole('button', { name: /Ver tu 2026/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('sin días jugados en el año no aparece, ni en diciembre ni desde el calendario', () => {
    today('2026-12-23');
    seedProgress({ history: { '2025-12-31': 500 } });
    const { unmount } = renderWithGame(<Profile />);
    expect(screen.queryByRole('region', { name: /en Políglota/ })).not.toBeInTheDocument();
    unmount();
    vi.setSystemTime(new Date('2026-06-10T12:00:00'));
    seedProgress({ history: { '2025-12-31': 500 } });
    renderWithGame(<Profile />);
    expect(screen.queryByRole('button', { name: /Ver tu 2026/ })).not.toBeInTheDocument();
  });
});
