// Atlas, el único tema, en el modo que eligió un jugador, sembrado antes de que cargue la app: el progreso del jugador
// (con lo que compró en la tienda, pagado con monedas ganadas, y lo que lleva puesto) y el modo elegido en este
// navegador. Atlas viene en el paquete principal y index.html lo pone en <html>; el modo lo pone main.tsx antes del
// primer dibujo, como cuando el jugador vuelve a abrir la app.

import { expect, type Page } from '@playwright/test';
import { buy, coinBalance } from '../../src/core/coins';
import { currentLook, DEFAULT_LOOK, setLook } from '../../src/core/cosmetics';
import { ACHIEVEMENTS, emptyProgress, LEGENDARY_BONUS, xpFor, type LevelRecord, type Progress } from '../../src/core/game';
import { exerciseKey } from '../../src/core/review';
import type { TrapExercise } from '../../src/core/types';
import type { Design } from '../../src/themes';
import { nivel, ordenDePistas, pista } from '../fixtures/contenido';
import { CLAVE_PROGRESO } from './App';

export type Modo = 'light' | 'dark';

/** La clave del modo en localStorage (src/themes/index.ts). */
const CLAVE_MODO = 'poliglota:modo:v1';
/** La clave del diseño en localStorage (src/themes/index.ts). */
export const CLAVE_DISENO = 'poliglota:diseno:v1';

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
 *   oro de C y épica de Bash, que destaca) y las demás pistas en silueta. Compró la Corona y la lleva puesta: la mascota
 *   sale con ella y la tienda dice «Ya es tuyo». Jugó también «Selectores y cascada» y «Flexbox y Grid» de HTML y CSS,
 *   que abren Selectores y Maquetar.
 * - `sinSaldo`: Bash entero con 3 estrellas (su oro), sin legendarios ni compras. No le alcanza para la Corona: la
 *   tienda dice cuánto le falta.
 */
export type Jugador = 'conMedallas' | 'sinSaldo';

const NIVELES: Record<Jugador, () => Progress['levels']> = {
  conMedallas: () => ({
    ...PRIMEROS,
    ...nivelesDe('python', 2, { solo: ['jefe-fundamentos'] }),
    ...nivelesDe('html-css', 2, { solo: ['selectores', 'flexbox-y-grid'] }),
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
  jugador?: Jugador;
  /** El diseño elegido en «Ajustes»; sin él, el de siempre. */
  diseno?: Design;
}

/**
 * El progreso de ese jugador. El de las medallas compra la Corona y se la pone, y destaca la épica de Bash; compra y
 * elección pasan por las mismas reglas que usa la app (`buy` y `setLook`): si no pudiera pagarla o no la tuviera, aquí
 * falla, antes de abrir la página. El que no tiene saldo no compra nada y lleva lo de por defecto.
 */
export function progresoDe({ jugador: quien = 'conMedallas' }: Opciones = {}): Progress {
  let p = jugador(NIVELES[quien]());
  if (quien === 'sinSaldo') {
    expect(currentLook(p, PISTAS), 'el jugador sin saldo lleva lo de por defecto').toEqual(DEFAULT_LOOK);
    return p;
  }
  const comprado = buy(p, 'corona', PISTAS, new Date(FECHA));
  if (!comprado) throw new Error(`El jugador «${quien}» no alcanza a comprar la Corona`);
  p = setLook(comprado, { accessory: 'corona', medal: 'bash' }, PISTAS, AHORA);
  expect(currentLook(p, PISTAS), `el jugador «${quien}» lleva puesta la Corona y destaca Bash`).toEqual({ ...DEFAULT_LOOK, accessory: 'corona', medal: 'bash' });
  return p;
}

/** Las monedas que le quedan a ese jugador: lo que muestran el chip de la barra y la tienda. */
export function saldo(opciones: Opciones = {}): number {
  return coinBalance(progresoDe(opciones), PISTAS);
}

/**
 * Siembra el jugador y el modo antes de que cargue la app. Solo la primera vez: al recargar, la app tiene que encontrar
 * lo que quedó guardado. El sistema pide el otro modo, así lo que se ve es el que eligió el jugador.
 */
export async function sembrar(page: Page, modo: Modo, opciones: Opciones = {}): Promise<void> {
  await page.clock.setFixedTime(AHORA);
  await page.emulateMedia({ colorScheme: otroModo(modo) });
  await page.addInitScript(
    ({ claveProgreso, claveModo, claveDiseno, progreso, modo, diseno }) => {
      if (localStorage.getItem(claveProgreso) !== null) return;
      localStorage.setItem(claveProgreso, JSON.stringify(progreso));
      localStorage.setItem(claveModo, modo);
      if (diseno) localStorage.setItem(claveDiseno, diseno);
    },
    { claveProgreso: CLAVE_PROGRESO, claveModo: CLAVE_MODO, claveDiseno: CLAVE_DISENO, progreso: progresoDe(opciones), modo, diseno: opciones.diseno },
  );
}

/** El modo contrario: el que pide el sistema cuando se quiere ver que manda el que eligió el jugador. */
export const otroModo = (modo: Modo): Modo => (modo === 'dark' ? 'light' : 'dark');

/**
 * Los temas que tienen reglas en las hojas de la página (la capa de un tema escribe las suyas bajo
 * `[data-skin="<id>"]`). Una hoja que no bajó no deja leer sus reglas: no cuenta.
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
 * Que Atlas y el modo quedaron puestos de verdad: `data-skin` (de index.html) y `data-theme` (de main.tsx o de
 * «Ajustes») en <html>, y las reglas de la capa de Atlas en la página, que `data-skin` solo no garantiza.
 */
export async function esperarModo(page: Page, modo: Modo): Promise<void> {
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-skin', DEFAULT_LOOK.theme);
  await expect(html).toHaveAttribute('data-theme', modo);
  expect(await capasEnLaPagina(page), 'la capa de Atlas está en la página').toContain(DEFAULT_LOOK.theme);
}
