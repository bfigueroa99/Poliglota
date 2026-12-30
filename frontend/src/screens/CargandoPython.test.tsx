// @vitest-environment jsdom
// Mientras Python carga (unos segundos la primera vez), quien usa un lector de pantalla lo oye: la consola no es una
// región viva. Y si el código pasa el tope de tiempo, el aviso habla de su código, no de un juego. En jsdom no hay
// workers ni Pyodide: el corredor se reemplaza por uno que se queda cargando y anota lo que le pidieron.

import { pathWalked } from '../test/camino';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CODE_TIMEOUT_MESSAGE, type RunExtra } from '../puzzles/codigo/runner-client';
import { renderApp, seedProgress } from '../test/utils';

const asked: RunExtra[] = [];

vi.mock('../puzzles/codigo/runner-client', async (original) => ({
  ...(await original<typeof import('../puzzles/codigo/runner-client')>()),
  startRun: (_game: string, _id: string, _lang: string, _code: string, on: { loading(): void }, extra: RunExtra = {}) => {
    asked.push(extra);
    on.loading();
    return { cancel() {} };
  },
}));

beforeEach(() => {
  asked.length = 0;
  localStorage.clear();
});

describe('mientras carga Python', () => {
  it('el reto de código lo avisa, marca su zona como ocupada y pide su propio aviso de tiempo', async () => {
    seedProgress({ levels: pathWalked() });
    localStorage.setItem('poliglota.reto-codigo.lenguaje', 'python');
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando Python…');
    expect(screen.getByRole('region', { name: 'Tu código' })).toHaveAttribute('aria-busy', 'true');
    expect(asked[0].timeoutMessage).toBe(CODE_TIMEOUT_MESSAGE);
  });

  it('un taller de Python también', async () => {
    seedProgress({ levels: pathWalked() });
    const user = userEvent.setup();
    renderApp('#taller-turnos-de-guardia');
    await screen.findByRole('heading', { level: 1, name: 'Turnos de guardia' });
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando Python…');
    expect(screen.getByRole('region', { name: 'Tu código' })).toHaveAttribute('aria-busy', 'true');
    expect(asked[0].timeoutMessage).toBe(CODE_TIMEOUT_MESSAGE);
  });
});
