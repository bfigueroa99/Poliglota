// Los ocho puzzles de Maquetar, de fácil a difícil: cinco de flexbox (los abre «Flexbox y Grid» de HTML y CSS) y tres
// de grid (los abre el jefe de CSS). En cada uno, las cajas de la bodega tienen que quedar en sus marcas, y cada puzzle
// suma propiedades a las del anterior. Una prueba (puzzles.test.ts) resuelve cada uno con su solución guardada y busca
// soluciones más cortas; la e2e de Maquetar pone esa solución como CSS de verdad en Chromium.

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';
import { parseSheet, valuesOf, type PropId, type Values } from './css';
import { CELL, flexStyle, gridStyle, layoutFlex, layoutGrid, type Box } from './layout';

export interface MaquetarDef extends PuzzleDef {
  /** Qué hay que hacer y qué propiedad es nueva, en mini-markdown. */
  statement: string;
  /** Qué es la bodega: `display: flex` o `display: grid`. */
  mode: 'flex' | 'grid';
  /** El tamaño de la bodega, en px. */
  width: number;
  height: number;
  /** Lo que ya trae la bodega además de `display` y su tamaño, como CSS (el del jugador va después y le gana). */
  preset: string;
  /** Las propiedades que acepta este puzzle. */
  props: readonly PropId[];
  /** Dónde tiene que quedar cada caja (A, B, C…), en px desde la esquina de arriba a la izquierda. */
  targets: readonly Box[];
  /** Las declaraciones de la solución más corta que se conoce (en flexbox, una prueba dice que no hay más cortas). */
  par: number;
  /** Una solución en el par: lo de la bodega y, si hace falta, lo de cada caja. */
  solution: { bodega: string; cajas?: readonly string[] };
  /** Por qué funciona, en mini-markdown: se muestra al resolverlo. */
  explain: string;
}

/** El nombre de la caja `k`: A, B, C… Su clase es la misma letra en minúscula. */
export const boxName = (k: number) => String.fromCharCode(65 + k);

const FLEX: PropId[] = ['justify-content', 'align-items', 'flex-direction', 'gap', 'order', 'flex-wrap', 'align-content'];
const GRID: PropId[] = ['grid-template-columns', 'grid-column', 'grid-row', 'grid-template-rows', 'gap'];

const at = (x: number, y: number, w = CELL, h = CELL): Box => ({ x, y, w, h });

