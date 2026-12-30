// Los puzzles y los talleres dentro del camino, en el build de producción: el mapa de una pista con sus paradas (abiertas
// y cerradas), sin desborde y con el contraste medido, y del mapa a un puzzle que se acaba de abrir.

import { emptyProgress, type Progress } from '../../src/core/game';
import { expect, test } from '../fixtures/prueba';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';

const at = '2026-12-01T10:00:00.000Z';
const nivel = { stars: 2 as const, completions: 1, firstAt: at, lastAt: at };
const progreso: Progress = {
  ...emptyProgress(),
  onboarded: true,
  levels: Object.fromEntries(['variables-y-tipos', 'colecciones-y-bucles', 'jefe-fundamentos', 'funciones'].map((id) => [`python/${id}`, nivel])),
  puzzles: { 'invernadero/primera-fila': { stars: 3, at } },
};

for (const ancho of [320, 390, 1280]) {
  test(`a ${ancho} px, el mapa de Python muestra sus paradas y su avance aparte; un puzzle abierto se juega y uno cerrado no`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    await page.addInitScript(({ clave, p }) => localStorage.setItem(clave, JSON.stringify(p)), { clave: CLAVE_PROGRESO, p: progreso });
    await new App(page).abrir('#pista-python');
    await expect(page.locator('.track-games')).toContainText('Puzzles: 1/');
    await expect(page.locator('.track-games')).toContainText('Talleres: 0/4');
    await sinScrollHorizontal(page, 'mapa de Python con sus paradas');
    expect((await revisarConAxe(page)).faltas, 'mapa').toEqual([]);

    await page.goto('/#taller-turnos-de-guardia');
    await expect(page.getByText('Este lab todavía está cerrado.')).toBeVisible();
    await sinScrollHorizontal(page, 'taller cerrado');
    await page.getByRole('link', { name: 'Ir a Python' }).click();
    // La parada lleva al primero sin resolver de los que ese nivel abrió.
    await page.getByRole('link', { name: /^Invernadero \(1 de 4 resueltos\)$/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'La bandeja completa' })).toBeVisible();

    await page.goto('/#puzzles');
    await expect(page.getByText('Se abre con', { exact: false }).first()).toBeVisible();
    await sinScrollHorizontal(page, 'índice con cerrados');
    expect((await revisarConAxe(page)).faltas, 'índice').toEqual([]);
    await page.goto('/#talleres');
    await expect(page.getByRole('heading', { level: 1, name: 'Talleres' })).toBeVisible();
    await sinScrollHorizontal(page, 'talleres con cerrados');
    expect((await revisarConAxe(page)).faltas, 'talleres').toEqual([]);
  });
}
