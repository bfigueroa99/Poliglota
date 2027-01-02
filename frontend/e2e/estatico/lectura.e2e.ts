// Los ajustes de lectura (#237) en el navegador, que es donde se ven: el tamaño del texto escala la letra con rem (no con
// zoom) y, a 360 px con «muy grande», ni el inicio, ni un ejercicio, ni el editor Vim ni la mecanografía se desbordan a
// lo ancho. Y «Reducir movimiento» manda sobre el sistema en los dos sentidos: jsdom no calcula estilos, así que lo que
// apaga el CSS solo se puede medir aquí.

import type { Page } from '@playwright/test';
import { emptyProgress, type Progress } from '../../src/core/game';
import type { Reading } from '../../src/core/reading';
import type { SavedPlay } from '../../src/core/resume';
import { nivel, ordenDePistas, pista } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { andarCamino, App, CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Inicio } from '../paginas/Inicio';
import { Mapa } from '../paginas/Mapa';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { Practica } from '../paginas/Practica';
import { CLAVE_DISENO } from '../paginas/temas';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const AT = '2026-12-23T12:00:00.000Z';
const AHORA = new Date(AT);

const primerNivel = (id: string) => {
  const { id: nivelId, title: titulo } = pista(id).worlds[0].levels[0];
  return { nivelId, titulo };
};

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

test.describe('en el teléfono más angosto (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('con letra muy grande, el nombre de cada pista y el título de su primer nivel no ensanchan la página', async ({ page }) => {
    await sembrar(page, { size: 'xlarge' });
    const app = new App(page);
    for (const id of ordenDePistas()) {
      await app.abrir(`#pista-${id}`);
      await expect(page.getByRole('heading', { level: 1, name: pista(id).name, exact: true })).toBeVisible();
      await sinScrollHorizontal(page, `mapa de ${id}`);
      const { titulo, nivelId } = primerNivel(id);
      await app.abrir(`#nivel-${id}--${nivelId}`);
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
      await sinScrollHorizontal(page, `lección de ${id}`);
    }
  });

  test('un nombre de nivel que no cabe se parte con guion, y ningún renglón queda con una letra sola', async ({ page }) => {
    await sembrar(page, { size: 'xlarge' });
    await new App(page).abrir('#pista-arquitectura');
    const titulo = page.locator('.node-title', { hasText: 'Binario y hexadecimal' });
    await expect(titulo).toBeVisible();
    // Las letras de cada renglón, medidas una por una.
    const renglones = await titulo.evaluate((el) => {
      const texto = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text;
      const porAltura = new Map<number, number>();
      for (let i = 0; i < texto.length; i++) {
        const r = document.createRange();
        r.setStart(texto, i);
        r.setEnd(texto, i + 1);
        const top = Math.round(r.getBoundingClientRect().top);
        porAltura.set(top, (porAltura.get(top) ?? 0) + 1);
      }
      return [...porAltura.values()];
    });
    expect(renglones.length).toBeGreaterThan(2);
    expect(Math.min(...renglones)).toBeGreaterThanOrEqual(3);
  });

  test('con la letra normal, un código largo en una guía no ensancha la página', async ({ page }) => {
    await sembrar(page);
    await new App(page).abrir('#guia-desarrollo-web--3');
    await expect(page.locator('.inline-code').first()).toBeVisible();
    await sinScrollHorizontal(page, 'guía de Desarrollo web');
  });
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

