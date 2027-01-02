// Selectores en Chromium. Primero, el motor (src/puzzles/selectores/selector.ts) contra `document.querySelectorAll`:
// miles de árboles y selectores al azar (con una semilla fija), también rotos a propósito, tienen que dar lo mismo: lo
// que el motor toma, Chromium lo toma, y lo que el motor da por inválido, Chromium lo rechaza. Después, el selector de
// referencia de cada puzzle, en Chromium, toma justo lo marcado. Al final, la app en un teléfono angosto, en los dos
// diseños: los diez puzzles pasan axe en la página entera, nada se desplaza de lado, los controles miden 44 px y cada
// uno se resuelve con el teclado.

import { buildDoc, parse, select } from '../../src/puzzles/selectores/selector';
import { marked, SELECTORES } from '../../src/puzzles/selectores/puzzles';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';
import { arbolAlAzar, azar, mutado, seleccionarEnChromium, selectorAlAzar, type CasoSelector } from '../paginas/selectores';
import { CLAVE_DISENO } from '../paginas/temas';

test('el motor toma lo mismo que querySelectorAll de Chromium en miles de árboles y selectores al azar', async ({ page }) => {
  const r = azar(519);
  const casos: CasoSelector[] = [];
  for (let k = 0; k < 1500; k++) {
    const arbol = arbolAlAzar(r);
    const buenos = Array.from({ length: 10 }, () => selectorAlAzar(r));
    casos.push({ arbol, selectores: [...buenos, ...buenos.slice(0, 5).map((s) => mutado(r, s))] });
  }
  const chromium = await seleccionarEnChromium(page, casos);
  const distintos: string[] = [];
  const cuenta = { aceptados: 0, conAlgo: 0, invalidos: 0, noAceptados: 0 };
  for (const [k, c] of casos.entries()) {
    const doc = buildDoc(c.arbol);
    for (const [j, s] of c.selectores.entries()) {
      const motor = parse(s);
      const suyo = chromium[k][j];
      if (motor.ok) {
        cuenta.aceptados++;
        const mio = select(doc, motor.list);
        if (mio.length) cuenta.conAlgo++;
        if (suyo === null || suyo.join() !== mio.join()) distintos.push(`${JSON.stringify(s)}: motor [${mio}], Chromium ${suyo ? `[${suyo}]` : 'lo rechaza'} · ${JSON.stringify(c.arbol)}`);
      } else if (motor.kind === 'invalid') {
        cuenta.invalidos++;
        if (suyo !== null) distintos.push(`${JSON.stringify(s)}: el motor lo rechaza (${motor.message}) y Chromium toma [${suyo}]`);
      } else {
        // Lo que el puzzle no acepta puede valer o no en Chromium: no se compara.
        cuenta.noAceptados++;
      }
    }
  }
  expect(distintos.slice(0, 3), `${distintos.length} distintos de ${casos.length * 15}`).toEqual([]);
  // Que la comparación mida algo: selectores que toman elementos, inválidos y lo que el puzzle no acepta.
  expect(cuenta.aceptados).toBeGreaterThan(15000);
  expect(cuenta.conAlgo).toBeGreaterThan(4000);
  expect(cuenta.invalidos).toBeGreaterThan(1500);
  expect(cuenta.noAceptados).toBeLessThan(cuenta.aceptados / 4);
});

test('el selector de referencia de cada puzzle, en Chromium, toma justo lo marcado', async ({ page }) => {
  const chromium = await seleccionarEnChromium(
    page,
    SELECTORES.map((p) => ({ arbol: [...p.tree], selectores: [p.solution] })),
  );
  for (const [k, p] of SELECTORES.entries()) expect(chromium[k][0], p.id).toEqual(marked(p));
});

test.use({ caminoAndado: true });

for (const diseno of ['clasico', 'terminal'] as const) {
  for (const ancho of [320, 390]) {
    test.describe(`${diseno} a ${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

      test('los diez puzzles pasan axe, caben y se resuelven con el teclado', async ({ page }) => {
        if (diseno === 'terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
        const seccion = new Puzzles(page);
        for (const p of SELECTORES) {
          await page.goto(`/#puzzle-selectores--${p.id}`);
          await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
          if (diseno === 'terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
          // El HTML dice en palabras lo que el dibujo marca, también en Terminal.
          await expect(page.getByRole('region', { name: 'El HTML' }).getByText('● marcado')).toHaveCount(marked(p).length);
          for (const control of [page.getByRole('textbox', { name: 'Tu selector' }), page.getByRole('button', { name: 'Probar' })]) {
            const b = (await control.boundingBox())!;
            expect(b.height, p.id).toBeGreaterThanOrEqual(44);
            expect(b.x + b.width, p.id).toBeLessThanOrEqual(ancho);
          }
          // Un selector que toma de más: el HTML lo dice, y Probar también.
          await page.getByRole('textbox', { name: 'Tu selector' }).fill('*');
          await page.getByRole('button', { name: 'Probar' }).click();
          await expect(page.getByRole('alert')).toContainText('Sobran:');
          expect((await revisarConAxe(page)).faltas, p.id).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} a ${ancho} px`);
          await page.getByRole('textbox', { name: 'Tu selector' }).fill('');

          await seccion.selector(p.solution);
          await expect(seccion.aviso).toHaveAccessibleName(/^(¡Puzzle resuelto!|Resuelto otra vez)$/);
          await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
          expect((await revisarConAxe(page)).faltas, `${p.id} resuelto`).toEqual([]);
          await sinScrollHorizontal(page, `${p.id} resuelto a ${ancho} px`);
        }
      });
    });
  }
}
