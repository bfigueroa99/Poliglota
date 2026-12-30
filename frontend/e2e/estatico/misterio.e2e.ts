// El Misterio SQL en el build de producción, con las cabeceras de nginx (la CSP de la página no deja compilar
// WebAssembly): las consultas corren en SQLite de verdad, en el worker, con sql.js servido por la misma app y sin
// pedir nada a otro servidor; un error de SQL se lee sin romper la pantalla; una consulta sin fin se corta y la
// siguiente corre igual; y en el teléfono (también a 320 px con letra muy grande) la tabla del resultado y la solución
// se desplazan dentro de su caja, y axe no encuentra faltas con el caso abierto ni cerrado.

import { emptyProgress, type Progress } from '../../src/core/game';
import { CASES } from '../../src/puzzles/misterio/cases';
import { pathWalked } from '../../src/test/camino';
import { expect, test } from '../fixtures/prueba';
import { CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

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

  test('una tabla ancha se desplaza dentro de su caja, sin desbordar la página; axe sin faltas, también con el caso cerrado', async ({ page }) => {
    const seccion = new Puzzles(page);
    await abrir(seccion);
    await correr(page, "SELECT a.*, t.*, a.puerta || ' · ' || t.nombre || ' · ' || t.area AS resumen_largo FROM accesos AS a JOIN tripulantes AS t ON t.id = a.tripulante_id");
    const caja = page.getByRole('region', { name: 'Filas del resultado' });
    await expect(caja).toBeVisible({ timeout: 15_000 });
    expect(await caja.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await sinScrollHorizontal(page, 'Misterio SQL con una tabla ancha');
    expect((await revisarConAxe(page)).faltas, 'caso abierto').toEqual([]);

    await seccion.misterio(caso);
    await expect(page.getByRole('region', { name: 'Consulta que resuelve el caso' })).toBeVisible();
    await sinScrollHorizontal(page, 'Misterio SQL cerrado');
    expect((await revisarConAxe(page)).faltas, 'caso cerrado').toEqual([]);
  });

  // Los casos 2 y 3 en el build de producción: el segundo une tres tablas; el tercero, cinco, con `WITH`, `GROUP BY` y
  // `NOT EXISTS`. Su solución corre en el worker y da una sola fila, la de quien hay que acusar.
  for (const otro of CASES.slice(1)) {
    test(`«${otro.title}»: la consulta que lo resuelve da una fila y el caso se cierra a la primera, sin desborde ni faltas de axe`, async ({ page }) => {
      const seccion = new Puzzles(page);
      await page.goto(`/#puzzle-misterio--${otro.id}`);
      await expect(page.getByRole('heading', { level: 2, name: otro.title })).toBeVisible();
      const tablas = page.getByRole('region', { name: 'Las tablas del caso' }).getByRole('listitem');
      await expect(tablas).toHaveText(otro.tables.map((t) => `${t.name} (${t.columns.join(', ')}) ${t.about.replace(/`/g, '')}`));
      await sinScrollHorizontal(page, `${otro.title} abierto`);
      expect((await revisarConAxe(page)).faltas, 'caso abierto').toEqual([]);

      await correr(page, otro.solution);
      const resultado = page.getByRole('region', { name: 'Resultado', exact: true });
      await expect(resultado).toContainText('1 fila', { timeout: 15_000 });
      await expect(resultado.getByRole('cell', { name: otro.answer, exact: true })).toBeVisible();

      await seccion.misterio(otro);
      await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Consulta que resuelve el caso' })).toBeVisible();
      await sinScrollHorizontal(page, `${otro.title} cerrado`);
      expect((await revisarConAxe(page)).faltas, 'caso cerrado').toEqual([]);
    });
  }
});

test.describe('a 320 px con letra muy grande', () => {
  test.use({ viewport: { width: 320, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('nada se desborda: el caso, el error, la acusación y el caso cerrado; axe sin faltas', async ({ page }) => {
    const progreso: Progress = { ...emptyProgress(), onboarded: true, levels: pathWalked(), reading: { size: 'xlarge', motion: 'auto', at: '2026-12-23T12:00:00.000Z' } };
    await page.addInitScript(({ clave, progreso }) => localStorage.setItem(clave, JSON.stringify(progreso)), { clave: CLAVE_PROGRESO, progreso });
    await page.goto(`/#puzzle-misterio--${caso.id}`);
    await expect(page.getByRole('heading', { level: 2, name: caso.title })).toBeVisible();
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBe(20);
    await sinScrollHorizontal(page, 'caso con letra muy grande');

    await correr(page, 'SELECT nombre FROM tripulante');
    await expect(page.getByRole('region', { name: 'Error de SQL' })).toBeVisible({ timeout: 15_000 });
    const campo = page.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' });
    await campo.fill('Bruno Salas');
    await campo.press('Enter');
    await expect(page.getByRole('alert')).toBeVisible();
    await sinScrollHorizontal(page, 'error y acusación equivocada con letra muy grande');
    expect((await revisarConAxe(page)).faltas, 'caso abierto').toEqual([]);

    await new Puzzles(page).misterio(caso);
    await expect(page.getByRole('region', { name: 'Consulta que resuelve el caso' })).toBeVisible();
    await sinScrollHorizontal(page, 'caso cerrado con letra muy grande');
    expect((await revisarConAxe(page)).faltas, 'caso cerrado').toEqual([]);
  });

  // Los casos 2 y 3 tienen más tablas y una solución más larga: con letra muy grande tampoco se desbordan.
  for (const otro of CASES.slice(1)) {
    test(`«${otro.title}» con letra muy grande: abierto, con una tabla entera y cerrado, sin desborde ni faltas de axe`, async ({ page }) => {
      const progreso: Progress = { ...emptyProgress(), onboarded: true, levels: pathWalked(), reading: { size: 'xlarge', motion: 'auto', at: '2026-12-23T12:00:00.000Z' } };
      await page.addInitScript(({ clave, progreso }) => localStorage.setItem(clave, JSON.stringify(progreso)), { clave: CLAVE_PROGRESO, progreso });
      await page.goto(`/#puzzle-misterio--${otro.id}`);
      await expect(page.getByRole('heading', { level: 2, name: otro.title })).toBeVisible();
      await sinScrollHorizontal(page, `${otro.title} abierto con letra muy grande`);
      expect((await revisarConAxe(page)).faltas, 'caso abierto').toEqual([]);

      // La tabla más ancha de cada caso, entera.
      const ancha = [...otro.tables].sort((a, b) => b.columns.length - a.columns.length)[0];
      await correr(page, `SELECT * FROM ${ancha.name}`);
      const resultado = page.getByRole('region', { name: 'Resultado', exact: true });
      await expect(resultado.getByRole('columnheader')).toHaveText(ancha.columns, { timeout: 15_000 });
      await sinScrollHorizontal(page, `${otro.title} con ${ancha.name} y letra muy grande`);
      expect((await revisarConAxe(page)).faltas, 'con resultado').toEqual([]);

      await new Puzzles(page).misterio(otro);
      await expect(page.getByRole('region', { name: 'Consulta que resuelve el caso' })).toBeVisible();
      await sinScrollHorizontal(page, `${otro.title} cerrado con letra muy grande`);
      expect((await revisarConAxe(page)).faltas, 'caso cerrado').toEqual([]);
    });
  }
});