export const MAQUETAR: MaquetarDef[] = [
  {
    id: 'al-centro',
    title: 'Al centro de la fila',
    difficulty: 1,
    statement:
      'Las tres cajas llegaron pegadas a la izquierda. Llévalas al **centro** de la fila, juntas. `justify-content` reparte las cajas a lo largo de la fila.',
    mode: 'flex',
    width: 200,
    height: 200,
    preset: '',
    props: FLEX.slice(0, 1),
    targets: [at(40, 0), at(80, 0), at(120, 0)],
    par: 1,
    solution: { bodega: 'justify-content: center;' },
    explain: 'Sobran 80 px en la fila: `center` deja la mitad a cada lado, 40 px antes de A y 40 después de C.',
  },
  {
    id: 'al-rincon',
    title: 'Al rincón',
    difficulty: 1,
    statement:
      'Lleva las dos cajas al rincón de **abajo a la derecha**. `align-items` las alinea en el otro eje: de arriba abajo, si las cajas van en fila. En los dos, `flex-start` es el comienzo y `flex-end` el final.',
    mode: 'flex',
    width: 200,
    height: 200,
    preset: '',
    props: FLEX.slice(0, 2),
    targets: [at(120, 160), at(160, 160)],
    par: 2,
    solution: { bodega: 'justify-content: flex-end;\nalign-items: flex-end;' },
    explain: 'Una propiedad por eje: `justify-content` mueve las cajas a lo largo de la fila y `align-items` las baja. Ninguna de las dos basta sola.',
  },
  {
    id: 'columna-a-la-derecha',
    title: 'Una columna a la derecha',
    difficulty: 2,
    statement:
      'Apila las tres cajas en el borde derecho: A arriba, C abajo y B justo al medio. `flex-direction: column` pone las cajas una bajo otra, y entonces los ejes se cambian: `justify-content` reparte de arriba abajo. `gap` deja un espacio fijo entre una caja y la siguiente.',
    mode: 'flex',
    width: 200,
    height: 200,
    preset: '',
    props: FLEX.slice(0, 4),
    targets: [at(160, 0), at(160, 80), at(160, 160)],
    par: 3,
    solution: { bodega: 'flex-direction: column;\njustify-content: space-between;\nalign-items: flex-end;' },
    explain:
      'En columna, `justify-content` va de arriba abajo: `space-between` pega A arriba, C abajo y reparte lo que sobra entre las cajas. `align-items: flex-end` las lleva a la derecha. Con `gap: 40px` en vez de `space-between` también quedan ahí.',
  },
  {
    id: 'orden-de-carga',
    title: 'El orden de carga',
    difficulty: 2,
    statement:
      'Las cajas van abajo a la derecha, pero en otro orden: B, C y A, de izquierda a derecha. `order` va en una caja y la cambia de lugar sin tocar el HTML: las cajas se ordenan de menor a mayor `order`, y todas parten en 0.',
    mode: 'flex',
    width: 200,
    height: 200,
    preset: '',
    props: FLEX.slice(0, 5),
    targets: [at(160, 160), at(80, 160), at(120, 160)],
    par: 3,
    solution: { bodega: 'justify-content: flex-end;\nalign-items: flex-end;', cajas: ['order: 1;', '', ''] },
    explain:
      'Con `order: 1`, A queda después de B y C, que siguen en 0. También sale con `flex-direction: row-reverse`, que empieza por la derecha, y `order: 1` en B.',
  },
  {
    id: 'dos-filas',
    title: 'Dos filas con pasillo',
    difficulty: 3,
    statement:
      'Seis cajas en dos filas de tres, con un pasillo de 40 px entre cajas y entre filas, y las dos filas al centro de la bodega. `flex-wrap: wrap` deja que las cajas bajen a otra línea cuando no caben, y `align-content` reparte las líneas en el otro eje.',
    mode: 'flex',
    width: 200,
    height: 200,
    preset: '',
    props: FLEX,
    targets: [at(0, 40), at(80, 40), at(160, 40), at(0, 120), at(80, 120), at(160, 120)],
    par: 3,
    solution: { bodega: 'flex-wrap: wrap;\ngap: 40px;\nalign-content: center;' },
    explain:
      'Con `gap: 40px` caben tres cajas por fila (40 + 40 + 40 + 40 + 40 = 200 px) y `wrap` baja las otras tres. Sin `align-content`, las filas se estiran (`stretch`) hasta llenar el alto, y la segunda queda abajo. `center` las junta al medio.',
  },
  {
    id: 'columnas-a-medida',
    title: 'Columnas a medida',
    difficulty: 2,
    statement:
      'Ahora la bodega es una **grid**. Divídela en tres columnas para que A y C midan 40 px de ancho y B el resto. `grid-template-columns` dice cuánto mide cada columna: en px, o en `fr`, una parte del espacio que queda libre. Cada caja cae en la celda siguiente.',
    mode: 'grid',
    width: 200,
    height: 200,
    preset: '',
    props: GRID.slice(0, 1),
    targets: [at(0, 0, 40, 200), at(40, 0, 120, 200), at(160, 0, 40, 200)],
    par: 1,
    solution: { bodega: 'grid-template-columns: 40px 1fr 40px;' },
    explain: 'Las dos de 40 px dejan 120 libres, y `1fr` los toma todos. También sirve `1fr 3fr 1fr`: cinco partes de 40 px.',
  },
  {
    id: 'una-caja-a-lo-ancho',
    title: 'Una caja a lo ancho',
    difficulty: 2,
    statement:
      'La bodega ya tiene una grilla de 5 × 5 celdas de 40 px. A va en la última fila, desde la segunda columna hasta el final; B ocupa toda la primera columna. `grid-column` y `grid-row` van en una caja y dicen entre qué **líneas** va: la línea 1 está antes de la primera columna, y `2 / 4` va de la línea 2 a la 4. `span 2` ocupa dos celdas desde donde caiga.',
    mode: 'grid',
    width: 200,
    height: 200,
    preset: 'grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(5, 1fr);',
    props: GRID.slice(0, 3),
    targets: [at(40, 160, 160, 40), at(0, 0, 40, 200)],
    par: 3,
    solution: { bodega: '', cajas: ['grid-column: 2 / 6;\ngrid-row: 5;', 'grid-row: 1 / 6;'] },
    explain:
      'Cinco columnas tienen seis líneas: `2 / 6` va de la segunda a la última, igual que `2 / -1` (las negativas cuentan desde el final). B solo dice sus filas: el acomodo automático la pone en la primera columna libre.',
  },
  {
    id: 'bodega-completa',
    title: 'La bodega completa',
    difficulty: 3,
    statement:
      'Arma la grilla entera: tres columnas iguales con un pasillo de 40 px entre columnas y entre filas. A ocupa dos columnas de la primera fila, B toda la columna de la derecha, y C cae sola en la celda libre que sigue.',
    mode: 'grid',
    width: 200,
    height: 200,
    preset: '',
    props: GRID,
    targets: [at(0, 0, 120, 40), at(160, 0, 40, 200), at(0, 80)],
    par: 4,
    solution: { bodega: 'grid-template-columns: repeat(3, 1fr);\ngap: 40px;', cajas: ['grid-column: span 2;', 'grid-row: span 3;', ''] },
    explain:
      'Tres columnas de `1fr` con dos pasillos de 40 px miden 40 px cada una. Las filas no hace falta declararlas: B pide tres, la grilla las crea y, sin plantilla, se estiran hasta llenar el alto. A cruza un pasillo (40 + 40 + 40 = 120 px) y C toma la primera celda libre, en la segunda fila.',
  },
];

