// Autómatas en un teléfono angosto: cada tarjeta de estado cabe entera (sus dos listas a la vista, sin desplazar nada) y
// cada control mide al menos 44 px de alto. Se arma con el teclado de verdad el de cuatro estados y se resuelve.

import { AUTOMATAS } from '../../src/puzzles/automatas/puzzles';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const cuatro = AUTOMATAS.find((p) => p.id === 'penultimo-es-1')!;

for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('las cuatro tarjetas caben enteras, con controles de 44 px, y el autómata se arma con el teclado', async ({ page }) => {
      const seccion = new Puzzles(page);
      await page.goto(`/#puzzle-automatas--${cuatro.id}`);
      await expect(page.getByRole('heading', { level: 2, name: cuatro.title })).toBeVisible();
      for (let s = 1; s < cuatro.solution.accepting.length; s++) await page.getByRole('button', { name: 'Agregar un estado' }).click();

      // Las tarjetas no se desplazan de lado, y cada control queda dentro de la pantalla.
      const tarjetas = page.locator('.afd-states');
      expect(await tarjetas.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const controles = [
        ...(await page.getByRole('combobox', { name: /^Desde q\d con [01]$/ }).all()),
        ...(await page.locator('.afd-check').all()),
        page.getByRole('textbox', { name: 'Una cadena tuya' }),
      ];
      expect(controles).toHaveLength(4 * 2 + 4 * 2 + 1);
      for (const control of controles) {
        const caja = (await control.boundingBox())!;
        expect(caja.x, (await control.textContent()) ?? '').toBeGreaterThanOrEqual(0);
        expect(caja.x + caja.width).toBeLessThanOrEqual(ancho);
        expect(caja.height).toBeGreaterThanOrEqual(44);
      }
      await sinScrollHorizontal(page, `Autómatas a ${ancho} px`);

      // Se vuelve a una sola tarjeta y se arma entero con el teclado.
      for (let s = 1; s < cuatro.solution.accepting.length; s++) await page.getByRole('button', { name: /^Quitar q\d$/ }).click();
      await seccion.automata(cuatro.solution);
      await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
      await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
    });
  });
}
