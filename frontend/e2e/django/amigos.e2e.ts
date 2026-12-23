// La racha con amigos entre dos cuentas de verdad: Ana en el computador y Beto en el teléfono, solo con el teclado. La
// suite entera crea justo las 10 cuentas por hora que deja el backend desde una IP: otra prueba con cuenta nueva tiene
// que compartir una de estas.

import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Perfil } from '../paginas/Perfil';

/** Crea la cuenta y le deja una racha de `dias` que llega hasta hoy, como si se hubiera jugado aquí. */
async function conRacha(page: Page, usuario: string, dias: number): Promise<void> {
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(usuario, CLAVE);
  await perfil.esperarGuardado();
  const hoy = await new App(page).hoy();
  await page.evaluate(
    ([clave, lastDay, count]) => {
      const p = JSON.parse(localStorage.getItem(clave) ?? '{}');
      localStorage.setItem(clave, JSON.stringify({ ...p, onboarded: true, streak: { count, best: count, lastDay } }));
    },
    [CLAVE_PROGRESO, hoy, dias] as const,
  );
  await page.reload();
  await expect.poll(async () => (await progresoEnElServidor(page))?.streak.count).toBe(dias);
}

const tarjeta = (page: Page) => page.getByRole('region', { name: 'Racha con amigos' });

/** El diseño de la tarjeta en una pantalla: sin desborde a lo ancho y sin faltas de axe, contraste incluido. */
async function revisar(page: Page, momento: string): Promise<void> {
  await sinScrollHorizontal(page, momento);
  expect((await revisarConAxe(page)).faltas, momento).toEqual([]);
  await tarjeta(page).screenshot({ path: test.info().outputPath(`${momento}.png`) });
}

test('dos personas comparten la racha con un código: aceptan las dos, una la deja, y cada una puede salir del todo', async ({ page, nuevoDispositivo }) => {
  test.setTimeout(180_000);
  // El de Ana, con el largo máximo y sin un lugar donde cortarlo: tiene que caber en el teléfono de Beto.
  const [ana, beto] = [nombreUnico('ana').padEnd(150, 'x'), nombreUnico('beto')];
  await conRacha(page, ana, 9);
  const telefono = await nuevoDispositivo();
  await telefono.setViewportSize({ width: 390, height: 844 });
  await conRacha(telefono, beto, 4);

  // Ana crea el código.
  await tarjeta(page).getByRole('button', { name: 'Crear un código' }).focus();
  await page.keyboard.press('Enter');
  await expect(tarjeta(page).getByRole('button', { name: 'Copiar código' })).toBeFocused();
  const codigo = (await tarjeta(page).locator('.share-text').first().textContent()) ?? '';
  expect(codigo).toMatch(/^[2-9A-Z]{5}-[2-9A-Z]{5}$/);
  await revisar(page, 'computador-codigo');

  // Beto abre el enlace: el código queda puesto y nada se envía solo. No sabe todavía de quién es.
  const enlace = (await tarjeta(page).locator('.share-text').nth(1).textContent()) ?? '';
  await telefono.goto(enlace);
  await expect(tarjeta(telefono).getByRole('heading', { name: 'Racha con amigos' })).toBeFocused();
  await expect(tarjeta(telefono).getByLabel('Código que te dieron')).toHaveValue(codigo);
  await expect(tarjeta(telefono)).not.toContainText('Solicitud enviada el');
  await revisar(telefono, 'telefono-enlace');
  await tarjeta(telefono).getByLabel('Código que te dieron').focus();
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono)).toContainText('Solicitud enviada el');
  await expect(tarjeta(telefono)).not.toContainText(ana);
  await revisar(telefono, 'telefono-enviada');

  // Ana ve quién es y acepta.
  await page.reload();
  await expect(tarjeta(page)).toContainText(`${beto} quiere compartir la racha contigo.`);
  await revisar(page, 'computador-solicitud');
  await tarjeta(page).getByRole('button', { name: `Aceptar a ${beto}` }).focus();
  await page.keyboard.press('Enter');
  // Empieza desde cero aunque los dos jugaran antes, y no dice si hoy ya jugaron.
  await expect(tarjeta(page).getByRole('list', { name: 'Con quién compartes la racha' })).toContainText('Todavía sin racha');
  await expect(tarjeta(page).getByRole('heading', { name: 'Racha con amigos' })).toBeFocused();
  await revisar(page, 'computador-aceptada');

  await telefono.reload();
  await expect(tarjeta(telefono)).toContainText(ana);
  await expect(tarjeta(telefono)).toContainText('Empieza al día siguiente de que jueguen los dos.');
  await revisar(telefono, 'telefono-aceptada');

  // Beto la deja: pregunta antes, y a Ana se le va de la lista sin aviso.
  await tarjeta(telefono).getByRole('button', { name: `Dejar de compartir con ${ana}` }).focus();
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono).getByRole('button', { name: 'No, seguir compartiendo' })).toBeFocused();
  await revisar(telefono, 'telefono-confirmar');
  await telefono.keyboard.press('Tab');
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono).getByRole('list', { name: 'Con quién compartes la racha' })).toHaveCount(0);
  await page.reload();
  await expect(tarjeta(page).getByRole('button', { name: 'Crear un código' })).toBeVisible();
  await expect(tarjeta(page)).not.toContainText(beto);

  // «No quiero compartir mi racha», con las mismas cuentas. Beto, en el teléfono, sale del todo: pregunta antes, junto al
  // botón.
  await tarjeta(telefono).getByRole('button', { name: 'No quiero compartir mi racha' }).focus();
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono).getByRole('button', { name: 'No, seguir compartiendo' })).toBeFocused();
  await revisar(telefono, 'telefono-no-compartir-pregunta');
  await telefono.keyboard.press('Tab');
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono).getByRole('heading', { name: 'Racha con amigos' })).toBeFocused();
  await expect(tarjeta(telefono).getByLabel('Código que te dieron')).toHaveCount(0);
  await revisar(telefono, 'telefono-no-comparte');

  // Vuelve a querer y usa el código de Ana.
  await tarjeta(page).getByRole('button', { name: 'Crear un código' }).focus();
  await page.keyboard.press('Enter');
  const otro = (await tarjeta(page).locator('.share-text').first().textContent()) ?? '';
  await tarjeta(telefono).getByRole('button', { name: 'Volver a compartir mi racha' }).focus();
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono).getByRole('button', { name: 'Crear un código' })).toBeFocused();
  await tarjeta(telefono).getByLabel('Código que te dieron').fill(otro);
  await telefono.keyboard.press('Enter');
  await expect(tarjeta(telefono)).toContainText('Solicitud enviada el');

  // Ana, que la tenía por responder, sale del todo: a Beto se le va la solicitud sin aviso.
  await page.reload();
  await expect(tarjeta(page)).toContainText(`${beto} quiere compartir la racha contigo.`);
  await tarjeta(page).getByRole('button', { name: 'No quiero compartir mi racha' }).focus();
  await page.keyboard.press('Enter');
  await expect(tarjeta(page).getByRole('button', { name: 'No, seguir compartiendo' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(tarjeta(page).getByRole('button', { name: 'Volver a compartir mi racha' })).toBeVisible();
  await expect(tarjeta(page)).not.toContainText(beto);
  await revisar(page, 'computador-no-comparte');
  await telefono.reload();
  await expect(tarjeta(telefono).getByRole('button', { name: 'Crear un código' })).toBeVisible();
  await expect(tarjeta(telefono)).not.toContainText('Solicitud enviada el');
});
