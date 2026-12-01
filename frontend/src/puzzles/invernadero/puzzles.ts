// Los puzzles del Invernadero, de menor a mayor dificultad. Cada uno practica una idea de programación y trae una
// solución de referencia en JavaScript que las pruebas corren (puzzles.test.ts): el `par` es lo que gasta esa
// solución, y en el último lo confirma un buscador que prueba todos los órdenes posibles. Los ids son parte de la
// clave del progreso guardado: no se renombran.

import type { PuzzleDef } from '../types';
import type { BayDef } from './sim';

export interface InvernaderoDef extends PuzzleDef, BayDef {
  /** Qué pasa en la bahía: una o dos oraciones. */
  story: string;
  /** La idea de programación que practica. */
  idea: string;
  /** Las órdenes que aparecen en este puzzle (todas funcionan desde el primero). */
  fresh: string[];
  /** Una pista corta, en mini-markdown. */
  tip: string;
  /** Batería que gasta la solución de referencia: tres estrellas dentro de él. */
  par: number;
  /** La solución de referencia, en JavaScript. No se muestra: la corren las pruebas. */
  solution: string;
}

/** Recorrer la grilla en zigzag, ida y vuelta, haciendo algo en cada casilla. Lo comparten varias soluciones. */
const PATROL = `
const { width, height } = size();
const path = [];
for (let y = 0; y < height; y++) {
  for (let i = 0; i < width; i++) path.push([y % 2 === 0 ? i : width - 1 - i, y]);
}
function step(from, to) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  move(x2 > x1 ? 'east' : x2 < x1 ? 'west' : y2 > y1 ? 'south' : 'north');
}
function patrol(visit, done) {
  let i = 0;
  let d = 1;
  while (!done()) {
    visit(i);
    if (done()) break;
    if (i + d < 0 || i + d >= path.length) d = -d;
    step(path[i], path[i + d]);
    i += d;
  }
}
`;

export const HOW_TO = [
  'El bot de mantenimiento cuida la bahía de cultivo de la nave. **Tú escribes su programa**: el bot lo sigue al pie ' +
    'de la letra y tú lo ves trabajar.',
  '',
  '- **Elige el lenguaje.** JavaScript, TypeScript y Python corren aquí mismo. Cualquier otro (Rust, Go, C, Bash, ' +
    'Ruby…) corre en tu computador con el puente: el bot le habla por la entrada y la salida estándar, una línea por ' +
    'orden.',
  '- **Actuar gasta batería; mirar es gratis.** Moverse, sembrar, cosechar, regar y esperar gastan 1 cada una y ' +
    'dejan pasar un tic. `look()`, `cell(x, y)`, `pos()` y las demás lecturas no gastan nada.',
  '- **Las plantas maduran con el tiempo**: la lechuga en 5 tics, el hongo en 7 y el tomate en 10. Cosechar una que ' +
    'no está madura la pierde.',
  '- **El norte está arriba.** El bot empieza en el muelle, arriba a la izquierda: `x` crece hacia el este e `y` ' +
    'hacia el sur. Los bordes y los pilares no se cruzan.',
  '- **Estrellas:** tres si cumples la meta dentro del par de batería; dos si te pasas por poco (hasta un 30 %); una ' +
    'si la cumples con la batería que hay.',
].join('\n');

