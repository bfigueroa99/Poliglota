// @vitest-environment jsdom
// Los ajustes de lectura puestos en <html>: el tamaño en data-text-size y el movimiento en data-motion, siempre
// resuelto, que es lo que miran el CSS (styles.css y los puzzles) y lo que se anima desde el código.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyReading, motionReduced } from './reading';

const AT = '2026-12-23T12:00:00.000Z';
const root = document.documentElement;

/** Un sistema que pide (o no) menos movimiento, con el aviso de cambio que da el navegador. */
function system(reduces: boolean) {
  const listeners: (() => void)[] = [];
  const state = { matches: reduces };
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(prefers-reduced-motion: reduce)' && state.matches;
    },
    addEventListener: (_: string, f: () => void) => listeners.push(f),
    removeEventListener() {},
  }));
  return {
    change(next: boolean) {
      state.matches = next;
      for (const f of listeners) f();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete root.dataset.motion;
  delete root.dataset.textSize;
  delete root.dataset.contrast;
});

describe('los ajustes de lectura en la página', () => {
  it('el tamaño va en data-text-size; el normal no deja atributo', () => {
    applyReading({ size: 'xlarge', motion: 'auto', at: AT });
    expect(root.dataset.textSize).toBe('xlarge');
    applyReading({ size: 'large', motion: 'auto', at: AT });
    expect(root.dataset.textSize).toBe('large');
    applyReading({ size: 'normal', motion: 'auto', at: AT });
    expect(root.dataset.textSize).toBeUndefined();
    applyReading(undefined);
    expect(root.dataset.textSize).toBeUndefined();
  });

  it('«Reducir movimiento: sí» deja la página quieta aunque el sistema no lo pida', () => {
    system(false);
    applyReading({ size: 'normal', motion: 'reduce', at: AT });
    expect(root.dataset.motion).toBe('reduce');
    expect(motionReduced()).toBe(true);
  });

  it('«no» la deja moverse aunque el sistema pida menos movimiento', () => {
    system(true);
    applyReading({ size: 'normal', motion: 'full', at: AT });
    expect(root.dataset.motion).toBe('full');
    expect(motionReduced()).toBe(false);
  });

  it('«según el sistema» sigue al sistema, también si cambia con la app abierta', () => {
    const sys = system(false);
    applyReading(undefined);
    expect(root.dataset.motion).toBe('full');
    sys.change(true);
    expect(root.dataset.motion).toBe('reduce');
    expect(motionReduced()).toBe(true);
  });

  it('el alto contraste va en data-contrast: el ajuste manda, y «según el sistema» lo sigue si cambia', () => {
    let more = false;
    const listeners: (() => void)[] = [];
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return query === '(prefers-contrast: more)' && more;
      },
      addEventListener: (_: string, f: () => void) => query.includes('contrast') && listeners.push(f),
      removeEventListener() {},
    }));
    applyReading({ size: 'normal', motion: 'auto', contrast: 'more', at: AT });
    expect(root.dataset.contrast).toBe('more');
    applyReading({ size: 'normal', motion: 'auto', at: AT });
    expect(root.dataset.contrast).toBe('normal');
    more = true;
    listeners.at(-1)!();
    expect(root.dataset.contrast).toBe('more');
    applyReading({ size: 'normal', motion: 'auto', contrast: 'normal', at: AT });
    expect(root.dataset.contrast).toBe('normal');
  });

  it('sin ajuste puesto en la página (una pantalla suelta en una prueba), pregunta al sistema', () => {
    system(true);
    expect(motionReduced()).toBe(true);
    system(false);
    expect(motionReduced()).toBe(false);
  });
});
