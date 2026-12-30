// El Invernadero en el build de producción, con las cabeceras de nginx: el programa corre en el worker de verdad, en
// JavaScript, TypeScript y Python (Pyodide servido por la misma app, con `nosniff`), y el puente se descarga desde el
// puzzle. Python tarda unos segundos la primera vez: carga ~13 MB.

import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const fila = INVERNADERO[0];
const PYTHON = 'for _ in range(5):\n    move("east")\n    print("cosecho", harvest())\n';
const TYPESCRIPT = "const ir = (d: 'east'): boolean => move(d) as boolean;\nfor (let i: number = 0; i < 5; i++) { ir('east'); harvest(); }\n";

async function abrirFila(seccion: Puzzles) {
  await seccion.abrir();
  await seccion.jugarRecomendado('Invernadero', fila.title);
}

for (const [lenguaje, codigo] of [
  ['Python', PYTHON],
  ['TypeScript', TYPESCRIPT],
] as const) {
  test(`${lenguaje} corre en el navegador y resuelve la primera fila`, async ({ page }) => {
    test.setTimeout(90_000);
    const seccion = new Puzzles(page);
    await abrirFila(seccion);
    await seccion.invernadero(fila, lenguaje, codigo);
    await expect(seccion.aviso).toBeVisible({ timeout: 60_000 });
    await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
    const consola = page.getByRole('region', { name: 'Consola' });
    await expect(consola).toContainText('¡Meta cumplida! Gastaste 10 de batería (par 10).');
    if (lenguaje === 'Python') await expect(consola).toContainText('cosecho lettuce');
  });
}

test('un bucle que no llama al bot se corta y el siguiente programa corre igual', async ({ page }) => {
  test.setTimeout(60_000);
  const seccion = new Puzzles(page);
  await abrirFila(seccion);
  await seccion.invernadero(fila, 'JavaScript', 'while (true) {}');
  const consola = page.getByRole('region', { name: 'Consola' });
  await expect(consola).toContainText('siguió corriendo después de 8 segundos', { timeout: 20_000 });
  await seccion.invernadero(fila);
  await expect(seccion.aviso).toBeVisible();
});

test('el puente se descarga desde el puzzle y es el de esta versión', async ({ page }) => {
  const seccion = new Puzzles(page);
  await abrirFila(seccion);
  await page.getByRole('radio', { name: 'Otro lenguaje' }).check();
  const descarga = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Descargar invernadero.mjs' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('invernadero.mjs');
  const contenido = await (await archivo.createReadStream()).toArray();
  expect(Buffer.concat(contenido).toString()).toContain('ruta-entre-pilares');
});

for (const ancho of [360, 390]) {
  test(`en ${ancho} px no se desborda, ni con el panel de otro lenguaje`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    const seccion = new Puzzles(page);
    await seccion.abrir();
    await page.goto(`/#puzzle-invernadero--ruta-entre-pilares`);
    await expect(page.getByRole('heading', { level: 2, name: 'Ruta entre pilares' })).toBeVisible();
    await sinScrollHorizontal(page, 'Invernadero, el puzzle más grande');
    await page.getByRole('radio', { name: 'Otro lenguaje' }).check();
    await sinScrollHorizontal(page, 'Invernadero, otro lenguaje');
    await page.getByText('Comandos del bot', { exact: true }).click();
    await sinScrollHorizontal(page, 'Invernadero, comandos');
  });
}
