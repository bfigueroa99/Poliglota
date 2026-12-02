// Un tema y un modo puestos como los tendría un jugador, sembrados antes de que cargue la app: el progreso con lo que
// abre el tema (la compra, pagada con monedas ganadas, o el logro) y el tema puesto, y el modo elegido en este
// navegador. Así el primer dibujo ya sale con ese tema (main.tsx), como cuando el jugador vuelve a abrir la app.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { buy, coinBalance } from '../../src/core/coins';
import { currentLook, DEFAULT_LOOK, owns, setLook, THEMES, type ThemeId } from '../../src/core/cosmetics';
import { ACHIEVEMENTS, emptyProgress, LEGENDARY_BONUS, xpFor, type LevelRecord, type Progress } from '../../src/core/game';
import { exerciseKey } from '../../src/core/review';
import type { TrapExercise } from '../../src/core/types';
import { nivel, ordenDePistas, pista } from '../fixtures/contenido';
import { CLAVE_PROGRESO } from './App';

export type Modo = 'light' | 'dark';

/** La clave del modo en localStorage (src/themes/index.ts). */
const CLAVE_MODO = 'poliglota:modo:v1';

/** El reloj de la página se fija en este día: así lo sembrado es de hoy (la racha, las misiones, el calendario). */
const HOY = '2026-12-01';
const AYER = '2026-11-30';
const AHORA = new Date(`${HOY}T15:00:00.000Z`);
const FECHA = `${AYER}T15:00:00.000Z`;

/** Las pistas del contenido: lo que sale del progreso (logros, medallas, monedas) se calcula con ellas, como en la app. */
const PISTAS = ordenDePistas().map(pista);

/**
 * Los niveles de una pista jugados: todos con `stars` estrellas (y los jefes en legendario, con `legendary`), o solo
 * los que nombra `solo`.
 */
function nivelesDe(pistaId: string, stars: number, { legendary = false, solo }: { legendary?: boolean; solo?: string[] } = {}): Progress['levels'] {
  const niveles = pista(pistaId).worlds.flatMap((w) => w.levels).filter((l) => !solo || solo.includes(l.id));
  return Object.fromEntries(
    niveles.map((l): [string, LevelRecord] => [`${pistaId}/${l.id}`, { stars, completions: 1, firstAt: FECHA, lastAt: FECHA, ...(legendary && l.boss ? { legendary: true } : {}) }]),
  );
}

/** Lo primero que jugó: dos niveles de Vim (el siguiente queda abierto) y el primero de Rust. */
const PRIMEROS: Progress['levels'] = {
  'vim/modos': { stars: 3, completions: 2, firstAt: '2026-11-28T15:00:00.000Z', lastAt: FECHA },
  'vim/hjkl': { stars: 2, completions: 1, firstAt: '2026-11-29T15:00:00.000Z', lastAt: '2026-11-29T15:00:00.000Z' },
  'rust/hola-mundo': { stars: 1, completions: 1, firstAt: FECHA, lastAt: FECHA },
};

/**
 * Los jugadores sembrados, por lo que jugaron:
 * - `conMedallas`, el de las pantallas: una medalla de cada grado en el estante (bronce de Python, plata de TypeScript,
 *   oro de C y épica de Bash, que destaca) y las demás pistas en silueta. Le alcanza para Holograma.
 * - `sinSaldo`: Bash entero con 3 estrellas (su oro), sin legendarios. Sus logros abren Misión espacial, y no
 *   le alcanza para Holograma: la tienda dice cuánto le falta.
 */
export type Jugador = 'conMedallas' | 'sinSaldo';

const NIVELES: Record<Jugador, () => Progress['levels']> = {
  conMedallas: () => ({
    ...PRIMEROS,
    ...nivelesDe('python', 2, { solo: ['jefe-fundamentos'] }),
    ...nivelesDe('typescript', 2),
    ...nivelesDe('c', 3),
    ...nivelesDe('bash', 3, { legendary: true }),
  }),
  sinSaldo: () => ({ ...PRIMEROS, ...nivelesDe('bash', 3) }),
};

