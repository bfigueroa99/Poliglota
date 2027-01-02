// La app instalable y sin conexión (issue #169), en Chromium y con el build de producción: el manifest que Chrome acepta
// para instalarla, jugar con el servidor apagado, y una versión nueva publicada mientras el service worker de la vieja
// sigue a cargo. La lógica del worker se prueba caso por caso en src/pwa/worker.test.ts.

import type { Page } from '@playwright/test';
import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { nivel, ordenDePistas, pista } from '../fixtures/contenido';
import { expect, test as base } from '../fixtures/prueba';
import { Publicacion } from '../fixtures/publicacion';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Puzzles } from '../paginas/Puzzles';

const test = base.extend<{ sitio: Publicacion }>({
  sitio: async ({}, use) => {
    const sitio = new Publicacion();
    await sitio.prender();
    await use(sitio);
    await sitio.borrar();
  },
  baseURL: async ({ sitio }, use) => use(sitio.origen),
});

test.use({
  // Las demás e2e bloquean el service worker (playwright.config.ts): aquí es lo que se prueba.
  serviceWorkers: 'allow',
  // El Chromium completo: el recortado, que Playwright usa por omisión, no sabe si una app se puede instalar.
  channel: 'chromium',
  // Sin red, el navegador anota cada pedido que falla: es justo lo que se provoca.
  consolaEsperada: [/^consola \(error\): Failed to load resource: /],
});

/** Espera a que la versión con ese programa termine de instalarse: su caché existe desde que empieza a bajar. */
async function versionGuardada(page: Page, programa: string) {
  await expect
    .poll(() =>
      page.evaluate(async (nombre) => {
        const registro = await navigator.serviceWorker.ready;
        if (registro.installing || registro.waiting) return false;
        for (const k of await caches.keys()) {
          const pagina = await (await caches.open(k)).match(new URL('./', document.baseURI).href);
          if ((await pagina?.text())?.includes(nombre)) return true;
        }
        return false;
      }, programa),
    )
    .toBe(true);
}

/** Corta la red: el servidor se apaga y el navegador lo sabe (`navigator.onLine`). */
async function cortar(page: Page, sitio: Publicacion) {
  await sitio.apagar();
  await page.context().setOffline(true);
}

/** Abre la app y espera a que quede guardada en el dispositivo, con el worker a cargo de la página. */
async function abrirYGuardar(page: Page, ruta = '') {
  await page.goto(`/${ruta}`);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
  });
}

test('Chrome acepta el manifest: se puede instalar', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  const cdp = await page.context().newCDPSession(page);
  const { url, errors, data } = await cdp.send('Page.getAppManifest');
  expect(url).toBe(`${sitio.origen}/manifest.webmanifest`);
  expect(errors).toEqual([]);
  expect(JSON.parse(data!)).toMatchObject({ name: 'Políglota', display: 'standalone' });
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // En modo incógnito (el de Playwright) Chrome no instala nada; aparte de eso, no le falta nada.
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
});

test('con el servidor apagado abre, dice qué funciona, y se juega un nivel que nunca se había abierto', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  await cortar(page, sitio);

  const app = new App(page);
  const { pista: vim, nivel: primero } = nivel('vim');
  await page.goto(`/#ranking`);
  await page.reload();
  await expect(page.getByText('Estás sin conexión, pero puedes seguir jugando.')).toBeVisible();
  await expect(page.getByText('El ranking necesita conexión con el servidor.')).toBeVisible();

  await page.goto(`/#nivel-${vim.id}--${primero.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(primero.title);
  await jugador.jugar({ pista: vim, nivel: primero });
  await expect(jugador.estrellas).toHaveAccessibleName('3 de 3 estrellas');

  // Cerrar y volver a abrir, todavía sin red: lo jugado sigue ahí.
  await page.reload();
  expect((await app.progreso())?.levels[`vim/${primero.id}`]?.stars).toBe(3);
});

test('sin red se abren todas las pistas, los puzzles y los talleres, con sus letras', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  await cortar(page, sitio);
  // La primera lección de cada pista sale de su archivo: si faltara uno, diría que no se pudo cargar.
  for (const id of ordenDePistas()) {
    await page.goto(`/#guia-${id}--0`);
    await expect(page.getByRole('main'), id).toContainText(pista(id).worlds[0].levels[0].title);
  }
  await page.goto(`/#puzzles`);
  await expect(page.getByRole('heading', { level: 1, name: 'Puzzles' })).toBeVisible();
  await page.goto(`/#talleres`);
  await expect(page.getByRole('heading', { level: 1, name: 'Talleres' })).toBeVisible();
  expect(await page.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === 'error').length))).toBe(0);
});