// Lo que la revisión del Loop 126 encontró desbordado a 320 px con la letra grande: el campo del nombre del
// certificado (sin ancho, medía lo que pedía su letra) y la Práctica de Vim, con su ronda contra el reloj y la chuleta
// (columnas `1fr` y `9.5rem`, que no bajan de su contenido).
test.describe('a 320 px', () => {
  test.use({ viewport: { width: 320, height: 700 } });

  for (const size of ['large', 'xlarge'] as const) {
    test(`con letra ${size === 'large' ? 'grande' : 'muy grande'}, ni la certificación ni la Práctica de Vim se desbordan`, async ({ page }) => {
      const c = nivel('c').pista;
      await sembrar(page, { size });
      // Todos los niveles de C y el examen aprobado ayer: la certificación muestra el formulario para reclamarla. Y el
      // primer nivel de Vim, que abre la ronda contra el reloj de la Práctica.
      await page.addInitScript((levelIds) => {
        const key = 'poliglota:progreso:v1';
        const p = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (p.exams) return;
        const at = new Date(Date.now() - 86_400_000).toISOString();
        for (const id of levelIds) p.levels[id] = { stars: 3, completions: 1, firstAt: at, lastAt: at };
        p.exams = { c: { best: 19, total: 20, lastDay: at.slice(0, 10), passedAt: at } };
        localStorage.setItem(key, JSON.stringify(p));
      }, [...c.worlds.flatMap((w) => w.levels.map((l) => `c/${l.id}`)), `vim/${nivel('vim').nivel.id}`]);

      await new App(page).abrir('#certificacion-c');
      await expect(page.getByLabel('El nombre que va en el certificado')).toBeVisible();
      await sinScrollHorizontal(page, 'certificación, con el formulario para reclamarla');

      const practica = new Practica(page);
      await practica.abrir('Vim libre');
      await expect(page.locator('.cheat-row').first()).toBeVisible();
      await sinScrollHorizontal(page, 'Práctica: Vim libre, con la chuleta');
      const ronda = page.getByRole('region', { name: 'Contra el reloj' });
      await ronda.getByRole('button', { name: 'Empezar la ronda' }).click();
      await expect(ronda.getByRole('textbox')).toBeFocused();
      await sinScrollHorizontal(page, 'Práctica: la ronda contra el reloj');
    });
  }
});

/**
 * La letra que el jugador puso en su navegador, no la de Ajustes: la del navegador al 200 % (32 px), como la pide WCAG
 * 1.4.4. Es la preferencia de Chromium que cambia el menú de Configuración, puesta por el protocolo de depuración.
 * Solo existe en Chromium, el único navegador de las e2e: en otro, `newCDPSession` falla con su motivo. No va con un
 * `test.skip`, que la puerta cuenta como frontera, y saltarla sin aviso escondería la prueba.
 */
async function letraDelNavegadorAl200(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
}

/**
 * Lo que se sale de la portada aunque la página no crezca: la portada recorta lo que sobresale (`overflow: clip`, por
 * el fondo de caracteres), así que un contador cortado no ensancha la página pero el jugador no lo lee entero.
 */
const recortadoEnLaPortada = (page: Page) =>
  page.locator('.hero').evaluate((hero) => {
    const borde = hero.getBoundingClientRect().right;
    return [...hero.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return !el.closest('.sr-only, canvas') && r.width > 0 && r.right > borde + 0.5;
      })
      .slice(0, 6)
      .map((el) => `<${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}"> «${(el.textContent ?? '').trim().slice(0, 30)}»`);
  });

/**
 * Las fichas del camino cuyo nombre deja una línea casi vacía: partido sin guion, «Mecanografía» dejaba una «a» sola
 * abajo. Cada línea del nombre mide al menos 0.8em, más que una letra sola.
 */
const nombresMalPartidos = (page: Page) =>
  page.locator('.roadmap-track').evaluateAll((fichas) =>
    fichas.flatMap((ficha) => {
      const nombre = ficha.querySelector(':scope > span:not(.track-badge, .sr-only, .pill, .roadmap-check)');
      const texto = nombre?.firstChild;
      if (!nombre || !texto) return [];
      const rango = document.createRange();
      rango.selectNodeContents(texto);
      const em = parseFloat(getComputedStyle(nombre).fontSize);
      // Un rectángulo por tramo y no por línea (el guion que pone `hyphens` va en el suyo): se suman los de cada línea.
      const lineas = new Map<number, number>();
      for (const r of rango.getClientRects()) if (r.width > 0) lineas.set(Math.round(r.top), (lineas.get(Math.round(r.top)) ?? 0) + r.width);
      const anchos = [...lineas.values()];
      return anchos.length > 1 && anchos.some((w) => w < 0.8 * em) ? [`«${nombre.textContent}»: líneas de ${anchos.map(Math.round).join(', ')} px`] : [];
    }),
  );

