// La Fábrica en el build de producción, con las cabeceras de nginx: el programa que la arma corre en el worker de
// verdad (Python con Pyodide servido por la misma app), la fábrica produce en la pantalla, el puente se descarga desde
// el puzzle y en el teléfono nada se desborda.

import { FABRICA } from '../../src/puzzles/fabrica/puzzles';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const cinta = FABRICA[0];
const PYTHON = 'width, height = size()\nfor x in range(1, width - 1):\n    place("belt", x, 0, "east")\nprint("costo", cost())\n';

test('Python arma la primera cinta en el navegador y la fábrica cumple el pedido', async ({ page }) => {
  test.setTimeout(90_000);
  const seccion = new Puzzles(page);
  await seccion.abrir();
  await seccion.jugarRecomendado('Fábrica', cinta.title);
  await seccion.fabrica(cinta, 'Python', PYTHON);
  await expect(seccion.aviso).toBeVisible({ timeout: 60_000 });
  await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
  const consola = page.getByRole('region', { name: 'Consola' });
  await expect(consola).toContainText('costo 7');
  await expect(consola).toContainText('Tu fábrica cuesta 7 (par 7).');
});

test('la línea de montaje de referencia corre en el worker y cumple el pedido', async ({ page }) => {
  const montaje = FABRICA[FABRICA.length - 1];
  const seccion = new Puzzles(page);
  await page.goto(`/#puzzle-fabrica--${montaje.id}`);
  await expect(page.getByRole('heading', { level: 2, name: montaje.title })).toBeVisible();
  await seccion.fabrica(montaje);
  await expect(seccion.aviso).toBeVisible();
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText(`(par ${montaje.par})`);
});

test('el puente de la Fábrica se descarga desde el puzzle y es el de esta versión', async ({ page }) => {
  const seccion = new Puzzles(page);
  await seccion.abrir();
  await seccion.jugarRecomendado('Fábrica', cinta.title);
  await page.getByRole('radio', { name: 'Otro lenguaje' }).check();
  const descarga = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Descargar fabrica.mjs' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('fabrica.mjs');
  const contenido = await (await archivo.createReadStream()).toArray();
  expect(Buffer.concat(contenido).toString()).toContain('linea-de-montaje');
});

for (const ancho of [360, 390]) {
  test(`en ${ancho} px la Fábrica no se desborda, ni con el panel de otro lenguaje`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    await page.goto('/#puzzle-fabrica--linea-de-montaje');
    await expect(page.getByRole('heading', { level: 2, name: 'Línea de montaje' })).toBeVisible();
    await sinScrollHorizontal(page, 'Fábrica, el puzzle más grande');
    await page.getByRole('radio', { name: 'Otro lenguaje' }).check();
    await sinScrollHorizontal(page, 'Fábrica, otro lenguaje');
    await page.getByText('Órdenes de la fábrica', { exact: true }).click();
    await sinScrollHorizontal(page, 'Fábrica, órdenes');
  });
}
