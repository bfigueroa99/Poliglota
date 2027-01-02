// @vitest-environment jsdom
// Las pantallas que se bajan aparte (ui/lazyScreen.ts) y su marco en App (ScreenFrame). Este archivo no usa
// test/utils.tsx a propósito: esas ayudas bajan todas las pantallas antes de cada prueba, y aquí se prueba justamente lo
// que pasa mientras una no llega, cuando ya llegó y cuando no pudo llegar.

import { act, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, Suspense, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScreenFrame } from '../App';
import { GameProvider, type Route } from '../state';
import { lazyModule } from './lazyScreen';

beforeEach(() => {
  localStorage.clear();
  // Sin servidor: fetch falla como en el navegador sin conexión (ninguna prueba toca la red).
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('sin red')));
  // React anota en la consola el error que atrapa LoadBoundary; aquí ese error es lo que se prueba.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const framed = (route: Route, screenEl: ReactElement) => (
  <StrictMode>
    <GameProvider>
      <ScreenFrame route={route}>{screenEl}</ScreenFrame>
    </GameProvider>
  </StrictMode>
);

describe('una pantalla que se baja aparte', () => {
  it('mientras no llega dice «Cargando…» (role=status), y al llegar el foco va a su título', async () => {
    let arrive!: (m: { Late: () => ReactElement }) => void;
    const Late = lazyModule(() => new Promise<{ Late: () => ReactElement }>((r) => (arrive = r))).pick('Late');
    render(framed({ name: 'ranking' }, <Late />));
    expect(screen.getByRole('status').textContent).toBe('Cargando…');
    // Un par de cuadros sin la pantalla: el foco no tiene adónde ir.
    await act(() => new Promise((r) => setTimeout(r, 50)));
    await act(async () => arrive({ Late: () => <main><h1>Llegó tarde</h1></main> }));
    const title = await screen.findByRole('heading', { level: 1, name: 'Llegó tarde' });
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('si ya llegó, se dibuja en el acto, sin pasar por el «Cargando…»', async () => {
    const mod = lazyModule(async () => ({ Ready: () => <p>Ya estaba</p> }));
    await mod.preload();
    const Ready = mod.pick('Ready');
    render(
      <Suspense fallback={<p role="status">Cargando…</p>}>
        <Ready />
      </Suspense>,
    );
    expect(screen.getByText('Ya estaba')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('si no pudo llegar, lo dice con el foco en el aviso, y volver a la pantalla la intenta de nuevo sin recargar', async () => {
    let online = false;
    const Again = lazyModule(async () => {
      if (!online) throw new TypeError('Failed to fetch dynamically imported module');
      return { Again: () => <main><h1>Volvió</h1></main> };
    }).pick('Again');
    const { rerender } = render(framed({ name: 'ranking' }, <Again />));
    const notice = await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar esta parte' });
    expect(document.activeElement).toBe(notice);

    online = true;
    rerender(framed({ name: 'dojo' }, <Again />));
    expect(await screen.findByRole('heading', { level: 1, name: 'Volvió' })).toBeTruthy();
  });
});
