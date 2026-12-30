// Compuertas en un teléfono angosto: las tarjetas de las piezas, las salidas y la tabla de verdad de 16 filas caben en
// sus cajas (nada se desplaza de lado), y cada control mide al menos 44 px de alto. El sumador de 2 bits se arma con el
// teclado de verdad, se prueba y se resuelve.

import { COMPUERTAS } from '../../src/puzzles/compuertas/puzzles';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const sumador = COMPUERTAS.find((p) => p.id === 'sumador-de-2-bits')!;

for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('el sumador de 2 bits se arma con el teclado; las tarjetas y la tabla caben, con controles de 44 px', async ({ page }) => {
      const seccion = new Puzzles(page);
      await page.goto(`/#puzzle-compuertas--${sumador.id}`);
      await expect(page.getByRole('heading', { level: 2, name: sumador.title })).toBeVisible();

      // Probar sin nada armado dice qué falta.
      await page.getByRole('button', { name: 'Probar' }).click();
      await expect(page.getByRole('alert')).toHaveText('La salida s2 no está conectada: elige de dónde sale.');

      await seccion.circuito(sumador, sumador.solution);
      await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
      await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();

      // Con todo armado y probado: nada se desplaza de lado dentro de su caja.
      for (const caja of ['.cmp-gates', '.cmp-outputs', '.cmp-scroll', '.cmp-add']) {
        expect(await page.locator(caja).evaluate((el) => el.scrollWidth <= el.clientWidth), caja).toBe(true);
      }
      await expect(page.getByRole('table').getByRole('columnheader')).toHaveCount(4);
      const controles = [...(await page.getByRole('combobox').all()), ...(await page.locator('.cmp').getByRole('button').all())];
      // La lista de piezas, cinco entradas (dos del medio sumador y tres del sumador completo), tres salidas, «Agregar» y
      // los dos «Quitar».
      expect(controles).toHaveLength(1 + 5 + 3 + 1 + 2);
      for (const control of controles) {
        const caja = (await control.boundingBox())!;
        const nombre = (await control.getAttribute('aria-label')) ?? (await control.textContent()) ?? '';
        expect(caja.x, nombre).toBeGreaterThanOrEqual(0);
        expect(caja.x + caja.width, nombre).toBeLessThanOrEqual(ancho);
        expect(caja.height, nombre).toBeGreaterThanOrEqual(44);
      }
      await sinScrollHorizontal(page, `Compuertas a ${ancho} px`);
    });
  });
}
