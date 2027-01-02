// Maquetar en Chromium. Primero, el modelo de la disposición (src/puzzles/maquetar/layout.ts) contra el CSS de verdad:
// cientos de bodegas al azar (con una semilla fija), flex y grid, armadas en la página con cajas vacías, tienen que
// quedar donde dice el modelo. Después, la solución guardada de cada puzzle, puesta como CSS de verdad, deja cada caja
// en su marca. Al final, la app en un teléfono angosto: un puzzle con CSS en las cajas se resuelve con el teclado, y
// las cajas de texto, la tabla y la bodega caben, con controles de 44 px.

import type { Page } from '@playwright/test';
import { parseSheet, type PropId } from '../../src/puzzles/maquetar/css';
import { CELL, flexStyle, gridStyle, layoutFlex, layoutGrid, type Box } from '../../src/puzzles/maquetar/layout';
import { boxesOf, MAQUETAR } from '../../src/puzzles/maquetar/puzzles';
import { expect, test } from '../fixtures/prueba';
import { sinScrollHorizontal } from '../paginas/diseno';
import { medirEnChromium, type CasoCss } from '../paginas/maquetar';
import { Puzzles } from '../paginas/Puzzles';

const TODAS: PropId[] = ['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'order', 'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row'];

/** Un generador con semilla (mulberry32): los mismos casos en cada corrida. */
function azar(semilla: number) {
  let s = semilla >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  const pick = <T>(xs: readonly T[]): T => xs[int(0, xs.length - 1)];
  return { next, int, pick };
}

interface Caso extends CasoCss {
  modelo: Box[];
}

const cerca = (a: number, b: number) => Math.abs(a - b) < 0.05;
const igual = (a: Box, b: Box) => cerca(a.x, b.x) && cerca(a.y, b.y) && cerca(a.w, b.w) && cerca(a.h, b.h);
const valores = (texto: string, donde: 'bodega' | 'caja') => {
  const hoja = parseSheet(texto, donde, TODAS);
  expect(hoja.error, texto).toBeNull();
  return hoja.decls;
};

function casosFlex(n: number): Caso[] {
  const r = azar(496);
  const out: Caso[] = [];
  for (let k = 0; k < n; k++) {
    const [w, h] = r.pick([[200, 200], [200, 160], [120, 200], [240, 120], [80, 80]] as const);
    const decl: string[] = [];
    if (r.next() < 0.6) decl.push(`flex-direction: ${r.pick(['row', 'row-reverse', 'column', 'column-reverse'])}`);
    if (r.next() < 0.6) decl.push(`flex-wrap: ${r.pick(['nowrap', 'wrap', 'wrap-reverse'])}`);
    if (r.next() < 0.7) decl.push(`justify-content: ${r.pick(['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly'])}`);
    if (r.next() < 0.7) decl.push(`align-items: ${r.pick(['flex-start', 'flex-end', 'center', 'stretch'])}`);
    if (r.next() < 0.6) decl.push(`align-content: ${r.pick(['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly', 'stretch'])}`);
    if (r.next() < 0.5) {
      const g = () => `${r.pick([0, 10, 20, 35, 40, 80, 150])}px`;
      decl.push(r.next() < 0.5 ? `gap: ${g()}` : `gap: ${g()} ${g()}`);
    }
    const cajas = Array.from({ length: r.int(1, 9) }, () => (r.next() < 0.3 ? `order: ${r.int(-2, 2)}` : ''));
    const bodega = decl.join('; ');
    const v = valores(bodega, 'bodega');
    const orders = cajas.map((c) => (c ? Number(c.split(':')[1]) : 0));
    const modelo = layoutFlex(flexStyle(Object.fromEntries(v.map((d) => [d.prop, d.value]))), orders, w, h);
    out.push({
      bodega: `display: flex; width: ${w}px; height: ${h}px; ${bodega}`,
      cajas: cajas.map((c) => `width: ${CELL}px; height: ${CELL}px; flex-shrink: 0; ${c}`),
      modelo,
    });
  }
  return out;
}

function pistas(r: ReturnType<typeof azar>): string {
  const una = () => (r.next() < 0.5 ? `${r.pick([0, 20, 40, 60, 90, 120])}px` : `${r.int(1, 3)}fr`);
  if (r.next() < 0.25) return `repeat(${r.int(1, 5)}, ${una()})`;
  return Array.from({ length: r.int(1, 5) }, una).join(' ');
}

function tramo(r: ReturnType<typeof azar>): string {
  const linea = () => String(r.next() < 0.2 ? -r.int(1, 3) : r.int(1, 8));
  switch (r.int(0, 4)) {
    case 0:
      return linea();
    case 1:
      return `${linea()} / ${linea()}`;
    case 2:
      return `span ${r.int(1, 5)}`;
    case 3:
      return `${linea()} / span ${r.int(1, 5)}`;
    default:
      return `span ${r.int(1, 5)} / ${linea()}`;
  }
}

function casosGrid(n: number): Caso[] {
  const r = azar(1496);
  const out: Caso[] = [];
  while (out.length < n) {
    const [w, h] = r.pick([[200, 200], [200, 160], [240, 120], [200, 400]] as const);
    const decl: string[] = [];
    if (r.next() < 0.7) decl.push(`grid-template-columns: ${pistas(r)}`);
    if (r.next() < 0.5) decl.push(`grid-template-rows: ${pistas(r)}`);
    if (r.next() < 0.5) {
      const g = () => `${r.pick([0, 10, 20, 40])}px`;
      decl.push(r.next() < 0.5 ? `gap: ${g()}` : `gap: ${g()} ${g()}`);
    }
    const cajas = Array.from({ length: r.int(1, 8) }, () =>
      [r.next() < 0.6 ? `grid-column: ${tramo(r)}` : '', r.next() < 0.5 ? `grid-row: ${tramo(r)}` : ''].filter(Boolean).join('; '),
    );
    const bodega = decl.join('; ');
    const v = Object.fromEntries(valores(bodega, 'bodega').map((d) => [d.prop, d.value]));
    const items = cajas.map((c) => {
      const dv = Object.fromEntries(valores(c, 'caja').map((d) => [d.prop, d.value]));
      return { column: dv['grid-column'], row: dv['grid-row'] } as Parameters<typeof layoutGrid>[1][number];
    });
    const res = layoutGrid(gridStyle(v), items, w, h);
    // Una línea que cae antes de la primera: el tablero la rechaza con un mensaje (el navegador agregaría pistas antes).
    if (!res.ok) continue;
    out.push({ bodega: `display: grid; width: ${w}px; height: ${h}px; ${bodega}`, cajas, modelo: res.boxes });
  }
  return out;
}

async function comparar(page: Page, casos: Caso[]) {
  const medidas = await medirEnChromium(page, casos);
  // En una línea por caso: la bodega, las cajas y, de cada caja que no calza, el modelo y Chromium.
  const txt = (b: Box) => `${+b.x.toFixed(2)},${+b.y.toFixed(2)} ${+b.w.toFixed(2)}×${+b.h.toFixed(2)}`;
  const distintos = casos.flatMap((c, k) => {
    const malas = c.modelo.flatMap((b, j) => (igual(b, medidas[k][j]) ? [] : [`caja ${j + 1}: modelo ${txt(b)}, Chromium ${txt(medidas[k][j])}`]));
    return malas.length ? [`${c.bodega} | ${c.cajas.join(' | ')} → ${malas.join('; ')}`] : [];
  });
  expect(distintos.slice(0, 3), `${distintos.length} de ${casos.length} casos no calzan`).toEqual([]);
}

test('el modelo de flexbox deja cada caja donde la deja Chromium, en 600 bodegas al azar', async ({ page }) => {
  await comparar(page, casosFlex(600));
});

test('el modelo de grid deja cada caja donde la deja Chromium, en 600 bodegas al azar', async ({ page }) => {
  await comparar(page, casosGrid(600));
});

test('la solución guardada de cada puzzle, como CSS de verdad, deja cada caja en su marca', async ({ page }) => {
  const casos: CasoCss[] = MAQUETAR.map((p) => ({
    bodega: `display: ${p.mode}; width: ${p.width}px; height: ${p.height}px; ${p.preset} ${p.solution.bodega}`,
    cajas: Array.from({ length: boxesOf(p) }, (_, k) => `${p.mode === 'flex' ? `width: ${CELL}px; height: ${CELL}px; flex-shrink: 0; ` : ''}${p.solution.cajas?.[k] ?? ''}`),
  }));
  const medidas = await medirEnChromium(page, casos);
  for (const [k, p] of MAQUETAR.entries()) {
    expect(medidas[k].every((b, j) => igual(b, p.targets[j])), `${p.id}: ${JSON.stringify(medidas[k])}`).toBe(true);
  }
});

const completa = MAQUETAR.find((p) => p.id === 'bodega-completa')!;

for (const ancho of [320, 390]) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, caminoAndado: true });

    test('«La bodega completa» se resuelve con el teclado; la bodega, la tabla y el CSS caben, con controles de 44 px', async ({ page }) => {
      const seccion = new Puzzles(page);
      await page.goto(`/#puzzle-maquetar--${completa.id}`);
      await expect(page.getByRole('heading', { level: 2, name: completa.title })).toBeVisible();

      // Probar con una propiedad de la caja en la bodega dice qué corregir.
      await page.getByRole('textbox', { name: 'Declaraciones de .bodega', exact: true }).fill('grid-row: span 3;');
      await page.getByRole('button', { name: 'Probar' }).click();
      await expect(page.getByRole('alert')).toHaveText('En la bodega: «grid-row» va en una caja, no en la bodega.');
      await page.getByRole('textbox', { name: 'Declaraciones de .bodega', exact: true }).fill('');

      await seccion.maquetar(completa.solution);
      await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
      await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();

      for (const caja of ['.mq-scroll', '.mq-fixed', '.mq-css', '.mq-yard']) {
        expect(await page.locator(caja).evaluate((el) => el.scrollWidth <= el.clientWidth), caja).toBe(true);
      }
      // La bodega, la tabla y el CSS se ven enteros en la pantalla.
      for (const caja of ['.mq-board', '.mq-table']) {
        const b = (await page.locator(caja).boundingBox())!;
        expect(b.x, caja).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, caja).toBeLessThanOrEqual(ancho);
      }
      const controles = await page.locator('.mq').getByRole('textbox').all();
      // La bodega y sus tres cajas.
      expect(controles).toHaveLength(4);
      for (const control of controles) {
        const b = (await control.boundingBox())!;
        const nombre = (await control.getAttribute('aria-label')) ?? '';
        expect(b.x, nombre).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, nombre).toBeLessThanOrEqual(ancho);
        expect(b.height, nombre).toBeGreaterThanOrEqual(44);
      }
      await sinScrollHorizontal(page, `Maquetar a ${ancho} px`);
    });
  });
}
