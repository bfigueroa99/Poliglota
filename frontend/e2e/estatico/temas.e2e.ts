// Las ocho paletas (cuatro temas, cada uno en claro y en oscuro) en el build de producción, en un teléfono de 360 px:
// cada tema puesto de verdad (comprado o ganado, y su capa cargada) y, en cada pantalla, axe sin faltas (con el
// contraste), el contraste del texto que axe deja sin decidir medido aparte (paginas/contraste.ts) y nada que se
// desborde a lo ancho.

import type { Page } from '@playwright/test';
import { THEMES } from '../../src/core/cosmetics';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { medirContraste, type MedidaDeContraste } from '../paginas/contraste';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Inicio } from '../paginas/Inicio';
import { Mapa } from '../paginas/Mapa';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { Practica } from '../paginas/Practica';
import { Puzzles } from '../paginas/Puzzles';
import { Ranking } from '../paginas/Ranking';
import { archivosDeLasCapas, capasEnLaPagina, esperarTema, sembrarTema, type Modo } from '../paginas/temas';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** Una partida: el segundo nivel de Vim (el primero ya está terminado), con el editor Vim en pantalla. */
const PARTIDA = nivel('vim', 'hjkl').nivel;

/** Las pantallas, cada una abierta hasta que se ve lo suyo. */
const RUTAS: { nombre: string; abrir: (page: Page) => Promise<void> }[] = [
  {
    nombre: 'inicio',
    abrir: async (page) => {
      await new Inicio(page).abrir();
      await expect(page.getByRole('heading', { level: 1, name: '¡Sigamos!' })).toBeVisible();
    },
  },
  {
    nombre: 'mapa de Vim',
    abrir: async (page) => {
      await new Mapa(page).abrir('vim');
      await expect(new Mapa(page).nivel(PARTIDA.title, 'terminado')).toBeVisible();
    },
  },
  {
    nombre: 'partida',
    abrir: async (page) => {
      await new App(page).abrir(`#nivel-vim--${PARTIDA.id}`);
      const jugador = new Nivel(page);
      await jugador.empezar(PARTIDA.title);
      await expect(jugador.editorVim).toBeFocused();
    },
  },
  { nombre: 'práctica', abrir: (page) => new Practica(page).abrir() },
  { nombre: 'puzzles', abrir: (page) => new Puzzles(page).abrir() },
  {
    nombre: 'perfil',
    abrir: async (page) => {
      await new Perfil(page).abrir();
      await expect(page.getByRole('heading', { name: 'Logros' })).toBeVisible();
    },
  },
  {
    nombre: 'ranking',
    abrir: async (page) => {
      await new Ranking(page).abrir();
      await expect(page.getByText('El ranking necesita conexión con el servidor.')).toBeVisible();
    },
  },
];

for (const { id: theme } of THEMES) {
  for (const modo of ['light', 'dark'] satisfies Modo[]) {
    test(`${theme} en ${modo}: axe sin faltas y sin scroll horizontal en ${ANCHO} px`, async ({ page }) => {
      await sembrarTema(page, theme, modo);
      const sinDecidir: string[] = [];
      let masBajo: MedidaDeContraste['masBajo'] = null;
      for (const ruta of RUTAS) {
        const pantalla = `${theme}/${modo} ${ruta.nombre}`;
        await ruta.abrir(page);
        await esperarTema(page, theme, modo);
        // Con las letras del tema ya puestas: con las de reserva, el ancho sería otro.
        await page.evaluate(() => document.fonts.ready);
        const { faltas, contrasteSinDecidir } = await revisarConAxe(page);
        expect(faltas, pantalla).toEqual([]);
        // Que axe no encuentre faltas no dice nada del texto que dejó sin decidir: ese se mide aparte.
        const medida = await medirContraste(page, contrasteSinDecidir);
        expect(medida.bajos, `${pantalla}: contraste de lo que axe no decidió`).toEqual([]);
        expect(medida.sinMedir, `${pantalla}: lo que no se pudo medir`).toEqual([]);
        await sinScrollHorizontal(page, pantalla);
        sinDecidir.push(`${ruta.nombre} ${contrasteSinDecidir.length}`);
        if (medida.masBajo && medida.masBajo.ratio < (masBajo?.ratio ?? Infinity)) masBajo = medida.masBajo;
      }
      // Para el informe de Playwright: cuánto dejó axe sin decidir en cada pantalla, y lo más bajo que se midió aparte.
      test.info().annotations.push({ type: 'contraste sin decidir por axe', description: sinDecidir.join(', ') });
      test.info().annotations.push({ type: 'el más bajo medido aparte', description: masBajo?.linea ?? 'nada' });
    });
  }
}