/**
 * La trampa de Bucles de Rust, que le toca repasar hoy: así el repaso del día la abre directo, sin jugar el nivel hasta
 * su último ejercicio.
 */
export const TRAMPA = (() => {
  const bucles = nivel('rust', 'bucles').nivel;
  const ejercicio = bucles.exercises.find((e): e is TrapExercise => e.kind === 'trap');
  if (!ejercicio) throw new Error('Bucles de Rust ya no tiene trampa');
  return { ejercicio, clave: exerciseKey('rust', bucles.id, ejercicio) };
})();

/** Los días de antes de esta semana: lo jugado antes cabe ahí, así el calendario suma la XP total. */
const ANTES = '2026-11-20';
/** La XP de los días de esta semana (el calendario y la meta de hoy). */
const ESTA_SEMANA = { '2026-11-28': 100, '2026-11-29': 150, [AYER]: 150, [HOY]: 20 };

/**
 * Un jugador con esos niveles jugados y lo demás de acuerdo con ellos: la XP que dieron, las estadísticas (cada
 * estrella que falta es un error; el resto salió a la primera) y los logros, que se calculan con las reglas de la app
 * (ACHIEVEMENTS): los que le corresponden, ni uno más ni uno menos. Lo que no sale de los niveles es igual para todos:
 * una racha, un puzzle resuelto, días jugados, dos de las tres misiones de hoy cumplidas (la tercera, a medias) y la
 * trampa de Bucles de Rust por repasar hoy.
 */
