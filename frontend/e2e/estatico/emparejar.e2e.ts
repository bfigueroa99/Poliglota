// Emparejar (#439) en el build: el jefe del primer mundo de Git trae uno en su ronda, se juega en un teléfono angosto
// sin desbordar y pasa axe (también el contraste, que jsdom no mide), y con los pares cruzados vuelve al final.

import type { MatchExercise } from '../../src/core/types';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Nivel } from '../paginas/Nivel';

test.use({ viewport: { width: 320, height: 700 } });

test('git: el jefe de «Primeros commits» trae uno; cruzado cuesta una vida y vuelve, y bien unido pasa', async ({ page }) => {
  const cual = nivel('git', 'jefe-primeros-commits');
  // Con los niveles del mundo ya jugados, el jefe está abierto.
  await page.addInitScript((claves) => {
    const key = 'poliglota:progreso:v1';
    if (localStorage.getItem(key)) return;
    const at = '2026-12-01T12:00:00.000Z';
    const levels = Object.fromEntries(claves.map((k) => [k, { stars: 3, completions: 1, firstAt: at, lastAt: at }]));
    localStorage.setItem(key, JSON.stringify({ version: 1, xp: 200, onboarded: true, levels }));
  }, cual.pista.worlds[0].levels.filter((l) => !l.boss).map((l) => `git/${l.id}`));
  await new App(page).abrir('#nivel-git--jefe-primeros-commits');
  const jugador = new Nivel(page);
  await jugador.empezar(cual.nivel.title, 'Enfrentar al jefe');

  const ronda = await jugador.ronda(cual);
  const i = ronda.findIndex((e) => e.kind === 'match');
  expect(i, 'la ronda trae un «Empareja»').toBeGreaterThanOrEqual(0);
  for (const ej of ronda.slice(0, i)) {
    await jugador.responder(ej);
    await jugador.continuar.click();
  }
  const match = ronda[i] as MatchExercise;
  await expect(page.getByText('Empareja', { exact: true })).toBeVisible();
  await sinScrollHorizontal(page, 'emparejar');
  expect((await revisarConAxe(page)).faltas).toEqual([]);

  const vidas = page.getByRole('img', { name: /^\d+ de \d+ vidas$/ });
  const [antes, de] = ((await vidas.getAttribute('aria-label')) ?? '').match(/\d+/g)!.map(Number);
  await jugador.responder(match, false);
  await expect(page.getByText('Casi: algún par no va así').or(page.getByText('Todavía no: hay parejas cruzadas'))).toBeVisible();
  await expect(page.getByRole('img', { name: `${antes - 1} de ${de} vidas` })).toBeVisible();
  await expect(page.locator('footer .match-answer li')).toHaveCount(match.pairs.length);
  await sinScrollHorizontal(page, 'emparejar, corregido');
  expect((await revisarConAxe(page)).faltas).toEqual([]);
  await jugador.continuar.click();

  for (const ej of [...ronda.slice(i + 1), match]) {
    await jugador.responder(ej);
    await jugador.continuar.click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Primera lista' })).toHaveCount(0);
});
