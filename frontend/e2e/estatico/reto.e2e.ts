// El reto del día en el build de producción, sin servidor y con el teclado de verdad: el reto de Vim, el texto (con
// tiempo de persona, para que cuente la velocidad), el ejercicio de la pista del día, la XP, copiar el resultado y la
// tarjeta de Práctica que ya lo da por hecho.

import { DAILY_XP } from '../../src/core/game';
import { keyCount } from '../../src/vim/keys';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Reto } from '../paginas/Reto';
import { exacto } from '../paginas/texto';

test('el reto del día se juega con el teclado de verdad, da su XP una vez y deja copiar el resultado', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const reto = new Reto(page);
  await reto.abrir();
  const { dia, reto: hoy } = await reto.deHoy();
  const partes = [hoy.vim, hoy.typing, hoy.track];
  if (partes.some((p) => p === null)) throw new Error('El reto de hoy no tiene sus tres partes');

  const jugador = new Nivel(page);
  for (const parte of partes) {
    await jugador.responder(parte!.exercise);
    await jugador.continuar.click();
  }

  // Las tres salieron bien: Vim dentro del par, el texto sobre la meta y la pista a la primera.
  await expect(reto.titulo).toBeVisible();
  await expect(reto.partes).toHaveCount(3);
  for (const parte of await reto.partes.all()) await expect(parte).toContainText(`✓ +${DAILY_XP} XP`);
  expect(await jugador.xpGanada()).toBe(3 * DAILY_XP);
  expect((await new App(page).progreso())?.challengeDay).toBe(dia);

  await reto.copiar.click();
  await expect(reto.copiado).toBeVisible();
  const [, mes, d] = dia.split('-');
  const teclas = keyCount(hoy.vim!.exercise.solution);
  expect(await reto.portapapeles()).toMatch(
    new RegExp(
      `^Reto del día ${d}/${mes} · Vim: ${teclas} teclas? \\(par ${hoy.vim!.exercise.par}\\) · Mecanografía: \\d+ PPM, 100 % · ${exacto(hoy.track!.trackName)} ✓$`,
    ),
  );

  // En Práctica, la tarjeta ya lo da por hecho y guarda el texto para volver a copiarlo; el enlace directo, también.
  await page.getByRole('link', { name: 'Ir a Práctica' }).click();
  const tarjeta = page.getByRole('region', { name: 'Reto del día' });
  await expect(tarjeta.getByText('Ya lo hiciste hoy. Mañana hay otro.')).toBeVisible();
  await expect(tarjeta.getByText(await reto.portapapeles())).toBeVisible();
  await reto.abrir();
  await expect(page.getByRole('heading', { level: 1, name: 'Ya hiciste el reto de hoy' })).toBeVisible();
});