function jugador(levels: Progress['levels']): Progress {
  const stats = { perfectLevels: 0, underPar: 1, correct: 0, bosses: 0 };
  let xp = 0;
  for (const t of PISTAS) {
    for (const l of t.worlds.flatMap((w) => w.levels)) {
      const rec = levels[`${t.id}/${l.id}`];
      if (!rec) continue;
      const exercises = l.exercises.length;
      const mistakes = 3 - rec.stars;
      const outcome = { trackId: t.id, levelId: l.id, boss: !!l.boss, exercises, mistakes, overPar: 0, underPar: 0, maxCombo: exercises - mistakes };
      xp += xpFor(outcome, rec.stars, undefined) + (rec.legendary ? LEGENDARY_BONUS : 0);
      stats.correct += exercises - mistakes;
      if (rec.stars === 3) stats.perfectLevels++;
      if (l.boss) stats.bosses++;
    }
  }
  const semana = Object.values(ESTA_SEMANA).reduce((a, b) => a + b, 0);
  if (xp < semana) throw new Error(`El jugador sembrado tiene ${xp} XP: menos que los ${semana} de esta semana`);
  const p: Progress = {
    ...emptyProgress(),
    onboarded: true,
    xp,
    levels,
    streak: { count: 3, best: 5, lastDay: AYER },
    daily: { day: HOY, xp: 20 },
    stats,
    lastTrack: 'vim',
    history: { [ANTES]: xp - semana, ...ESTA_SEMANA },
    puzzles: { 'laberinto/primeros-pasos': { stars: 3, at: '2026-11-29T15:00:00.000Z' } },
    review: { [TRAMPA.clave]: { box: 1, due: HOY, misses: 1 } },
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
  p.achievements = Object.fromEntries(ACHIEVEMENTS.filter((a) => a.check(p, PISTAS)).map((a) => [a.id, FECHA]));
  return p;
}

interface Opciones {
  /** Con `false`, el tema queda abierto pero sin poner. */
  puesto?: boolean;
  jugador?: Jugador;
}

/**
 * El progreso de ese jugador con el tema abierto y, salvo `puesto: false`, puesto. Lo que lo abre sale del catálogo
 * (THEMES): un logro, que tiene que salir de lo jugado (aquí no se regala), o la compra en la tienda, pagada con sus
 * monedas. Compra y elección pasan por las mismas reglas que usa la app (`buy` y `setLook`): si el jugador no pudiera
 * pagarlo o no lo tuviera, aquí falla, antes de abrir la página. El de las medallas destaca la épica de Bash.
 */
export function progresoConTema(theme: ThemeId, { puesto = true, jugador: quien = 'conMedallas' }: Opciones = {}): Progress {
  let p = jugador(NIVELES[quien]());
  const { unlock } = THEMES.find((t) => t.id === theme)!;
  if (unlock.by === 'shop') {
    const comprado = buy(p, unlock.item, PISTAS, new Date(FECHA));
    if (!comprado) throw new Error(`El jugador «${quien}» no alcanza a comprar ${unlock.item}`);
    p = comprado;
  }
  expect(owns(p, unlock), `el jugador «${quien}» tiene ${theme}`).toBe(true);
  if (!puesto) {
    expect(setLook(p, { theme }, PISTAS, AHORA).look?.theme, `el jugador sembrado puede ponerse ${theme}`).toBe(theme);
    return p;
  }
  p = setLook(p, { theme, ...(quien === 'conMedallas' ? { medal: 'bash' } : {}) }, PISTAS, AHORA);
  expect(currentLook(p, PISTAS), `el jugador sembrado tiene puesto ${theme}`).toMatchObject({ theme, medal: quien === 'conMedallas' ? 'bash' : null });
  return p;
}

/** Las monedas que le quedan a ese jugador con ese tema: lo que muestran el chip de la barra y la tienda. */
export function saldo(theme: ThemeId, opciones: Opciones = {}): number {
  return coinBalance(progresoConTema(theme, opciones), PISTAS);
}

/**
 * Siembra el tema (abierto y, salvo `puesto: false`, puesto) y el modo antes de que cargue la app. Solo la primera vez:
 * al recargar, la app tiene que encontrar lo que quedó guardado. El sistema pide el otro modo, así lo que se ve es el que
 * eligió el jugador.
 */
export async function sembrarTema(page: Page, theme: ThemeId, modo: Modo, opciones: Opciones = {}): Promise<void> {
  await page.clock.setFixedTime(AHORA);
  await page.emulateMedia({ colorScheme: modo === 'dark' ? 'light' : 'dark' });
  await page.addInitScript(
    ({ claveProgreso, claveModo, progreso, modo }) => {
      if (localStorage.getItem(claveProgreso) !== null) return;
      localStorage.setItem(claveProgreso, JSON.stringify(progreso));
      localStorage.setItem(claveModo, modo);
    },
    { claveProgreso: CLAVE_PROGRESO, claveModo: CLAVE_MODO, progreso: progresoConTema(theme, opciones), modo },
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
 * Lo que se baja con la capa de cada tema que no es el de entrada (DEFAULT_LOOK, cuya capa viene en el paquete
 * principal), según el build: su hoja (`<id>-*.css`, o `undefined` si no tiene una propia) y las letras que solo nombran
 * las capas (las que no nombra ninguna otra hoja).
 */
export function archivosDeLasCapas(): { theme: ThemeId; hoja: string | undefined; letras: string[] }[] {
  const hojas = readdirSync(ASSETS).filter((f) => f.endsWith('.css'));
  const letrasDe = (hoja: string) => [...readFileSync(ASSETS + hoja, 'utf8').matchAll(/url\(\.\/([^)]+)\)/g)].map((m) => m[1]);
  const capas = THEMES.filter((t) => t.id !== DEFAULT_LOOK.theme).map(({ id }) => ({ theme: id, hoja: hojas.find((h) => h.startsWith(`${id}-`)) }));
  const deLasCapas = new Set(capas.map((c) => c.hoja));
  const compartidas = new Set(hojas.filter((h) => !deLasCapas.has(h)).flatMap(letrasDe));
  return capas.map((c) => ({ ...c, letras: c.hoja ? letrasDe(c.hoja).filter((l) => !compartidas.has(l)) : [] }));
}
