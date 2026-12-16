// La vista 3D de los puzzles con mundo (Laberinto, Invernadero, Fábrica y Carrera) en el build de producción. Las
// e2e corren sin WebGPU, como un contenedor sin GPU, para que den lo mismo en cualquier máquina
// (`webgpu` en e2e/fixtures/prueba.ts). Estas dicen lo que ve el jugador cuando el navegador tiene la API pero no
// le da un adaptador (GPU en la lista negra, sin controlador): el puzzle sin el botón «Ver en 3D», la cámara ni el
// lienzo, solo con lo de siempre.

import { FABRICA } from '../../src/puzzles/fabrica/puzzles';
import { GHOST_PUZZLES } from '../../src/puzzles/fantasma/puzzles';
import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { LABERINTOS } from '../../src/puzzles/laberinto/data';
import { expect, test } from '../fixtures/prueba';
import { Puzzles } from '../paginas/Puzzles';

const CON_MUNDO = [
  { tipo: 'Laberinto Vim', titulo: LABERINTOS[0].title },
  { tipo: 'Invernadero', titulo: INVERNADERO[0].title },
  { tipo: 'Fábrica', titulo: FABRICA[0].title },
  { tipo: 'Carrera contra el fantasma', titulo: GHOST_PUZZLES[0].title },
];

/** Lo que el 3D agrega a la pantalla: el botón para cambiar de vista, la cámara y el lienzo. */
async function sinTresD(seccion: Puzzles): Promise<void> {
  const page = seccion.page;
  await expect(page.getByRole('button', { name: /^Ver en (2D|3D)$/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Cámara del mundo 3D' })).toHaveCount(0);
  await expect(page.locator('canvas.m3d-lienzo')).toHaveCount(0);
}

test('por omisión las e2e corren sin la API de WebGPU, tenga o no GPU la máquina', async ({ page }) => {
  const seccion = new Puzzles(page);
  await seccion.abrir();
  expect(await page.evaluate(() => 'gpu' in navigator)).toBe(false);
});

test.describe('con WebGPU y sin adaptador', () => {
  test.use({ webgpu: 'sin-adaptador' });

  for (const p of CON_MUNDO) {
    test(`${p.tipo}: pregunta por el adaptador y no ofrece el 3D`, async ({ page }) => {
      const seccion = new Puzzles(page);
      await seccion.abrir();
      await seccion.jugarRecomendado(p.tipo, p.titulo);
      // Que preguntó: sin esto, la prueba pasaría igual con un navegador sin la API.
      await expect.poll(() => page.evaluate(() => (window as Window & { __pedidosAdaptador?: number }).__pedidosAdaptador ?? 0)).toBeGreaterThan(0);
      await sinTresD(seccion);
    });
  }
});
