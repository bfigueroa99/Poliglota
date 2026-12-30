// Los talleres en el build de producción, con las cabeceras de nginx: cada paso corre en el worker de verdad, en
// JavaScript y en Python (Pyodide servido por la misma app); un bucle sin fin se corta sin colgar la página, y la
// pantalla de un taller no se desborda en un teléfono. Python tarda unos segundos la primera vez: carga ~13 MB.

import { findWorkshop } from '../../src/workshops/index';
import { expect, test } from '../fixtures/prueba';
import { chicos, sinScrollHorizontal } from '../paginas/diseno';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const BITACORA = findWorkshop('bitacora-de-a-bordo')!;
const MANIFIESTO = findWorkshop('manifiesto-de-carga')!;
const BODEGA = findWorkshop('la-bodega-en-tablas')!;
const TURNOS = findWorkshop('turnos-de-guardia')!;
const SENSORES = findWorkshop('lecturas-de-sensores')!;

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

test('un paso de TypeScript: el compilador de verdad, en el worker, dice el error de tipos en español; corregido, pasa', async ({ page }) => {
  test.setTimeout(60_000);
  const bajados: string[] = [];
  page.context().on('request', (r) => /type-checker-/.test(r.url()) && bajados.push(r.url()));
  await page.goto('/#taller-manifiesto-de-carga');
  await expect(page.getByRole('heading', { level: 1, name: 'Manifiesto de carga' })).toBeVisible();
  await editor(page).fill(MANIFIESTO.steps[0].solution.replace('= 40', '= "40"'));
  // Pesa 1 MB: no se baja hasta que hace falta.
  expect(bajados).toEqual([]);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText("Línea 3: error de tipos: El tipo 'string' no se puede asignar al tipo 'number'.", { timeout: 30_000 });
  await editor(page).fill(MANIFIESTO.steps[0].solution);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeFocused();
});

test('un paso de SQL corre en SQLite de verdad: el error dice su línea; una consulta sin fin se detiene y lo siguiente corre igual', async ({ page }) => {
  await page.goto('/#taller-la-bodega-en-tablas');
  await expect(page.getByRole('heading', { level: 1, name: 'La bodega en tablas' })).toBeVisible();
  const consola = page.getByRole('region', { name: 'Consola' });
  await editor(page).fill('CREATE TABLE cargas (\n  id INTEGER PRIMARY KEY,\n);');
  await editor(page).press('Control+Enter');
  await expect(consola).toContainText('Línea 1: SQL no entiende lo que hay cerca de «)».');
  await editor(page).fill('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT COUNT(*) FROM n;');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(consola).toContainText('Detuviste tu programa.');
  await editor(page).fill(BODEGA.steps[0].solution);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeFocused();
  await expect(consola).toContainText('Listo: 1 sentencia, sin filas que mostrar.');
});

test('un lab de Python corre en el worker con Pyodide y se termina', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/#taller-turnos-de-guardia');
  await expect(page.getByRole('heading', { level: 1, name: 'Turnos de guardia' })).toBeVisible();
  // Con un `;` que sobra: el lab se termina igual y queda la nota de estilo, sin la de `print` (imprimir es lo pedido).
  await editor(page).fill(`${TURNOS.steps[0].solution}listo = True;\n`);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('region', { name: '¡Lab terminado: Turnos de guardia!' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('Guardias listas');
  const comentarios = page.getByRole('region', { name: 'Para escribirlo mejor' }).getByRole('listitem');
  await expect(comentarios).toHaveText(['Nota En Python no hace falta el ; al final de la línea.']);
});

test('un taller de Python hasta su paso con `raise`: el ValueError de la prueba no corta la página y dice qué falta', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/#taller-lecturas-de-sensores');
  await expect(page.getByRole('heading', { level: 1, name: 'Lecturas de sensores' })).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await editor(page).fill(SENSORES.steps[i].solution);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    const seguir = page.getByRole('button', { name: `Seguir al paso ${i + 2}` });
    await expect(seguir).toBeVisible({ timeout: 60_000 });
    await seguir.click();
  }
  // El paso 5 empieza con el código del 4: su `parse_reading` lanza el ValueError de Python, no el propio.
  await expect(editor(page)).toHaveValue(SENSORES.steps[3].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('No pasa:', { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('if "=" not in line:', { exact: false })).toBeVisible();
  await editor(page).fill(SENSORES.steps[4].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('button', { name: 'Seguir al paso 6' })).toBeVisible({ timeout: 60_000 });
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

  test('el índice y un taller con sus pruebas y sus comentarios no se desbordan', async ({ page }) => {
    await page.goto('/#talleres');
    await expect(page.getByRole('heading', { level: 1, name: 'Talleres' })).toBeVisible();
    await sinScrollHorizontal(page, 'talleres');
    await page.goto('/#taller-inventario-de-la-bodega');
    await editor(page).fill('const cargo = ["agua"];');
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByText('No pasa:', { exact: false })).toBeVisible();
    await sinScrollHorizontal(page, 'un taller con una prueba que falla');
    await page.goto('/#taller-bitacora-de-a-bordo');
    await expect(page.getByRole('heading', { level: 1, name: 'Bitácora de a bordo' })).toBeVisible();
    await editor(page).fill(`${BITACORA.steps[0].solution}var shipName = "Aurora";\nif (shipName == "Aurora") shipName = "Aurora";\n`);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByRole('region', { name: 'Para escribirlo mejor' }).getByRole('listitem')).toHaveCount(2);
    // `==` y `===` se ven distintos: sin las ligaduras de la fuente de código, que los dibujaban como un solo signo.
    const codigo = page.getByRole('region', { name: 'Para escribirlo mejor' }).locator('code', { hasText: /^===$/ });
    expect(await codigo.evaluate((el) => getComputedStyle(el).fontVariantLigatures)).toBe('none');
    await sinScrollHorizontal(page, 'un paso que pasa con dos comentarios de estilo');
  });
});

// El tamaño de lo que se toca (WCAG 2.5.8): ‹ y › de los pasos son de un carácter y medían 23 px de ancho, como los del
// calendario de la racha antes del Loop 46 (`objetivos.e2e.ts`). Cuadrados como su alto: 40 px, y 44 con el dedo.
test('en escritorio, cada control de un taller mide al menos 24×24 px, también ‹ y › de los pasos', async ({ page }) => {
  await page.goto('/#taller-bitacora-de-a-bordo');
  await expect(page.getByRole('button', { name: 'Paso anterior' })).toBeVisible();
  expect(await chicos(page, 24)).toEqual([]);
});

test.describe('con el dedo', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('‹ y › de los pasos de un taller miden 44×44 px', async ({ page }) => {
    await page.goto('/#taller-bitacora-de-a-bordo');
    for (const nombre of ['Paso anterior', 'Paso siguiente']) {
      const caja = (await page.getByRole('button', { name: nombre }).boundingBox())!;
      expect(caja.width, nombre).toBeGreaterThanOrEqual(44);
      expect(caja.height, nombre).toBeGreaterThanOrEqual(44);
    }
    expect(await chicos(page, 24)).toEqual([]);
  });
});
