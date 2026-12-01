// Un tema y un modo puestos como los tendría un jugador, sembrados antes de que cargue la app: el progreso con lo que
// abre el tema (la compra, pagada con monedas ganadas, o el logro) y el tema puesto, y el modo elegido en este
// navegador. Así el primer dibujo ya sale con ese tema (main.tsx), como cuando el jugador vuelve a abrir la app.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { buy, COINS_PER_QUEST, SHOP_ITEMS } from '../../src/core/coins';
import { currentLook, setLook, THEMES, type ThemeId } from '../../src/core/cosmetics';
import { emptyProgress, type LevelRecord, type Progress } from '../../src/core/game';
import { pista } from '../fixtures/contenido';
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
 * Los niveles de una pista jugados, para las medallas del estante: todos con `stars` estrellas (y los jefes en
 * legendario, con `legendary`), o solo los que nombra `solo`.
 */
function nivelesDe(pistaId: string, stars: number, { legendary = false, solo }: { legendary?: boolean; solo?: string[] } = {}): Progress['levels'] {
  const niveles = pista(pistaId).worlds.flatMap((w) => w.levels).filter((l) => !solo || solo.includes(l.id));
  return Object.fromEntries(
    niveles.map((l): [string, LevelRecord] => [`${pistaId}/${l.id}`, { stars, completions: 1, firstAt: FECHA, lastAt: FECHA, ...(legendary && l.boss ? { legendary: true } : {}) }]),
  );
}

/**
 * Un jugador que ya jugó un poco, para que las pantallas muestren sus estados y no solo los vacíos: niveles con
 * estrellas (y el siguiente abierto), una racha, un puzzle resuelto, logros, días jugados, dos de las tres misiones
 * de hoy cumplidas (la tercera, a medias) y una medalla de cada grado en el estante del perfil (la épica, destacada),
 * con las demás pistas en silueta.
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
      ...nivelesDe('python', 2, { solo: ['jefe-fundamentos'] }),
      ...nivelesDe('typescript', 2),
      ...nivelesDe('c', 3),
      ...nivelesDe('bash', 3, { legendary: true }),
    },
    streak: { count: 3, best: 5, lastDay: AYER },
    daily: { day: HOY, xp: 20 },
    // Con la épica de Bash (y sus jefes en legendario) vienen sus logros: «Épica» y «Leyenda».
    achievements: { 'primer-paso': '2026-11-28T15:00:00.000Z', impecable: '2026-11-28T15:00:00.000Z', 'racha-3': FECHA, leyenda: FECHA, epica: FECHA },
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
 * El progreso de ese jugador con el tema abierto y, salvo `puesto: false`, puesto. Lo que lo abre sale del catálogo
 * (THEMES): el logro, o la compra en la tienda, pagada con las misiones del mes pasado. Compra y elección pasan por las
 * mismas reglas que usa la app (`buy` y `setLook`): si el jugador no pudiera pagarlo o no lo tuviera, aquí falla, antes
 * de abrir la página.
 */
export function progresoConTema(theme: ThemeId, { puesto = true } = {}): Progress {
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
  if (!puesto) {
    expect(setLook(p, { theme }, []).look?.theme, `el jugador sembrado puede ponerse ${theme}`).toBe(theme);
    return p;
  }
  p = setLook(p, { theme }, []);
  expect(currentLook(p, []).theme, `el jugador sembrado tiene puesto ${theme}`).toBe(theme);
  // La medalla destacada: setLook la valida con las pistas, que aquí no están; la app la valida al abrir (currentLook).
  return { ...p, look: { ...p.look!, medal: 'bash' } };
}

/**
 * Siembra el tema (abierto y, salvo `puesto: false`, puesto) y el modo antes de que cargue la app. Solo la primera vez:
 * al recargar, la app tiene que encontrar lo que quedó guardado. El sistema pide el otro modo, así lo que se ve es el que
 * eligió el jugador.
 */
export async function sembrarTema(page: Page, theme: ThemeId, modo: Modo, { puesto = true } = {}): Promise<void> {
  await page.clock.setFixedTime(AHORA);
  await page.emulateMedia({ colorScheme: modo === 'dark' ? 'light' : 'dark' });
  await page.addInitScript(
    ({ claveProgreso, claveModo, progreso, modo }) => {
      if (localStorage.getItem(claveProgreso) !== null) return;
      localStorage.setItem(claveProgreso, JSON.stringify(progreso));
      localStorage.setItem(claveModo, modo);
    },
    { claveProgreso: CLAVE_PROGRESO, claveModo: CLAVE_MODO, progreso: progresoConTema(theme, { puesto }), modo },
  );
}

/**
 * Los temas que tienen reglas en las hojas de la página (cada capa escribe las suyas bajo `[data-skin="<id>"]`). Una
 * hoja que no bajó no deja leer sus reglas: no cuenta.
 */
export async function capasEnLaPagina(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const temas = new Set<string>();
    const recorrer = (reglas: CSSRuleList) => {
      for (const regla of reglas) {
        if (regla instanceof CSSStyleRule) for (const m of regla.selectorText.matchAll(/\[data-skin="([\w-]+)"\]/g)) temas.add(m[1]);
        if (regla instanceof CSSGroupingRule) recorrer(regla.cssRules);
      }
    };
    for (const hoja of document.styleSheets) {
      try {
        recorrer(hoja.cssRules);
      } catch {
        // una hoja que no bajó
      }
    }
    return [...temas].sort();
  });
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
  expect(await capasEnLaPagina(page), `la capa de ${theme} está en la página`).toContain(theme);
}

/** Los archivos del build de las e2e (`vite build` a e2e/dist, ver playwright.config.ts). */
const ASSETS = fileURLToPath(new URL('../dist/assets/', import.meta.url));

/**
 * Lo que se baja con la capa de cada tema que se abre comprándolo o ganándolo, según el build: su hoja (`<id>-*.css`,
 * o `undefined` si no tiene una propia) y las letras que solo nombran las capas (las que no nombra ninguna otra hoja).
 */
export function archivosDeLasCapas(): { theme: ThemeId; hoja: string | undefined; letras: string[] }[] {
  const hojas = readdirSync(ASSETS).filter((f) => f.endsWith('.css'));
  const letrasDe = (hoja: string) => [...readFileSync(ASSETS + hoja, 'utf8').matchAll(/url\(\.\/([^)]+)\)/g)].map((m) => m[1]);
  const capas = THEMES.filter((t) => t.unlock.by !== 'default').map(({ id }) => ({ theme: id, hoja: hojas.find((h) => h.startsWith(`${id}-`)) }));
  const deLasCapas = new Set(capas.map((c) => c.hoja));
  const compartidas = new Set(hojas.filter((h) => !deLasCapas.has(h)).flatMap(letrasDe));
  return capas.map((c) => ({ ...c, letras: c.hoja ? letrasDe(c.hoja).filter((l) => !compartidas.has(l)) : [] }));
}
