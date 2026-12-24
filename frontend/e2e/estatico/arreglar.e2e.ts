// «Arregla el error» (#311) en el build: sale en la ronda más difícil de su nivel, se juega en un teléfono angosto sin
// desbordar, y una corrección equivocada dice cómo iba la línea.

import type { FixExercise } from '../../src/core/types';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Nivel } from '../paginas/Nivel';

test.use({ viewport: { width: 320, height: 700 } });

for (const [pistaId, nivelId] of [['python', 'colecciones-y-bucles'], ['javascript', 'coercion-y-control']] as const) {
  test(`${pistaId}: la ronda «Dominar» trae uno; mal corregido lo explica y vuelve, y bien corregido pasa`, async ({ page }) => {
    const cual = nivel(pistaId, nivelId);
    // Con las dos primeras rondas hechas: la que toca es la de los más difíciles.
    await page.addInitScript((claves) => {
      const key = 'poliglota:progreso:v1';
      if (localStorage.getItem(key)) return;
      const at = '2026-12-01T12:00:00.000Z';
      const levels = Object.fromEntries(claves.map((k) => [k, { stars: 3, completions: 2, firstAt: at, lastAt: at, mastery: 2 }]));
      localStorage.setItem(key, JSON.stringify({ version: 1, xp: 200, onboarded: true, levels }));
    }, cual.pista.worlds[0].levels.map((l) => `${pistaId}/${l.id}`));
    await new App(page).abrir(`#nivel-${pistaId}--${nivelId}`);
    const jugador = new Nivel(page);
    await page.getByRole('main').getByRole('button', { name: /ejercicios|ronda/i }).first().click();

    const ronda = await jugador.ronda(cual);
    const i = ronda.findIndex((e) => e.kind === 'fix');
    expect(i, 'la ronda trae un «Arregla el error»').toBeGreaterThanOrEqual(0);
    for (const ej of ronda.slice(0, i)) {
      await jugador.responder(ej);
      await jugador.continuar.click();
    }
    const fix = ronda[i] as FixExercise;
    await expect(page.getByText('Arregla el error', { exact: true })).toBeVisible();
    await page.keyboard.press(String(fix.answer + 1));
    const caja = page.getByRole('textbox', { name: `Línea ${fix.answer + 1}, corregida` });
    await expect(caja).toBeFocused();
    await expect(caja).toHaveValue(fix.code[fix.answer].trim());
    await sinScrollHorizontal(page, 'arreglar el error');
    expect((await revisarConAxe(page)).faltas).toEqual([]);
    await caja.press('End');
    await page.keyboard.type(' x');
    await page.keyboard.press('Enter');
    await expect(page.getByText('la línea es esa', { exact: false }).or(page.getByText('es esa línea', { exact: false }))).toBeVisible();
    await expect(page.getByRole('contentinfo').or(page.locator('footer')).first()).toContainText(fix.answers[0]);
    await sinScrollHorizontal(page, 'arreglar el error, corregido');
    expect((await revisarConAxe(page)).faltas).toEqual([]);
    await jugador.continuar.click();

    for (const ej of [...ronda.slice(i + 1), fix]) {
      await jugador.responder(ej);
      await jugador.continuar.click();
    }
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(caja).toHaveCount(0);
  });
}
