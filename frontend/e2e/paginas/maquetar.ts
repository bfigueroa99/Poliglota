// Maquetar contra el CSS de verdad: arma en la página una bodega con las declaraciones de cada caso, como cajas vacías,
// y lee dónde las puso Chromium. Lo usan la e2e de Maquetar (el modelo y cada solución, comparados con Chromium) y nada
// más: el tablero de la app dibuja lo que calcula el modelo, sin el navegador.

import type { Page } from '@playwright/test';
import type { Box } from '../../src/puzzles/maquetar/layout';

/** Una bodega: su CSS (el que pone el tablero más el del jugador) y el de cada caja. */
export interface CasoCss {
  bodega: string;
  cajas: string[];
}

/** Dónde quedan las cajas de cada caso, en px desde la esquina de la bodega. */
export async function medirEnChromium(page: Page, casos: CasoCss[]): Promise<Box[][]> {
  await page.setContent('<!doctype html><html><body style="margin:0"><div id="casos"></div></body></html>');
  return page.evaluate((casos) => {
    const root = document.getElementById('casos')!;
    return casos.map(({ bodega, cajas }) => {
      const box = document.createElement('div');
      box.setAttribute('style', bodega);
      for (const css of cajas) {
        const caja = document.createElement('div');
        caja.setAttribute('style', css);
        box.append(caja);
      }
      root.replaceChildren(box);
      const origin = box.getBoundingClientRect();
      return [...box.children].map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
      });
    });
  }, casos);
}
