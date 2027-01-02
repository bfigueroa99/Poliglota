// Dónde cae cada caja en la bodega, calculado sin el navegador, como lo hace CSS: flexbox (css-flexbox-1) y grid
// (css-grid-1) para lo que acepta el tablero (./css.ts). Las cajas no tienen contenido; en flexbox miden 40 × 40 px y
// no se encogen (`flex-shrink: 0`), y en grid llenan su área. La escritura va de izquierda a derecha y de arriba abajo.
// Las pruebas (layout.test.ts) traen un caso por valor, medido en Chromium, y la e2e de Maquetar compara este modelo
// con Chromium en cientos de casos al azar.

import type { AlignContent, AlignItems, FlexDirection, FlexWrap, Justify, Placement, Track, Values } from './css';

/** Un rectángulo en px, desde la esquina de arriba a la izquierda de la bodega. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** El lado de una caja de flexbox. */
export const CELL = 40;

export interface FlexStyle {
  direction: FlexDirection;
  wrap: FlexWrap;
  justify: Justify;
  alignItems: AlignItems;
  alignContent: AlignContent;
  /** Entre filas y entre columnas. */
  gap: [number, number];
}

export function flexStyle(v: Partial<Values>): FlexStyle {
  return {
    direction: v['flex-direction'] ?? 'row',
    wrap: v['flex-wrap'] ?? 'nowrap',
    justify: v['justify-content'] ?? 'flex-start',
    // `normal`, lo que vale sin escribir nada, se porta como `stretch`; con el alto fijo, como `flex-start`.
    alignItems: v['align-items'] ?? 'stretch',
    alignContent: v['align-content'] ?? 'stretch',
    gap: v.gap ?? [0, 0],
  };
}

/**
 * Dónde empieza el primero y cuánto se suma entre uno y el siguiente, para `n` de `size` cada uno con `gap` entre ellos
 * en un espacio de `space`, contado desde el borde de inicio del eje (el de la derecha o el de abajo si `reversed`). Con
 * uno solo, space-between se porta como flex-start, y space-around y space-evenly como center. Con espacio de menos,
 * space-between sigue como flex-start, y space-around y space-evenly se alinean al borde de arriba o de la izquierda,
 * sea cual sea el inicio del eje (`safe center`, css-align-3, como Chromium): así no se salen por ahí.
 */
function distribute(mode: Justify, n: number, size: number, gap: number, space: number, reversed: boolean): { start: number; step: number } {
  const free = space - n * size - gap * (n - 1);
  const step = size + gap;
  const safe = { start: reversed ? free : 0, step };
  switch (mode) {
    case 'flex-start':
      return { start: 0, step };
    case 'flex-end':
      return { start: free, step };
    case 'center':
      return { start: free / 2, step };
    case 'space-between':
      return free < 0 || n < 2 ? { start: 0, step } : { start: 0, step: step + free / (n - 1) };
    case 'space-around':
      if (free < 0) return safe;
      return n < 2 ? { start: free / 2, step } : { start: free / (2 * n), step: step + free / n };
    case 'space-evenly':
      return free < 0 ? safe : { start: free / (n + 1), step: step + free / (n + 1) };
  }
}

