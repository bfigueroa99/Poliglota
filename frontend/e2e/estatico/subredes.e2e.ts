// Subredes en un teléfono angosto, en los dos diseños (el de siempre y «Terminal»): los ocho puzzles, con axe sin
// faltas en la página entera (sin probar, con una prueba fallida y resueltos), cada tabla entera en su caja, nada que se
// desplace de lado, y cada uno resuelto con el teclado de verdad: Tab de campo en campo y Enter. La primera prueba deja
// un campo con algo que no sirve, para ver en el navegador las metas que fallan y su porqué.

import { editableFields } from '../../src/puzzles/subredes/net';
import { SUBREDES } from '../../src/puzzles/subredes/puzzles';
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

      test('los ocho puzzles pasan axe, las tablas caben y se resuelven con el teclado', async ({ page }) => {
        test.setTimeout(120_000);
        if (diseno === 'terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
        const seccion = new Puzzles(page);
        for (const p of SUBREDES) {
          await page.goto(`/#puzzle-subredes--${p.id}`);
          await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
          if (diseno === 'terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
          const tablas = page.getByRole('table');
          await expect(tablas).toHaveCount(p.devices.length);
          for (const caja of await tablas.all()) {
            const b = (await caja.boundingBox())!;
            expect(b.x + b.width, p.id).toBeLessThanOrEqual(ancho);
          }
          // Los campos miden al menos 44 px de alto, para el dedo.
          for (const f of editableFields(p)) expect((await page.getByRole('textbox', { name: f.label }).boundingBox())!.height, f.key).toBeGreaterThanOrEqual(44);
          expect((await revisarConAxe(page)).faltas, p.id).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} a ${ancho} px`);

          // Una prueba que falla: el primer campo con una dirección que es de otra red.
          const [primero] = editableFields(p);
          const malo = primero.key.endsWith('.mask') ? '/8' : primero.key.endsWith('.dest') ? '192.0.2.0/24' : '192.0.2.77';
          await seccion.subredes(p, { ...p.solution, [primero.key]: malo });
          await expect(page.getByRole('alert')).toContainText('Se cumplen');
          await expect(page.getByRole('listitem').filter({ hasText: '✗ Falla' }).first()).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} con una prueba fallida`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} con una prueba fallida a ${ancho} px`);

          await seccion.subredes(p, p.solution);
          await expect(seccion.aviso).toHaveAccessibleName(/^(¡Puzzle resuelto!|Resuelto otra vez)$/);
          await expect(seccion.aviso.getByRole('img', { name: '2 de 3 estrellas' })).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} resuelto`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} resuelto a ${ancho} px`);
        }
      });
    });
  }
}