// Issue #266: con la letra del navegador al 200 %, en un teléfono de 320 px el inicio medía 377 px de ancho. El titular
// no bajaba de 2.6rem (83 px: «programar» medía 391 px), y detrás venían las tarjetas de las pistas en dos columnas, el
// reto del día, las fichas del camino y, a 390 px, los contadores de la portada, que quedaban recortados.
for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px con la letra del navegador al 200 %`, () => {
    test.use({ viewport: { width: ancho, height: 700 } });

    test('ni la bienvenida ni el inicio de quien vuelve se desbordan, con la partida a medias y sin ella', async ({ page }) => {
      // Un día fijo: lo que muestra el inicio (el reto del día, el mes de las misiones) no cambia con la fecha.
      await page.clock.setFixedTime(AHORA);
      await letraDelNavegadorAl200(page);
      const inicio = new Inicio(page);
      await inicio.abrir();
      await expect(page.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toBeVisible();
      expect((await letra(page)).raiz).toBe(32);
      await sinScrollHorizontal(page, 'bienvenida');
      expect(await recortadoEnLaPortada(page), 'bienvenida').toEqual([]);

      // Quien ya jugó el primer nivel de Vim y dejó a medias la prueba para saltar el primer mundo de Bash. La partida
      // se escribe con su tipo (`satisfies`): si `SavedPlay` cambia, esta prueba no compila en vez de sembrar algo que
      // el inicio ya no ofrece.
      const vim = nivel('vim');
      const bash = nivel('bash').pista;
      const [mundo] = bash.worlds;
      const jefe = mundo?.levels.find((l) => l.boss);
      if (!mundo || !jefe) throw new Error('El primer mundo de Bash no tiene jefe: la prueba para saltarlo no existe');
      const partida = {
        version: 1,
        id: 'letra200abc',
        savedAt: AHORA.getTime() - 60_000,
        kind: 'placement',
        trackId: 'bash',
        worldIndex: 0,
        title: `Prueba para saltar «${mundo.title}»`,
        items: [0, 1, 2].map((i) => ({ key: `bash/${jefe.id}/e2e${i}` })),
        queue: [1, 2, 0],
        turn: { index: 1, attempt: 1, hint: false, gaveUp: false },
        hearts: 1,
        solved: 0,
        mistakes: 1,
        overPar: 0,
        underPar: 0,
        belowGoal: 0,
        combo: 0,
        maxCombo: 0,
        streak: 0,
        attempts: 1,
        elapsedMs: 5000,
        costly: [0],
        firstTry: [],
        seen: [0],
        solvedSet: [],
      } satisfies SavedPlay;
      await page.evaluate(
        ({ clave, nivelVim, partida }) => {
          const at = new Date(Date.now() - 3_600_000).toISOString();
          const p = JSON.parse(localStorage.getItem(clave) ?? '{}');
          const levels = { [`vim/${nivelVim}`]: { stars: 3, completions: 1, firstAt: at, lastAt: at } };
          localStorage.setItem(clave, JSON.stringify({ ...p, onboarded: true, xp: 60, levels }));
          localStorage.setItem('poliglota:partida:v1', JSON.stringify(partida));
        },
        { clave: CLAVE_PROGRESO, nivelVim: vim.nivel.id, partida },
      );
      await page.reload();
      const seguir = page.getByRole('link', { name: /^Seguir la partida/ });
      await expect(seguir).toBeVisible();
      await sinScrollHorizontal(page, 'inicio con la partida a medias');
      await expect(page.locator('.roadmap-track').first()).toBeVisible();
      expect(await nombresMalPartidos(page), 'fichas del camino').toEqual([]);
      expect(await recortadoEnLaPortada(page), 'inicio con la partida a medias').toEqual([]);

      await page.getByRole('button', { name: /^Descartar/ }).click();
      await expect(seguir).toHaveCount(0);
      await sinScrollHorizontal(page, 'inicio sin la partida a medias');
      expect(await recortadoEnLaPortada(page), 'inicio sin la partida a medias').toEqual([]);
      expect((await revisarConAxe(page)).faltas, 'inicio con la letra al 200 %').toEqual([]);

      // El modo legendario a medias, con su título largo («Modo legendario: …»): a 320 px se cortaba en «legendari» y
      // la barra de avance quedaba recortada.
      const legendaria = {
        ...partida,
        id: 'letra200ley',
        kind: 'legendary',
        worldIndex: undefined,
        levelId: vim.nivel.id,
        trackId: 'vim',
        title: vim.nivel.title,
        items: [0, 1, 2].map((i) => ({ key: `vim/${vim.nivel.id}/e2e${i}` })),
        hearts: 1,
        mistakes: 0,
        costly: [],
      } satisfies SavedPlay;
      await page.evaluate((p) => localStorage.setItem('poliglota:partida:v1', JSON.stringify(p)), legendaria);
      await page.reload();
      await expect(page.getByRole('link', { name: `Seguir la partida de «Modo legendario: ${vim.nivel.title}»` })).toBeVisible();
      await sinScrollHorizontal(page, 'inicio con el legendario a medias');
      expect(await recortadoEnLaPortada(page), 'inicio con el legendario a medias').toEqual([]);
      const desbordados = await page
        .locator('.saved-play .resume-where, .saved-play .resume-level, .saved-play .progress')
        .evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 0.5).map((el) => el.className));
      expect(desbordados, 'textos de la tarjeta del legendario').toEqual([]);
    });
  });
}

/**
 * Los selects de Ajustes que no caben enteros en su tarjeta. Un select mide su opción más larga, y su `max-width: 100%`
 * lo recorta sin avisar (ni `scrollWidth` lo cuenta): se mide sin el tope y se compara con el ancho de los ajustes.
 */
const selectsRecortados = (page: Page) =>
  page.locator('.setting select').evaluateAll((selects) =>
    selects.flatMap((el) => {
      const s = el as HTMLSelectElement;
      const caja = s.closest('.settings')?.clientWidth ?? 0;
      s.style.maxWidth = 'none';
      const natural = s.getBoundingClientRect().width;
      s.style.maxWidth = '';
      return natural > caja + 0.5 ? [`«${s.selectedOptions[0]?.text}»: ${Math.round(natural)} px en ${caja}`] : [];
    }),
  );

/**
 * Los textos que `hyphens` parte con guion: los que miden otra altura con `hyphens: manual`. Con la letra normal no
 * debe haber ninguno (en `dev` se leían enteros); los guiones son solo para la letra agrandada (issue #270).
 */
const conGuion = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els.flatMap((el) => {
      const h = el as HTMLElement;
      const alto = h.getBoundingClientRect().height;
      const antes = h.style.hyphens;
      h.style.hyphens = 'manual';
      const sinGuion = h.getBoundingClientRect().height;
      h.style.hyphens = antes;
      return alto === sinGuion ? [] : [`«${(h.textContent ?? '').trim().slice(0, 40)}»: ${alto} px, ${sinGuion} sin guion`];
    }),
  );

// Issue #270: lo que el inicio (#266) dejó desbordado con la letra del navegador al 200 %. A 320 px, los selects de
// Ajustes y la tabla de «Tu año» llegaban a 339 px, y el mapa de Vim a 322; a 768 px, la vitrina y las medallas, a 807.
// Quien jugó todo el primer mundo de Vim en el año (diciembre: «Tu año» sale sola) ve en el perfil su año, sus medallas
// y su vitrina, y en el mapa el mundo terminado y el siguiente.
for (const { ancho, pantallas } of [
  { ancho: 320, pantallas: ['perfil', 'mapa de Vim'] },
  { ancho: 768, pantallas: ['perfil'] },
]) {
  test.describe(`a ${ancho} px con la letra del navegador al 200 %`, () => {
    test.use({ viewport: { width: ancho, height: 900 } });

    test(`no se desborda: ${pantallas.join(' ni el ')}`, async ({ page }) => {
      await page.clock.setFixedTime(AHORA);
      await letraDelNavegadorAl200(page);
      const [mundo] = nivel('vim').pista.worlds;
      if (!mundo) throw new Error('La pista de Vim no tiene mundos');
      const at = '2026-12-20T15:00:00.000Z';
      const progreso: Progress = {
        ...emptyProgress(),
        onboarded: true,
        xp: 400,
        levels: Object.fromEntries(mundo.levels.map((l) => [`vim/${l.id}`, { stars: 3, completions: 1, firstAt: at, lastAt: at }])),
        history: { '2026-12-20': 400 },
        streak: { count: 1, best: 1, lastDay: '2026-12-20' },
      };
      await page.addInitScript(
        ({ clave, progreso }) => {
          if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
        },
        { clave: CLAVE_PROGRESO, progreso },
      );

      const perfil = new Perfil(page);
      await perfil.abrir();
      await expect(page.getByRole('combobox', { name: 'Tamaño del texto' })).toBeVisible();
      expect((await letra(page)).raiz).toBe(32);
      await expect(page.getByRole('heading', { name: /Tu 2026 en Políglota/ })).toBeVisible();
      await sinScrollHorizontal(page, `perfil a ${ancho} px`);
      // Un select mide su opción más larga y no la parte: si no cabe, la recorta («Según el sis»). Se lee entera.
      expect(await selectsRecortados(page), `selects de Ajustes a ${ancho} px`).toEqual([]);
      expect((await revisarConAxe(page)).faltas, `perfil a ${ancho} px`).toEqual([]);

      if (pantallas.includes('mapa de Vim')) {
        await new Mapa(page).abrir('vim');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await sinScrollHorizontal(page, `mapa de Vim a ${ancho} px`);
        expect((await revisarConAxe(page)).faltas, `mapa de Vim a ${ancho} px`).toEqual([]);
      }
    });
  });
}

// Los guiones de #270 son para la letra agrandada: con la letra normal, ni el nombre de un nivel, ni la guía de un mundo,
// ni el rango del perfil se parten. Antes, «to-das sus lecciones» (Rust y Vim a 390), «pro-fesional» e «itera-dores».
for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px con la letra normal`, () => {
    test.use({ viewport: { width: ancho, height: 800 } });

    test('los mapas y el perfil no parten palabras con guion', async ({ page }) => {
      await sembrar(page);
      const mapa = new Mapa(page);
      for (const pistaId of ordenDePistas()) {
        await mapa.abrir(pistaId);
        await expect(page.locator('.node-title').first()).toBeVisible();
        expect(await conGuion(page, '.node-title, .world-actions .guide-link'), `mapa de ${pistaId}`).toEqual([]);
      }
      await new Perfil(page).abrir();
      await expect(page.locator('.profile-card h1')).toBeVisible();
      expect(await conGuion(page, '.profile-card h1'), 'rango del perfil').toEqual([]);
    });
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`alto contraste en ${colorScheme}: los textos llegan a 7:1 en el inicio, el perfil, un nivel y el editor Vim`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await sembrar(page);
    const app = new App(page);
    const jugador = new Nivel(page);
    const perfil = new Perfil(page);
    await perfil.abrir();
    const contraste = () => page.evaluate(() => document.documentElement.dataset.contrast);
    expect(await contraste()).toBe('normal');
    // «Según el sistema» lo sigue, también con la app abierta; el ajuste manda sobre él.
    await page.emulateMedia({ colorScheme, contrast: 'more' });
    await expect.poll(contraste).toBe('more');
    await page.emulateMedia({ colorScheme, contrast: 'no-preference' });
    await expect.poll(contraste).toBe('normal');
    await page.getByRole('combobox', { name: 'Alto contraste' }).selectOption({ label: 'Sí' });
    await expect.poll(contraste).toBe('more');
    const revisar = async (pantalla: string) => {
      expect((await revisarConAxe(page, { alto: true })).faltas, pantalla).toEqual([]);
      await sinScrollHorizontal(page, pantalla);
    };
    await revisar('perfil');
    await new Inicio(page).abrir();
    await expect(page.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toBeVisible();
    await revisar('inicio');

    // El nombre de un nivel bloqueado, que axe no mide (`aria-disabled`), se lee entero, sin apagar.
    const rust = nivel('rust');
    await app.abrir(`#pista-${rust.pista.id}`);
    await expect(page.locator('.path-link.locked .node-label').first()).toHaveCSS('opacity', '1');
    await revisar('mapa');

    await app.abrir(`#nivel-rust--${rust.nivel.id}`);
    await expect(page.getByRole('heading', { level: 1, name: rust.nivel.title })).toBeVisible();
    await revisar('lección');
    await jugador.empezar(rust.nivel.title);
    for (const ej of (await jugador.ronda(rust)).slice(0, 3)) {
      await expect(jugador.consigna).toBeVisible();
      await revisar(`ejercicio ${ej.kind}`);
      await jugador.responder(ej);
      await revisar(`corrección de ${ej.kind}`);
      await jugador.continuar.click();
    }

    const vim = nivel('vim');
    await app.abrir(`#nivel-vim--${vim.nivel.id}`);
    await jugador.empezar(vim.nivel.title);
    for (const ej of vim.nivel.exercises) {
      if (ej.kind === 'vim') {
        await expect(jugador.editorVim).toBeFocused();
        await revisar('reto de Vim');
        break;
      }
      await jugador.responder(ej);
      await jugador.continuar.click();
    }

    const meca = nivel('mecanografia');
    await app.abrir(`#nivel-mecanografia--${meca.nivel.id}`);
    await jugador.empezar(meca.nivel.title);
    await revisar('mecanografía');
  });
}

