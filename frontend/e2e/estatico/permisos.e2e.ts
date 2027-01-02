// Permisos en un teléfono angosto, en los dos diseños (el de siempre y «Terminal»): los ocho puzzles, con axe sin
// faltas en la página entera, la tabla de archivos entera en su caja (sin desplazarse de lado) y cada uno resuelto con
// el teclado de verdad, escribiendo su solución.

import { PERMISOS } from '../../src/puzzles/permisos/puzzles';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';
import { CLAVE_DISENO } from '../paginas/temas';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

for (const diseno of ['clasico', 'terminal'] as const) {
  for (const ancho of [320, 390]) {
    test.describe(`${diseno} a ${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

      test('los ocho puzzles pasan axe, la tabla cabe y se resuelven escribiendo', async ({ page }) => {
        if (diseno === 'terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
        const seccion = new Puzzles(page);
        for (const p of PERMISOS) {
          await page.goto(`/#puzzle-permisos--${p.id}`);
          await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
          if (diseno === 'terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
          const tabla = page.getByRole('table', { name: 'Archivos' });
          // La ruta es la primera columna y se lee entera; nada se desplaza de lado.
          await expect(tabla.getByRole('columnheader')).toHaveText(['Nombre', 'Permisos', 'Dueño y grupo']);
          expect(await page.locator('.permisos-table-wrap').evaluate((el) => el.scrollWidth <= el.clientWidth), p.id).toBe(true);
          const caja = (await tabla.boundingBox())!;
          expect(caja.x + caja.width, p.id).toBeLessThanOrEqual(ancho);
          expect((await revisarConAxe(page)).faltas, p.id).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} a ${ancho} px`);

          await seccion.permisos(p.solution);
          await expect(seccion.aviso).toHaveAccessibleName(/^(¡Puzzle resuelto!|Resuelto otra vez)$/);
          await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} resuelto`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} resuelto a ${ancho} px`);
        }
      });
    });
  }
}