export const INVERNADERO: InvernaderoDef[] = [
  {
    id: 'primera-fila',
    title: 'Primera fila',
    difficulty: 1,
    story: 'La primera fila de lechugas ya está lista y el comedor espera. El bot está en el muelle, al oeste de la fila.',
    idea: 'Repetir',
    fresh: ['move', 'harvest'],
    tip: 'Moverse al este y cosechar, cinco veces. Un bucle lo dice en tres líneas.',
    rows: ['.LLLLL'],
    start: { x: 0, y: 0 },
    goal: { lettuce: 5 },
    battery: 30,
    par: 10,
    solution: `
for (let i = 0; i < 5; i++) {
  move('east');
  harvest();
}
`,
  },
  {
    id: 'bandeja-completa',
    title: 'La bandeja completa',
    difficulty: 1,
    story: 'Una bandeja entera de lechugas maduras, de cuatro por cuatro. El bot parte sobre la primera.',
    idea: 'Bucles anidados',
    fresh: ['size', 'pos'],
    tip: 'Recorre fila por fila. Si al terminar una fila bajas y vuelves en sentido contrario (en zigzag), no gastas ' +
      'batería en regresar.',
    rows: ['LLLL', 'LLLL', 'LLLL', 'LLLL'],
    start: { x: 0, y: 0 },
    goal: { lettuce: 16 },
    battery: 70,
    par: 31,
    solution: `
const { width, height } = size();
for (let y = 0; y < height; y++) {
  for (let i = 0; i < width; i++) {
    harvest();
    if (i < width - 1) move(y % 2 === 0 ? 'east' : 'west');
  }
  if (y < height - 1) move('south');
}
`,
  },
  {
    id: 'sembrar-y-esperar',
    title: 'Sembrar y esperar',
    difficulty: 1,
    story: 'Las bandejas están vacías. Hay semillas de sobra, pero una lechuga tarda 5 tics en madurar.',
    idea: 'Condiciones',
    fresh: ['plant', 'look'],
    tip: 'En cada casilla, `look()` te dice qué hay: si está madura, cosecha; si quedó vacía, siembra. Después sigue ' +
      'recorriendo.',
    rows: ['...', '...', '...'],
    start: { x: 0, y: 0 },
    goal: { lettuce: 12 },
    battery: 120,
    par: 53,
    solution: `${PATROL}
patrol(() => {
  if (look().state === 'ripe') harvest();
  if (!look().crop) plant('lettuce');
}, () => need('lettuce') === 0);
`,
  },
  {
    id: 'solo-lo-maduro',
    title: 'Solo lo maduro',
    difficulty: 2,
    story: 'Los tomates se sembraron en días distintos: unos están listos y otros no. Arrancar uno verde es perderlo.',
    idea: 'Condición y espera',
    fresh: ['wait', 'need'],
    tip: 'Cosecha solo lo que `look()` marca como `ripe`. `look().left` dice cuántos tics le faltan a una planta.',
    rows: ['ttttt', 'ttttt', 'ttttt', 'ttttt', 'ttttt'],
    ages: ['a3a6a', '8a2a9', 'a5a4a', '1a7a3', 'a8a2a'],
    start: { x: 0, y: 0 },
    goal: { tomato: 25 },
    battery: 160,
    par: 72,
    solution: `${PATROL}
patrol(() => {
  if (look().state === 'ripe') harvest();
}, () => need('tomato') === 0);
`,
  },
  {
    id: 'hongos-a-la-sombra',
    title: 'Hongos a la sombra',
    difficulty: 2,
    story: 'El comedor pide lechugas y hongos. Los hongos solo crecen en las bandejas a la sombra; las lechugas, solo con luz.',
    idea: 'Funciones',
    fresh: ['la sombra'],
    tip: 'Escribe una función que decida qué sembrar según `look().floor`: `dark` es sombra y `tray` es bandeja con luz.',
    rows: ['..::', '..::', '::..', '::..'],
    start: { x: 0, y: 0 },
    goal: { lettuce: 6, mushroom: 6 },
    battery: 140,
    par: 66,
    solution: `${PATROL}
function seedFor(floor) {
  return floor === 'dark' ? 'mushroom' : 'lettuce';
}
patrol(() => {
  if (look().state === 'ripe') harvest();
  const here = look();
  if (!here.crop && need(seedFor(here.floor)) > 0) plant(seedFor(here.floor));
}, () => need('lettuce') === 0 && need('mushroom') === 0);
`,
  },
  {
    id: 'turno-de-riego',
    title: 'Turno de riego',
    difficulty: 2,
    story: 'Se cortó el riego automático: los tomates solo crecen con agua. Cada riego alcanza para 5 tics de ' +
      'crecimiento y el tanque del bot carga 6. Se recarga en el muelle.',
    idea: 'Estado',
    fresh: ['water', 'refill', 'tank'],
    tip: 'Riega lo que tenga `water` en 0 y lleve la cuenta del tanque con `tank()`. Cuando se vacíe, vuelve al muelle ' +
      'y recarga con `refill()`.',
    rows: ['.ttt', 'tttt', 'tttt'],
    start: { x: 0, y: 0 },
    goal: { tomato: 8 },
    battery: 220,
    par: 114,
    rules: { water: { tank: 6, fill: 5 } },
    solution: `${PATROL}
patrol((i) => {
  if (i === 0) refill();
  const here = look();
  if (here.state === 'ripe') harvest();
  else if (here.state === 'growing' && here.water === 0 && tank() > 0) water();
}, () => need('tomato') === 0);
`,
  },
  {
    id: 'plaga-en-la-bahia',
    title: 'Plaga en la bahía',
    difficulty: 3,
    story: 'Dos tomates amanecieron con plaga. Cada 10 tics, la plaga salta a las plantas vecinas, y una planta con plaga ' +
      'no sirve: hay que sacarla antes de que se coma la bahía.',
    idea: 'Recorrer la grilla con listas',
    fresh: ['cell'],
    tip: '`cell(x, y)` mira cualquier casilla sin moverte. Junta en una lista las que tienen plaga (`state` es `pest`), ' +
      've a la más cercana y sácala con `harvest()`. Después, a cosechar.',
    rows: ['tttttt', 'ttttxt', 'tttttt', 'tttttt', 'ttxttt', 'tttttt'],
    ages: ['3a5a7a', 'a4a6-a', '6a3a5a', 'a7a2a4', '5a-a6a', 'a3a7a5'],
    start: { x: 0, y: 0 },
    goal: { tomato: 24 },
    battery: 160,
    par: 76,
    rules: { pests: { every: 10 } },
    solution: `
const { width, height } = size();
function goTo(tx, ty) {
  let { x, y } = pos();
  while (x !== tx) { move(tx > x ? 'east' : 'west'); x += tx > x ? 1 : -1; }
  while (y !== ty) { move(ty > y ? 'south' : 'north'); y += ty > y ? 1 : -1; }
}
function nearest(state) {
  const { x, y } = pos();
  let best = null;
  for (let cy = 0; cy < height; cy++) {
    for (let cx = 0; cx < width; cx++) {
      if (cell(cx, cy).state !== state) continue;
      const d = Math.abs(cx - x) + Math.abs(cy - y);
      if (!best || d < best.d) best = { x: cx, y: cy, d };
    }
  }
  return best;
}
while (need('tomato') > 0) {
  const target = nearest('pest') ?? nearest('ripe');
  if (!target) { wait(); continue; }
  goTo(target.x, target.y);
  harvest();
}
`,
  },
  {
    id: 'ruta-entre-pilares',
    title: 'Ruta entre pilares',
    difficulty: 3,
    story: 'En la sección vieja de la bahía hay pilares por todas partes, y seis lechugas maduras repartidas entre ' +
      'ellos. La batería no alcanza para dar vueltas.',
    idea: 'Búsqueda en anchura',
    fresh: ['los pilares'],
    tip: 'Con `cell(x, y)` puedes armar el mapa (`floor` es `pillar` donde hay un pilar). Una búsqueda en anchura (BFS) ' +
      'desde donde estás da el camino más corto a cada casilla. ¿Y en qué orden conviene visitarlas?',
    rows: ['.#....#L', '.#.##.#.', '...#L...', '##.#.##.', 'L..#....', '.#.##.#L', '.#..L.#.', '...##..L'],
    start: { x: 0, y: 0 },
    goal: { lettuce: 6 },
    battery: 72,
    par: 36,
    solution: `
const { width, height } = size();
const open = (x, y) => x >= 0 && y >= 0 && x < width && y < height && cell(x, y).floor !== 'pillar';
const DIRS = [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]];
// Desde una casilla: la distancia y el camino (las direcciones) a todas las demás.
function bfs(sx, sy) {
  const paths = new Map([[sx + ',' + sy, []]]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dir, dx, dy] of DIRS) {
      const key = (x + dx) + ',' + (y + dy);
      if (!open(x + dx, y + dy) || paths.has(key)) continue;
      paths.set(key, [...paths.get(x + ',' + y), dir]);
      queue.push([x + dx, y + dy]);
    }
  }
  return paths;
}
const targets = [];
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (cell(x, y).state === 'ripe') targets.push([x, y]);
const start = pos();
const points = [[start.x, start.y], ...targets];
const routes = points.map(([x, y]) => bfs(x, y));
const dist = (a, b) => routes[a].get(points[b][0] + ',' + points[b][1]).length;
// Todos los órdenes posibles: con seis lechugas son 720, nada para un computador.
let best = null;
function search(at, left, order, length) {
  if (best && length >= best.length) return;
  if (left.length === 0) { best = { order, length }; return; }
  for (const next of left) search(next, left.filter((n) => n !== next), [...order, next], length + dist(at, next));
}
search(0, targets.map((_, i) => i + 1), [], 0);
let at = 0;
for (const next of best.order) {
  for (const dir of routes[at].get(points[next][0] + ',' + points[next][1])) move(dir);
  harvest();
  at = next;
}
`,
  },
];