/** Cuántas cajas tiene un puzzle. */
export const boxesOf = (p: MaquetarDef) => p.targets.length;

/** Lo que dice el tablero de lo que escribió el jugador. */
export interface Evaluation {
  /** El primer problema, con dónde está; si hay, el puzzle no se puede dar por resuelto. */
  error: string | null;
  /** Dónde quedan las cajas con las declaraciones buenas (como haría el navegador, que salta las malas). */
  boxes: Box[];
  /** Cuántas declaraciones buenas escribió, en la bodega y en las cajas. */
  used: number;
  /** Si cada caja quedó en su marca. */
  inPlace: boolean[];
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
export const sameBox = (a: Box, b: Box) => near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);

const columnas = (n: number) => (n <= 1 ? '1 columna' : `${n} columnas`);

/** Dónde quedan las cajas y qué falla, con el CSS de la bodega y el de cada caja (vacío si no escribió nada). */
export function evaluate(puzzle: MaquetarDef, bodega: string, cajas: readonly string[]): Evaluation {
  const n = boxesOf(puzzle);
  const preset = parseSheet(puzzle.preset, 'bodega', ['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'grid-template-columns', 'grid-template-rows']);
  const mine = parseSheet(bodega, 'bodega', puzzle.props);
  const perBox = Array.from({ length: n }, (_, k) => parseSheet(cajas[k] ?? '', 'caja', puzzle.props));
  let error = mine.error ? `En la bodega: ${mine.error}` : null;
  perBox.forEach((s, k) => {
    if (!error && s.error) error = `En la caja ${boxName(k)}: ${s.error}`;
  });
  const container: Partial<Values> = valuesOf([...preset.decls, ...mine.decls]);
  const items = perBox.map((s) => valuesOf(s.decls));
  const used = mine.decls.length + perBox.reduce((m, s) => m + s.decls.length, 0);
  let boxes: Box[];
  if (puzzle.mode === 'flex') {
    boxes = layoutFlex(flexStyle(container), items.map((v) => v.order ?? 0), puzzle.width, puzzle.height);
  } else {
    const style = gridStyle(container);
    const placements = items.map((v) => ({ column: v['grid-column'], row: v['grid-row'] }));
    let r = layoutGrid(style, placements, puzzle.width, puzzle.height);
    if (!r.ok) {
      const { item, axis, kind } = r.error;
      error ??= kind === 'before'
        ? `En la caja ${boxName(item)}: esa línea cae antes de la primera ${axis === 'column' ? 'columna' : 'fila'}, y aquí la grilla no crece hacia atrás. Cuenta las líneas desde 1.`
        : `En la caja ${boxName(item)}: esa caja se sale por la derecha de la grilla, que tiene ${columnas(style.columns.length)}. Aquí la grilla no agrega columnas: la última línea es la ${Math.max(1, style.columns.length) + 1}.`;
    }
    // La caja que falla queda donde la deja el acomodo automático; las demás, en sus líneas.
    while (!r.ok) {
      placements[r.error.item] = { column: undefined, row: undefined };
      r = layoutGrid(style, placements, puzzle.width, puzzle.height);
    }
    boxes = r.boxes;
  }
  return { error, boxes, used, inPlace: boxes.map((b, k) => sameBox(b, puzzle.targets[k])) };
}

export function starsFor(used: number, par: number): 1 | 2 | 3 {
  if (used <= par) return 3;
  return used <= par + 2 ? 2 : 1;
}

export function maquetarResult(used: number, par: number): PuzzleResult {
  return { stars: starsFor(used, par), detail: `${plural(used, 'declaración', 'declaraciones')} (par ${par})` };
}