test('el código se dibuja como se escribe: ninguna pieza junta `!=` ni `=>` en un solo signo', async ({ page }) => {
  await andarCamino(page);
  /** Las piezas con la letra de código, y las que la dibujan con ligaduras. */
  const conLigaduras = () =>
    page.locator('main').evaluate((main) => {
      const piezas = [...main.querySelectorAll('*')].filter((e) => getComputedStyle(e).fontFamily.includes('JetBrains'));
      return { piezas: piezas.length, mal: piezas.filter((e) => getComputedStyle(e).fontVariantLigatures !== 'none').map((e) => e.getAttribute('class') || e.tagName) };
    });
  for (const [ruta, titulo] of [
    ['guia-javascript--0', pista('javascript').worlds[0].title],
    ['nivel-javascript--variables-y-tipos', ''],
    ['taller-ficha-de-tripulante', ''],
    ['practica', 'Práctica'],
  ]) {
    await page.goto(`/#${ruta}`);
    await expect(page.getByRole('heading', { level: 1, name: titulo || undefined })).toBeVisible();
    const { piezas, mal } = await conLigaduras();
    expect(piezas, ruta).toBeGreaterThan(0);
    expect(mal, ruta).toEqual([]);
  }
});

// La palabra más larga de un párrafo mandaba sobre el ancho de la página: con la letra del navegador al 200 % y a 320 px,
// 105 de las 794 vistas de mapas, guías y niveles se desplazaban de lado («Confidencialidad», `targetPort: 8000`). Aquí
// van el mapa, la primera guía y el primer nivel de cada pista, y las que más se salían.
test.describe('a 320 px con la letra del navegador al 200 %, las pistas', () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test('ni los mapas, ni las guías ni las lecciones se desplazan de lado', async ({ page }) => {
    test.setTimeout(120_000);
    await letraDelNavegadorAl200(page);
    await sembrar(page);
    const app = new App(page);
    const vistas = ordenDePistas().flatMap((id) => [`#pista-${id}`, `#guia-${id}--0`, `#nivel-${id}--${primerNivel(id).nivelId}`]);
    for (const vista of [...vistas, '#guia-kubernetes--4', '#guia-ingenieria-de-software--2', '#guia-seguridad--3']) {
      await app.abrir(vista);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await sinScrollHorizontal(page, vista);
    }
  });

  test('en el mapa, «¡Aquí!» baja a otro renglón y el nombre del nivel no se parte', async ({ page }) => {
    await letraDelNavegadorAl200(page);
    await sembrar(page);
    await new App(page).abrir('#pista-vim');
    const nombre = page.locator('.path-link .node-title', { hasText: 'dos modos' }).first();
    await expect(nombre).toBeVisible();
    // «Una tecla, dos modos» cabe en dos renglones; al lado de la etiqueta tomaba cinco y dejaba la «s» sola.
    expect(await nombre.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el.firstChild!);
      return r.getClientRects().length;
    })).toBe(2);
    // Y en todas las filas, también la de un jefe, que tiene el nodo más ancho, el nombre va al lado y no debajo.
    const debajo = await page.locator('.path-link').evaluateAll((filas) => filas.filter((fila) => {
      const nodo = fila.querySelector('.node')!.getBoundingClientRect();
      return fila.querySelector('.node-label')!.getBoundingClientRect().left < nodo.right;
    }).map((fila) => fila.textContent));
    expect(debajo).toEqual([]);
  });

  test('una palabra se parte con guion; un código, sin él, y una tabla no parte sus palabras', async ({ page }) => {
    await letraDelNavegadorAl200(page);
    await sembrar(page);
    await new App(page).abrir('#guia-kubernetes--4');
    const estilo = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).hyphens);
    await expect(page.locator('main .inline-code').first()).toBeVisible();
    expect(await estilo('main p')).toBe('auto');
    expect(await estilo('main .inline-code')).toBe('manual');

    await new App(page).abrir('#guia-sql--0');
    const celda = page.locator('.demo-table th', { hasText: /^id$/ }).first();
    await expect(celda).toBeVisible();
    expect(await celda.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getClientRects().length; })).toBe(1);
  });
});

