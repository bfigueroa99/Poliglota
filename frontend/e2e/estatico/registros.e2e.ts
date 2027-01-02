// Registros en un teléfono angosto, en los dos diseños (el de siempre y «Terminal»): los ocho puzzles, con axe sin
// faltas en la página entera (sin probar, con la corrida a la vista, con un envío que falla y resueltos), la corrida y
// sus tablas enteras en su caja, nada que se desplace de lado, el editor y los botones de 44 px, y cada uno resuelto
// con el teclado de verdad: el programa escrito en el editor, «Un paso» con Enter, y Tab hasta «Enviar».

import { REGISTROS, type RegistrosDef } from '../../src/puzzles/registros/puzzles';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';
import { CLAVE_DISENO } from '../paginas/temas';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

/** Un programa que escribe de memoria la salida del ejemplo: pasa «Probar», y «Enviar» lo rechaza en otra entrada. */
const deMemoria = (p: RegistrosDef) => p.spec(p.example).map((v) => `li x5, ${v}\nout x5`).join('\n');

for (const diseno of ['clasico', 'terminal'] as const) {
  for (const ancho of [320, 390]) {
    test.describe(`${diseno} a ${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

      test('los ocho puzzles pasan axe, la corrida cabe y se resuelven con el teclado', async ({ page }) => {
        test.setTimeout(180_000);
        if (diseno === 'terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
        const seccion = new Puzzles(page);
        for (const p of REGISTROS) {
          await page.goto(`/#puzzle-registros--${p.id}`);
          await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
          if (diseno === 'terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
          const editor = page.getByRole('textbox', { name: 'Programa en ensamblador' });
          expect((await editor.boundingBox())!.height, p.id).toBeGreaterThanOrEqual(44);
          for (const name of ['Probar', 'Un paso', 'Enviar']) expect((await page.getByRole('button', { name }).boundingBox())!.height, `${p.id} ${name}`).toBeGreaterThanOrEqual(44);
          expect((await revisarConAxe(page)).faltas, p.id).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} a ${ancho} px`);

          // La referencia, de a un paso: la instrucción que sigue queda marcada y el paso se anuncia.
          await editor.focus();
          await page.keyboard.type(p.solution);
          await page.keyboard.press('Tab');
          await page.keyboard.press('Tab');
          await expect(page.getByRole('button', { name: 'Un paso' })).toBeFocused();
          await page.keyboard.press('Enter');
          await page.keyboard.press('Enter');
          await expect(page.getByRole('status').filter({ hasText: 'Paso 2,' })).toBeAttached();
          const corrida = page.getByRole('region', { name: /La corrida/ });
          await expect(corrida.locator('[aria-current="step"]')).toContainText('← sigue');
          for (const caja of [corrida, ...(await corrida.getByRole('table').all()), corrida.getByRole('list', { name: 'El programa' })]) {
            const b = (await caja.boundingBox())!;
            expect(b.x + b.width, p.id).toBeLessThanOrEqual(ancho);
          }
          expect((await revisarConAxe(page)).faltas, `${p.id} de a un paso`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} de a un paso a ${ancho} px`);

          // Un envío que pasa el ejemplo y falla en otra entrada: dice cuál.
          await seccion.registros(deMemoria(p));
          await expect(page.getByRole('alert')).toContainText('Todavía no. Con otra entrada');
          expect((await revisarConAxe(page)).faltas, `${p.id} con un envío fallido`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} con un envío fallido a ${ancho} px`);

          await seccion.registros(p.solution);
          await expect(seccion.aviso).toHaveAccessibleName(/^(¡Puzzle resuelto!|Resuelto otra vez)$/);
          await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} resuelto`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} resuelto a ${ancho} px`);
        }
      });
    });
  }
}
