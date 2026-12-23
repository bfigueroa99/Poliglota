// Un nivel de punta a punta en el build de producción, sin servidor: la bienvenida, la lección, cada ejercicio
// (con teclas de verdad en el editor Vim), el resultado, el mapa y el progreso que sobrevive a recargar.

import { nivel, trozoDeConsigna } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { emptyProgress } from '../../src/core/game';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { Inicio } from '../paginas/Inicio';
import { Mapa } from '../paginas/Mapa';
import { Nivel } from '../paginas/Nivel';
import { exacto } from '../paginas/texto';

const vim = nivel('vim');

test('la primera vez: elige Vim, juega su primer nivel entero y el avance queda en el navegador', async ({ page }) => {
  const inicio = new Inicio(page);
  await inicio.abrir();
  await inicio.elegirPista(vim.pista.name);
  await inicio.elegirMeta('Normal · 50 XP');
  await inicio.empezarDesdeCero();

  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  await jugador.jugar(vim);

  await expect(page.getByRole('heading', { level: 1, name: vim.nivel.title })).toBeVisible();
  await expect(jugador.estrellas).toHaveAccessibleName('3 de 3 estrellas');
  const xp = await jugador.xpGanada();
  expect(xp).toBeGreaterThan(0);

  await page.getByRole('link', { name: 'Volver al mapa' }).click();
  const mapa = new Mapa(page);
  await expect(mapa.nivel(vim.nivel.title, 'terminado')).toBeVisible();
  await expect(mapa.estrellas(vim.nivel.title, 'terminado')).toHaveAccessibleName('3 de 3 estrellas');
  // Aprender sin errores suma dos rondas de dominio: con eso ya se abre el nivel siguiente.
  await expect(mapa.dominio(vim.nivel.title, 'terminado')).toHaveAccessibleName('Dominio: 2 de 3');
  await expect(mapa.nivel(vim.siguiente!.title, 'siguiente')).toBeVisible();

  // Al final del mundo, su práctica ya está abierta: trae lo jugado ahí (por ahora, solo ese nivel) y vuelve al mapa.
  const mundo = vim.pista.worlds[0].title;
  await mapa.practica(mundo).click();
  await expect(page.getByText(`Práctica de «${mundo}» · ${vim.pista.name}`)).toBeVisible();
  const consigna = await jugador.consigna.textContent();
  expect(vim.nivel.exercises.some((ej) => consigna?.includes(trozoDeConsigna(ej)))).toBe(true);
  await page.getByRole('button', { name: 'Salir de la práctica' }).click();
  await expect(mapa.practica(mundo)).toBeVisible();

  // Recargar no pierde nada: el progreso vive en el navegador.
  await page.reload();
  await expect(mapa.nivel(vim.nivel.title, 'terminado')).toBeVisible();
  const progreso = await new App(page).progreso();
  expect(progreso?.levels[`vim/${vim.nivel.id}`]?.stars).toBe(3);
  expect(progreso?.xp).toBe(xp);
  expect(progreso?.dailyGoal).toBe(50);

  // En el inicio, ya no hay bienvenida: se sigue por el nivel que viene.
  await inicio.abrir();
  await expect(inicio.bienvenida).toHaveCount(0);
  await page.getByRole('main').getByRole('link', { name: new RegExp(exacto(vim.siguiente!.title)) }).click();
  await expect(page.getByRole('heading', { level: 1, name: vim.siguiente!.title })).toBeVisible();
});

test('un error cuesta una vida y una estrella; el ejercicio vuelve al final', async ({ page }) => {
  const app = new App(page);
  await app.abrir(`#nivel-vim--${vim.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  const primero = vim.nivel.exercises.findIndex((e) => e.kind === 'choice');

  await jugador.jugar(vim, { errores: [primero] });

  await expect(jugador.estrellas).toHaveAccessibleName('2 de 3 estrellas');
});

test('recargar a mitad del nivel sigue en el mismo ejercicio, con la vida perdida; el inicio ofrece seguirla (#240)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Alguien que ya pasó la bienvenida: en la bienvenida, la tarjeta de la partida no va (ver portada.e2e.ts).
  await page.addInitScript(
    ({ clave, progreso }) => {
      if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
    },
    { clave: CLAVE_PROGRESO, progreso: { ...emptyProgress(), onboarded: true } },
  );
  const app = new App(page);
  await app.abrir(`#nivel-vim--${vim.nivel.id}`);
  const jugador = new Nivel(page);
  const ronda = await jugador.ronda(vim);
  await jugador.empezar(vim.nivel.title);
  const mal = ronda.findIndex((e) => e.kind === 'choice');
  expect(mal).toBeGreaterThanOrEqual(0);
  expect(mal).toBeLessThan(ronda.length - 1);
  for (let i = 0; i < mal; i++) {
    await jugador.responder(ronda[i]);
    await jugador.continuar.click();
  }
  // Corregido y sin «Continuar»: al recargar ya no se puede responder otra vez.
  await jugador.responder(ronda[mal], false);
  await page.reload();

  await expect(jugador.consigna).toContainText(trozoDeConsigna(ronda[mal + 1]));
  await expect(page.getByRole('button', { name: 'Ir a los ejercicios' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: /^2 de 3 vidas$/ })).toBeVisible();

  // Desde el inicio: la partida va primero, sin desbordar a 390 px, y «Seguir la partida» vuelve al mismo ejercicio.
  const inicio = new Inicio(page);
  await inicio.abrir();
  const seguir = page.getByRole('link', { name: `Seguir la partida de «${vim.nivel.title}»` });
  await expect(seguir).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await seguir.click();
  await expect(page.getByRole('heading', { level: 1, name: vim.nivel.title })).toBeAttached();
  await expect(jugador.consigna).toContainText(trozoDeConsigna(ronda[mal + 1]));

  // Se termina: lo que faltaba y el error al final. El cierre cuenta el error de antes de recargar.
  for (const i of [...ronda.keys()].slice(mal + 1).concat(mal)) {
    await jugador.responder(ronda[i]);
    await jugador.continuar.click();
  }
  await expect(jugador.estrellas).toHaveAccessibleName('2 de 3 estrellas');
  await inicio.abrir();
  await expect(page.getByRole('link', { name: /Seguir la partida/ })).toHaveCount(0);
});
