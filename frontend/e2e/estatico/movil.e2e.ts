// El diseño en un teléfono de 390 px (pantalla táctil, sin mouse): ninguna pantalla se desborda a lo ancho. jsdom
// no calcula diseño; esto solo se ve en un navegador.

import { emptyProgress, type Progress } from '../../src/core/game';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { pisados, revisarConAxe, sinScrollHorizontal, tapadosConFoco } from '../paginas/diseno';
import { Inicio } from '../paginas/Inicio';
import { Nivel } from '../paginas/Nivel';
import { Practica, type Pestana } from '../paginas/Practica';

const ANCHO = 390;

test.use({ viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

test('la primera vez y un nivel entero de Rust (lección, código, cada tipo de ejercicio y el resultado)', async ({ page }) => {
  const rust = nivel('rust');
  const inicio = new Inicio(page);
  await inicio.abrir();
  await sinScrollHorizontal(page, 'inicio con la bienvenida');
  await inicio.elegirPista(rust.pista.name);
  await sinScrollHorizontal(page, 'bienvenida: la meta diaria');
  await inicio.empezarDesdeCero();

  const jugador = new Nivel(page);
  await expect(page.getByRole('heading', { level: 1, name: rust.nivel.title })).toBeVisible();
  await sinScrollHorizontal(page, 'lección');
  await jugador.empezar(rust.nivel.title);
  for (const [i, ej] of (await jugador.ronda(rust)).entries()) {
    await expect(jugador.consigna).toBeVisible();
    await sinScrollHorizontal(page, `ejercicio ${i + 1} (${ej.kind})`);
    expect(await pisados(page), `ejercicio ${i + 1} (${ej.kind})`).toEqual([]);
    await jugador.responder(ej);
    await sinScrollHorizontal(page, `corrección del ejercicio ${i + 1} (${ej.kind})`);
    await jugador.continuar.click();
  }
  await expect(jugador.estrellas).toBeVisible();
  await sinScrollHorizontal(page, 'resultado del nivel (con confeti)');

  // Las tarjetas de recuerdo: la pregunta con su código y sin opciones; se dan vuelta y se responden con el teclado.
  await page.getByRole('button', { name: 'Repasar con tarjetas' }).click();
  await expect(page.getByRole('button', { name: 'Mostrar la respuesta' })).toBeFocused();
  await sinScrollHorizontal(page, 'tarjeta de recuerdo');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'La sabía', exact: true })).toBeFocused();
  await sinScrollHorizontal(page, 'tarjeta de recuerdo, dada vuelta');
  expect((await revisarConAxe(page)).faltas, 'tarjeta de recuerdo, dada vuelta').toEqual([]);
  await page.getByRole('button', { name: 'No la sabía' }).click();
  // Las otras dos y la que costó, que vuelve al final: dar vuelta y «La sabía», con Enter.
  for (let i = 0; i < 3; i++) {
    await expect(page.getByRole('button', { name: 'Mostrar la respuesta' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'La sabía', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Te costó una' })).toBeFocused();
  await sinScrollHorizontal(page, 'cierre de las tarjetas');
  await page.getByRole('button', { name: 'Volver al resultado' }).click();
  await expect(page.getByText('Tarjetas de recuerdo hechas.')).toBeFocused();

  await page.getByRole('link', { name: 'Volver al mapa' }).click();
  await expect(page.getByRole('heading', { level: 1, name: rust.pista.name })).toBeVisible();
  await sinScrollHorizontal(page, 'mapa de Rust');
  await inicio.abrir();
  await expect(page.getByRole('heading', { level: 1, name: '¡Sigamos!' })).toBeVisible();
  await sinScrollHorizontal(page, 'inicio de quien ya jugó');
});

test('el editor Vim y la mecanografía dentro de un nivel', async ({ page }) => {
  const app = new App(page);
  const jugador = new Nivel(page);

  const vim = nivel('vim');
  await app.abrir(`#nivel-vim--${vim.nivel.id}`);
  await jugador.empezar(vim.nivel.title);
  for (const ej of vim.nivel.exercises) {
    if (ej.kind === 'vim') {
      await expect(jugador.editorVim).toBeFocused();
      await sinScrollHorizontal(page, 'reto de Vim');
      expect(await pisados(page), 'reto de Vim').toEqual([]);
      await jugador.responder(ej);
      await sinScrollHorizontal(page, 'reto de Vim resuelto, con la solución');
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
      expect(await pisados(page), 'mecanografía').toEqual([]);
      await jugador.responder(ej);
      await sinScrollHorizontal(page, 'mecanografía terminada');
      break;
    }
    await jugador.responder(ej);
    await jugador.continuar.click();
  }
});

test('con Tab, el pie fijo de un ejercicio no tapa lo que tiene el foco', async ({ page }) => {
  // Ese día el reto es largo y tiene ayuda: el pie alcanza a taparle los botones.
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00-03:00'));
  await page.setViewportSize({ width: ANCHO, height: 640 });
  const app = new App(page);
  await app.abrir('#reto');
  await expect(page.getByRole('link', { name: /^Reportar un error en este ejercicio/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^¿Necesitas ayuda\?/ })).toBeVisible();
  expect(await pisados(page)).toEqual([]);
  expect(await tapadosConFoco(page)).toEqual([]);
});

test('en una pantalla baja, el ejercicio que sigue a una corrección se abre con su consigna a la vista', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  const app = new App(page);
  const jugador = new Nivel(page);
  const rust = nivel('rust');
  await app.abrir(`#nivel-rust--${rust.nivel.id}`);
  await jugador.empezar(rust.nivel.title);
  for (const [i, ej] of (await jugador.ronda(rust)).slice(0, 5).entries()) {
    await expect(jugador.consigna, `ejercicio ${i + 1} (${ej.kind})`).toBeInViewport({ ratio: 1 });
    await jugador.responder(ej);
    await jugador.continuar.click();
  }
});

test('perfil, ranking y cada pestaña de la Práctica', async ({ page }) => {
  const app = new App(page);
  await app.abrir('#perfil');
  await expect(page.getByRole('heading', { name: 'Logros' })).toBeVisible();
  await sinScrollHorizontal(page, 'perfil');
  await app.abrir('#ranking');
  await expect(app.titulo).toHaveText('Ranking');
  await sinScrollHorizontal(page, 'ranking sin servidor');

  const practica = new Practica(page);
  await practica.abrir();
  for (const pestana of ['Repaso', 'Por pista', 'Vim libre', 'Mecanografía', 'Código'] satisfies Pestana[]) {
    await practica.pestana(pestana);
    await sinScrollHorizontal(page, `Práctica: ${pestana}`);
  }

  await practica.pestana('Vim libre');
  await page.getByRole('button', { name: 'Dame un reto' }).click();
  await expect(page.getByRole('textbox', { name: /^Editor Vim: escribe/ })).toBeVisible();
  await sinScrollHorizontal(page, 'Práctica: reto de Vim al azar');

  await practica.pestana('Mecanografía');
  await page.getByRole('button', { name: 'Un texto al azar' }).click();
  await expect(practica.cajaMecanografia).toBeVisible();
  await sinScrollHorizontal(page, 'Práctica: texto al azar');

  await practica.pestana('Código');
  await practica.correr(`console.log('${'una línea larguísima sin espacios '.replaceAll(' ', '_').repeat(4)}')`);
  await expect(practica.lineasDeConsola).toHaveCount(1);
  await sinScrollHorizontal(page, 'Práctica: consola con una línea larga');
});

test.describe('en un teléfono de 360 px', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('la barra de arriba con todos sus números no se desborda, y el saldo lleva a la tienda', async ({ page }) => {
    // Lo más ancho que lleva la barra: una racha de tres cifras, la XP doble, la meta de hoy pasada, miles de monedas
    // (300 misiones del día) y un rango de dos cifras.
    const progreso: Progress = {
      ...emptyProgress(),
      onboarded: true,
      xp: 4000,
      streak: { count: 128, best: 128, lastDay: '2026-11-30' },
      boosts: 3,
      dailyGoal: 100,
      daily: { day: '2026-12-01', xp: 140 },
      monthly: { '2026-10': { quests: 300 } },
    };
    await page.clock.setFixedTime(new Date('2026-12-01T15:00:00.000Z'));
    await page.addInitScript(
      ({ clave, progreso }) => {
        if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
      },
      { clave: CLAVE_PROGRESO, progreso },
    );
    const app = new App(page);
    await app.abrir('#practica');
    await expect(app.monedas).toHaveAccessibleName('1500 monedas');
    await expect(page.getByText('×2 XP · 3')).toBeVisible();
    await sinScrollHorizontal(page, 'la barra de arriba con todos sus números');
    // Cada chip se ve entero, dentro de la pantalla. El nombre de la app deja su lugar (queda el logo), y el enlace al
    // inicio sigue nombrado.
    for (const chip of await page.locator('.chips .chip').all()) {
      const caja = (await chip.boundingBox())!;
      expect(caja.x, `${await chip.textContent()}: el borde izquierdo`).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width, `${await chip.textContent()}: el borde derecho`).toBeLessThanOrEqual(360);
    }
    await expect(page.getByRole('link', { name: 'Políglota' })).toBeVisible();

    // El saldo lleva a la tienda de la vitrina, con su título debajo de la barra (que con todos los números ocupa dos
    // filas).
    await app.monedas.click();
    await expect(page).toHaveURL(/#perfil-tienda$/);
    const titulo = page.getByRole('heading', { level: 3, name: 'Tienda' });
    await expect(titulo).toBeFocused();
    const barra = (await page.locator('.topbar').boundingBox())!;
    expect((await titulo.boundingBox())!.y, 'el título queda debajo de la barra de arriba').toBeGreaterThanOrEqual(barra.y + barra.height - 1);
    await expect(page.getByText('Tienes 1500 monedas.')).toBeVisible();
  });
});
