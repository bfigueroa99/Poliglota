// Un caso fijo por cada valor que acepta `css.ts`, con el número que da Chromium: cada `chromium` salió de armar esa
// bodega en la página y leer dónde quedó cada caja (`medirEnChromium`, de `e2e/paginas/maquetar.ts`). Las cajas de
// flexbox miden 40 × 40 y no se encogen, como en el tablero. La e2e de Maquetar compara además miles de bodegas al azar.

import { describe, expect, test } from 'vitest';
import { parseSheet, valuesOf, type PropId } from './css';
import { CELL, flexStyle, gridStyle, layoutFlex, layoutGrid, type Box } from './layout';

const ALL: PropId[] = ['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'order', 'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row'];

interface Fixed {
  title: string;
  mode: 'flex' | 'grid';
  size: [number, number];
  bodega: string;
  cajas: string[];
  /** x, y, ancho y alto de cada caja, en px desde la esquina de la bodega. */
  chromium: [number, number, number, number][];
}

const CASES: Fixed[] = [
  { title: 'flex-direction: row', mode: 'flex', size: [200, 160], bodega: 'flex-direction: row', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40]] },
  { title: 'flex-direction: row-reverse', mode: 'flex', size: [200, 160], bodega: 'flex-direction: row-reverse', cajas: ['', '', ''], chromium: [[160, 0, 40, 40], [120, 0, 40, 40], [80, 0, 40, 40]] },
  { title: 'flex-direction: column', mode: 'flex', size: [200, 160], bodega: 'flex-direction: column', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [0, 40, 40, 40], [0, 80, 40, 40]] },
  { title: 'flex-direction: column-reverse', mode: 'flex', size: [200, 160], bodega: 'flex-direction: column-reverse', cajas: ['', '', ''], chromium: [[0, 120, 40, 40], [0, 80, 40, 40], [0, 40, 40, 40]] },
  { title: 'flex-wrap: nowrap', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: nowrap', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [200, 0, 40, 40]] },
  { title: 'flex-wrap: wrap', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [0, 80, 40, 40]] },
  { title: 'flex-wrap: wrap-reverse', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap-reverse', cajas: ['', '', '', '', '', ''], chromium: [[0, 120, 40, 40], [40, 120, 40, 40], [80, 120, 40, 40], [120, 120, 40, 40], [160, 120, 40, 40], [0, 40, 40, 40]] },
  { title: 'justify-content: flex-start', mode: 'flex', size: [200, 160], bodega: 'justify-content: flex-start', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40]] },
  { title: 'justify-content: flex-end', mode: 'flex', size: [200, 160], bodega: 'justify-content: flex-end', cajas: ['', '', ''], chromium: [[80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40]] },
  { title: 'justify-content: center', mode: 'flex', size: [200, 160], bodega: 'justify-content: center', cajas: ['', '', ''], chromium: [[40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40]] },
  { title: 'justify-content: space-between', mode: 'flex', size: [200, 160], bodega: 'justify-content: space-between', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [80, 0, 40, 40], [160, 0, 40, 40]] },
  { title: 'justify-content: space-around', mode: 'flex', size: [200, 160], bodega: 'justify-content: space-around', cajas: ['', '', ''], chromium: [[13.33, 0, 40, 40], [80, 0, 40, 40], [146.66, 0, 40, 40]] },
  { title: 'justify-content: space-evenly', mode: 'flex', size: [200, 160], bodega: 'justify-content: space-evenly', cajas: ['', '', ''], chromium: [[20, 0, 40, 40], [80, 0, 40, 40], [140, 0, 40, 40]] },
  { title: 'align-items: flex-start', mode: 'flex', size: [200, 160], bodega: 'align-items: flex-start', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40]] },
  { title: 'align-items: flex-end', mode: 'flex', size: [200, 160], bodega: 'align-items: flex-end', cajas: ['', '', ''], chromium: [[0, 120, 40, 40], [40, 120, 40, 40], [80, 120, 40, 40]] },
  { title: 'align-items: center', mode: 'flex', size: [200, 160], bodega: 'align-items: center', cajas: ['', '', ''], chromium: [[0, 60, 40, 40], [40, 60, 40, 40], [80, 60, 40, 40]] },
  { title: 'align-items: stretch', mode: 'flex', size: [200, 160], bodega: 'align-items: stretch', cajas: ['', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40]] },
  { title: 'align-content: flex-start', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: flex-start', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [0, 40, 40, 40]] },
  { title: 'align-content: flex-end', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: flex-end', cajas: ['', '', '', '', '', ''], chromium: [[0, 80, 40, 40], [40, 80, 40, 40], [80, 80, 40, 40], [120, 80, 40, 40], [160, 80, 40, 40], [0, 120, 40, 40]] },
  { title: 'align-content: center', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: center', cajas: ['', '', '', '', '', ''], chromium: [[0, 40, 40, 40], [40, 40, 40, 40], [80, 40, 40, 40], [120, 40, 40, 40], [160, 40, 40, 40], [0, 80, 40, 40]] },
  { title: 'align-content: space-between', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: space-between', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [0, 120, 40, 40]] },
  { title: 'align-content: space-around', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: space-around', cajas: ['', '', '', '', '', ''], chromium: [[0, 20, 40, 40], [40, 20, 40, 40], [80, 20, 40, 40], [120, 20, 40, 40], [160, 20, 40, 40], [0, 100, 40, 40]] },
  { title: 'align-content: space-evenly', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: space-evenly', cajas: ['', '', '', '', '', ''], chromium: [[0, 26.66, 40, 40], [40, 26.66, 40, 40], [80, 26.66, 40, 40], [120, 26.66, 40, 40], [160, 26.66, 40, 40], [0, 93.33, 40, 40]] },
  { title: 'align-content: stretch', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; align-content: stretch', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [0, 80, 40, 40]] },
  { title: 'gap con un valor', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; gap: 20px', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [60, 0, 40, 40], [120, 0, 40, 40], [0, 90, 40, 40], [60, 90, 40, 40], [120, 90, 40, 40]] },
  { title: 'gap con dos valores: filas y columnas', mode: 'flex', size: [200, 160], bodega: 'flex-wrap: wrap; gap: 10px 30px', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [70, 0, 40, 40], [140, 0, 40, 40], [0, 85, 40, 40], [70, 85, 40, 40], [140, 85, 40, 40]] },
  { title: 'order', mode: 'flex', size: [200, 160], bodega: '', cajas: ['order: 1', '', 'order: -1'], chromium: [[80, 0, 40, 40], [40, 0, 40, 40], [0, 0, 40, 40]] },
  { title: 'space-around sin lugar: se alinea al comienzo', mode: 'flex', size: [200, 160], bodega: 'justify-content: space-around', cajas: ['', '', '', '', '', ''], chromium: [[0, 0, 40, 40], [40, 0, 40, 40], [80, 0, 40, 40], [120, 0, 40, 40], [160, 0, 40, 40], [200, 0, 40, 40]] },
  { title: 'space-evenly sin lugar, al revés: se alinea arriba', mode: 'flex', size: [200, 160], bodega: 'flex-direction: column-reverse; justify-content: space-evenly', cajas: ['', '', '', '', ''], chromium: [[0, 160, 40, 40], [0, 120, 40, 40], [0, 80, 40, 40], [0, 40, 40, 40], [0, 0, 40, 40]] },
  { title: 'space-between sin lugar: como flex-start', mode: 'flex', size: [200, 160], bodega: 'flex-direction: row-reverse; justify-content: space-between', cajas: ['', '', '', '', '', ''], chromium: [[160, 0, 40, 40], [120, 0, 40, 40], [80, 0, 40, 40], [40, 0, 40, 40], [0, 0, 40, 40], [-40, 0, 40, 40]] },
  { title: 'grid-template-columns: 40px 1fr 40px', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: 40px 1fr 40px', cajas: ['', '', '', ''], chromium: [[0, 0, 40, 100], [40, 0, 120, 100], [160, 0, 40, 100], [0, 100, 40, 100]] },
  { title: 'grid-template-columns: 1fr 2fr', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: 1fr 2fr', cajas: ['', '', '', ''], chromium: [[0, 0, 66.66, 100], [66.66, 0, 133.34, 100], [0, 100, 66.66, 100], [66.66, 100, 133.34, 100]] },
  { title: 'grid-template-columns: repeat(3, 1fr)', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['', '', '', ''], chromium: [[0, 0, 66.66, 100], [66.66, 0, 66.67, 100], [133.33, 0, 66.66, 100], [0, 100, 66.66, 100]] },
  { title: 'grid-template-columns: repeat(2, 60px)', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(2, 60px)', cajas: ['', '', '', ''], chromium: [[0, 0, 60, 100], [60, 0, 60, 100], [0, 100, 60, 100], [60, 100, 60, 100]] },
  { title: 'grid-template-rows: 40px 1fr', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(2, 1fr); grid-template-rows: 40px 1fr', cajas: ['', '', '', ''], chromium: [[0, 0, 100, 40], [100, 0, 100, 40], [0, 40, 100, 160], [100, 40, 100, 160]] },
  { title: 'grid-template-rows: repeat(4, 1fr)', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['', '', '', ''], chromium: [[0, 0, 100, 50], [100, 0, 100, 50], [0, 50, 100, 50], [100, 50, 100, 50]] },
  { title: 'gap con un valor', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(2, 1fr); gap: 20px', cajas: ['', '', '', ''], chromium: [[0, 0, 90, 90], [110, 0, 90, 90], [0, 110, 90, 90], [110, 110, 90, 90]] },
  { title: 'gap con dos valores: filas y columnas', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(2, 1fr); gap: 10px 20px', cajas: ['', '', '', ''], chromium: [[0, 0, 90, 95], [110, 0, 90, 95], [0, 105, 90, 95], [110, 105, 90, 95]] },
  { title: 'grid-column: 2', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: 2', '', ''], chromium: [[66.66, 0, 66.67, 100], [133.33, 0, 66.66, 100], [0, 100, 66.66, 100]] },
  { title: 'grid-column: 1 / 3', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: 1 / 3', '', ''], chromium: [[0, 0, 133.33, 100], [133.33, 0, 66.66, 100], [0, 100, 66.66, 100]] },
  { title: 'grid-column: -2', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: -2', '', ''], chromium: [[133.33, 0, 66.66, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
  { title: 'grid-column: span 2', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: span 2', '', ''], chromium: [[0, 0, 133.33, 100], [133.33, 0, 66.66, 100], [0, 100, 66.66, 100]] },
  { title: 'grid-column: 2 / span 2', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: 2 / span 2', '', ''], chromium: [[66.66, 0, 133.33, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
  { title: 'grid-column: span 2 / 4', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: span 2 / 4', '', ''], chromium: [[66.66, 0, 133.33, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
  { title: 'grid-column: -1 / 1', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: -1 / 1', '', ''], chromium: [[0, 0, 199.98, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
  { title: 'grid-column: 1 / -1', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: 1 / -1', '', ''], chromium: [[0, 0, 199.98, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
  { title: 'grid-row: 3', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: 3', '', ''], chromium: [[0, 100, 66.66, 50], [0, 0, 66.66, 50], [66.66, 0, 66.67, 50]] },
  { title: 'grid-row: 2 / 4', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: 2 / 4', '', ''], chromium: [[0, 50, 66.66, 100], [0, 0, 66.66, 50], [66.66, 0, 66.67, 50]] },
  { title: 'grid-row: span 3', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: span 3', '', ''], chromium: [[0, 0, 66.66, 150], [66.66, 0, 66.67, 50], [133.33, 0, 66.66, 50]] },
  { title: 'grid-row: -2 / -1', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: -2 / -1', '', ''], chromium: [[0, 150, 66.66, 50], [0, 0, 66.66, 50], [66.66, 0, 66.67, 50]] },
  { title: 'grid-row: 2 / span 2', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: 2 / span 2', '', ''], chromium: [[0, 50, 66.66, 100], [0, 0, 66.66, 50], [66.66, 0, 66.67, 50]] },
  { title: 'grid-row: span 2 / 4', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr)', cajas: ['grid-row: span 2 / 4', '', ''], chromium: [[0, 50, 66.66, 100], [0, 0, 66.66, 50], [66.66, 0, 66.67, 50]] },
  { title: 'filas automáticas: se estiran si no hay fr', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: 40px 40px', cajas: ['grid-row: 3', '', ''], chromium: [[0, 133.33, 40, 66.67], [0, 0, 40, 66.66], [40, 0, 40, 66.66]] },
  { title: 'la caja de la revisión: B baja a la fila 5', mode: 'grid', size: [200, 400], bodega: 'grid-template-columns: 40px 40px', cajas: ['grid-row: span 4', 'grid-row: span 4', 'grid-row: 3', 'grid-row: 1 / span 1'], chromium: [[40, 0, 40, 200], [0, 200, 40, 200], [0, 100, 40, 50], [0, 0, 40, 50]] },
  { title: 'columna fija y fila automática: el cursor no vuelve atrás', mode: 'grid', size: [200, 200], bodega: 'grid-template-columns: repeat(3, 1fr)', cajas: ['grid-column: 3', 'grid-column: 1', ''], chromium: [[133.33, 0, 66.66, 100], [0, 100, 66.66, 100], [66.66, 100, 66.67, 100]] },
];

function values(text: string, where: 'bodega' | 'caja') {
  const sheet = parseSheet(text, where, ALL);
  expect(sheet.error, text).toBeNull();
  return valuesOf(sheet.decls);
}

function model({ mode, size: [w, h], bodega, cajas }: Fixed): Box[] {
  const container = values(bodega, 'bodega');
  const items = cajas.map((c) => values(c, 'caja'));
  if (mode === 'flex') return layoutFlex(flexStyle(container), items.map((v) => v.order ?? 0), w, h);
  const r = layoutGrid(gridStyle(container), items.map((v) => ({ column: v['grid-column'], row: v['grid-row'] })), w, h);
  if (!r.ok) throw new Error(`rechazado: ${JSON.stringify(r.error)}`);
  return r.boxes;
}

describe('cada valor deja las cajas donde las deja Chromium', () => {
  test.each(CASES)('$mode, $title', (c) => {
    const got = model(c).map((b) => [b.x, b.y, b.w, b.h].map((n) => Math.round(n * 100) / 100));
    expect(got).toHaveLength(c.chromium.length);
    got.forEach((b, k) => b.forEach((n, j) => expect(n, `caja ${k + 1}`).toBeCloseTo(c.chromium[k][j], 1)));
  });

  test('las cajas de flexbox miden lo que mide una celda del tablero', () => {
    expect(CELL).toBe(40);
  });
});

describe('lo que el tablero rechaza en vez de agregar pistas', () => {
  const grid = (columns: string, column: string) =>
    layoutGrid(gridStyle(values(`grid-template-columns: ${columns}`, 'bodega')), [{ column: values(`grid-column: ${column}`, 'caja')['grid-column'], row: undefined }], 200, 200);

  test('una línea antes de la primera', () => {
    expect(grid('repeat(3, 1fr)', '-5')).toEqual({ ok: false, error: { item: 0, axis: 'column', kind: 'before' } });
  });

  test('una columna después de la última de la plantilla', () => {
    expect(grid('repeat(3, 1fr)', '3 / 5')).toEqual({ ok: false, error: { item: 0, axis: 'column', kind: 'after' } });
    expect(grid('repeat(3, 1fr)', 'span 4')).toEqual({ ok: false, error: { item: 0, axis: 'column', kind: 'after' } });
    expect(grid('repeat(3, 1fr)', '4')).toEqual({ ok: false, error: { item: 0, axis: 'column', kind: 'after' } });
  });

  test('hasta la última línea, sí', () => {
    expect(grid('repeat(3, 1fr)', '3 / 4').ok).toBe(true);
    expect(grid('repeat(3, 1fr)', 'span 3').ok).toBe(true);
    expect(grid('repeat(3, 1fr)', '1 / -1').ok).toBe(true);
  });
});
