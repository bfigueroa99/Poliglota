// Los puzzles de la Fábrica, de menor a mayor dificultad. Cada uno practica una idea de programación y trae una
// solución de referencia en JavaScript que las pruebas corren (puzzles.test.ts): el `par` es lo que cuesta la fábrica
// que arma esa solución, y la prueba verifica que cumple el pedido a tiempo. Los ids son parte de la clave del
// progreso guardado: no se renombran.

import type { PuzzleDef } from '../types';
import type { FactoryDef } from './sim';

export interface FabricaDef extends PuzzleDef, FactoryDef {
  /** Qué pide la nave: una o dos oraciones. */
  story: string;
  /** La idea de programación que practica. */
  idea: string;
  /** Lo que aparece en este puzzle (todo funciona desde el primero). */
  fresh: string[];
  /** Una pista corta, en mini-markdown. */
  tip: string;
  /** Lo que cuesta la fábrica de la solución de referencia: tres estrellas costando eso o menos. */
  par: number;
  /** La solución de referencia, en JavaScript. No se muestra: la corren las pruebas. */
  solution: string;
}

/** Una fila de cintas: `n` casillas desde (x, y) hacia `dir`. La comparten varias soluciones. */
const LINE = `
const STEP = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
function line(x, y, dir, n) {
  const [dx, dy] = STEP[dir];
  for (let i = 0; i < n; i++) place('belt', x + dx * i, y + dy * i, dir);
}
`;

export const HOW_TO = [
  'La cubierta de producción de la nave espera un pedido. **Tu programa arma la fábrica**: pone cintas y máquinas en ' +
    'la grilla. Cuando termina, la fábrica corre sola y tú la ves trabajar.',
  '',
  '- **Elige el lenguaje.** JavaScript, TypeScript y Python corren aquí mismo. Cualquier otro (Rust, Go, C, Bash, ' +
    'Ruby…) corre en tu computador con el puente: le habla por la entrada y la salida estándar, una línea por orden.',
  '- **Las fuentes** (`S`) entregan materia prima a la casilla hacia donde miran, cada tantos tics. **La bodega** ' +
    '(`R`) recibe lo que le llegue. Lo que llega a la bodega cuenta para el pedido.',
  '- **Una cinta** lleva una pieza a la vez, una casilla por tic, hacia donde mira. Recibe por atrás y por los ' +
    'costados, nunca por el frente. Si adelante no hay lugar, la pieza espera.',
  '- **Las máquinas** reciben por cualquier lado y entregan hacia donde miran. El horno hace metal con mineral; la ' +
    'prensa, láminas con metal; la mezcladora, aleación (metal y hielo) o módulos (lámina y aleación).',
  '- **El norte está arriba.** `x` crece hacia el este e `y` hacia el sur, desde 0 en la esquina de arriba a la ' +
    'izquierda.',
  '- **Estrellas:** tres si cumples el pedido a tiempo costando el par o menos; dos si te pasas por poco (hasta un ' +
    '30 %); una si lo cumples. Una cinta cuesta 1; un horno o una prensa, 4; una mezcladora, 6.',
].join('\n');

