// «Lo que terminaste» (issue #314) en el navegador, que es donde se mide el ancho: a 320 px y con la letra «muy grande»,
// la línea de tiempo del perfil no se desborda (tampoco a 195 px, que es 320 px con zoom), «Ver más» se usa con el teclado y la página pasa axe.

import { emptyProgress, levelKey, type Progress } from '../../src/core/game';
import { ALL_PUZZLE_KEYS } from '../../src/puzzles/catalog';
import { expect, test } from '../fixtures/prueba';
import { CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Perfil } from '../paginas/Perfil';

test.use({ viewport: { width: 320, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const at = (day: string) => `${day}T12:00:00.000Z`;

test('a 320 px con letra muy grande, la línea de tiempo cabe, se abre con «Ver más» y pasa axe', async ({ page }) => {
  const level = (day: string) => ({ stars: 2, completions: 1, firstAt: at(day), lastAt: at(day) });
  const progreso: Progress = {
    ...emptyProgress(),
    onboarded: true,
    xp: 900,
    levels: {
      [levelKey('vim', 'modos')]: level('2026-03-01'),
      [levelKey('vim', 'hjkl')]: level('2026-03-02'),
      [levelKey('vim', 'insertar-y-corregir')]: level('2026-03-03'),
      [levelKey('vim', 'jefe-primeros-pasos')]: level('2026-03-04'),
    },
    // 24 puzzles, uno por día de febrero: con el mundo y su jefe son 26 entradas, y quedan 6 tras las primeras 20.
    puzzles: Object.fromEntries(ALL_PUZZLE_KEYS.slice(0, 24).map((k, i) => [k, { stars: 1 as const, at: at(`2026-02-${String(i + 1).padStart(2, '0')}`) }])),
    reading: { size: 'xlarge', motion: 'auto', at: at('2026-03-01') },
  };
  await page.addInitScript(
    ({ clave, progreso }) => {
      if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
    },
    { clave: CLAVE_PROGRESO, progreso },
  );

  await new Perfil(page).abrir();
  const linea = page.getByRole('region', { name: 'Lo que terminaste' });
  const lista = linea.getByRole('list');
  await expect(lista.getByRole('listitem').first()).toContainText('Terminaste el mundo «Primeros pasos» de Vim');
  await expect(lista.getByRole('listitem')).toHaveCount(20);
  await linea.scrollIntoViewIfNeeded();
  await sinScrollHorizontal(page, 'perfil con la línea de tiempo y letra muy grande');

  const mas = linea.getByRole('button', { name: 'Ver más (quedan 6)' });
  // A 195 px de CSS (320 px con zoom al 160 %) y con la letra muy grande, «Ver más» se parte y no se sale de la card.
  await page.setViewportSize({ width: 195, height: 720 });
  await mas.scrollIntoViewIfNeeded();
  const card = linea.locator('.card');
  const [caja, boton] = [await card.boundingBox(), await mas.boundingBox()];
  expect(boton && caja && boton.x >= caja.x && boton.x + boton.width <= caja.x + caja.width, 'el botón dentro de la card a 195 px').toBe(true);
  // Solo la línea de tiempo: a 195 px, «Tu semana» del perfil sí se sale (otra pantalla, anotada aparte).
  const fuera = await card.evaluate((c) => {
    const borde = c.getBoundingClientRect().right;
    return [...c.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > borde + 0.5).map((el) => el.outerHTML.slice(0, 80));
  });
  expect(fuera, 'nada de la línea de tiempo se sale de su card a 195 px').toEqual([]);
  await page.setViewportSize({ width: 320, height: 720 });
  // Con su alto táctil, también con la letra grande.
  expect((await mas.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await mas.focus();
  await page.keyboard.press('Enter');
  await expect(lista.getByRole('listitem')).toHaveCount(26);
  await expect(lista.getByRole('listitem').nth(20)).toBeFocused();
  await expect(linea.getByRole('button', { name: /Ver más/ })).toHaveCount(0);
  await sinScrollHorizontal(page, 'perfil con la línea de tiempo entera');
  expect((await revisarConAxe(page)).faltas, 'perfil con la línea de tiempo').toEqual([]);
});
