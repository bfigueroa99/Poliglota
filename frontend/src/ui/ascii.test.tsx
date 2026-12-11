// @vitest-environment jsdom
// El fondo de caracteres de la portada (ui/ascii.ts). jsdom no tiene WebGL2: sin él la portada es la de siempre y el
// kit ni se baja. Para ver lo que monta, la prueba finge el WebGL2 y reemplaza el kit por uno que anota lo que se le
// pide; cómo se ve lo revisa el navegador.

import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import type { ThemeId } from '../core/cosmetics';
import { renderApp, seedProgress } from '../test/utils';

const kit = vi.hoisted(() => {
  const live = new Set<object>();
  /** Un fondo o un descifrado montado: queda vivo hasta que lo destruyen. */
  const handle = () => {
    const h = { supported: true, destroy: () => live.delete(h) };
    live.add(h);
    return h;
  };
  return {
    live,
    halo: { name: 'halo' },
    contour: { name: 'contour' },
    background: vi.fn((_el: Element, _options: Record<string, unknown>) => handle()),
    decode: vi.fn((_el: Element, _options: Record<string, unknown>) => handle()),
  };
});

vi.mock('asciify-engine/kit', () => ({
  background: kit.background,
  decode: kit.decode,
  halo: kit.halo,
  contour: kit.contour,
  SCRAMBLE_SCRIPTS: ['abc'],
}));

beforeEach(() => {
  kit.background.mockClear();
  kit.decode.mockClear();
  kit.live.clear();
});

afterEach(() => {
  Reflect.deleteProperty(window, 'WebGL2RenderingContext');
});

function withWebGL2() {
  Object.defineProperty(window, 'WebGL2RenderingContext', { configurable: true, value: class {} });
}

/** Lo último que se le pidió al kit (en StrictMode React monta, desmonta y vuelve a montar). */
const lastCall = (spy: typeof kit.background) => spy.mock.calls[spy.mock.calls.length - 1];

it('sin WebGL2 queda la portada de siempre, sin bajar el kit', async () => {
  renderApp();
  const title = await screen.findByRole('heading', { level: 1, name: 'Aprende a programar jugando' });
  await new Promise((r) => setTimeout(r, 20));
  expect(kit.background).not.toHaveBeenCalled();
  expect(title.closest('section')).not.toHaveClass('ascii-ground');
});

describe('con WebGL2', () => {
  beforeEach(withWebGL2);

  it('la bienvenida pone un halo que deja despejado el texto y descifra el titular', async () => {
    renderApp();
    const title = await screen.findByRole('heading', { level: 1, name: 'Aprende a programar jugando' });
    const hero = title.closest('section')!;
    await waitFor(() => expect(hero).toHaveClass('ascii-ground'));

    const [el, options] = lastCall(kit.background);
    expect(el).toBe(hero);
    expect(options).toMatchObject({ preset: kit.halo, ink: '--ascii-hero-ink' });
    expect(options.clear).toBe(title.closest('.hero-text'));
    // El descifrado va sobre el span del titular, que React no vuelve a escribir, no sobre el h1.
    expect(lastCall(kit.decode)[0]).toBe(title.firstElementChild);
    // Un fondo y un descifrado vivos: los del primer montaje de StrictMode se destruyeron.
    expect(kit.live.size).toBe(2);
  });

  it('quien ya juega ve curvas de nivel, y su titular no se descifra', async () => {
    const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
    const first = `vim/${vim.worlds[0].levels[0].id}`;
    const at = '2026-11-30T12:00:00.000Z';
    seedProgress({ xp: 120, lastTrack: 'vim', levels: { [first]: { stars: 3, completions: 1, firstAt: at, lastAt: at } } });
    renderApp();
    const title = await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    await waitFor(() => expect(title.closest('section')).toHaveClass('ascii-ground'));
    expect(lastCall(kit.background)[1]).toMatchObject({ preset: kit.contour });
    expect(kit.decode).not.toHaveBeenCalled();
  });

  it('al salir de la portada se desmonta todo', async () => {
    const { unmount } = renderApp();
    const title = await screen.findByRole('heading', { level: 1, name: 'Aprende a programar jugando' });
    await waitFor(() => expect(title.closest('section')).toHaveClass('ascii-ground'));
    unmount();
    expect(kit.live.size).toBe(0);
  });

  it('con un tema de antes guardado, la portada lleva su fondo igual', async () => {
    // Quedó solo Atlas: un look con Papel se lee como Atlas, y la portada no espera ninguna otra capa.
    seedProgress({ look: { theme: 'papel' as unknown as ThemeId, mascot: 'peuco', medal: null } });
    renderApp();
    const title = await screen.findByRole('heading', { level: 1, name: 'Aprende a programar jugando' });
    await waitFor(() => expect(title.closest('section')).toHaveClass('ascii-ground'));
    expect(kit.live.size).toBeGreaterThan(0);
  });
});
