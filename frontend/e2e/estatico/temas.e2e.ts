// Las ocho paletas (cuatro temas, cada uno en claro y en oscuro) en el build de producción, en un teléfono de 360 px:
// cada tema puesto de verdad (comprado o ganado, y su capa cargada) y, en cada pantalla, axe sin faltas (con el
// contraste), el contraste del texto que axe deja sin decidir medido aparte (paginas/contraste.ts) y nada que se
// desborde a lo ancho. Las pantallas son las de siempre más las que trajo dev: el inicio con las pistas por área, una
// trampa de las lecciones (desde el repaso), y el Invernadero, la Fábrica, el Banco de pruebas y las Transmisiones,
// cada uno en su índice y jugado (los programas corren en el worker de verdad, sin servidor).

import type { Page } from '@playwright/test';
import type { Leaderboard } from '../../src/api';
import { SHOP_ITEMS } from '../../src/core/coins';
import { THEMES } from '../../src/core/cosmetics';
import { KATAS } from '../../src/puzzles/banco/katas';
import { FABRICA } from '../../src/puzzles/fabrica/puzzles';
import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { DAY_LIST } from '../../src/puzzles/transmisiones/list';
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
import { Ranking, simularServidor } from '../paginas/Ranking';
import { archivosDeLasCapas, capasEnLaPagina, esperarTema, saldo, sembrarTema, TRAMPA, type Modo } from '../paginas/temas';
import { visible } from '../paginas/texto';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** Una partida: el segundo nivel de Vim (el primero ya está terminado), con el editor Vim en pantalla. */
const PARTIDA = nivel('vim', 'hjkl').nivel;

/**
 * El ranking que manda el servidor simulado, con una medalla destacada de cada grado. Ana tiene la sesión iniciada: esta
 * semana está en la tabla (su fila, con «tú» y la épica); en el total queda fuera, y la tabla dice su puesto aparte.
 */
const RANKING: Record<Leaderboard['period'], Leaderboard> = {
  week: {
    period: 'week',
    entries: [
      { rank: 1, username: 'bruno', xp: 1420, medal: { track: 'rust', grade: 'oro' } },
      { rank: 2, username: 'ana', xp: 1300, medal: { track: 'bash', grade: 'epica' } },
      { rank: 3, username: 'carla_programa_de_noche', xp: 980, medal: { track: 'python', grade: 'plata' } },
      { rank: 4, username: 'dani', xp: 640, medal: { track: 'mecanografia', grade: 'bronce' } },
      { rank: 5, username: 'eli', xp: 310, medal: null },
    ],
    me: { rank: 2, xp: 1300, medal: { track: 'bash', grade: 'epica' } },
  },
  all: {
    period: 'all',
    entries: [
      { rank: 1, username: 'bruno', xp: 18420, medal: { track: 'rust', grade: 'oro' } },
      { rank: 2, username: 'carla_programa_de_noche', xp: 15100, medal: { track: 'ia', grade: 'epica' } },
    ],
    me: { rank: 34, xp: 3380, medal: { track: 'bash', grade: 'epica' } },
  },
};

/** Los tipos de puzzle que trajo dev, con el primero de cada uno. */
const PUZZLES_NUEVOS = [
  { tipo: 'Invernadero', kind: 'invernadero', puzzle: INVERNADERO[0] },
  { tipo: 'Fábrica', kind: 'fabrica', puzzle: FABRICA[0] },
  { tipo: 'Banco de pruebas', kind: 'banco', puzzle: KATAS[0] },
  { tipo: 'Transmisiones', kind: 'transmisiones', puzzle: DAY_LIST[0] },
] as const;

/** Un puzzle abierto por su enlace, con su tipo y su título a la vista. */
async function abrirPuzzle(page: Page, { tipo, kind, puzzle }: (typeof PUZZLES_NUEVOS)[number]): Promise<Puzzles> {
  await new App(page).abrir(`#puzzle-${kind}--${puzzle.id}`);
  await expect(page.getByRole('heading', { level: 1, name: tipo })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: puzzle.title })).toBeVisible();
  return new Puzzles(page);
}

