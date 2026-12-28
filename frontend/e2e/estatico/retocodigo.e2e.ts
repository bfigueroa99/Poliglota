// El reto de código del día en el build de producción, con las cabeceras de nginx: corre en el worker de los talleres,
// en JavaScript y en Python (Pyodide servido por la misma app), da su XP una vez y no se desborda en un teléfono.

import { dailyCodeIndex } from '../../src/core/daily';
import { DAILY_XP } from '../../src/core/game';
import { DAILY_CODE } from '../../src/workshops/daily';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';

const DIA = '2026-12-23';
const RETO = DAILY_CODE[dailyCodeIndex(DIA, DAILY_CODE.length)];

const editor = (page: import('@playwright/test').Page) => page.getByRole('textbox', { name: /^Tu código/ });

test.beforeEach(async ({ page }) => {
  // El mediodía de ese día en Santiago (la zona de las e2e): el reto es el de esa fecha.
  await page.clock.setFixedTime(new Date(`${DIA}T12:00:00-03:00`));
});

test('en JavaScript: la partida falla con lo que devolvió, la solución pasa con Ctrl+Enter y da su XP una vez', async ({ page }) => {
  await page.goto('/#reto-codigo');
  await expect(page.getByRole('heading', { level: 1, name: 'Reto de código' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: RETO.title })).toBeVisible();
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('No pasa:', { exact: false })).toHaveCount(5);
  await expect(page.getByRole('status')).toHaveText('Faltan 5 pruebas de 5.');

  await editor(page).fill(RETO.solutions.javascript);
  await editor(page).press('Control+Enter');
  const cierre = page.getByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
  await expect(cierre).toBeFocused();
  await expect(page.getByText('Pasa:', { exact: false })).toHaveCount(5);
  expect((await new App(page).progreso())?.codeDay).toBe(DIA);
  expect((await new App(page).progreso())?.xp).toBe(DAILY_XP);
  expect((await revisarConAxe(page)).faltas).toEqual([]);
});

test('uno de «Días anteriores» corre igual, queda marcado al recargar y no da XP', async ({ page }) => {
  const dia = '2026-12-19';
  const reto = DAILY_CODE[dailyCodeIndex(dia, DAILY_CODE.length)];
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/#reto-codigo');
  await page.getByText('Días anteriores', { exact: true }).click();
  await sinScrollHorizontal(page, 'los días anteriores');
  await page.getByRole('link', { name: reto.title }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Reto de código del 19 de diciembre' })).toBeFocused();
  await editor(page).fill(reto.solutions.javascript);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' })).toBeFocused();
  await page.reload();
  const fila = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: reto.title }) });
  await expect(fila).toContainText('Resuelto');
  await sinScrollHorizontal(page, 'un reto de un día anterior');
  expect((await revisarConAxe(page)).faltas).toEqual([]);
  const p = await new App(page).progreso();
  expect([p?.codeDays, p?.codeDay, p?.xp]).toEqual([[dia], undefined, 0]);
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('en Python corre con Pyodide en el worker, y la pantalla no se desborda', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/#reto-codigo');
    await expect(page.getByRole('heading', { level: 1, name: 'Reto de código' })).toBeVisible();
    await sinScrollHorizontal(page, 'el reto de código');
    await page.getByRole('radio', { name: 'Python' }).check();
    await expect(editor(page)).toHaveValue(new RegExp(`^def ${RETO.names.python}\\(`));
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByText('(¿falta el return?)', { exact: false }).first()).toBeVisible({ timeout: 60_000 });
    await sinScrollHorizontal(page, 'el reto de código con pruebas que fallan');
    await editor(page).fill(RETO.solutions.python);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' })).toBeVisible({ timeout: 30_000 });
    expect((await new App(page).progreso())?.codeDay).toBe(DIA);
    await sinScrollHorizontal(page, 'el reto de código resuelto');
    expect((await revisarConAxe(page)).faltas).toEqual([]);
  });
});
