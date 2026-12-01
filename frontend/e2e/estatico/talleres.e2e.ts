// Los talleres en el build de producción, con las cabeceras de nginx: cada paso corre en el worker de verdad, en
// JavaScript y en Python (Pyodide servido por la misma app); un bucle sin fin se corta sin colgar la página, y la
// pantalla de un taller no se desborda en un teléfono. Python tarda unos segundos la primera vez: carga ~13 MB.

import { findWorkshop } from '../../src/workshops/index';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';

const BITACORA = findWorkshop('bitacora-de-a-bordo')!;
const TURNOS = findWorkshop('turnos-de-guardia')!;

const editor = (page: import('@playwright/test').Page) => page.getByRole('textbox', { name: /^Tu código/ });

test('un paso de JavaScript: con un error dice qué falta; corregido, pasa y Enter sigue al siguiente', async ({ page }) => {
  await page.goto('/#taller-bitacora-de-a-bordo');
  await expect(page.getByRole('heading', { level: 1, name: 'Bitácora de a bordo' })).toBeVisible();
  await editor(page).fill(`${BITACORA.start}console.log("hola");`);
  await editor(page).press('Control+Enter');
  await expect(page.getByText('No pasa:', { exact: false })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('hola');

  await editor(page).fill(BITACORA.steps[0].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  const seguir = page.getByRole('button', { name: 'Seguir al paso 2' });
  await expect(seguir).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(editor(page)).toHaveValue(BITACORA.steps[0].solution);
  await expect(page.getByText('Paso 2', { exact: true })).toBeVisible();
});

test('un lab de Python corre en el worker con Pyodide y se termina', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/#taller-turnos-de-guardia');
  await expect(page.getByRole('heading', { level: 1, name: 'Turnos de guardia' })).toBeVisible();
  await editor(page).fill(TURNOS.steps[0].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('region', { name: '¡Lab terminado: Turnos de guardia!' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('Guardias listas');
});

test('un bucle sin fin se corta a los 8 segundos sin colgar la página, y lo siguiente corre igual', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/#taller-bitacora-de-a-bordo');
  await editor(page).fill('while (true) {}');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('siguió corriendo después de 8 segundos', { timeout: 20_000 });
  await editor(page).fill(BITACORA.steps[0].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeVisible();
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('el índice y un taller con sus pruebas no se desbordan', async ({ page }) => {
    await page.goto('/#talleres');
    await expect(page.getByRole('heading', { level: 1, name: 'Talleres' })).toBeVisible();
    await sinScrollHorizontal(page, 'talleres');
    await page.goto('/#taller-inventario-de-la-bodega');
    await editor(page).fill('const cargo = ["agua"];');
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByText('No pasa:', { exact: false })).toBeVisible();
    await sinScrollHorizontal(page, 'un taller con una prueba que falla');
  });
});