/**
 * Issue #536: el navegador puede cortar un renglón justo después de un guion (la regla de Unicode para `-`), y en el
 * código eso se lee como otra cosa: `find ~/fotos -iname` quedaba con `find ~/fotos -` al final de un renglón e `iname`
 * en el siguiente. Cada párrafo o ítem con un código que tiene guion se corre de a un carácter (un texto de relleno
 * delante) y se mide: un guion seguido de algo nunca queda al final de su renglón.
 *
 * Lo caro es lo que el navegador recalcula, y se hace lo justo. Los párrafos se corren todos a la vez: los renglones
 * de uno no dependen del texto de otro, así que son 40 diseños de la página y no 40 por párrafo. Y de cada código con
 * guion se mide solo lo que decide: el guion y la letra que lo sigue, y su primera y su última letra (el renglón solo
 * baja a lo largo de un código: está partido si y solo si esas dos difieren). Antes, un párrafo a la vez y todas sus
 * letras: en la guía de Git, 520 diseños y 26 160 rectángulos, y con la CPU de la página frenada 20 veces la prueba
 * pasaba de 25 s de sus 30.
 */
async function cortesEnElGuion(page: Page): Promise<{ cortes: string[]; codigos: number; partidos: number }> {
  return page.evaluate(() => {
    const cortes: string[] = [];
    let partidos = 0;
    const codigos = [...document.querySelectorAll('main .md .inline-code')].filter((c) => /-\S/u.test(c.textContent ?? ''));
    // Solo los que están en un párrafo o un ítem: los que el relleno corre.
    const medidos = codigos.filter((c) => c.closest('p, li') !== null);
    const bloques = new Set(medidos.map((c) => c.closest('p, li') as HTMLElement));
    const rellenos = [...bloques].map((bloque) => bloque.insertBefore(document.createTextNode(''), bloque.firstChild));
    // Las letras de cada código en orden, sin medirlas: el texto puede venir en varios nodos (joinDashes).
    const letrasDe = medidos.map((code) => {
      const letras: { t: Text; i: number; c: string }[] = [];
      const textos = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
      for (let t = textos.nextNode() as Text | null; t; t = textos.nextNode() as Text | null) {
        for (let i = 0; i < t.length; i++) letras.push({ t, i, c: t.data[i] });
      }
      return letras;
    });
    for (let k = 0; k < 40; k++) {
      for (const relleno of rellenos) relleno.data = 'ab '.repeat(14).slice(0, k);
      medidos.forEach((code, n) => {
        const letras = letrasDe[n];
        const top = (i: number): number => {
          const r = document.createRange();
          r.setStart(letras[i].t, letras[i].i);
          r.setEnd(letras[i].t, letras[i].i + 1);
          return Math.round(r.getBoundingClientRect().top);
        };
        if (top(0) !== top(letras.length - 1)) partidos++;
        for (let i = 0; i + 1 < letras.length; i++) {
          if (letras[i].c === '-' && /\S/u.test(letras[i + 1].c) && top(i) !== top(i + 1)) {
            cortes.push(`${code.textContent} (relleno de ${k}): el renglón termina en «${letras.slice(0, i + 1).map((l) => l.c).join('')}»`);
          }
        }
      });
    }
    for (const relleno of rellenos) relleno.remove();
    return { cortes, codigos: codigos.length, partidos };
  });
}

