// El primer uso (issue #105, PG-1 del estudio de UX): «Empezar» del héroe lleva directo a la lección del primer nivel
// de la primera pista del camino recomendado, con la meta «Normal», y de ahí un clic basta para la primera pregunta.
// Antes eran cinco clics y tres pantallas, y los dos botones «Empezar» significaban cosas distintas.

import { expect, test } from '../fixtures/prueba';
import { Inicio } from '../paginas/Inicio';
import { nivel } from '../fixtures/contenido';

const mecanografia = nivel('mecanografia');

test('la primera vez, «Empezar» abre la primera lección del camino y «Ir a los ejercicios» la primera pregunta', async ({ page }) => {
  const inicio = new Inicio(page);
  await inicio.abrir();
  await page.getByRole('button', { name: 'Empezar', exact: true }).click();

  await expect(page.getByRole('heading', { level: 1, name: mecanografia.nivel.title })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#nivel-mecanografia--${mecanografia.nivel.id}$`));
  await page.getByRole('button', { name: 'Ir a los ejercicios' }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toBeVisible();

  const guardado = await page.evaluate(() =>
    Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').find((v) => v.includes('"onboarded"')),
  );
  const progreso = JSON.parse(guardado ?? '{}') as { onboarded?: boolean; lastTrack?: string; dailyGoal?: number };
  expect(progreso).toMatchObject({ onboarded: true, lastTrack: 'mecanografia', dailyGoal: 50 });
});
