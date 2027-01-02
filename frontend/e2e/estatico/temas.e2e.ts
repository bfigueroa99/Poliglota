// Las dos paletas de Atlas, el único tema (en claro y en oscuro), en el build de producción, en un teléfono de 360 px:
// el modo puesto como lo dejó el jugador y, en cada pantalla, axe sin faltas (con el contraste), el contraste del texto
// que axe deja sin decidir medido aparte (paginas/contraste.ts) y nada que se desborde a lo ancho. Las pantallas son
// las de siempre más las que trajo dev: el inicio con las pistas por área, una trampa de las lecciones (desde el
// repaso), y el Invernadero, la Fábrica, el Banco de pruebas y las Transmisiones, cada uno en su índice y jugado (los
// programas corren en el worker de verdad, sin servidor), Maquetar a medias, con su bodega y su tabla, y Selectores con un selector que toma de más.

import type { Page } from '@playwright/test';
import type { Leaderboard } from '../../src/api';
import { SHOP_ITEMS } from '../../src/core/coins';
import { KATAS } from '../../src/puzzles/banco/katas';
import { FABRICA } from '../../src/puzzles/fabrica/puzzles';
import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { MAQUETAR } from '../../src/puzzles/maquetar/puzzles';
import { SELECTORES } from '../../src/puzzles/selectores/puzzles';
import { DAY_LIST } from '../../src/puzzles/transmisiones/list';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { andarCamino, App } from '../paginas/App';
import { medirContraste, type MedidaDeContraste } from '../paginas/contraste';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Inicio } from '../paginas/Inicio';
import { Mapa } from '../paginas/Mapa';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { Practica } from '../paginas/Practica';
import { Puzzles } from '../paginas/Puzzles';
import { Ranking, simularServidor } from '../paginas/Ranking';
import { capasEnLaPagina, esperarModo, otroModo, saldo, sembrar, TRAMPA, type Modo } from '../paginas/temas';
import { visible } from '../paginas/texto';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/**
 * Una partida: el segundo nivel de Vim, con el editor Vim en pantalla. La siembra deja jugados los dos primeros, así
 * que abre en la portada de la ronda 3 («Dominar»), no en la lección.
 */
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
  await andarCamino(page);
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
      // `hjkl` ya está jugado en la siembra (`paginas/temas.ts`): abre en la portada de la ronda 3.
      await jugador.empezar(PARTIDA.title, 'Empezar la ronda');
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
      // En «Terminal» no hay dibujos: lo que pasó lo dice la consola.
      const terminal = (await page.locator('html').getAttribute('data-design')) === 'terminal';
      await expect(page.locator('.trap-svg .mascot-peuco')).toBeVisible({ visible: !terminal });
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
    nombre: 'Maquetar con cajas fuera de su marca',
    abrir: async (page) => {
      // La bodega es un dibujo; la tabla dice lo mismo en texto, también en «Terminal».
      const filas = MAQUETAR.find((p) => p.id === 'dos-filas')!;
      await andarCamino(page);
      await new App(page).abrir(`#puzzle-maquetar--${filas.id}`);
      await expect(page.getByRole('heading', { level: 2, name: filas.title })).toBeVisible();
      await page.getByRole('textbox', { name: 'Declaraciones de .bodega', exact: true }).fill('flex-wrap: wrap;\ngap: 40px;');
      await page.getByRole('button', { name: 'Probar' }).click();
      // Sin align-content, la segunda fila ya queda en sus marcas y la primera no.
      await expect(page.getByRole('alert')).toHaveText('3 de 6 cajas en su marca. A la caja A le falta: 40 px más abajo.');
      await expect(page.getByRole('table').getByRole('row').filter({ hasText: '✓ sí' })).toHaveCount(3);
    },
  },
  {
    nombre: 'Selectores con un selector que toma de más',
    abrir: async (page) => {
      // El dibujo marca lo tomado y lo que sobra; el HTML lo dice en palabras, con los colores de bien y de mal.
      const notas = SELECTORES.find((p) => p.id === 'las-notas')!;
      await andarCamino(page);
      await new App(page).abrir(`#puzzle-selectores--${notas.id}`);
      await expect(page.getByRole('heading', { level: 2, name: notas.title })).toBeVisible();
      await page.getByRole('textbox', { name: 'Tu selector' }).fill('.nota');
      await page.getByRole('button', { name: 'Probar' }).click();
      await expect(page.getByRole('alert')).toContainText('Sobra: <div class="nota">');
      await expect(page.getByRole('region', { name: 'El HTML' }).getByText('✓ marcado y tomado')).toHaveCount(1);
    },
  },
  {
    nombre: 'tarea por enlace',
    abrir: async (page) => {
      // La siembra (paginas/temas.ts) deja jugados `modos` y `hjkl`: dos jugados con sus estrellas, uno abierto, el jefe
      // bloqueado y uno que ya no está (#414).
      await new App(page).abrir('#tarea-vim/modos,vim/hjkl,vim/insertar-y-corregir,vim/jefe-primeros-pasos,vim/ya-no-esta--Primeros%20pasos%20para%20el%20lunes');
      await expect(page.getByRole('heading', { level: 1, name: 'Tarea compartida' })).toBeVisible();
      await expect(page.getByText('Primeros pasos para el lunes')).toBeVisible();
      await expect(page.getByText('Nivel que ya no está')).toBeVisible();
    },
  },
  {
    nombre: 'guía con «Armar una tarea» abierta',
    abrir: async (page) => {
      await new App(page).abrir('#guia-vim--0');
      await page.getByRole('group').filter({ hasText: 'Armar una tarea con estos niveles' }).locator('summary').click();
      await expect(page.getByRole('button', { name: 'Copiar el enlace' })).toBeVisible();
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
      // La Corona, comprada y puesta: la tienda la da por suya.
      await expect(perfil.vitrina.getByText('Ya es tuyo')).toBeVisible();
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

const MODOS = ['light', 'dark'] satisfies Modo[];

for (const modo of MODOS) {
  test(`Atlas en ${modo}: axe sin faltas y sin scroll horizontal en ${ANCHO} px`, async ({ page }) => {
    await sembrar(page, modo);
    const sinDecidir: string[] = [];
    const aceptados: string[] = [];
    let masBajo: MedidaDeContraste['masBajo'] = null;
    for (const ruta of RUTAS) {
      await ruta.abrir(page);
      await esperarModo(page, modo);
      const medida = await revisar(page, `${modo} ${ruta.nombre}`);
      sinDecidir.push(`${ruta.nombre} ${medida.sinDecidir}`);
      aceptados.push(...medida.aceptados.map((a) => `${ruta.nombre}: ${a}`));
      if (medida.masBajo && medida.masBajo.ratio < (masBajo?.ratio ?? Infinity)) masBajo = medida.masBajo;
    }
    // En la página no quedan reglas de los temas que se quitaron (Cristal, Papel, Holograma y Misión espacial).
    expect(await capasEnLaPagina(page), 'los temas con reglas en la página').toEqual(['atlas']);
    // Para el informe de Playwright: cuánto dejó axe sin decidir en cada pantalla, lo más bajo que se midió aparte y
    // lo que la medida dejó fuera a propósito.
    test.info().annotations.push({ type: 'contraste sin decidir por axe', description: sinDecidir.join(', ') });
    test.info().annotations.push({ type: 'el más bajo medido aparte', description: masBajo?.linea ?? 'nada' });
    test.info().annotations.push({ type: 'fuera de la medida, a propósito', description: aceptados.join('; ') || 'nada' });
  });

  // La tienda sin saldo: el botón dice cuánto falta, deshabilitado. El jugador de las pantallas ya compró la Corona
  // («Ya es tuyo»); este no la alcanza.
  test(`Atlas en ${modo}: la tienda sin saldo, sin faltas ni scroll horizontal en ${ANCHO} px`, async ({ page }) => {
    await sembrar(page, modo, { jugador: 'sinSaldo' });
    const monedas = saldo({ jugador: 'sinSaldo' });
    const { name, price } = SHOP_ITEMS.corona;
    expect(monedas, 'el jugador sin saldo no alcanza a comprar').toBeLessThan(price);
    await new App(page).abrir('#perfil-estilo');
    await esperarModo(page, modo);
    // El chip de arriba dice el saldo; la tienda, lo mismo y cuánto falta.
    await expect(new App(page).monedas).toHaveAccessibleName(`${monedas} monedas`);
    const vitrina = new Perfil(page).vitrina;
    await expect(vitrina.getByText(`Tienes ${monedas} monedas.`)).toBeVisible();
    await expect(vitrina.getByRole('button', { name: `Te faltan ${price - monedas} monedas para ${name}` })).toBeDisabled();
    await revisar(page, `${modo} tienda sin saldo`);
  });
}

// El diseño «Terminal», en un teléfono y en un computador: las mismas pantallas y las mismas reglas que Atlas.
for (const { ancho, isMobile } of [{ ancho: ANCHO, isMobile: true }, { ancho: 1280, isMobile: false }]) {
  test.describe(`Terminal en ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 800 }, isMobile, hasTouch: isMobile });

    test('axe sin faltas, sin scroll horizontal y sin nada que delate la app', async ({ page }) => {
      // El modo guardado es el claro: la terminal es oscura igual.
      await sembrar(page, 'light', { diseno: 'terminal' });
      for (const ruta of RUTAS) {
        await ruta.abrir(page);
        await expect(page.locator('html')).toHaveAttribute('data-design', 'terminal');
        await expect(page, ruta.nombre).toHaveTitle(/^bash: ~/);
        await expect(page.locator('.mascot:visible, .track-badge:visible'), ruta.nombre).toHaveCount(0);
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), ruta.nombre).toBe('rgb(12, 12, 12)');
        await revisar(page, `terminal ${ruta.nombre}`);
      }
    });
  });
}

test('el diseño se elige en «Ajustes», sigue al recargar y vuelve al de siempre', async ({ page }) => {
  await sembrar(page, 'light');
  const perfil = new Perfil(page);
  await perfil.abrir();
  const html = page.locator('html');
  const icono = page.locator('link[rel="icon"]');
  const peuco = await icono.getAttribute('href');
  await expect(perfil.diseno).toHaveValue('classic');

  await perfil.diseno.selectOption('Terminal');
  await expect(html).toHaveAttribute('data-design', 'terminal');
  await expect(page).toHaveTitle('bash: ~/perfil');
  await expect(perfil.modo).toBeDisabled();
  expect(await icono.getAttribute('href')).not.toBe(peuco);

  await page.reload();
  await expect(html).toHaveAttribute('data-design', 'terminal');
  await expect(page).toHaveTitle('bash: ~/perfil');

  await perfil.diseno.selectOption('Clásico');
  await expect(html).not.toHaveAttribute('data-design');
  await expect(page).toHaveTitle('Perfil · Políglota');
  await expect(perfil.modo).toHaveValue('light');
  expect(await icono.getAttribute('href')).toBe(peuco);
});

test('el modo elegido sigue al recargar', async ({ page }) => {
  // En claro, con el sistema en oscuro; el modo se elige en «Ajustes».
  await sembrar(page, 'light');
  const perfil = new Perfil(page);
  await perfil.abrir();
  await esperarModo(page, 'light');
  await expect(perfil.modo).toHaveValue('light');
  await perfil.modo.selectOption('Oscuro');
  await esperarModo(page, 'dark');

  // Al recargar no se siembra nada, y el sistema pide ahora el otro modo: la app tiene que encontrar el elegido en lo
  // que quedó guardado.
  await page.emulateMedia({ colorScheme: otroModo('dark') });
  await page.reload();
  await esperarModo(page, 'dark');
  await expect(perfil.modo).toHaveValue('dark');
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
    await sembrar(page, 'dark');
    await new Perfil(page).abrir();
    await esperarModo(page, 'dark');
    // Los <select> heredan la letra del texto de Atlas (--font, Inter).
    await expect
      .poll(() => page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded')))
      .toBe(true);
    await page.evaluate(() => document.fonts.ready);
    // La meta diaria, la meta de racha, el diseño, el modo, el tamaño del texto, reducir movimiento, alto contraste y el teclado: los ocho tienen
    // que volver a dibujarse.
    const selects = await page.locator('select').all();
    expect(selects).toHaveLength(8);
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
