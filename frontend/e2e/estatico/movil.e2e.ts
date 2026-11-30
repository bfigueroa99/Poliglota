// El diseño en un teléfono de 390 px (pantalla táctil, sin mouse): ninguna pantalla se desborda a lo ancho. jsdom
// no calcula diseño; esto solo se ve en un navegador.

import type { Page } from '@playwright/test';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { Inicio } from '../paginas/Inicio';
import { Nivel } from '../paginas/Nivel';
import { Practica, type Pestana } from '../paginas/Practica';

const ANCHO = 390;

test.use({ viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

/**
 * Que la página no tenga scroll horizontal. Si lo tiene, el mensaje nombra los elementos que se salen por la derecha
 * y no están dentro de algo que se desplaza solo (un bloque de código puede ser más ancho: se desplaza adentro).
 */
async function sinScrollHorizontal(page: Page, pantalla: string): Promise<void> {
  const { ancho, culpables } = await page.evaluate(() => {
    const vista = document.documentElement.clientWidth;
    const desplazable = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const culpables = [...document.body.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > vista + 0.5 && !desplazable(el);
      })
      .slice(0, 6)
      .map((el) => `<${el.tagName.toLowerCase()} class="${el.className}"> llega a ${Math.round(el.getBoundingClientRect().right)} px`);
    return { ancho: document.documentElement.scrollWidth, culpables };
  });
  expect(ancho, `${pantalla}: la página mide ${ancho} px de ancho en una pantalla de ${ANCHO} px. ${culpables.join('; ')}`).toBeLessThanOrEqual(ANCHO);
}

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
  for (const [i, ej] of rust.nivel.exercises.entries()) {
    await expect(jugador.consigna).toBeVisible();
    await sinScrollHorizontal(page, `ejercicio ${i + 1} (${ej.kind})`);
    await jugador.responder(ej);
    await sinScrollHorizontal(page, `corrección del ejercicio ${i + 1} (${ej.kind})`);
    await jugador.continuar.click();
  }
  await expect(jugador.estrellas).toBeVisible();
  await sinScrollHorizontal(page, 'resultado del nivel (con confeti)');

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
      await jugador.responder(ej);
      await sinScrollHorizontal(page, 'mecanografía terminada');
      break;
    }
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