/** Las cajas de una bodega flex de `width` × `height`, con su `order` (0 si no tiene), en el orden del HTML. */
export function layoutFlex(style: FlexStyle, orders: readonly number[], width: number, height: number): Box[] {
  const row = style.direction.startsWith('row');
  const reverse = style.direction.endsWith('reverse');
  const main = row ? width : height;
  const cross = row ? height : width;
  const [rowGap, colGap] = style.gap;
  const mainGap = row ? colGap : rowGap;
  const crossGap = row ? rowGap : colGap;
  // `order` ordena de menor a mayor; los que empatan, como van en el HTML.
  const sequence = orders.map((o, k) => ({ o, k })).sort((a, b) => a.o - b.o || a.k - b.k).map((x) => x.k);

  // Las líneas: sin wrap, una sola; con wrap, cada una se llena hasta que la caja siguiente ya no cabe.
  const lines: number[][] = [];
  if (style.wrap === 'nowrap') lines.push(sequence);
  else {
    let current: number[] = [];
    let used = 0;
    for (const k of sequence) {
      const need = current.length === 0 ? CELL : used + mainGap + CELL;
      if (current.length > 0 && need > main) {
        lines.push(current);
        current = [k];
        used = CELL;
      } else {
        current.push(k);
        used = need;
      }
    }
    if (current.length > 0) lines.push(current);
  }

  // El alto de cada línea y dónde empieza, contado desde el borde de inicio del eje cruzado. Una sola línea sin wrap
  // mide todo el alto de la bodega; con wrap, cada una mide lo que su caja, y align-content las reparte.
  const spans: { at: number; size: number }[] = [];
  if (style.wrap === 'nowrap') spans.push({ at: 0, size: cross });
  else {
    const n = lines.length;
    const free = cross - n * CELL - crossGap * (n - 1);
    if (style.alignContent === 'stretch') {
      const extra = free > 0 ? free / n : 0;
      for (let k = 0; k < n; k++) spans.push({ at: k * (CELL + extra + crossGap), size: CELL + extra });
    } else {
      const { start, step } = distribute(style.alignContent, n, CELL, crossGap, cross, style.wrap === 'wrap-reverse');
      for (let k = 0; k < n; k++) spans.push({ at: start + k * step, size: CELL });
    }
  }

  const boxes: Box[] = orders.map(() => ({ x: 0, y: 0, w: CELL, h: CELL }));
  lines.forEach((items, l) => {
    const { start, step } = distribute(style.justify, items.length, CELL, mainGap, main, reverse);
    const span = spans[l];
    const offset = style.alignItems === 'flex-end' ? span.size - CELL : style.alignItems === 'center' ? (span.size - CELL) / 2 : 0;
    items.forEach((k, j) => {
      const m = start + j * step;
      const mainPos = reverse ? main - m - CELL : m;
      const c = span.at + offset;
      const crossPos = style.wrap === 'wrap-reverse' ? cross - c - CELL : c;
      boxes[k] = row ? { x: mainPos, y: crossPos, w: CELL, h: CELL } : { x: crossPos, y: mainPos, w: CELL, h: CELL };
    });
  });
  return boxes;
}

// ── Grid ───────────────────────────────────────────────────────────────────

export interface GridStyle {
  columns: Track[];
  rows: Track[];
  /** Entre filas y entre columnas. */
  gap: [number, number];
}

export function gridStyle(v: Partial<Values>): GridStyle {
  return { columns: v['grid-template-columns'] ?? [], rows: v['grid-template-rows'] ?? [], gap: v.gap ?? [0, 0] };
}

export interface GridItem {
  column?: Placement;
  row?: Placement;
}

/**
 * Por qué no se pudo ubicar una caja: una línea que cae antes de la primera (`before`: el tablero no agrega pistas
 * antes) o una columna que pasa la última de la plantilla (`after`). Las columnas que agregaría el navegador más allá de
 * la plantilla no están en el modelo: medido en Chromium, con ellas el acomodo automático no siempre da lo mismo. Las
 * filas sí crecen hacia abajo.
 */
export interface GridError {
  item: number;
  axis: 'column' | 'row';
  kind: 'before' | 'after';
}

/** Un tramo ya resuelto: de la línea `start` a la `end` (sin incluirla), contadas desde 1. */
interface Span {
  start: number;
  end: number;
}

/**
 * Las líneas de un eje para una caja: un tramo fijo, o solo cuánto mide si lo decide el acomodo automático. `explicit` es
 * cuántas pistas tiene la grilla explícita en ese eje (las negativas cuentan desde su última línea, la `explicit + 1`).
 */
