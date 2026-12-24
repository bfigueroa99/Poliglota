// La ronda de katas contra el reloj en el build de producción (#316): corre en el worker de los puzzles, con la prueba
// grande de la kata media, en un teléfono de 320 px; y en Python, el reloj espera mientras se carga Pyodide.

import { kataRoundOf } from '../../src/core/kataRound';
import { KATAS } from '../../src/puzzles/banco/katas';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Practica } from '../paginas/Practica';

const DIA = '2026-12-23';
const RONDA = kataRoundOf(KATAS, DIA);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${DIA}T12:00:00-03:00`));
});

test('en JavaScript, a 320 px: las tres katas, la marca y volver con la marca guardada al recargar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await new Practica(page).abrir('Código');
  const ronda = page.getByRole('region', { name: 'Ronda contra el reloj' });
  await sinScrollHorizontal(page, 'la ronda sin empezar');
  await ronda.getByRole('button', { name: 'Empezar la ronda' }).click();
  for (const [i, kata] of RONDA.entries()) {
    await expect(ronda.getByRole('heading', { level: 3, name: kata.title })).toBeFocused();
    await expect(ronda.getByRole('status', { name: 'La ronda' })).toContainText(`Kata ${i + 1} de 3`);
    if (i === 0) {
      await sinScrollHorizontal(page, 'una kata de la ronda');
      expect((await revisarConAxe(page)).faltas).toEqual([]);
    }
    await ronda.getByRole('textbox', { name: /^Tu solución/ }).fill(kata.solutions[0].javascript);
    await ronda.getByRole('button', { name: 'Enviar' }).click();
  }
  await expect(ronda.getByRole('heading', { level: 3, name: 'Resultado' })).toBeFocused();
  await expect(ronda.getByRole('status', { name: 'La ronda' })).toContainText('Primera marca en JavaScript');
  await sinScrollHorizontal(page, 'el resultado de la ronda');
  expect((await revisarConAxe(page)).faltas).toEqual([]);
  await new Practica(page).abrir('Código');
  await page.reload();
  await page.getByRole('tab', { name: 'Código' }).click();
  await expect(ronda.getByText(/Tu mejor marca en JavaScript/)).toBeVisible();
});

test('en Python: la primera pasa con Pyodide servido por la app', async ({ page }) => {
  await new Practica(page).abrir('Código');
  const ronda = page.getByRole('region', { name: 'Ronda contra el reloj' });
  await ronda.getByRole('radio', { name: 'Python' }).check();
  await ronda.getByRole('button', { name: 'Empezar la ronda' }).click();
  await ronda.getByRole('textbox', { name: /^Tu solución/ }).fill(RONDA[0].solutions[0].python);
  await ronda.getByRole('button', { name: 'Enviar' }).click();
  await expect(ronda.getByRole('heading', { level: 3, name: RONDA[1].title })).toBeFocused({ timeout: 60_000 });
});
