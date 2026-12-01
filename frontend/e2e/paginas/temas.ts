// Un tema y un modo puestos como los tendría un jugador, sembrados antes de que cargue la app: el progreso con lo que
// abre el tema (la compra, pagada con monedas ganadas, o el logro) y el tema puesto, y el modo elegido en este
// navegador. Así el primer dibujo ya sale con ese tema (main.tsx), como cuando el jugador vuelve a abrir la app.

import { expect, type Page } from '@playwright/test';
import { buy, COINS_PER_QUEST, SHOP_ITEMS } from '../../src/core/coins';
import { currentLook, setLook, THEMES, type ThemeId } from '../../src/core/cosmetics';
import { emptyProgress, type Progress } from '../../src/core/game';
import { CLAVE_PROGRESO } from './App';

export type Modo = 'light' | 'dark';

/** La clave del modo en localStorage (src/themes/index.ts). */
const CLAVE_MODO = 'poliglota:modo:v1';

/** El reloj de la página se fija en este día: así lo sembrado es de hoy (la racha, las misiones, el calendario). */
const HOY = '2026-12-01';
const AYER = '2026-11-30';
const AHORA = new Date(`${HOY}T15:00:00.000Z`);
const FECHA = `${AYER}T15:00:00.000Z`;

/**
 * Un jugador que ya jugó un poco, para que las pantallas muestren sus estados y no solo los vacíos: niveles con
 * estrellas (y el siguiente abierto), una racha, un puzzle resuelto, logros, días jugados y dos de las tres misiones
 * de hoy cumplidas (la tercera, a medias).
 */
function jugador(): Progress {
  return {
    ...emptyProgress(),
    onboarded: true,
    xp: 420,
    levels: {
      'vim/modos': { stars: 3, completions: 2, firstAt: '2026-11-28T15:00:00.000Z', lastAt: FECHA },
      'vim/hjkl': { stars: 2, completions: 1, firstAt: '2026-11-29T15:00:00.000Z', lastAt: '2026-11-29T15:00:00.000Z' },
      'rust/hola-mundo': { stars: 1, completions: 1, firstAt: FECHA, lastAt: FECHA },
    },
    streak: { count: 3, best: 5, lastDay: AYER },
    daily: { day: HOY, xp: 20 },
    achievements: { 'primer-paso': '2026-11-28T15:00:00.000Z', impecable: '2026-11-28T15:00:00.000Z', 'racha-3': FECHA },
    stats: { perfectLevels: 1, underPar: 1, correct: 30, bosses: 0 },
    lastTrack: 'vim',
    history: { '2026-11-28': 100, '2026-11-29': 150, [AYER]: 150, [HOY]: 20 },
    puzzles: { 'laberinto/primeros-pasos': { stars: 3, at: '2026-11-29T15:00:00.000Z' } },
    quests: {
      day: HOY,
      list: [
        { metric: 'xp', target: 100 },
        { metric: 'levels', target: 1 },
        { metric: 'practice', target: 10 },
      ],
      counts: { xp: 100, levels: 1, practice: 4 },
      done: ['xp', 'levels'],
    },
    monthly: { '2026-12': { quests: 2 } },
  };
}

/**
 * El progreso de ese jugador con el tema puesto. Lo que lo abre sale del catálogo (THEMES): el logro, o la compra en la
 * tienda, pagada con las misiones del mes pasado. Compra y elección pasan por las mismas reglas que usa la app (`buy`
 * y `setLook`): si el jugador no pudiera pagarlo o no lo tuviera, aquí falla, antes de abrir la página.
 */
export function progresoConTema(theme: ThemeId): Progress {
  let p = jugador();
  const { unlock } = THEMES.find((t) => t.id === theme)!;
  if (unlock.by === 'achievement') p.achievements[unlock.id] = FECHA;
  if (unlock.by === 'shop') {
    const precio = SHOP_ITEMS[unlock.item].price;
    p.monthly = { ...p.monthly, '2026-11': { quests: Math.ceil(precio / COINS_PER_QUEST) } };
    const comprado = buy(p, unlock.item, [], new Date(FECHA));
    if (!comprado) throw new Error(`El jugador de las pruebas no alcanza a comprar ${unlock.item}`);
    p = comprado;
  }
  p = setLook(p, { theme }, []);
  expect(currentLook(p, []).theme, `el jugador sembrado tiene puesto ${theme}`).toBe(theme);
  return p;
}

/**
 * Siembra el tema y el modo antes de que cargue la app. Solo la primera vez: al recargar, la app tiene que encontrar lo
 * que quedó guardado. El sistema pide el otro modo, así lo que se ve es el que eligió el jugador.
 */
export async function sembrarTema(page: Page, theme: ThemeId, modo: Modo): Promise<void> {
  await page.clock.setFixedTime(AHORA);
  await page.emulateMedia({ colorScheme: modo === 'dark' ? 'light' : 'dark' });
  await page.addInitScript(
    ({ claveProgreso, claveModo, progreso, modo }) => {
      if (localStorage.getItem(claveProgreso) !== null) return;
      localStorage.setItem(claveProgreso, JSON.stringify(progreso));
      localStorage.setItem(claveModo, modo);
    },
    { claveProgreso: CLAVE_PROGRESO, claveModo: CLAVE_MODO, progreso: progresoConTema(theme), modo },
  );
}

/**
 * Que el tema y el modo quedaron puestos de verdad. Pedirlo no basta: applySkin deja el tema por defecto si la capa no
 * baja. Y `data-skin` tampoco basta: dice lo que la app puso, no que la hoja haya llegado (el cargador de Vite puede
 * dar por bajada una hoja que falló; ver skinLoads en src/themes/index.ts). Por eso mira también que las reglas de la
 * capa estén en la página.
 */
export async function esperarTema(page: Page, theme: ThemeId, modo: Modo): Promise<void> {
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-skin', theme);
  await expect(html).toHaveAttribute('data-theme', modo);
  const capa = await page.evaluate((skin) => {
    const reglas = (hoja: CSSStyleSheet) => {
      try {
        return [...hoja.cssRules];
      } catch {
        return []; // una hoja que no bajó: no se pueden leer sus reglas
      }
    };
    const deLaCapa = (r: CSSRule) => r instanceof CSSStyleRule && r.selectorText.includes(`[data-skin="${skin}"]`);
    return [...document.styleSheets].some((hoja) => reglas(hoja).some(deLaCapa));
  }, theme);
  expect(capa, `la capa de ${theme} está en la página`).toBe(true);
}