test('el tema elegido sigue al recargar', async ({ page }) => {
  // Cristal, ganado con su logro y puesto, como queda guardado al elegirlo.
  await sembrarTema(page, 'cristal', 'dark');
  const app = new App(page);
  await app.abrir();
  await esperarTema(page, 'cristal', 'dark');
  // Al recargar no se siembra nada: la app tiene que encontrar el tema en lo que quedó guardado.
  await page.reload();
  await esperarTema(page, 'cristal', 'dark');
  expect((await app.progreso())?.look?.theme).toBe('cristal');
});

test('con Papel puesto no se baja nada de los otros temas: ni sus capas ni sus letras', async ({ page }) => {
  const capas = archivosDeLasCapas();
  // Cada capa tiene su hoja aparte: si entrara al paquete principal, la bajaría todo el que abre la app.
  expect(capas.filter((c) => c.hoja === undefined).map((c) => c.theme), 'temas sin hoja propia en el build').toEqual([]);
  expect(capas.every((c) => c.letras.length > 0), 'cada capa trae letras propias').toBe(true);
  const ajenos = new Set(capas.flatMap((c) => [c.hoja!, ...c.letras]));
  const pedidos: string[] = [];
  page.on('request', (pedido) => {
    const archivo = new URL(pedido.url()).pathname.split('/').pop()!;
    if (ajenos.has(archivo)) pedidos.push(archivo);
  });
  await sembrarTema(page, 'papel', 'light');
  for (const ruta of RUTAS) {
    await ruta.abrir(page);
    await esperarTema(page, 'papel', 'light');
    await page.evaluate(() => document.fonts.ready);
  }
  expect(pedidos, 'lo que se bajó de las capas de otros temas').toEqual([]);
  expect(await capasEnLaPagina(page), 'los temas con reglas en la página').toEqual(['papel']);
});

test('si la capa del tema no baja, queda el tema por defecto', async ({ page, vigilancia }) => {
  // La hoja de Cristal no llega (una red que corta un pedido); su módulo, sí.
  vigilancia.permitir(/^consola \(error\): Failed to load resource: .*\/assets\/cristal-[^/]*\.css\]$/);
  await page.route(/\/assets\/cristal-[^/]*\.css$/, (ruta) => ruta.abort());
  await sembrarTema(page, 'cristal', 'dark');
  // Cada vez que la app pone un tema: lo pide dos veces al abrir (main.tsx y el estado del juego), y la segunda no
  // puede dar por puesta la capa que la primera no pudo bajar. Se anota el valor de antes de cada cambio (varios
  // cambios pueden llegar juntos al observador).
  await page.addInitScript(() => {
    const anteriores: (string | null)[] = [];
    Object.assign(window, { temasAnteriores: anteriores });
    new MutationObserver((cambios) => anteriores.push(...cambios.map((c) => c.oldValue))).observe(document, {
      subtree: true,
      attributeFilter: ['data-skin'],
      attributeOldValue: true,
    });
  });
  await new App(page).abrir();
  // Lo que se puso en cada cambio: el valor de antes del cambio siguiente y, en el último, el que quedó.
  const puestos = () =>
    page.evaluate(() => {
      const anteriores = (window as unknown as { temasAnteriores: string[] }).temasAnteriores;
      return [...anteriores.slice(1), document.documentElement.dataset.skin];
    });
  await expect.poll(async () => (await puestos()).length).toBeGreaterThanOrEqual(2);
  expect(await puestos()).toEqual(['papel', 'papel']);
  await esperarTema(page, 'papel', 'dark');
});