export const FABRICA: FabricaDef[] = [
  {
    id: 'primera-cinta',
    title: 'Primera cinta',
    difficulty: 1,
    story: 'La mina de la proa ya saca mineral, pero no hay cómo llevarlo a la bodega: siete casillas de piso vacío.',
    idea: 'Repetir',
    fresh: ['place', 'la cinta'],
    tip: 'Pon una cinta hacia el este en cada casilla entre la mina y la bodega. Un bucle lo dice en una línea.',
    rows: ['S.......R'],
    sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 2 }],
    goal: { item: 'ore', count: 5 },
    ticks: 25,
    par: 7,
    solution: `
for (let x = 1; x <= 7; x++) place('belt', x, 0, 'east');
`,
  },
  {
    id: 'doblar-la-esquina',
    title: 'Doblar la esquina',
    difficulty: 1,
    story: 'Esta vez la bodega queda al otro lado de un tabique. El mineral tiene que dar la vuelta.',
    idea: 'Funciones con parámetros',
    fresh: ['size'],
    tip: 'Tres tramos rectos. Escribe una función `line(x, y, dir, n)` que ponga `n` cintas y úsala tres veces. En ' +
      'cada esquina, la cinta mira hacia donde sigue el camino.',
    rows: ['S.....', '#####.', '#####.', 'R.....'],
    sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 2 }],
    goal: { item: 'ore', count: 4 },
    ticks: 30,
    par: 12,
    solution: `${LINE}
line(1, 0, 'east', 4);
line(5, 0, 'south', 3);
line(5, 3, 'west', 5);
`,
  },
  {
    id: 'el-primer-horno',
    title: 'El primer horno',
    difficulty: 1,
    story: 'La bodega ya no quiere mineral: quiere metal. Un horno lo funde en 2 tics.',
    idea: 'Secuencia',
    fresh: ['el horno'],
    tip: 'Un horno recibe por cualquier lado y entrega hacia donde mira. Puede ir pegado a la mina.',
    rows: ['S......R'],
    sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 2 }],
    goal: { item: 'metal', count: 4 },
    ticks: 25,
    par: 9,
    solution: `
place('smelter', 1, 0, 'east');
for (let x = 2; x <= 6; x++) place('belt', x, 0, 'east');
`,
  },
  {
    id: 'dos-minas',
    title: 'Dos minas, una bodega',
    difficulty: 2,
    story: 'Dos minas lentas y un pedido apurado: con una sola no alcanza el tiempo.',
    idea: 'Juntar caminos',
    fresh: ['tile'],
    tip: 'Una cinta también recibe por los costados: dos caminos pueden juntarse en uno. `tile(x, y)` te dice qué hay ' +
      'en una casilla, también dónde están las minas.',
    rows: ['S.......', '........', 'S......R'],
    sources: [
      { x: 0, y: 0, item: 'ore', dir: 'east', every: 4 },
      { x: 0, y: 2, item: 'ore', dir: 'east', every: 4 },
    ],
    goal: { item: 'ore', count: 10 },
    ticks: 32,
    par: 8,
    solution: `
place('belt', 1, 0, 'south');
place('belt', 1, 1, 'south');
for (let x = 1; x <= 6; x++) place('belt', x, 2, 'east');
`,
  },
  {
    id: 'tres-minas',
    title: 'Tres minas',
    difficulty: 2,
    story: 'Tres minas en fila y un pedido grande de metal. Un horno solo no da abasto.',
    idea: 'Recorrer con listas',
    fresh: ['varios hornos'],
    tip: 'Busca las minas recorriendo la columna con `tile` y guárdalas en una lista. Después, a cada una su horno, ' +
      'y que los caminos se junten antes de la bodega.',
    rows: ['S......', '.......', 'S.....R', '.......', 'S......'],
    sources: [
      { x: 0, y: 0, item: 'ore', dir: 'east', every: 2 },
      { x: 0, y: 2, item: 'ore', dir: 'east', every: 2 },
      { x: 0, y: 4, item: 'ore', dir: 'east', every: 2 },
    ],
    goal: { item: 'metal', count: 15 },
    ticks: 30,
    par: 20,
    solution: `
const { height } = size();
const mines = [];
for (let y = 0; y < height; y++) if (tile(0, y).kind === 'source') mines.push(y);
const mid = 2;
for (const y of mines) {
  place('smelter', 1, y, 'east');
  // Cada horno manda su metal a la fila de la bodega por la columna 2.
  for (let yy = y; yy !== mid; yy += yy < mid ? 1 : -1) place('belt', 2, yy, yy < mid ? 'south' : 'north');
}
for (let x = 2; x <= 5; x++) place('belt', x, mid, 'east');
`,
  },
  {
    id: 'aleacion',
    title: 'Aleación',
    difficulty: 2,
    story: 'El casco necesita aleación: metal con hielo. La mezcladora espera las dos cosas y tarda 3 tics.',
    idea: 'Dos cadenas que se juntan',
    fresh: ['la mezcladora'],
    tip: 'La mezcladora lleva su receta: `place("mixer", x, y, dir, "alloy")`. Llévale el metal por un lado y el hielo ' +
      'por otro.',
    rows: ['S......', '.......', 'S.....R'],
    sources: [
      { x: 0, y: 0, item: 'ore', dir: 'east', every: 3 },
      { x: 0, y: 2, item: 'ice', dir: 'east', every: 3 },
    ],
    goal: { item: 'alloy', count: 4 },
    ticks: 35,
    par: 17,
    solution: `
place('smelter', 1, 0, 'east');
place('belt', 2, 0, 'east');
place('belt', 3, 0, 'south');
place('belt', 3, 1, 'south');
place('belt', 1, 2, 'east');
place('belt', 2, 2, 'east');
place('mixer', 3, 2, 'east', 'alloy');
place('belt', 4, 2, 'east');
place('belt', 5, 2, 'east');
`,
  },
  {
    id: 'rodear-los-muros',
    title: 'Rodear los muros',
    difficulty: 3,
    story: 'La sección vieja de la cubierta está llena de muros. Cada cinta de más cuesta: hay que llegar por el camino ' +
      'más corto.',
    idea: 'Búsqueda en anchura',
    fresh: ['los muros'],
    tip: 'Arma el mapa con `tile(x, y)` (`kind` es `wall` en un muro) y busca el camino más corto desde la salida de la ' +
      'mina hasta la bodega con una búsqueda en anchura (BFS). Después, cada cinta mira hacia la siguiente.',
    rows: ['S..#....', '##.#.##.', '...#..#.', '.#####..', '.....#.#', '####...R'],
    sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 3 }],
    goal: { item: 'ore', count: 4 },
    ticks: 40,
    par: 15,
    solution: `
const { width, height } = size();
let receiver = null;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (tile(x, y).kind === 'receiver') receiver = [x, y];
const DIRS = [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]];
const start = [1, 0];
const prev = new Map([[start.join(','), null]]);
const queue = [start];
while (queue.length) {
  const [x, y] = queue.shift();
  for (const [dir, dx, dy] of DIRS) {
    const nx = x + dx;
    const ny = y + dy;
    const key = nx + ',' + ny;
    const t = tile(nx, ny);
    if (!t || prev.has(key) || (t.kind !== 'floor' && t.kind !== 'receiver')) continue;
    prev.set(key, [x, y, dir]);
    if (t.kind === 'receiver') { queue.length = 0; break; }
    queue.push([nx, ny]);
  }
}
// Del final hacia atrás: cada casilla del camino recibe la dirección hacia la siguiente.
let at = receiver.join(',');
while (prev.get(at)) {
  const [x, y, dir] = prev.get(at);
  place('belt', x, y, dir);
  at = x + ',' + y;
}
`,
  },
  {
    id: 'linea-de-montaje',
    title: 'Línea de montaje',
    difficulty: 3,
    story: 'El pedido grande: módulos. Un módulo es una lámina con una aleación. Dos minas de mineral, un pozo de ' +
      'hielo y toda la cadena por armar.',
    idea: 'Diseño modular',
    fresh: ['la prensa', 'los módulos'],
    tip: 'Piensa en partes: una función arma la cadena de láminas (horno y prensa), otra la de aleación, y una última ' +
      'mezcladora con la receta `"module"` las junta.',
    rows: ['S........', '.........', 'S........', '.........', 'S.......R'],
    sources: [
      { x: 0, y: 0, item: 'ore', dir: 'east', every: 4 },
      { x: 0, y: 2, item: 'ore', dir: 'east', every: 4 },
      { x: 0, y: 4, item: 'ice', dir: 'east', every: 4 },
    ],
    goal: { item: 'module', count: 3 },
    ticks: 45,
    par: 41,
    solution: `${LINE}
function plates() {
  place('smelter', 1, 0, 'east');
  place('press', 2, 0, 'east');
  line(3, 0, 'east', 4);
  line(7, 0, 'south', 4);
}
function alloy() {
  place('smelter', 1, 2, 'east');
  line(2, 2, 'east', 2);
  line(4, 2, 'south', 2);
  line(1, 4, 'east', 3);
  place('mixer', 4, 4, 'east', 'alloy');
}
plates();
alloy();
line(5, 4, 'east', 2);
place('mixer', 7, 4, 'east', 'module');
`,
  },
];
