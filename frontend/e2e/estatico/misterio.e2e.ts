// El Misterio SQL en el build de producción, con las cabeceras de nginx (la CSP de la página no deja compilar
// WebAssembly): las consultas corren en SQLite de verdad, en el worker, con sql.js servido por la misma app y sin
// pedir nada a otro servidor; un error de SQL se lee sin romper la pantalla; una consulta sin fin se corta y la
// siguiente corre igual; y en el teléfono la tabla del resultado se desplaza dentro de su caja.

import { CASES } from '../../src/puzzles/misterio/cases';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

const caso = CASES[0];

async function abrir(seccion: Puzzles) {
  await seccion.abrir();
  await seccion.jugarRecomendado('Misterio SQL', caso.title);
}

const consulta = (page: Puzzles['page']) => page.getByRole('textbox', { name: 'Tu consulta (SQL)' });

async function correr(page: Puzzles['page'], sql: string) {
  await consulta(page).fill(sql);
  await page.getByRole('button', { name: 'Ejecutar' }).click();
}

test('las consultas corren en SQLite dentro del worker, con sql.js de la misma app y sin otra red', async ({ page, baseURL }) => {
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(r.url()));
  const seccion = new Puzzles(page);
  await abrir(seccion);

  // La consulta de partida, con Ctrl+Enter desde el editor.
  await consulta(page).press('Control+Enter');
  const resultado = page.getByRole('region', { name: 'Resultado', exact: true });
  await expect(resultado).toContainText('10 filas', { timeout: 15_000 });
  await expect(resultado.getByRole('columnheader')).toHaveText(['id', 'tripulante_id', 'puerta', 'hora']);

  // SQLite de verdad: una función suya y un JOIN.
  await correr(page, "SELECT sqlite_version() AS version, count(*) AS n FROM accesos JOIN tripulantes ON tripulantes.id = accesos.tripulante_id");
  await expect(resultado.getByRole('columnheader')).toHaveText(['version', 'n']);
  await expect(resultado.getByRole('row').nth(1)).toHaveText(/^3\.\d+\.\d+18$/);

  const wasm = pedidos.filter((u) => u.endsWith('.wasm'));
  expect(wasm, 'el WebAssembly de SQLite').toHaveLength(1);
  expect(wasm[0]).toMatch(new RegExp(`^${baseURL}/assets/`));
  expect(pedidos.filter((u) => !u.startsWith(`${baseURL}/`)), 'pedidos a otro servidor').toEqual([]);
});

test('un error de SQL se muestra con su pista y la pantalla sigue andando', async ({ page }) => {
  const seccion = new Puzzles(page);
  await abrir(seccion);
  await correr(page, 'SELECT nombre FROM tripulante');
  const error = page.getByRole('region', { name: 'Error de SQL' });
  await expect(error).toContainText('No existe la tabla «tripulante».', { timeout: 15_000 });
  await expect(error).toContainText('SQLite dice: no such table: tripulante');
  await correr(page, "SELECT nombre FROM tripulantes WHERE area = 'Cocina'");
  await expect(page.getByRole('region', { name: 'Resultado', exact: true }).getByRole('cell')).toHaveText(['Diego Fuentes', 'Julián Soto']);
  await expect(error).toBeHidden();
});

test('una consulta que no termina se corta a los 6 segundos sin colgar la página, y la siguiente corre', async ({ page }) => {
  test.setTimeout(45_000);
  const seccion = new Puzzles(page);
  await abrir(seccion);
  await correr(page, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n');
  await expect(page.getByRole('button', { name: 'Consultando…' })).toBeDisabled();
  // La página responde mientras el worker gira.
  await page.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' }).fill('todavía escribo');
  await expect(page.getByRole('region', { name: 'Error de SQL' })).toContainText('siguió corriendo después de 6 segundos', { timeout: 15_000 });
  await correr(page, 'SELECT count(*) AS n FROM tripulantes');
  await expect(page.getByRole('region', { name: 'Resultado', exact: true }).getByRole('cell')).toHaveText(['10'], { timeout: 15_000 });
});

test('acusar a quien no es quita una estrella; con la consulta que lo resuelve, el caso se cierra', async ({ page }) => {
  const seccion = new Puzzles(page);
  await abrir(seccion);
  const campo = page.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' });
  await campo.fill('Bruno Salas');
  await campo.press('Enter');
  await expect(page.getByRole('alert')).toContainText('«Bruno Salas» no es quien buscas.');
  await seccion.misterio(caso);
  await expect(seccion.aviso.getByRole('img', { name: '2 de 3 estrellas' })).toBeVisible();
  await expect(page.getByRole('region', { name: `Caso cerrado: fue ${caso.answer}` })).toContainText('JOIN tripulantes');
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('una tabla ancha se desplaza dentro de su caja, sin desbordar la página', async ({ page }) => {
    const seccion = new Puzzles(page);
    await abrir(seccion);
    await correr(page, 'SELECT a.*, t.*, a.puerta || \' · \' || t.nombre || \' · \' || t.area AS resumen_largo FROM accesos AS a JOIN tripulantes AS t ON t.id = a.tripulante_id');
    const caja = page.getByRole('region', { name: 'Filas del resultado' });
    await expect(caja).toBeVisible({ timeout: 15_000 });
    expect(await caja.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await sinScrollHorizontal(page, 'Misterio SQL con una tabla ancha');
  });
});
