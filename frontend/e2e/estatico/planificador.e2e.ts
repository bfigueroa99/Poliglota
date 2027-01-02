// El Planificador en un teléfono angosto, en los dos diseños (el de siempre y «Terminal»): los ocho puzzles, con axe sin
// faltas en la página entera (sin probar, con una prueba fallida y resueltos), las tablas y el diagrama de Gantt enteros
// en su caja, nada que se desplace de lado, los campos de 44 px, y cada uno resuelto con el teclado de verdad: el plan
// escrito con Tab de núcleo en núcleo, o la política con las flechas y el quantum con Tab, y Enter.

import { PLANIFICADOR, type PlanificadorDef } from '../../src/puzzles/planificador/puzzles';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';
import { CLAVE_DISENO } from '../paginas/temas';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

/** Una respuesta que corre y no cumple las metas: FIFO, el orden de la lista, o cada núcleo al revés. */
function falla(p: PlanificadorDef): Record<string, string> {
  if (p.mode === 'policy') return { policy: 'fifo' };
  if (p.cores === 1) return { core1: p.procs.map((x) => x.id).join(' ') };
  return Object.fromEntries(Object.entries(p.solution).map(([k, v]) => [k, v.split(' ').reverse().join(' ')]));
}

for (const diseno of ['clasico', 'terminal'] as const) {
  for (const ancho of [320, 390]) {
    test.describe(`${diseno} a ${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

      test('los ocho puzzles pasan axe, las tablas caben y se resuelven con el teclado', async ({ page }) => {
        test.setTimeout(120_000);
        if (diseno === 'terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
        const seccion = new Puzzles(page);
        for (const p of PLANIFICADOR) {
          await page.goto(`/#puzzle-planificador--${p.id}`);
          await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
          if (diseno === 'terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
          // Los campos miden al menos 44 px de alto, para el dedo; cada opción de la política también.
          for (const campo of await page.getByRole('textbox').all()) expect((await campo.boundingBox())!.height, p.id).toBeGreaterThanOrEqual(44);
          for (const opcion of await page.locator('.pl-policy').all()) expect((await opcion.boundingBox())!.height, p.id).toBeGreaterThanOrEqual(44);
          expect((await revisarConAxe(page)).faltas, p.id).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} a ${ancho} px`);

          // Una prueba que corre y falla: las metas dicen por qué y aparece la línea de tiempo.
          await seccion.planificador(p, falla(p));
          await expect(page.getByRole('alert')).toContainText('Se cumplen');
          await expect(page.getByRole('listitem').filter({ hasText: '✗ Falla' }).first()).toBeVisible();
          await expect(page.getByRole('img', { name: /diagrama de Gantt/ })).toBeVisible();
          for (const caja of [...(await page.getByRole('table').all()), page.getByRole('img', { name: /diagrama de Gantt/ })]) {
            const b = (await caja.boundingBox())!;
            expect(b.x + b.width, p.id).toBeLessThanOrEqual(ancho);
          }
          expect((await revisarConAxe(page)).faltas, `${p.id} con una prueba fallida`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} con una prueba fallida a ${ancho} px`);

          await seccion.planificador(p, p.solution);
          await expect(seccion.aviso).toHaveAccessibleName(/^(¡Puzzle resuelto!|Resuelto otra vez)$/);
          await expect(seccion.aviso.getByRole('img', { name: '2 de 3 estrellas' })).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} resuelto`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} resuelto a ${ancho} px`);
        }
      });
    });
  }
}