const [INV, FAB, BANCO, TRANSMISION] = PUZZLES_NUEVOS;

/** Las pantallas, cada una abierta hasta que se ve lo suyo. */
const RUTAS: { nombre: string; abrir: (page: Page) => Promise<void> }[] = [
  {
    nombre: 'inicio',
    abrir: async (page) => {
      await new Inicio(page).abrir();
      await expect(page.getByRole('heading', { level: 1, name: '¡Sigamos!' })).toBeVisible();
      // Las pistas, por área: herramientas, lenguajes y ciencias de la computación. Exacto: el camino recomendado, más
      // arriba, tiene una etapa «Etapa 1: Herramientas».
      for (const area of ['Herramientas', 'Lenguajes', 'Ciencias de la computación']) {
        await expect(page.getByRole('heading', { level: 3, name: area, exact: true })).toBeVisible();
      }
      await expect(page.getByRole('region', { name: 'Camino recomendado' })).toBeVisible();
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
  {
    nombre: 'trampa',
    abrir: async (page) => {
      // Desde el repaso, la trampa de Bucles de Rust respondida mal: la escena con Peuco atrapado y la consola con ✗.
      await new App(page).abrir('#repaso');
      const jugador = new Nivel(page);
      await expect(page.getByText('Salva a Peuco', { exact: true })).toBeVisible();
      await jugador.responder(TRAMPA.ejercicio, false);
      const consola = page.locator('.trap-console');
      await expect(consola).toContainText('Falló:');
      const equivocada = (TRAMPA.ejercicio.answer + 1) % TRAMPA.ejercicio.options.length;
      await expect(consola).toContainText(TRAMPA.ejercicio.outputs[equivocada]);
      await expect(page.locator('.trap-svg .mascot-peuco')).toBeVisible();
      await expect(page.getByRole('main').getByRole('group').getByRole('button', { name: visible(TRAMPA.ejercicio.options[equivocada]) })).toBeDisabled();
    },
  },
  { nombre: 'práctica', abrir: (page) => new Practica(page).abrir() },
  {
    nombre: 'puzzles',
    abrir: async (page) => {
      const seccion = new Puzzles(page);
      await seccion.abrir();
      for (const { tipo } of PUZZLES_NUEVOS) await expect(seccion.seccion(tipo)).toBeVisible();
      // Las Transmisiones que todavía no llegan: su casilla dice cuándo.
      await expect(seccion.seccion('Transmisiones').getByText('Llega el 2 de diciembre')).toBeVisible();
    },
  },
  {
    nombre: 'Invernadero resuelto',
    abrir: async (page) => {
      const seccion = await abrirPuzzle(page, INV);
      await seccion.invernadero(INV.puzzle);
      await expect(seccion.aviso).toBeVisible();
    },
  },
  {
    nombre: 'Fábrica resuelta',
    abrir: async (page) => {
      const seccion = await abrirPuzzle(page, FAB);
      await seccion.fabrica(FAB.puzzle);
      await expect(seccion.aviso).toBeVisible();
    },
  },
  {
    nombre: 'Banco de pruebas aceptado',
    abrir: async (page) => {
      const seccion = await abrirPuzzle(page, BANCO);
      await seccion.banco(BANCO.puzzle.solutions[0].javascript);
      await expect(page.getByRole('region', { name: 'Aceptada' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Otras formas de resolverla' })).toBeVisible();
    },
  },
  {
    nombre: 'Transmisión con la entrada desplegada',
    abrir: async (page) => {
      const seccion = await abrirPuzzle(page, TRANSMISION);
      await seccion.entrada();
    },
  },
  {
    nombre: 'perfil',
    abrir: async (page) => {
      const perfil = new Perfil(page);
      await perfil.abrir();
      await expect(page.getByRole('heading', { name: 'Logros' })).toBeVisible();
      // El estante de medallas, con una de cada grado (la épica, destacada) y las demás en silueta.
      await expect(perfil.estante.getByText('Medalla épica de Bash', { exact: true })).toBeVisible();
      await expect(perfil.estante.getByRole('button', { name: 'Destacar la medalla épica de Bash' })).toHaveAttribute('aria-pressed', 'true');
      // El chip de la barra dice el mismo saldo que la tienda.
      const monedas = /^(\d+) monedas?$/.exec((await new App(page).monedas.textContent())?.trim() ?? '')?.[1];
      await expect(perfil.vitrina.getByText(`Tienes ${monedas} monedas.`)).toBeVisible();
    },
  },
  {
    nombre: 'ranking sin servidor',
    abrir: async (page) => {
      await new Ranking(page).abrir();
      await expect(page.getByText('El ranking necesita conexión con el servidor.')).toBeVisible();
    },
  },
  {
    nombre: 'ranking con medallas',
    abrir: async (page) => {
      // La app pregunta por el servidor al abrir: se recarga con el simulado puesto.
      await simularServidor(page, { usuario: 'ana', ranking: RANKING });
      const ranking = new Ranking(page);
      await ranking.abrir();
      await page.reload();
      await expect(ranking.fila('bruno').getByRole('img', { name: 'Medalla de oro de Rust' })).toBeVisible();
      await expect(ranking.fila('ana').getByRole('img', { name: 'Medalla épica de Bash' })).toBeVisible();
      await expect(ranking.fila('ana')).toContainText('anatú');
      await expect(ranking.fila('carla').getByRole('img', { name: 'Medalla de plata de Python' })).toBeVisible();
      await expect(ranking.fila('dani').getByRole('img', { name: 'Medalla de bronce de Mecanografía' })).toBeVisible();
      await expect(ranking.fila('eli').getByRole('img')).toHaveCount(0);
    },
  },
  {
    nombre: 'ranking: tu puesto, fuera de la tabla',
    abrir: async (page) => {
      await simularServidor(page, { usuario: 'ana', ranking: RANKING });
      const ranking = new Ranking(page);
      await ranking.abrir();
      await page.reload();
      await ranking.periodo('Total');
      await expect(ranking.fila('carla').getByRole('img', { name: 'Medalla épica de IA y agentes' })).toBeVisible();
      const mio = page.getByText(/^Tu puesto:/);
      await expect(mio).toHaveText('Tu puesto: 34 con 3380 XP');
      await expect(mio.getByRole('img', { name: 'Medalla épica de Bash' })).toBeVisible();
    },
  },
];

/**
 * Lo que se revisa en cada pantalla: axe sin faltas, el contraste de lo que axe no decidió medido aparte y nada que se
 * desborde a lo ancho. Devuelve cuánto dejó axe sin decidir, lo más bajo que se midió y lo que la medida dejó fuera a
 * propósito (las bandas de un borde que no tocan el texto), para el informe.
 */
async function revisar(page: Page, pantalla: string): Promise<{ sinDecidir: number; masBajo: MedidaDeContraste['masBajo']; aceptados: string[] }> {
  // Con las letras del tema ya puestas: con las de reserva, el ancho sería otro.
  await page.evaluate(() => document.fonts.ready);
  const { faltas, contrasteSinDecidir } = await revisarConAxe(page);
  expect(faltas, pantalla).toEqual([]);
  // Que axe no encuentre faltas no dice nada del texto que dejó sin decidir: ese se mide aparte.
  const medida = await medirContraste(page, contrasteSinDecidir);
  expect(medida.bajos, `${pantalla}: contraste de lo que axe no decidió`).toEqual([]);
  expect(medida.sinMedir, `${pantalla}: lo que no se pudo medir`).toEqual([]);
  await sinScrollHorizontal(page, pantalla);
  return { sinDecidir: contrasteSinDecidir.length, masBajo: medida.masBajo, aceptados: medida.aceptados };
}

for (const { id: theme } of THEMES) {
  for (const modo of ['light', 'dark'] satisfies Modo[]) {
    test(`${theme} en ${modo}: axe sin faltas y sin scroll horizontal en ${ANCHO} px`, async ({ page }) => {
      await sembrarTema(page, theme, modo);
      const sinDecidir: string[] = [];
      const aceptados: string[] = [];
      let masBajo: MedidaDeContraste['masBajo'] = null;
      for (const ruta of RUTAS) {
        await ruta.abrir(page);
        await esperarTema(page, theme, modo);
        const medida = await revisar(page, `${theme}/${modo} ${ruta.nombre}`);
        sinDecidir.push(`${ruta.nombre} ${medida.sinDecidir}`);
        aceptados.push(...medida.aceptados.map((a) => `${ruta.nombre}: ${a}`));
        if (medida.masBajo && medida.masBajo.ratio < (masBajo?.ratio ?? Infinity)) masBajo = medida.masBajo;
      }
      // Para el informe de Playwright: cuánto dejó axe sin decidir en cada pantalla, lo más bajo que se midió aparte y
      // lo que la medida dejó fuera a propósito.
      test.info().annotations.push({ type: 'contraste sin decidir por axe', description: sinDecidir.join(', ') });
      test.info().annotations.push({ type: 'el más bajo medido aparte', description: masBajo?.linea ?? 'nada' });
      test.info().annotations.push({ type: 'fuera de la medida, a propósito', description: aceptados.join('; ') || 'nada' });
    });
  }
}

// La tienda sin saldo: el botón dice cuánto falta, deshabilitado. El jugador de las pantallas tiene saldo para Holograma;
// este, no. Holograma no entra: es lo único que vende la tienda, y quien lo tiene puesto ya lo compró («Ya es tuyo»).
for (const { id: theme } of THEMES.filter((t) => t.unlock.by !== 'shop')) {
  for (const modo of ['light', 'dark'] satisfies Modo[]) {
    test(`${theme} en ${modo}: la tienda sin saldo, sin faltas ni scroll horizontal en ${ANCHO} px`, async ({ page }) => {
      await sembrarTema(page, theme, modo, { jugador: 'sinSaldo' });
      const monedas = saldo(theme, { jugador: 'sinSaldo' });
      const { name, price } = SHOP_ITEMS.holograma;
      expect(monedas, 'el jugador sin saldo no alcanza a comprar').toBeLessThan(price);
      await new App(page).abrir('#perfil-estilo');
      await esperarTema(page, theme, modo);
      // El chip de arriba dice el saldo; la tienda, lo mismo y cuánto falta.
      await expect(new App(page).monedas).toHaveAccessibleName(`${monedas} monedas`);
      const vitrina = new Perfil(page).vitrina;
      await expect(vitrina.getByText(`Tienes ${monedas} monedas.`)).toBeVisible();
      await expect(vitrina.getByRole('button', { name: `Te faltan ${price - monedas} monedas para ${name}` })).toBeDisabled();
      await revisar(page, `${theme}/${modo} tienda sin saldo`);
    });
  }
}

test('el tema elegido sigue al recargar', async ({ page }) => {
  // Papel, abierto para todos pero todavía sin poner: se elige en la vitrina del perfil, y el modo en «Ajustes».
  await sembrarTema(page, 'papel', 'light', { puesto: false });
  const perfil = new Perfil(page);
  await perfil.abrir();
  await esperarTema(page, 'cristal', 'light');
  await expect(perfil.tarjeta('Cristal')).toHaveAttribute('aria-pressed', 'true');
  await perfil.tarjeta('Papel').click();
  await esperarTema(page, 'papel', 'light');
  await expect(perfil.tarjeta('Papel')).toHaveAttribute('aria-pressed', 'true');
  await perfil.modo.selectOption('Oscuro');
  await esperarTema(page, 'papel', 'dark');

  // Al recargar no se siembra nada: la app tiene que encontrar el tema y el modo en lo que quedó guardado.
  await page.reload();
  await esperarTema(page, 'papel', 'dark');
  await expect(perfil.tarjeta('Papel')).toHaveAttribute('aria-pressed', 'true');
  await expect(perfil.modo).toHaveValue('dark');
  expect((await new App(page).progreso())?.look?.theme).toBe('papel');
});

// En un computador: con el teléfono simulado (isMobile) no se reproduce.
test.describe('en un computador', () => {
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 900 } });

  test('los <select> del perfil se ven con la letra del tema aunque llegue tarde', async ({ page }) => {
    // Las letras tardan en bajar, así el perfil se dibuja primero con las de reserva. Chromium no volvía a dibujar el
    // texto de un <select> cuando llegaban (ver redrawSelectsOnFontLoad en src/themes/index.ts).
    await page.route(/\.woff2$/, async (pedido) => {
      await new Promise((listo) => setTimeout(listo, 700));
      await pedido.continue();
    });
    await sembrarTema(page, 'holograma', 'dark');
    await new Perfil(page).abrir();
    await esperarTema(page, 'holograma', 'dark');
    await expect
      .poll(() => page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Atkinson') && f.status === 'loaded')))
      .toBe(true);
    await page.evaluate(() => document.fonts.ready);
    // La meta diaria, la meta de racha y el modo: los tres tienen que volver a dibujarse.
    const selects = await page.locator('select').all();
    expect(selects).toHaveLength(3);
    for (const select of selects) {
      const visto = await select.screenshot();
      // Un cálculo de diseño a la fuerza: así se ve el <select> dibujado con las letras que ya están.
      await select.evaluate((el: HTMLSelectElement) => {
        el.style.display = 'none';
        void el.offsetHeight;
        el.style.display = '';
      });
      expect(visto.equals(await select.screenshot()), `el <select> con «${await select.inputValue()}» se ve como recién dibujado`).toBe(true);
    }
  });
});

test('con Cristal, el de entrada, no se baja nada de los otros temas: ni sus capas ni sus letras', async ({ page }) => {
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
  await sembrarTema(page, 'cristal', 'light');
  for (const ruta of RUTAS) {
    await ruta.abrir(page);
    await esperarTema(page, 'cristal', 'light');
    await page.evaluate(() => document.fonts.ready);
  }
  expect(pedidos, 'lo que se bajó de las capas de otros temas').toEqual([]);
  expect(await capasEnLaPagina(page), 'los temas con reglas en la página').toEqual(['cristal']);
});

test('si la capa del tema no baja, queda el tema por defecto', async ({ page, vigilancia }) => {
  // La hoja de Papel no llega (una red que corta un pedido); su módulo, sí.
  vigilancia.permitir(/^consola \(error\): Failed to load resource: .*\/assets\/papel-[^/]*\.css\]$/);
  await page.route(/\/assets\/papel-[^/]*\.css$/, (ruta) => ruta.abort());
  await sembrarTema(page, 'papel', 'dark');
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
  expect(await puestos()).toEqual(['cristal', 'cristal']);
  await esperarTema(page, 'cristal', 'dark');

  // La app sigue andando, y la vitrina no da por puesto lo que no se ve: deja marcado Cristal y lo dice.
  await new App(page).ir('Perfil');
  const perfil = new Perfil(page);
  const aviso = page.getByRole('status').filter({ hasText: 'No se pudo bajar Papel: se ve Cristal hasta que recargues la página.' });
  await expect(aviso).toBeVisible();
  await expect(perfil.tarjeta('Cristal')).toHaveAttribute('aria-pressed', 'true');
  await expect(perfil.tarjeta('Papel')).toHaveAttribute('aria-pressed', 'false');
  // Volver a elegirlo no lo pone: la capa no se pide de nuevo hasta recargar. Ni directo, ni pasando por Cristal.
  await perfil.tarjeta('Papel').click();
  await perfil.tarjeta('Cristal').click();
  await expect(aviso).toBeHidden();
  await perfil.tarjeta('Papel').click();
  await expect(aviso).toBeVisible();
  await expect(perfil.tarjeta('Cristal')).toHaveAttribute('aria-pressed', 'true');
  await esperarTema(page, 'cristal', 'dark');
  expect(new Set(await puestos()), 'lo que se puso en <html> mientras tanto').toEqual(new Set(['cristal']));
});