test.describe('a 320 px, el código en línea', () => {
  test.use({ viewport: { width: 320, height: 700 } });

  // Las guías de los mundos con `find` (`-iname`, y `-name '*.conf'` o `-size +200M` en una lista) y con
  // `git push --force-with-lease`: se abren sin jugar nada y traen todas las lecciones del mundo. Cada una con un código
  // que solo está en ella: la segunda se abre cambiando solo el `#`, y hasta que la app la dibuja sigue a la vista la
  // primera, que también tiene `.inline-code`.
  const vistas = [
    ['#guia-linux--2--buscar', '-iname'],
    ['#guia-git--3--traer-y-subir', '--force-with-lease'],
  ] as const;

  /** Abre la guía y espera lo que cambia lo medido: su código a la vista y las fuentes cargadas (Terminal pone todo en monoespaciada). */
  async function abrirGuia(page: Page, vista: string, testigo: string): Promise<void> {
    await new App(page).abrir(vista);
    await expect(page.locator('main .md .inline-code', { hasText: testigo }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
  }

  for (const diseno of ['clásico', 'Terminal'] as const) {
    test(`no se corta en su guion, en el diseño ${diseno}`, async ({ page }) => {
      await sembrar(page);
      if (diseno === 'Terminal') await page.addInitScript((clave) => localStorage.setItem(clave, 'terminal'), CLAVE_DISENO);
      for (const [vista, testigo] of vistas) {
        await abrirGuia(page, vista, testigo);
        if (diseno === 'Terminal') await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
        const { cortes, codigos, partidos } = await cortesEnElGuion(page);
        expect(cortes, vista).toEqual([]);
        // La prueba mide algo: hay códigos con guion y, con el relleno, alguno cae partido entre dos renglones.
        expect(codigos, vista).toBeGreaterThan(0);
        expect(partidos, vista).toBeGreaterThan(0);
        await sinScrollHorizontal(page, vista);
      }
    });
  }

  test('con la letra del navegador al 200 %, tampoco, y la página no se desplaza de lado', async ({ page }) => {
    await letraDelNavegadorAl200(page);
    await sembrar(page);
    for (const [vista, testigo] of vistas) {
      await abrirGuia(page, vista, testigo);
      expect((await cortesEnElGuion(page)).cortes, vista).toEqual([]);
      await sinScrollHorizontal(page, vista);
    }
  });
});
