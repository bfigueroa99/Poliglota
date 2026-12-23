// El buscador de lecciones (#239) en el build de verdad: el índice llega en su propio archivo recién al abrirlo (con la
// CSP de nginx), «/» lo abre, Enter lleva a la guía del mundo con la lección del nivel a la vista y el foco en su
// título. A 390 px no se desborda, y axe (con el contraste) no encuentra faltas.

import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';

for (const ancho of [1280, 390]) {
  test(`a ${ancho} px: «/», \`ciw\` y Enter llevan a la lección de los objetos de texto de Vim`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const indice: string[] = [];
    page.on('request', (r) => r.url().includes('poliglota-search') && indice.push(r.url()));
    await new App(page).abrir('#pista-vim');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Abrir la app no baja el índice.
    expect(indice).toEqual([]);

    await page.locator('main h1').click();
    await page.keyboard.press('/');
    const dialogo = page.getByRole('dialog', { name: 'Buscar en las lecciones' });
    const campo = dialogo.getByRole('combobox', { name: 'Una palabra o un comando' });
    await expect(campo).toBeFocused();
    await page.keyboard.type('ciw');
    const opciones = dialogo.getByRole('option');
    await expect(opciones.first()).toContainText('Vim · Mundo');
    await expect(dialogo.getByRole('status')).toHaveText(/^\d+ (nivel|niveles)\.$/);
    expect(indice).toHaveLength(1);
    await sinScrollHorizontal(page, `buscador a ${ancho} px`);
    expect((await revisarConAxe(page)).faltas, `buscador a ${ancho} px`).toEqual([]);

    const titulo = (await opciones.first().locator('.search-result-title').textContent())!;
    await page.keyboard.press('Enter');
    await expect(dialogo).toBeHidden();
    await expect(page).toHaveURL(/#guia-vim--\d+--[a-z0-9-]+$/);
    const leccion = page.getByRole('heading', { level: 2, name: titulo });
    await expect(leccion).toBeFocused();
    await expect(leccion).toBeInViewport();
    await sinScrollHorizontal(page, `guía abierta en el nivel a ${ancho} px`);
  });
}

test('en el celular, la lupa de la barra mide 44 px y el buscador se cierra con Esc', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await new App(page).abrir('#perfil');
  const lupa = page.getByRole('button', { name: 'Buscar en las lecciones' });
  const caja = (await lupa.boundingBox())!;
  expect(Math.round(caja.width)).toBeGreaterThanOrEqual(44);
  expect(Math.round(caja.height)).toBeGreaterThanOrEqual(44);
  await sinScrollHorizontal(page, 'barra con la lupa a 320 px');
  await lupa.click();
  await expect(page.getByRole('dialog', { name: 'Buscar en las lecciones' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(lupa).toBeFocused();
});