function resolve(p: Placement | undefined, explicit: number, limit?: number): { fixed: Span } | { auto: number } | 'before' | 'after' {
  if (!p) return { auto: 1 };
  const lineOf = (n: number) => (n > 0 ? n : explicit + 2 + n);
  if (p.start === undefined && p.end === undefined) {
    const span = p.span ?? 1;
    return limit !== undefined && span > limit ? 'after' : { auto: span };
  }
  let start: number;
  let end: number;
  if (p.start !== undefined && p.end !== undefined) {
    start = lineOf(p.start);
    end = lineOf(p.end);
    if (end < start) [start, end] = [end, start];
    if (end === start) end = start + 1;
  } else if (p.start !== undefined) {
    start = lineOf(p.start);
    end = start + (p.span ?? 1);
  } else {
    end = lineOf(p.end!);
    start = end - (p.span ?? 1);
  }
  if (start < 1) return 'before';
  return limit !== undefined && end > limit + 1 ? 'after' : { fixed: { start, end } };
}

/** El tamaño de cada pista de un eje: las fijas, las fr con lo que sobra y, si no hay fr, las automáticas se estiran. */
function sizes(template: readonly Track[], count: number, space: number, gap: number): number[] {
  const out: number[] = [];
  let fixed = 0;
  let fr = 0;
  let autos = 0;
  for (let k = 0; k < count; k++) {
    const t = template[k];
    if (t && 'px' in t) fixed += t.px;
    else if (t) fr += t.fr;
    else autos++;
  }
  const free = space - fixed - gap * Math.max(0, count - 1);
  // Las cajas no tienen contenido: una pista fr o automática parte en 0.
  const perFr = fr > 0 && free > 0 ? free / fr : 0;
  const perAuto = fr === 0 && autos > 0 && free > 0 ? free / autos : 0;
  for (let k = 0; k < count; k++) {
    const t = template[k];
    out.push(t && 'px' in t ? t.px : t ? t.fr * perFr : perAuto);
  }
  return out;
}

/**
 * Las cajas de una bodega grid de `width` × `height`, en el orden del HTML, con el acomodo automático de css-grid-1
 * (§8.5, por filas y sin rellenar huecos de atrás: `grid-auto-flow: row`). Las pistas que no declara la plantilla son
 * automáticas, como pide `grid-auto-columns: auto`.
 */
