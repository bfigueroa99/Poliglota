// Ramas de Git en el build de producción, en un teléfono de 320 px (#315): el primer reto resuelto escribiendo, con un
// error en medio, y el más ancho de los grafos sin desbordar la página. Con axe.

import { PUZZLES } from '../../src/puzzles/ramas/puzzles';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

test.use({ viewport: { width: 320, height: 700 } });

test('el primer reto se resuelve escribiendo, y la fila de cada commit queda junto a su punto', async ({ page }) => {
  const seccion = new Puzzles(page);
  await page.goto(`/#puzzle-ramas--${PUZZLES[0].id}`);
  const terminal = page.getByRole('region', { name: 'Terminal' });
  await seccion.ramas(['git swich radar']);
  await expect(terminal.getByText(/no existe o no está en este puzzle/)).toBeVisible();
  await seccion.ramas([PUZZLES[0].solution[0]]);
  const grafo = page.getByRole('group', { name: 'El grafo de tu repositorio' });
  await expect(grafo.getByText('HEAD → radar')).toBeVisible();
  // El dibujo y la lista miden lo mismo: si no, las etiquetas se correrían de sus puntos.
  const [svg, filas] = [(await grafo.locator('svg').boundingBox())!, (await grafo.getByRole('list').boundingBox())!];
  expect(Math.abs(svg.height - filas.height)).toBeLessThan(1);
  expect(Math.abs(svg.y - filas.y)).toBeLessThan(1);
  expect((await revisarConAxe(page)).faltas).toEqual([]);
  await seccion.ramas([PUZZLES[0].solution[1]]);
  await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
  await sinScrollHorizontal(page, 'el primer reto resuelto');
  expect((await revisarConAxe(page)).faltas).toEqual([]);
});

test('el reto con más ramas cabe a 320 px, resuelto con su solución', async ({ page }) => {
  const ultimo = PUZZLES[PUZZLES.length - 1];
  await page.goto(`/#puzzle-ramas--${ultimo.id}`);
  await sinScrollHorizontal(page, ultimo.title);
  const seccion = new Puzzles(page);
  await seccion.ramas(ultimo.solution);
  await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
  await sinScrollHorizontal(page, `${ultimo.title}, resuelto`);
});

test('con los colores forzados del sistema, el grafo se dibuja con el color del texto', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
  await page.goto(`/#puzzle-ramas--${PUZZLES[0].id}`);
  const grafo = page.getByRole('group', { name: 'El grafo objetivo' });
  const texto = await grafo.locator('.ramas-row code').first().evaluate((e) => getComputedStyle(e).color);
  await expect(grafo.locator('svg path').first()).toHaveCSS('stroke', texto);
  await expect(grafo.locator('svg circle.is-head')).toHaveCSS('fill', texto);
});
