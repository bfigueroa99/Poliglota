// Los ajustes de lectura (#237) en el navegador, que es donde se ven: el tamaño del texto escala la letra con rem (no con
// zoom) y, a 360 px con «muy grande», ni el inicio, ni un ejercicio, ni el editor Vim ni la mecanografía se desbordan a
// lo ancho. Y «Reducir movimiento» manda sobre el sistema en los dos sentidos: jsdom no calcula estilos, así que lo que
// apaga el CSS solo se puede medir aquí.

import type { Page } from '@playwright/test';
import { emptyProgress, type Progress } from '../../src/core/game';
import type { Reading } from '../../src/core/reading';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Inicio } from '../paginas/Inicio';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const AT = '2026-12-23T12:00:00.000Z';

/** Un jugador que ya pasó la bienvenida, con esos ajustes de lectura guardados (solo la primera vez: al recargar manda lo guardado). */
async function sembrar(page: Page, reading?: Partial<Omit<Reading, 'at'>>): Promise<void> {
  const progreso: Progress = { ...emptyProgress(), onboarded: true, ...(reading ? { reading: { size: 'normal', motion: 'auto', at: AT, ...reading } } : {}) };
  await page.addInitScript(
    ({ clave, progreso }) => {
      if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
    },
    { clave: CLAVE_PROGRESO, progreso },
  );
}

/** La letra de la raíz y la del texto corriente, en px calculados. */
const letra = (page: Page) =>
  page.evaluate(() => ({
    raiz: parseFloat(getComputedStyle(document.documentElement).fontSize),
    cuerpo: parseFloat(getComputedStyle(document.body).fontSize),
  }));

test('el tamaño se elige en Ajustes y escala la letra con rem, sin zoom, y vuelve al recargar', async ({ page }) => {
  await sembrar(page);
  const perfil = new Perfil(page);
  await perfil.abrir();
  expect(await letra(page)).toEqual({ raiz: 16, cuerpo: 16 });

  const tamano = page.getByRole('combobox', { name: 'Tamaño del texto' });
  await tamano.selectOption({ label: 'Grande' });
  await expect.poll(() => letra(page)).toEqual({ raiz: 18, cuerpo: 18 });
  await tamano.selectOption({ label: 'Muy grande' });
  await expect.poll(() => letra(page)).toEqual({ raiz: 20, cuerpo: 20 });
  // Sin zoom: la página sigue midiendo lo mismo que la pantalla.
  expect(await page.evaluate(() => [window.visualViewport?.scale ?? 1, document.documentElement.clientWidth])).toEqual([1, ANCHO]);
  await sinScrollHorizontal(page, 'perfil con letra muy grande');
  expect((await revisarConAxe(page)).faltas, 'perfil con letra muy grande').toEqual([]);

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Tamaño del texto' })).toHaveValue('xlarge');
  expect(await letra(page)).toEqual({ raiz: 20, cuerpo: 20 });
});

test('a 360 px con letra muy grande, nada se desborda: el inicio, un ejercicio, el editor Vim y la mecanografía', async ({ page }) => {
  await sembrar(page, { size: 'xlarge' });
  const app = new App(page);
  const jugador = new Nivel(page);

  await new Inicio(page).abrir();
  // Quien no jugó nada todavía ve la portada de siempre.
  await expect(page.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toBeVisible();
  expect((await letra(page)).raiz).toBe(20);
  await sinScrollHorizontal(page, 'inicio');

  // Un nivel de Rust: la lección y cada ejercicio, con su corrección.
  const rust = nivel('rust');
  await app.abrir(`#nivel-rust--${rust.nivel.id}`);
  await expect(page.getByRole('heading', { level: 1, name: rust.nivel.title })).toBeVisible();
  await sinScrollHorizontal(page, 'lección');
  await jugador.empezar(rust.nivel.title);
  for (const [i, ej] of (await jugador.ronda(rust)).entries()) {
    await expect(jugador.consigna).toBeVisible();
    await sinScrollHorizontal(page, `ejercicio ${i + 1} (${ej.kind})`);
    await jugador.responder(ej);
    await sinScrollHorizontal(page, `corrección del ejercicio ${i + 1} (${ej.kind})`);
    await jugador.continuar.click();
  }
  await expect(jugador.estrellas).toBeVisible();
  await sinScrollHorizontal(page, 'resultado del nivel');

  const vim = nivel('vim');
  await app.abrir(`#nivel-vim--${vim.nivel.id}`);
  await jugador.empezar(vim.nivel.title);
  for (const ej of vim.nivel.exercises) {
    if (ej.kind === 'vim') {
      await expect(jugador.editorVim).toBeFocused();
      await sinScrollHorizontal(page, 'reto de Vim');
      await jugador.responder(ej);
      await sinScrollHorizontal(page, 'reto de Vim resuelto');
      break;
    }
    await jugador.responder(ej);
    await jugador.continuar.click();
  }

  const meca = nivel('mecanografia');
  await app.abrir(`#nivel-mecanografia--${meca.nivel.id}`);
  await jugador.empezar(meca.nivel.title);
  for (const ej of meca.nivel.exercises) {
    if (ej.kind === 'typing') {
      await expect(jugador.cajaMecanografia).toBeFocused();
      await sinScrollHorizontal(page, 'mecanografía');
      expect((await revisarConAxe(page)).faltas, 'mecanografía con letra muy grande').toEqual([]);
      await jugador.responder(ej);
      await sinScrollHorizontal(page, 'mecanografía terminada');
      break;
    }
    await jugador.responder(ej);
    await jugador.continuar.click();
  }
});

/** La animación de los ojos de Peuco en el inicio (`.mascot-eyes`, styles.css): `none` si la página está quieta. */
const animacionDeLaMascota = (page: Page) => page.locator('.mascot-eyes').first().evaluate((el) => getComputedStyle(el).animationName);

test('«Reducir movimiento: sí» apaga lo mismo que el sistema, aunque el sistema no lo pida', async ({ page }) => {
  // Con el sistema pidiendo menos movimiento y el ajuste de entrada («según el sistema»): quieta, como siempre.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sembrar(page);
  await new Inicio(page).abrir();
  await expect(page.locator('.mascot-eyes').first()).toBeAttached();
  await expect.poll(() => animacionDeLaMascota(page)).toBe('none');

  // Si el sistema no lo pide, se mueve…
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => animacionDeLaMascota(page)).toBe('mascot-blink');

  // …salvo que el jugador elija «Sí»: entonces la página queda quieta, las transiciones también.
  const perfil = new Perfil(page);
  await perfil.abrir();
  await page.getByRole('combobox', { name: 'Reducir movimiento' }).selectOption({ label: 'Sí' });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.motion)).toBe('reduce');
  const transicion = await page.getByRole('combobox', { name: 'Reducir movimiento' }).evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(transicion.split(',').every((d) => parseFloat(d) === 0), `transition-duration: ${transicion}`).toBe(true);
  await new Inicio(page).abrir();
  await expect(page.locator('.mascot-eyes').first()).toBeAttached();
  expect(await animacionDeLaMascota(page)).toBe('none');
});

test('«Reducir movimiento: no» deja moverse a la app aunque el sistema pida menos movimiento', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sembrar(page, { motion: 'full' });
  await new Inicio(page).abrir();
  await expect(page.locator('.mascot-eyes').first()).toBeAttached();
  expect(await animacionDeLaMascota(page)).toBe('mascot-blink');
});