test.describe('con los puzzles ya abiertos en el camino', () => {
  test.use({ caminoAndado: true });

  test('Python sin red: si no se usó antes lo dice; después de usarlo una vez, corre', async ({ page, sitio }) => {
    test.setTimeout(180_000);
    const fila = INVERNADERO[0];
    const programa = 'for _ in range(5):\n    move("east")\n    harvest()\n';
    const seccion = new Puzzles(page);
    const consola = page.getByRole('region', { name: 'Consola' });
    const correr = async () => {
      await page.goto(`/#puzzle-invernadero--${fila.id}`);
      await page.reload();
      await seccion.invernadero(fila, 'Python', programa);
    };
    await abrirYGuardar(page);

    await cortar(page, sitio);
    await correr();
    await expect(consola).toContainText('Python se baja la primera vez que lo usas, y ahora no hay conexión.');

    await page.context().setOffline(false);
    await sitio.prender();
    await correr();
    await expect(consola).toContainText('¡Meta cumplida!', { timeout: 90_000 });

    await cortar(page, sitio);
    await correr();
    await expect(consola).toContainText('¡Meta cumplida!', { timeout: 90_000 });
  });

  test('Python guardado desde el perfil antes de cortar la red: corre sin haberlo usado nunca (#412)', async ({ page, sitio }) => {
    test.setTimeout(180_000);
    const fila = INVERNADERO[0];
    const programa = 'for _ in range(5):\n    move("east")\n    harvest()\n';
    await abrirYGuardar(page, '#perfil');
    const boton = page.getByRole('button', { name: 'Guardar Python para usarlo sin conexión' });
    await expect(page.getByText(/^\(ocupa \d+,\d MB\)$/)).toBeVisible();
    await boton.click();
    await expect(page.getByText(/^Python está guardado en este dispositivo/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Quitar Python del dispositivo' })).toBeFocused();
    // Nunca se abrió un puzzle con Python: lo que hay de él en el dispositivo es lo que guardó el botón.
    expect(sitio.pedidos.filter((p) => p.includes('pyodide')).length).toBeGreaterThan(0);

    await cortar(page, sitio);
    await page.reload();
    await page.getByText('Qué funciona y qué no').click();
    await expect(page.getByText(/^Funciona:/).locator('xpath=..')).toContainText('también Python, en los puzzles y en los talleres');
    await page.goto(`/#puzzle-invernadero--${fila.id}`);
    await page.reload();
    await new Puzzles(page).invernadero(fila, 'Python', programa);
    await expect(page.getByRole('region', { name: 'Consola' })).toContainText('¡Meta cumplida!', { timeout: 90_000 });

    // Quitarlo libera el espacio: sin red, Python vuelve a no estar.
    await page.goto('/#perfil');
    await page.getByRole('button', { name: 'Quitar Python del dispositivo' }).click();
    await expect(page.getByText('Python se quitó de este dispositivo.')).toBeVisible();
    expect(await page.evaluate(async () => (await caches.keys()).filter((k) => k.includes('pyodide')))).toEqual([]);
  });
});

// El texto que cambia está en el inicio: es la única pantalla del programa principal (las demás se bajan aparte, #544).
const TEXTO = 'La tabla de la semana, con la XP de quienes tienen cuenta.';
const TEXTO_2 = 'La tabla de la semana, con la XP de quienes tienen cuenta (versión 2).';

test('una versión nueva llega aunque el worker de la vieja siga a cargo, y sin red queda la nueva', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  await expect(page.getByText(TEXTO)).toBeVisible();

  await sitio.publicarOtra(TEXTO, TEXTO_2);
  // Al recargar, el worker a cargo todavía es el de la versión 1, y la página ya es la 2.
  await page.reload();
  await expect(page.getByText(TEXTO_2)).toBeVisible();
  // La nueva se instala por detrás y toma el control. La página ya es de esa versión: no hay nada que avisar.
  await versionGuardada(page, 'index-version2');
  await expect(page.getByText(/Hay una versión nueva/)).toHaveCount(0);

  await cortar(page, sitio);
  await page.reload();
  await expect(page.getByText(TEXTO_2)).toBeVisible();
  // Y sin red se abre una pantalla que se baja aparte, de la versión nueva: su trozo nombra al principal nuevo.
  await page.goto('/#perfil');
  await expect(page.getByRole('heading', { level: 2, name: 'Avance por pista' })).toBeVisible();
});

test('en una app que quedó abierta, la versión nueva se avisa, no corta nada y sus partes viejas siguen cargando', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  await page.evaluate(() => localStorage.setItem('marca', 'sigue aquí'));
  await sitio.publicarOtra(TEXTO, TEXTO_2);
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));

  await expect(page.getByText('Hay una versión nueva de Políglota.')).toBeVisible();
  // Sigue siendo la versión 1 hasta que el jugador quiera, y los puzzles (que no había abierto, y cuyo archivo ya no
  // está igual en el servidor) cargan de lo guardado.
  await expect(page.getByText('(versión 2)')).toHaveCount(0);
  await page.goto(`/#puzzles`);
  await expect(page.getByRole('heading', { level: 1, name: 'Puzzles' })).toBeVisible();
  await page.goto(`/#ranking`);
  await expect(page.getByRole('heading', { level: 1, name: 'Ranking' })).toBeVisible();
  // Al inicio sin recargar (solo cambia el `#`), para seguir en la versión 1 hasta tocar «Actualizar».
  await page.goto('/#');

  await page.getByRole('button', { name: 'Actualizar' }).click();
  await expect(page.getByText(TEXTO_2)).toBeVisible();
  await expect(page.getByText(/Hay una versión nueva/)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('marca'))).toBe('sigue aquí');
});

test('el worker no toca la API: cada pregunta llega al servidor y nada suyo queda guardado', async ({ page, sitio }) => {
  await abrirYGuardar(page);
  const antes = sitio.pedidos.filter((p) => p.startsWith('/api/')).length;
  await page.reload();
  await expect.poll(() => sitio.pedidos.filter((p) => p.startsWith('/api/')).length).toBeGreaterThan(antes);
  const guardado = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) urls.push(new URL(r.url).pathname);
    return urls;
  });
  expect(guardado.length).toBeGreaterThan(40);
  expect(guardado.filter((p) => /^\/(api|admin|static)\//.test(p) || p.includes('pyodide'))).toEqual([]);
});
