// Las Transmisiones en el build de producción, con las cabeceras de nginx: un programa de Python que lee la entrada
// estándar corre en el worker de verdad, su última línea se usa como respuesta y se abre la segunda parte; la entrada
// se descarga como archivo; y en el teléfono nada se desborda. Corre desde el 1 de diciembre de 2026: antes, el primer
// día todavía no llega.

import { readFile } from 'node:fs/promises';
import { TRANSMISIONES } from '../../src/puzzles/transmisiones/days';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const dia = TRANSMISIONES[0];

async function abrir(seccion: Puzzles) {
  await seccion.abrir();
  await seccion.jugarRecomendado('Transmisiones', dia.title);
}

test('un programa de Python que lee la entrada estándar resuelve la primera parte desde el navegador', async ({ page }) => {
  test.setTimeout(90_000);
  const seccion = new Puzzles(page);
  await abrir(seccion);
  const entrada = await seccion.entrada();
  await page.getByRole('radio', { name: 'Python' }).check();
  // El programa no calcula: imprime la respuesta que da la referencia, leyendo la entrada como la leería afuera.
  const respuesta = String(dia.solve1(entrada));
  const programa = `import sys\nlineas = sys.stdin.read().splitlines()\nprint("líneas:", len(lineas))\nprint(${JSON.stringify(respuesta)})\n`;
  await page.getByRole('textbox', { name: 'Tu programa · Python' }).fill(programa);
  await page.getByRole('button', { name: 'Ejecutar con mi entrada' }).click();
  const consola = page.getByRole('region', { name: 'Consola' });
  await expect(consola).toContainText(`líneas: ${entrada.split('\n').length}`, { timeout: 60_000 });
  await page.getByRole('button', { name: `Usar «${respuesta}» como respuesta` }).click();
  await page.getByRole('button', { name: 'Enviar respuesta' }).click();
  await expect(page.getByRole('region', { name: 'Parte 2' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Respuesta de la parte 2' })).toBeVisible();
});

test('la entrada se descarga como archivo y es la misma que se ve', async ({ page }) => {
  const seccion = new Puzzles(page);
  await abrir(seccion);
  const entrada = await seccion.entrada();
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Descargar entrada-01\.txt$/ }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('entrada-01.txt');
  expect(await readFile((await archivo.path())!, 'utf8')).toBe(`${entrada}\n`);
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('el índice con los días por llegar y una Transmisión con su entrada desplegada no se desbordan', async ({ page }) => {
    const seccion = new Puzzles(page);
    await seccion.abrir();
    // Hasta el 11 de diciembre, el último día todavía no llega y su casilla dice cuándo.
    if (new Date() < new Date(2026, 11, 12)) await expect(seccion.seccion('Transmisiones').getByText('Llega el 12 de diciembre')).toBeVisible();
    await sinScrollHorizontal(page, 'índice con las Transmisiones');
    await seccion.jugarRecomendado('Transmisiones', dia.title);
    await seccion.entrada();
    await sinScrollHorizontal(page, 'Transmisión con la entrada desplegada');
  });
});