export function layoutGrid(style: GridStyle, items: readonly GridItem[], width: number, height: number): { ok: true; boxes: Box[] } | { ok: false; error: GridError } {
  const ec = style.columns.length;
  const er = style.rows.length;
  const resolved: { col: { fixed: Span } | { auto: number }; row: { fixed: Span } | { auto: number } }[] = [];
  for (const [k, it] of items.entries()) {
    const col = resolve(it.column, ec, Math.max(1, ec));
    if (typeof col === 'string') return { ok: false, error: { item: k, axis: 'column', kind: col } };
    const row = resolve(it.row, er);
    if (typeof row === 'string') return { ok: false, error: { item: k, axis: 'row', kind: row } };
    resolved.push({ col, row });
  }

  const taken = new Set<string>();
  const free = (c: Span, r: Span) => {
    for (let y = r.start; y < r.end; y++) for (let x = c.start; x < c.end; x++) if (taken.has(`${x},${y}`)) return false;
    return true;
  };
  const take = (c: Span, r: Span) => {
    for (let y = r.start; y < r.end; y++) for (let x = c.start; x < c.end; x++) taken.add(`${x},${y}`);
  };
  const placed: ({ col: Span; row: Span } | null)[] = items.map(() => null);

  // 1. Las que tienen fila y columna.
  resolved.forEach(({ col, row }, k) => {
    if ('fixed' in col && 'fixed' in row) {
      placed[k] = { col: col.fixed, row: row.fixed };
      take(col.fixed, row.fixed);
    }
  });
  // 2. Las que tienen fila y no columna: en su fila, la primera columna libre después de las que este paso ya puso ahí.
  const cursorOfRow = new Map<number, number>();
  resolved.forEach(({ col, row }, k) => {
    if (!('fixed' in row) || 'fixed' in col) return;
    let x = cursorOfRow.get(row.fixed.start) ?? 1;
    while (!free({ start: x, end: x + col.auto }, row.fixed)) x++;
    const c = { start: x, end: x + col.auto };
    placed[k] = { col: c, row: row.fixed };
    take(c, row.fixed);
    cursorOfRow.set(row.fixed.start, c.end);
  });
  // 3. Cuántas columnas tiene la grilla: las explícitas, hasta la última línea usada y el tramo más ancho por ubicar.
  let columns = Math.max(1, ec);
  for (const [k, p] of placed.entries()) {
    if (p) columns = Math.max(columns, p.col.end - 1);
    const col = resolved[k].col;
    if ('fixed' in col) columns = Math.max(columns, col.fixed.end - 1);
    else columns = Math.max(columns, col.auto);
  }
  // 4. Las demás, con el cursor que avanza por filas y nunca vuelve atrás.
  let cx = 1;
  let cy = 1;
  resolved.forEach(({ col, row }, k) => {
    if (placed[k]) return;
    const height = 'fixed' in row ? row.fixed.end - row.fixed.start : row.auto;
    if ('fixed' in col) {
      if (col.fixed.start < cx) cy++;
      cx = col.fixed.start;
      while (!free(col.fixed, { start: cy, end: cy + height })) cy++;
      placed[k] = { col: col.fixed, row: { start: cy, end: cy + height } };
    } else {
      // Como Chromium (medido: css-grid-1 dice que la fila avanza de a una): en cada fila, la caja salta las que ya
      // ocupan esa fila, de una en una. Si la que le estorba empieza en una fila de más abajo, en esa fila no cabe, y la
      // búsqueda sigue en la primera línea en que termina una de las cajas que ocupan la fila actual.
      const others = () => placed.filter((p): p is { col: Span; row: Span } => p !== null);
      const cross = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
      for (;;) {
        let ahead = false;
        let fits = false;
        while (cx + col.auto - 1 <= columns) {
          const c = { start: cx, end: cx + col.auto };
          const here = others().filter((p) => cross(p.col, c) && p.row.start <= cy && cy < p.row.end);
          if (here.length > 0) {
            cx = Math.min(...here.map((p) => p.col.end));
            continue;
          }
          const later = others().filter((p) => cross(p.col, c) && p.row.start > cy && p.row.start < cy + height);
          if (later.length > 0) {
            ahead = true;
            cx = Math.min(...later.map((p) => p.col.end));
            continue;
          }
          fits = true;
          break;
        }
        if (fits) break;
        const ending = others()
          .filter((p) => p.row.start <= cy && cy < p.row.end)
          .map((p) => p.row.end);
        cy = ahead && ending.length > 0 ? Math.min(...ending) : cy + 1;
        cx = 1;
      }
      placed[k] = { col: { start: cx, end: cx + col.auto }, row: { start: cy, end: cy + height } };
    }
    take(placed[k]!.col, placed[k]!.row);
  });

  let rows = Math.max(1, er);
  for (const p of placed) {
    columns = Math.max(columns, p!.col.end - 1);
    rows = Math.max(rows, p!.row.end - 1);
  }
  const [rowGap, colGap] = style.gap;
  const colSizes = sizes(style.columns, columns, width, colGap);
  const rowSizes = sizes(style.rows, rows, height, rowGap);
  const edges = (list: number[], gap: number) => {
    const at = [0];
    for (const s of list) at.push(at[at.length - 1] + s + gap);
    return at;
  };
  const colAt = edges(colSizes, colGap);
  const rowAt = edges(rowSizes, rowGap);
  const extent = (at: number[], gap: number, s: Span) => at[s.end - 1] - gap - at[s.start - 1];
  const boxes = placed.map((p) => ({
    x: colAt[p!.col.start - 1],
    y: rowAt[p!.row.start - 1],
    w: extent(colAt, colGap, p!.col),
    h: extent(rowAt, rowGap, p!.row),
  }));
  return { ok: true, boxes };
}
