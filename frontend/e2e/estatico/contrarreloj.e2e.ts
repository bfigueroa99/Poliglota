// La ronda contra el reloj de Vim en un teléfono (#223). Al tocar un botón bajo el editor, el editor pierde el foco
// antes del clic; si su barra de estado creciera en ese momento («Toca para escribir» en vez de nada), el botón bajaría
// y el clic caería encima de él: a 320 px el primer toque en «Ver solución» se perdía casi siempre. jsdom no calcula
// diseño ni sintetiza el clic de un toque: esto solo se ve aquí.

import { emptyProgress } from '../../src/core/game';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE_PROGRESO } from '../paginas/App';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Practica } from '../paginas/Practica';

const PRIMERO = nivel('vim');
const FECHA = '2026-11-30T15:00:00.000Z';

for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('el primer toque en «Ver solución» la muestra, y la barra del editor no cambia de alto con el foco', async ({ page }) => {
      const progreso = { ...emptyProgress(), onboarded: true, levels: { [`vim/${PRIMERO.nivel.id}`]: { stars: 3, completions: 1, firstAt: FECHA, lastAt: FECHA } } };
      await page.addInitScript(
        ({ clave, progreso }) => {
          if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
        },
        { clave: CLAVE_PROGRESO, progreso },
      );
      const practica = new Practica(page);
      await practica.abrir('Vim libre');
      // Los demás editores no guardan ese lugar: en el teléfono sería una franja vacía. Con el foco, la barra del editor
      // libre mide lo que mide en una línea.
      await practica.editorVim.focus();
      const barraLibre = page.locator('.vim', { has: practica.editorVim }).locator('.vim-status');
      expect((await barraLibre.boundingBox())!.height, 'la barra del editor libre').toBe(30);
      const ronda = page.getByRole('region', { name: 'Contra el reloj' });
      await ronda.getByRole('button', { name: 'Empezar la ronda' }).click();
      const editor = ronda.getByRole('textbox');
      await expect(editor).toBeFocused();
      const barra = ronda.locator('.vim-status');
      const conFoco = (await barra.boundingBox())!.height;
      await editor.blur();
      await expect(editor).not.toBeFocused();
      expect((await barra.boundingBox())!.height, 'la barra sin foco').toBe(conFoco);
      await editor.focus();
      // La invitación reservada ocupa su lugar sin verse ni leerse: con el foco, el lector no oye «Toca para escribir».
      expect(await barra.ariaSnapshot()).not.toContain('Toca para escribir');
      await expect(barra.getByRole('status')).toHaveText('');

      // Con el foco en el editor, un solo toque en el centro del botón, como el dedo: sin esperar a que se acomode.
      const ver = ronda.getByRole('button', { name: 'Ver solución (la ronda no deja marca)' });
      await ver.evaluate((b) => b.scrollIntoView({ block: 'center' }));
      await expect(editor).toBeFocused();
      const caja = (await ver.boundingBox())!;
      await page.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height / 2);
      await expect(ronda.getByText('Una solución:')).toBeVisible();
      await expect(ver).toHaveCount(0);
      await sinScrollHorizontal(page, `la ronda con la solución a la vista, a ${ancho} px`);
    });
  });
}
