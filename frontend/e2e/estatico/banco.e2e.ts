// El Banco de pruebas en el build de producción, con las cabeceras de nginx: las pruebas corren en el worker de
// verdad, en Python (Pyodide servido por la misma app) y en JavaScript; una solución correcta pero cuadrática no pasa
// la prueba grande en 4 segundos, y un bucle sin fin se corta sin colgar la página. Python tarda unos segundos la
// primera vez: carga ~13 MB.

import { KATAS } from '../../src/puzzles/banco/katas';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const par = KATAS.find((k) => k.id === 'par-de-combustible')!;

async function abrir(seccion: Puzzles, titulo: string) {
  await seccion.abrir();
  await seccion.jugarRecomendado('Banco de pruebas', KATAS[0].title);
  if (titulo !== KATAS[0].title) {
    await seccion.page.goto(`/#puzzle-banco--${KATAS.find((k) => k.title === titulo)!.id}`);
    await expect(seccion.page.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
  }
}

test('Python corre en el worker: la solución clara pasa las ocultas y la prueba grande', async ({ page }) => {
  test.setTimeout(90_000);
  const seccion = new Puzzles(page);
  await abrir(seccion, par.title);
  await seccion.banco(par.solutions[0].python, 'Python');
  await expect(page.getByRole('region', { name: 'Aceptada' })).toBeVisible({ timeout: 60_000 });
  await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Otras formas de resolverla' }).getByRole('listitem')).toHaveCount(par.solutions.length);
  await expect(page.getByText(/^Resuelta en:/)).toContainText('Python');
});

test('una solución correcta pero cuadrática pasa las chicas y no llega a tiempo con la grande', async ({ page }) => {
  test.setTimeout(60_000);
  const seccion = new Puzzles(page);
  await abrir(seccion, par.title);
  const cuadratica = `function ${par.fn}(cells, target) {
  for (let j = 1; j < cells.length; j++) {
    for (let i = 0; i < j; i++) if (cells[i] + cells[j] === target) return [i, j];
  }
  return [];
}`;
  await seccion.banco(cuadratica);
  const resultado = page.getByRole('region', { name: 'Tiempo límite' });
  await expect(resultado).toBeVisible({ timeout: 20_000 });
  await expect(resultado).toContainText('Correcta con las pruebas chicas, pero lenta');
  // Contó como envío fallido: la correcta, después, da 2 estrellas.
  await seccion.banco(par.solutions[0].javascript);
  await expect(seccion.aviso.getByRole('img', { name: '2 de 3 estrellas' })).toBeVisible({ timeout: 20_000 });
});

test('un bucle sin fin al probar se corta a los 8 segundos, no cuenta, y lo siguiente corre igual', async ({ page }) => {
  test.setTimeout(60_000);
  const seccion = new Puzzles(page);
  await abrir(seccion, KATAS[0].title);
  await page.getByRole('textbox', { name: 'Tu solución · JavaScript' }).fill(`function ${KATAS[0].fn}(readings) {\n  while (true) {}\n}`);
  await page.getByRole('button', { name: 'Probar' }).click();
  await expect(page.getByRole('region', { name: 'Error' })).toContainText('siguió corriendo después de 8 segundos', { timeout: 20_000 });
  await seccion.banco(KATAS[0].solutions[0].javascript);
  await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('una kata con su resultado y sus soluciones no se desborda', async ({ page }) => {
    const seccion = new Puzzles(page);
    const ruta = KATAS.find((k) => k.id === 'ruta-de-la-sonda')!;
    await abrir(seccion, ruta.title);
    await sinScrollHorizontal(page, 'kata');
    await page.getByRole('textbox', { name: 'Tu solución · JavaScript' }).fill(`function ${ruta.fn}(grid) {\n  return 0;\n}`);
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.getByRole('region', { name: 'Respuesta equivocada' })).toBeVisible();
    await sinScrollHorizontal(page, 'kata con un caso que falló');
    await seccion.banco(ruta.solutions[0].javascript);
    await expect(seccion.aviso).toBeVisible({ timeout: 20_000 });
    await sinScrollHorizontal(page, 'kata resuelta, con sus soluciones');
  });
});
