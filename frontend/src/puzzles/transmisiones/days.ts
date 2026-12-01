// Las Transmisiones: doce acertijos, uno por día del 1 al 12 de diciembre. Cada día trae sus dos enunciados, un
// ejemplo con sus respuestas, el generador que arma la entrada de cada dispositivo y las soluciones de referencia con
// las que la app compara lo que entrega el jugador (las prueba days.test.ts). Los ids son parte de la clave del
// progreso guardado: no se renombran.

import type { Rng } from '../codigo/rng';
import type { TransmisionDef } from './types';

// ---------------------------------------------------------------------------------------------------------------
// Ayudas comunes

/** Las líneas con algo de una entrada, sin el «\r» de Windows ni espacios a los lados. */
function linesOf(input: string): string[] {
  return input
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function sum(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

/** Junta las líneas de un enunciado. */
const md = (...lines: string[]): string => lines.join('\n');

/** El ejemplo como bloque de código, sin colores de ningún lenguaje. */
const block = (text: string): string => '```plain\n' + text + '\n```';

/** `count` nombres distintos hechos con `make`, que no choquen con los de `taken`. */
function uniqueNames(rng: Rng, count: number, make: (rng: Rng) => string, taken: readonly string[] = []): string[] {
  const seen = new Set(taken);
  const out: string[] = [];
  while (out.length < count) {
    const name = make(rng);
    if (seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** Un nombre en mayúsculas que se puede leer en voz alta (KORA, VELIS, TUM…): sílabas de consonante y vocal. */
function syllableName(rng: Rng, minSyllables: number, maxSyllables: number): string {
  const consonants = 'BCDFGKLMNPRSTVZ';
  const vowels = 'AEIOU';
  let name = '';
  const n = rng.int(minSyllables, maxSyllables);
  for (let i = 0; i < n; i++) name += rng.pick([...consonants]) + rng.pick([...vowels]);
  if (rng.chance(0.4)) name += rng.pick([...'LNRS']);
  return name;
}

/** Las cuatro direcciones de una grilla: arriba, abajo, izquierda y derecha. */
const STEPS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

// ---------------------------------------------------------------------------------------------------------------
// Día 1. Bancos de baterías: máximos y rangos por línea.

const EXAMPLE_BATERIAS = ['12,7,30,4', '5,5,9', '41', '8,3,15,2,11', '19,23'].join('\n');

function parseBanks(input: string): number[][] {
  return linesOf(input).map((line) => line.split(',').map((charge) => Number(charge.trim())));
}

// ---------------------------------------------------------------------------------------------------------------
// Día 2. Registro de compuertas: un conjunto que cambia línea a línea.

const EXAMPLE_COMPUERTAS = [
  'abre A7',
  'abre B2',
  'abre A7',
  'cierra C4',
  'abre C4',
  'abre E5',
  'cierra A7',
  'abre D1',
  'cierra B2',
  'cierra E5',
].join('\n');

/** Recorre el registro: cuántas compuertas quedan abiertas al final y cuántas hubo abiertas a la vez, como mucho. */
function replayGates(input: string): { open: number; most: number } {
  const open = new Set<string>();
  let most = 0;
  for (const line of linesOf(input)) {
    const [verb, gate] = line.split(/\s+/);
    if (verb === 'abre') open.add(gate);
    else if (verb === 'cierra') open.delete(gate);
    most = Math.max(most, open.size);
  }
  return { open: open.size, most };
}

function generateGates(rng: Rng): string {
  const letters = [...'ABCDEFGHJKLMNPRSTUVWXYZ'];
  const pool = uniqueNames(rng, rng.int(150, 350), (r) => `${r.pick(letters)}${r.int(1, 99)}`);
  const total = rng.int(900, 1400);
  // Primero se abren más de las que se cierran y después al revés: el máximo queda a mitad del registro.
  const turn = Math.floor(total * (0.35 + 0.4 * rng.float()));
  const before = 0.62 + 0.1 * rng.float();
  const after = 0.38 + 0.1 * rng.float();
  const open = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < total; i++) {
    const opening = rng.chance(i < turn ? before : after);
    const useful = pool.filter((gate) => open.has(gate) !== opening);
    // Casi siempre una orden que cambia algo; a veces una repetida, que no cambia nada.
    const gate = useful.length > 0 && rng.chance(0.85) ? rng.pick(useful) : rng.pick(pool);
    if (opening) open.add(gate);
    else open.delete(gate);
    out.push(`${opening ? 'abre' : 'cierra'} ${gate}`);
  }
  return out.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 3. Paneles solares: vecinos en una grilla y regiones conexas.

const EXAMPLE_PANELES = ['112321', '198410', '234556', '101789', '676012'].join('\n');

function parseDigits(input: string): number[][] {
  return linesOf(input).map((line) => [...line].map(Number));
}

function countPeaks(grid: number[][]): number {
  let peaks = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const v = grid[r][c];
      const higher = STEPS.every(([dr, dc]) => {
        const n = grid[r + dr]?.[c + dc];
        return n === undefined || v > n;
      });
      if (higher) peaks++;
    }
  }
  return peaks;
}

/** El tamaño de la región más grande de casillas con valor ≥ 5, unidas por los lados. */
function largestBrightRegion(grid: number[][]): number {
  const seen = grid.map((row) => row.map(() => false));
  let best = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (seen[r][c] || grid[r][c] < 5) continue;
      seen[r][c] = true;
      const queue: [number, number][] = [[r, c]];
      let size = 0;
      while (queue.length > 0) {
        const [qr, qc] = queue.pop()!;
        size++;
        for (const [dr, dc] of STEPS) {
          const nr = qr + dr;
          const nc = qc + dc;
          const v = grid[nr]?.[nc];
          if (v !== undefined && v >= 5 && !seen[nr][nc]) {
            seen[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }
      best = Math.max(best, size);
    }
  }
  return best;
}

function generatePanels(rng: Rng): string {
  const width = rng.int(40, 75);
  const height = rng.int(40, 75);
  // Cuántos paneles brillan (≥ 5) cambia de una nave a otra: así cambia el tamaño de las regiones.
  const bright = 0.44 + 0.12 * rng.float();
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    let row = '';
    for (let c = 0; c < width; c++) row += rng.chance(bright) ? rng.int(5, 9) : rng.int(0, 4);
    rows.push(row);
  }
  return rows.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 4. Inventario de la bodega: agrupar y sumar por clave.

const EXAMPLE_BODEGA = [
  'tornillo-4 40',
  'filtro-2 75',
  'cable-9 30',
  'tornillo-4 70',
  'junta-1 12',
  'filtro-2 30',
  'cable-9 50',
  'junta-1 9',
  'tornillo-4 5',
].join('\n');

function stockTotals(input: string): number[] {
  const totals = new Map<string, number>();
  for (const line of linesOf(input)) {
    const [item, amount] = line.split(/\s+/);
    totals.set(item, (totals.get(item) ?? 0) + Number(amount));
  }
  return [...totals.values()];
}

function generateStock(rng: Rng): string {
  const nouns = [
    'tornillo', 'tuerca', 'filtro', 'cable', 'junta', 'fusible', 'sensor', 'manguera', 'resorte', 'engranaje',
    'brida', 'arandela', 'chip', 'antena', 'lente', 'panel', 'ventilador', 'rodamiento', 'cadena', 'polea', 'perno',
    'clavija', 'sello', 'diodo', 'bobina', 'motor', 'bateria', 'valvula', 'tubo', 'placa',
  ];
  const items = uniqueNames(rng, rng.int(120, 300), (r) => `${r.pick(nouns)}-${r.int(1, 99)}`);
  // Cuánto llega en cada entrega cambia de una nave a otra: así cambia cuántos objetos pasan de 100.
  const largest = rng.int(40, 70);
  const lines: string[] = [];
  for (const item of items) {
    const times = rng.int(1, 6);
    for (let i = 0; i < times; i++) lines.push(`${item} ${rng.int(1, largest)}`);
  }
  return rng.shuffle(lines).join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 5. La pila de carga: una máquina de pila, y la misma con una cola.

const CARGO_MOD = 10007;

/** Cuánto cambia la altura de la pila (o el largo de la cinta) con cada instrucción. */
const CARGO_DEPTH: Record<string, number> = { push: 1, dup: 1, swap: 0, add: -1, mul: -1, drop: -1, out: -1 };

const EXAMPLE_PILA = [
  'push 9000',
  'push 3',
  'mul',
  'push 5',
  'push 2',
  'add',
  'swap',
  'out',
  'dup',
  'add',
  'out',
].join('\n');

/**
 * Corre el programa de la bodega y devuelve la suma de lo emitido. Con `belt` la bodega es una cola: lo nuevo va al
 * final y todo se toma del frente. Las dos versiones sacan y ponen la misma cantidad de cosas en cada instrucción, así
 * que un programa que no vacía de más la pila tampoco vacía de más la cola.
 */
function runCargo(input: string, belt: boolean): number {
  const items: number[] = [];
  const take = (): number => (belt ? items.shift()! : items.pop()!);
  const first = (): number => (belt ? items[0] : items[items.length - 1]);
  let emitted = 0;
  for (const line of linesOf(input)) {
    const [op, arg] = line.split(/\s+/);
    switch (op) {
      case 'push':
        items.push(Number(arg) % CARGO_MOD);
        break;
      case 'add':
        items.push((take() + take()) % CARGO_MOD);
        break;
      case 'mul':
        items.push((take() * take()) % CARGO_MOD);
        break;
      case 'dup':
        items.push(first());
        break;
      case 'swap': {
        const i = belt ? 0 : items.length - 1;
        const j = belt ? 1 : items.length - 2;
        [items[i], items[j]] = [items[j], items[i]];
        break;
      }
      case 'drop':
        take();
        break;
      case 'out':
        emitted += take();
        break;
    }
  }
  return emitted;
}

function generateCargo(rng: Rng): string {
  const total = rng.int(500, 900);
  const out: string[] = [];
  let depth = 0;
  for (let i = 0; i < total; i++) {
    // Solo las instrucciones que la pila puede hacer con lo que tiene; si se llena mucho, se empuja menos.
    const options: [string, number][] = [['push', depth > 8 ? 0.1 : 0.3]];
    if (depth >= 1) options.push(['dup', 0.08], ['drop', 0.06], ['out', 0.2]);
    if (depth >= 2) options.push(['add', 0.14], ['mul', 0.14], ['swap', 0.1]);
    let roll = rng.float() * sum(options.map(([, w]) => w));
    let op = options[options.length - 1][0];
    for (const [name, weight] of options) {
      roll -= weight;
      if (roll < 0) {
        op = name;
        break;
      }
    }
    if (op === 'push') out.push(`push ${rng.int(1, 9999)}`);
    else out.push(op);
    depth += CARGO_DEPTH[op];
  }
  return out.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 6. Ventanas de comunicación: unir intervalos.

const EXAMPLE_VENTANAS = ['10-25', '40-42', '12-30', '50-80', '29-35', '78-90', '90-95'].join('\n');

/** Las ventanas unidas en tramos sin cortes, de menor a mayor. Dos que se tocan (`5-9` y `9-12`) forman un tramo. */
function mergedWindows(input: string): [number, number][] {
  const windows = linesOf(input)
    .map((line) => line.split('-').map((n) => Number(n.trim())) as [number, number])
    .sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of windows) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

function generateWindows(rng: Rng): string {
  const span = rng.int(20000, 60000);
  const count = rng.int(300, 700);
  // Cuánto se pisan las ventanas cambia de una nave a otra: unas cubren casi todo y otras dejan huecos grandes.
  const density = 0.7 + 1.6 * rng.float();
  const longest = Math.max(2, Math.round((2 * density * span) / count));
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const length = rng.int(1, longest);
    const start = rng.int(0, span - length);
    out.push(`${start}-${start + length}`);
  }
  return out.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 7. Laberinto de la sonda: BFS, y BFS con un estado más.

const EXAMPLE_SONDA = [
  '###########',
  '#S..#.....#',
  '###.#.###.#',
  '#...#...#.#',
  '#.#####.#.#',
  '#.......#E#',
  '###########',
].join('\n');

/** Pasos mínimos de S a E; con `walls`, cuántos muros se pueden atravesar en todo el camino. -1 si no se llega. */
function probeSteps(input: string, walls: number): number {
  const grid = linesOf(input);
  const find = (ch: string): [number, number] => {
    const r = grid.findIndex((row) => row.includes(ch));
    return [r, grid[r].indexOf(ch)];
  };
  const [sr, sc] = find('S');
  const [er, ec] = find('E');
  const width = Math.max(...grid.map((row) => row.length));
  const key = (r: number, c: number, used: number): number => (r * width + c) * (walls + 1) + used;
  const dist = new Map<number, number>([[key(sr, sc, 0), 0]]);
  let frontier: [number, number, number][] = [[sr, sc, 0]];
  for (let steps = 0; frontier.length > 0; steps++) {
    const next: [number, number, number][] = [];
    for (const [r, c, used] of frontier) {
      if (r === er && c === ec) return steps;
      for (const [dr, dc] of STEPS) {
        const nr = r + dr;
        const nc = c + dc;
        const cell = grid[nr]?.[nc];
        if (cell === undefined) continue;
        const nu = used + (cell === '#' ? 1 : 0);
        if (nu > walls || dist.has(key(nr, nc, nu))) continue;
        dist.set(key(nr, nc, nu), steps + 1);
        next.push([nr, nc, nu]);
      }
    }
    frontier = next;
  }
  return -1;
}

function generateMaze(rng: Rng): string {
  const cellsWide = rng.int(10, 30);
  const cellsHigh = rng.int(8, 24);
  const width = 2 * cellsWide + 1;
  const height = 2 * cellsHigh + 1;
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => '#'));
  // Un laberinto perfecto, cavado con una búsqueda en profundidad desde una celda al azar.
  const visited = new Set<number>();
  const start: [number, number] = [rng.int(0, cellsHigh - 1), rng.int(0, cellsWide - 1)];
  const stack: [number, number][] = [start];
  visited.add(start[0] * cellsWide + start[1]);
  grid[2 * start[0] + 1][2 * start[1] + 1] = '.';
  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const options = STEPS.map(([dr, dc]) => [r + dr, c + dc] as [number, number]).filter(
      ([nr, nc]) => nr >= 0 && nr < cellsHigh && nc >= 0 && nc < cellsWide && !visited.has(nr * cellsWide + nc),
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nr, nc] = rng.pick(options);
    visited.add(nr * cellsWide + nc);
    grid[2 * nr + 1][2 * nc + 1] = '.';
    grid[r + nr + 1][c + nc + 1] = '.';
    stack.push([nr, nc]);
  }
  // Algunos muros de más se caen: aparecen vueltas y más de un camino.
  const extra = rng.int(Math.floor((cellsWide * cellsHigh) / 40), Math.floor((cellsWide * cellsHigh) / 15));
  for (let i = 0; i < extra; i++) {
    const r = rng.int(1, height - 2);
    const c = r % 2 === 1 ? 2 * rng.int(1, cellsWide - 1) : 2 * rng.int(0, cellsWide - 1) + 1;
    grid[r][c] = '.';
  }
  grid[2 * rng.int(0, cellsHigh - 1) + 1][2 * rng.int(0, 2) + 1] = 'S';
  grid[2 * rng.int(0, cellsHigh - 1) + 1][2 * rng.int(cellsWide - 3, cellsWide - 1) + 1] = 'E';
  return grid.map((row) => row.join('')).join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 8. La órbita del satélite: una secuencia que termina en un ciclo.

const EXAMPLE_ORBITA = ['a = 22', 'c = 1', 'm = 28', 'x0 = 6'].join('\n');

interface Orbit {
  a: number;
  c: number;
  m: number;
  x0: number;
}

function parseOrbit(input: string): Orbit {
  const values = new Map<string, number>();
  for (const line of linesOf(input)) {
    const match = /^(\w+)\s*=\s*(\d+)$/.exec(line);
    if (match) values.set(match[1], Number(match[2]));
  }
  return { a: values.get('a')!, c: values.get('c')!, m: values.get('m')!, x0: values.get('x0')! };
}

/**
 * Dónde empieza el ciclo de la órbita (`tail`: cuántos pasos tarda en entrar), cuánto mide (`cycle`) y las posiciones
 * hasta que se repite una (`seen`, desde x(0)).
 */
function orbitShape({ a, c, m, x0 }: Orbit): { tail: number; cycle: number; seen: number[] } {
  const firstSeen = new Int32Array(m).fill(-1);
  const seen: number[] = [];
  let x = x0;
  while (firstSeen[x] < 0) {
    firstSeen[x] = seen.length;
    seen.push(x);
    x = (a * x + c) % m;
  }
  const tail = firstSeen[x];
  return { tail, cycle: seen.length - tail, seen };
}

/** x(steps): se recorre la órbita una sola vez y el resto se salta con el largo del ciclo. */
function orbitAt(orbit: Orbit, steps: number): number {
  const { tail, cycle, seen } = orbitShape(orbit);
  if (steps < seen.length) return seen[steps];
  return seen[tail + ((steps - tail) % cycle)];
}

function generateOrbit(rng: Rng): string {
  for (;;) {
    // m = p^k · resto y a múltiplo de p: módulo p^k la órbita se queda fija después de unos pasos, que son la cola
    // antes del ciclo. El ciclo vive en el resto, así que p^k es chico para que el ciclo sea largo.
    const [p, power] = rng.pick([[2, 4], [2, 8], [2, 16], [2, 32], [3, 9], [3, 27], [5, 25], [7, 49]]);
    const rest = rng.int(Math.ceil(50000 / power), Math.floor(200000 / power));
    if (rest % p === 0) continue;
    const m = power * rest;
    let a = p * rng.int(1, Math.floor((m - 1) / p));
    while ((a / p) % p === 0) a = p * rng.int(1, Math.floor((m - 1) / p));
    const orbit = { a, c: rng.int(1, m - 1), m, x0: rng.int(0, m - 1) };
    const { tail, cycle } = orbitShape(orbit);
    if (tail < 2 || cycle < 1000 || orbitAt(orbit, 1e6) === orbitAt(orbit, 1e15)) continue;
    return [`a = ${orbit.a}`, `c = ${orbit.c}`, `m = ${orbit.m}`, `x0 = ${orbit.x0}`].join('\n');
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Día 9. Red de relés: componentes conexas y puentes.

const EXAMPLE_RELES = [
  'NAVE-ALFA',
  'ALFA-BETA',
  'BETA-NAVE',
  'BETA-GAMA',
  'GAMA-DELTA',
  'DELTA-EPSI',
  'EPSI-GAMA',
  'ZETA-ETA',
  'ETA-IOTA',
  'KAPA-ZETA',
].join('\n');

function parseRelays(input: string): Map<string, string[]> {
  const links = new Map<string, string[]>();
  const add = (from: string, to: string) => {
    if (!links.has(from)) links.set(from, []);
    links.get(from)!.push(to);
  };
  for (const line of linesOf(input)) {
    const [a, b] = line.split('-').map((name) => name.trim());
    add(a, b);
    add(b, a);
  }
  return links;
}

function componentSize(links: Map<string, string[]>, start: string): number {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    for (const next of links.get(queue.pop()!) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size;
}

/**
 * Los puentes, con el algoritmo de Tarjan: una búsqueda en profundidad que anota cuándo llegó a cada relé (`order`) y
 * a qué relé más antiguo se puede volver desde su subárbol sin usar el enlace por el que se llegó (`low`). El enlace
 * padre–hijo es un puente si desde el hijo no se vuelve a nada anterior a él. Sin recursión, para no llenar la pila.
 */
function countBridges(links: Map<string, string[]>): number {
  const order = new Map<string, number>();
  const low = new Map<string, number>();
  let clock = 0;
  let bridges = 0;
  for (const root of links.keys()) {
    if (order.has(root)) continue;
    order.set(root, clock);
    low.set(root, clock++);
    const stack: { node: string; parent: string | null; next: number }[] = [{ node: root, parent: null, next: 0 }];
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const neighbours = links.get(top.node)!;
      if (top.next < neighbours.length) {
        const to = neighbours[top.next++];
        if (to === top.parent) continue;
        if (order.has(to)) {
          low.set(top.node, Math.min(low.get(top.node)!, order.get(to)!));
        } else {
          order.set(to, clock);
          low.set(to, clock++);
          stack.push({ node: to, parent: top.node, next: 0 });
        }
        continue;
      }
      stack.pop();
      if (top.parent !== null) {
        low.set(top.parent, Math.min(low.get(top.parent)!, low.get(top.node)!));
        if (low.get(top.node)! > order.get(top.parent)!) bridges++;
      }
    }
  }
  return bridges;
}

function generateRelays(rng: Rng): string {
  const total = rng.int(260, 340);
  const names = ['NAVE', ...uniqueNames(rng, total - 1, (r) => syllableName(r, 1, 2), ['NAVE'])];
  // La parte de la NAVE y otras redes sueltas, de 2 a 40 relés cada una.
  const shipSize = rng.int(60, total - 60);
  const groups: string[][] = [names.slice(0, shipSize)];
  let next = shipSize;
  while (next < total) {
    let size = Math.min(rng.int(2, 40), total - next);
    if (total - next - size === 1) size++;
    groups.push(names.slice(next, next + size));
    next += size;
  }
  const loops = 0.15 + 0.35 * rng.float();
  const edges: string[] = [];
  for (const group of groups) {
    const nodes = rng.shuffle(group);
    const linked = new Set<string>();
    const link = (x: string, y: string) => {
      linked.add(`${x}|${y}`);
      linked.add(`${y}|${x}`);
      edges.push(rng.chance(0.5) ? `${x}-${y}` : `${y}-${x}`);
    };
    // Un árbol al azar une la red; los enlaces de más arman vueltas, y un enlace dentro de una vuelta no es crítico.
    for (let i = 1; i < nodes.length; i++) link(nodes[i], nodes[rng.int(0, i - 1)]);
    const extra = Math.round(nodes.length * loops);
    for (let i = 0; i < extra && nodes.length > 2; i++) {
      const x = rng.pick(nodes);
      const y = rng.pick(nodes);
      if (x !== y && !linked.has(`${x}|${y}`)) link(x, y);
    }
  }
  return rng.shuffle(edges).join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 10. Escalera de energía: contar combinaciones y la menor cantidad de piezas.

const WAYS_MOD = 1_000_000_007;

const EXAMPLE_ESCALERA = ['celdas 3 5 7', 'meta 15', 'reserva 1000000'].join('\n');

function parseLadder(input: string): { cells: number[]; goal: number; reserve: number } {
  let cells: number[] = [];
  let goal = 0;
  let reserve = 0;
  for (const line of linesOf(input)) {
    const numbers = (line.match(/\d+/g) ?? []).map(Number);
    if (line.startsWith('celdas')) cells = numbers;
    else if (line.startsWith('meta')) goal = numbers[0];
    else if (line.startsWith('reserva')) reserve = numbers[0];
  }
  return { cells, goal, reserve };
}

/** De cuántas formas se arma `goal` con celdas ilimitadas, sin importar el orden, módulo 1000000007. */
function countLadders(cells: number[], goal: number): number {
  const ways = new Array<number>(goal + 1).fill(0);
  ways[0] = 1;
  // Una celda a la vez: así cada combinación se cuenta una sola vez, sin importar el orden.
  for (const cell of cells) {
    for (let s = cell; s <= goal; s++) ways[s] = (ways[s] + ways[s - cell]) % WAYS_MOD;
  }
  return ways[goal];
}

/**
 * La menor cantidad de celdas que suman `target`, aunque `target` sea enorme. Sea L la celda más grande: en una
 * escalera óptima hay menos de L celdas que no son L (entre L de ellas siempre hay unas cuya suma es un múltiplo de L,
 * y cambiarlas por celdas L ahorra celdas), así que lo que no es L suma menos de L·L. Basta una tabla hasta L·L y
 * completar con celdas L.
 */
function fewestCells(cells: number[], target: number): number {
  const largest = Math.max(...cells);
  const limit = Math.min(target, largest * largest);
  const fewest = new Array<number>(limit + 1).fill(Infinity);
  fewest[0] = 0;
  for (let s = 1; s <= limit; s++) {
    for (const cell of cells) if (cell <= s) fewest[s] = Math.min(fewest[s], fewest[s - cell] + 1);
  }
  let best = Infinity;
  for (let s = target % largest; s <= limit; s += largest) best = Math.min(best, fewest[s] + (target - s) / largest);
  return best;
}

function gcd(x: number, y: number): number {
  return y === 0 ? x : gcd(y, x % y);
}

function generateLadder(rng: Rng): string {
  for (;;) {
    const cells = rng.shuffle([...Array(68).keys()].map((i) => i + 3)).slice(0, rng.int(6, 10));
    if (cells.reduce(gcd) !== 1) continue;
    const goal = rng.int(800, 3000);
    // Que la meta se pueda armar: con una cuenta sin módulo de si se llega o no.
    const reachable = new Array<boolean>(goal + 1).fill(false);
    reachable[0] = true;
    for (let s = 1; s <= goal; s++) reachable[s] = cells.some((cell) => cell <= s && reachable[s - cell]);
    if (!reachable[goal]) continue;
    const reserve = rng.int(100000, 999999) * 1000000 + rng.int(0, 999999);
    return [`celdas ${cells.join(' ')}`, `meta ${goal}`, `reserva ${reserve}`].join('\n');
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Día 11. Cola de reparaciones: simular una cola con prioridad, con uno y con dos robots.

const EXAMPLE_REPARACIONES = [
  'radar-1 0 5 2',
  'bomba-3 1 3 7',
  'sensor-8 2 4 7',
  'filtro-2 2 2 7',
  'motor-9 3 2 1',
  'antena-4 4 6 9',
  'ducto-5 30 1 4',
].join('\n');

interface Task {
  name: string;
  arrival: number;
  duration: number;
  priority: number;
}

function parseTasks(input: string): Task[] {
  return linesOf(input).map((line) => {
    const [name, arrival, duration, priority] = line.split(/\s+/);
    return { name, arrival: Number(arrival), duration: Number(duration), priority: Number(priority) };
  });
}

/** Si `x` va antes que `y` en la cola: mayor prioridad, después la que llegó antes y después el nombre. */
function goesFirst(x: Task, y: Task): boolean {
  if (x.priority !== y.priority) return x.priority > y.priority;
  if (x.arrival !== y.arrival) return x.arrival < y.arrival;
  return x.name < y.name;
}

/** Simula `robots` robots y devuelve la suma de (fin − llegada) de todas las tareas. */
function repairTurnaround(input: string, robots: number): number {
  const waiting = parseTasks(input).sort((x, y) => x.arrival - y.arrival);
  const free = new Array<number>(robots).fill(0);
  let next = 0; // la próxima tarea que todavía no llega
  const ready: Task[] = [];
  let total = 0;
  let now = 0;
  while (next < waiting.length || ready.length > 0) {
    while (next < waiting.length && waiting[next].arrival <= now) ready.push(waiting[next++]);
    // En orden: si hay dos libres, el robot 1 elige primero.
    for (let r = 0; r < robots; r++) {
      if (free[r] > now || ready.length === 0) continue;
      let best = 0;
      for (let i = 1; i < ready.length; i++) if (goesFirst(ready[i], ready[best])) best = i;
      const [task] = ready.splice(best, 1);
      free[r] = now + task.duration;
      total += free[r] - task.arrival;
    }
    // El próximo momento en que algo cambia: un robot se libera o llega una tarea.
    const events = free.filter((t) => t > now);
    if (next < waiting.length) events.push(waiting[next].arrival);
    if (events.length === 0) break;
    now = Math.min(...events);
  }
  return total;
}

function generateRepairs(rng: Rng): string {
  const systems = [
    'antena', 'bomba', 'compresor', 'ducto', 'escotilla', 'filtro', 'motor', 'panel', 'radar', 'reactor', 'sensor',
    'valvula',
  ];
  const count = rng.int(250, 500);
  const names = uniqueNames(rng, count, (r) => `${r.pick(systems)}-${r.int(1, 99)}`);
  const durations = names.map(() => rng.int(1, 30));
  // Llega más trabajo del que un robot alcanza a hacer (entre 1,1 y 1,5 veces): la cola crece y el orden importa.
  const span = Math.round(sum(durations) / (1.1 + 0.4 * rng.float()));
  return names
    .map((name, i) => `${name} ${rng.int(0, span)} ${durations[i]} ${rng.int(1, 9)}`)
    .join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Día 12. Mapa estelar: caminos mínimos con pesos, y uno que pasa por varias paradas.

const EXAMPLE_MAPA = [
  'NAVE VEGA 4',
  'NAVE LIRA 2',
  'LIRA VEGA 1',
  'VEGA BASE 9',
  'LIRA ORION 6',
  'ORION BASE 4',
  'VEGA COMBUSTIBLE-1 3',
  'COMBUSTIBLE-1 ORION 5',
  'ORION COMBUSTIBLE-2 2',
  'COMBUSTIBLE-2 BASE 7',
].join('\n');

function parseStarMap(input: string): Map<string, [string, number][]> {
  const routes = new Map<string, [string, number][]>();
  const add = (from: string, to: string, cost: number) => {
    if (!routes.has(from)) routes.set(from, []);
    routes.get(from)!.push([to, cost]);
  };
  for (const line of linesOf(input)) {
    const [a, b, cost] = line.split(/\s+/);
    add(a, b, Number(cost));
    add(b, a, Number(cost));
  }
  return routes;
}

/** Dijkstra desde `start`: el costo mínimo a cada punto del mapa. */
function cheapestFrom(routes: Map<string, [string, number][]>, start: string): Map<string, number> {
  const best = new Map<string, number>([[start, 0]]);
  const done = new Set<string>();
  for (;;) {
    let current: string | null = null;
    for (const [node, cost] of best) {
      if (!done.has(node) && (current === null || cost < best.get(current)!)) current = node;
    }
    if (current === null) return best;
    done.add(current);
    for (const [to, cost] of routes.get(current) ?? []) {
      const total = best.get(current)! + cost;
      if (total < (best.get(to) ?? Infinity)) best.set(to, total);
    }
  }
}

/** Todos los órdenes posibles de una lista (hay a lo más cinco depósitos: 120 órdenes). */
function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  );
}

function generateStarMap(rng: Rng): string {
  const count = rng.int(250, 350);
  const points = Array.from({ length: count }, () => [rng.int(0, 1000), rng.int(0, 1000)] as [number, number]);
  const distance = (i: number, j: number) => Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]);
  const edges: [number, number][] = [];
  const linked = new Set<number>();
  // Quién es el representante de cada grupo de estrellas ya unidas (unión-búsqueda).
  const group = [...Array(count).keys()];
  const leader = (i: number): number => (group[i] === i ? i : (group[i] = leader(group[i])));
  const link = (i: number, j: number) => {
    if (i === j || linked.has(i * count + j)) return;
    linked.add(i * count + j);
    linked.add(j * count + i);
    edges.push([i, j]);
    group[leader(i)] = leader(j);
  };
  // Cada estrella se une con sus tres vecinas más cercanas.
  for (let i = 0; i < count; i++) {
    const nearest = [...Array(count).keys()].filter((j) => j !== i);
    const far = nearest.map((j) => distance(i, j));
    const order = [...nearest.keys()].sort((x, y) => far[x] - far[y]);
    for (const k of order.slice(0, 3)) link(i, nearest[k]);
  }
  // Y los grupos que quedaron sueltos se unen por el par de estrellas más cercano, hasta que queda uno solo.
  for (;;) {
    let pair: [number, number] | null = null;
    let shortest = Infinity;
    for (let i = 0; i < count; i++) {
      if (leader(i) !== leader(0)) continue;
      for (let j = 0; j < count; j++) {
        if (leader(j) !== leader(0) && distance(i, j) < shortest) {
          shortest = distance(i, j);
          pair = [i, j];
        }
      }
    }
    if (pair === null) break;
    link(pair[0], pair[1]);
  }
  // La NAVE en una esquina, la BASE en la opuesta y los depósitos de combustible repartidos al azar.
  const byCorner = [...Array(count).keys()].sort((i, j) => points[i][0] + points[i][1] - (points[j][0] + points[j][1]));
  const ship = byCorner[0];
  const base = byCorner[count - 1];
  const depots = rng.shuffle(byCorner.slice(1, count - 1)).slice(0, rng.int(3, 5));
  const special = new Map<number, string>([
    [ship, 'NAVE'],
    [base, 'BASE'],
    ...depots.map((d, k) => [d, `COMBUSTIBLE-${k + 1}`] as [number, string]),
  ]);
  const reserved = ['NAVE', 'BASE'];
  const others = uniqueNames(rng, count, (r) => syllableName(r, 2, 3), reserved);
  const name = (i: number) => special.get(i) ?? others[i];
  return rng
    .shuffle(edges)
    .map(([i, j]) => {
      const cost = Math.max(1, Math.round(distance(i, j) / 12)) + rng.int(0, 4);
      return rng.chance(0.5) ? `${name(i)} ${name(j)} ${cost}` : `${name(j)} ${name(i)} ${cost}`;
    })
    .join('\n');
}

function cheapestTour(input: string): number {
  const routes = parseStarMap(input);
  const depots = [...routes.keys()].filter((node) => node.startsWith('COMBUSTIBLE')).sort();
  const from = new Map(['NAVE', ...depots].map((node) => [node, cheapestFrom(routes, node)]));
  let best = Infinity;
  for (const order of permutations(depots)) {
    const stops = ['NAVE', ...order, 'BASE'];
    let cost = 0;
    for (let i = 0; i + 1 < stops.length; i++) cost += from.get(stops[i])!.get(stops[i + 1])!;
    best = Math.min(best, cost);
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------------------
// Los doce días

export const HOW_TO = md(
  'Del 1 al 12 de diciembre llega a la nave una **transmisión** por día: un acertijo en dos partes. La segunda se ' +
    'abre al resolver la primera y usa la misma entrada.',
  '- **Tu entrada es única**: la arma tu dispositivo, así que nadie más tiene la misma.',
  '- **Resuélvelo con un programa**: escríbelo aquí mismo en JavaScript, TypeScript o Python, o copia la entrada y ' +
    'usa el lenguaje que quieras.',
  '- **Entregas solo la respuesta**, no el programa. Cada respuesta equivocada cuesta una estrella.',
  '- **Sin tabla ni apuro**: no hay ranking ni reloj, y los días que ya se abrieron quedan abiertos.',
);

export const TRANSMISIONES: TransmisionDef[] = [
  {
    id: 'baterias',
    day: 1,
    opensOn: '2026-12-01',
    title: 'Bancos de baterías',
    difficulty: 1,
    part1: md(
      'El tablero de energía dice `TODO OK` en todos los bancos de baterías, que es justo lo que diría un tablero ' +
        'roto. Termi no le cree y quiere los números de verdad.',
      '',
      'Cada línea de tu entrada es un banco, y los números separados por comas son las cargas de sus celdas. Toma ' +
        'la carga más alta de cada banco y suma esas cargas. Por ejemplo:',
      '',
      block(EXAMPLE_BATERIAS),
      '',
      '- El primer banco llega a 30; el segundo, a 9; el tercero tiene una sola celda, de 41; el cuarto llega a 15 y ' +
        'el quinto, a 23.',
      '- La suma es 30 + 9 + 41 + 15 + 23 = **118**.',
      '',
      '¿Cuánto suman las cargas más altas de los bancos de tu entrada?',
    ),
    part2: md(
      'Un banco con celdas muy disparejas se recalienta, y el tablero tampoco avisa de eso. Para cada banco, calcula ' +
        'la diferencia entre su carga más alta y su carga más baja (si tiene una sola celda, la diferencia es 0), y ' +
        'suma esas diferencias.',
      '',
      'En el ejemplo, las diferencias son 30 − 4 = 26, 9 − 5 = 4, 0, 15 − 2 = 13 y 23 − 19 = 4: en total, **47**.',
      '',
      '¿Cuánto suman las diferencias de los bancos de tu entrada?',
    ),
    example: EXAMPLE_BATERIAS,
    exampleAnswers: [118, 47],
    generate: (rng) => {
      const banks: string[] = [];
      const count = rng.int(250, 400);
      for (let i = 0; i < count; i++) {
        banks.push(Array.from({ length: rng.int(1, 12) }, () => rng.int(1, 999)).join(','));
      }
      return banks.join('\n');
    },
    solve1: (input) => sum(parseBanks(input).map((bank) => Math.max(...bank))),
    solve2: (input) => sum(parseBanks(input).map((bank) => Math.max(...bank) - Math.min(...bank))),
  },
  {
    id: 'compuertas',
    day: 2,
    opensOn: '2026-12-02',
    title: 'Registro de compuertas',
    difficulty: 1,
    part1: md(
      'Las compuertas de la nave anotan en un registro cada orden que reciben, una por línea: `abre A7` o ' +
        '`cierra A7`. Al empezar el registro están todas cerradas. Abrir una compuerta abierta, o cerrar una ' +
        'cerrada, no cambia nada (el registro la anota igual, por si acaso).',
      '',
      'Por ejemplo:',
      '',
      block(EXAMPLE_COMPUERTAS),
      '',
      'La segunda orden `abre A7` no cambia nada, y tampoco `cierra C4`, que llega cuando C4 ya está cerrada. Al ' +
        'final quedan abiertas C4 y D1: **2** compuertas.',
      '',
      '¿Cuántas compuertas quedan abiertas al final de tu registro?',
    ),
    part2: md(
      'Con muchas compuertas abiertas a la vez baja la presión y suena una alarma que nadie sabe apagar. Recorre el ' +
        'registro otra vez y, después de cada orden, cuenta cuántas hay abiertas. ¿Cuál es el número más alto?',
      '',
      'En el ejemplo, después de `abre E5` hay cuatro abiertas (A7, B2, C4 y E5), y nunca hay más: la respuesta ' +
        'es **4**.',
      '',
      '¿Cuál es el mayor número de compuertas abiertas a la vez en tu registro?',
    ),
    example: EXAMPLE_COMPUERTAS,
    exampleAnswers: [2, 4],
    generate: generateGates,
    solve1: (input) => replayGates(input).open,
    solve2: (input) => replayGates(input).most,
  },
  {
    id: 'paneles',
    day: 3,
    opensOn: '2026-12-03',
    title: 'Paneles solares',
    difficulty: 1,
    part1: md(
      'Cada dígito de tu entrada es un panel solar del casco y lo que produce, de 0 a 9. Los técnicos buscan los ' +
        '*picos*: los paneles que producen más que todos sus vecinos. Nadie explicó para qué, pero lo pidieron ' +
        'con mayúsculas.',
      '',
      'Los vecinos de un panel son los de arriba, abajo, izquierda y derecha (no los de las diagonales); los del ' +
        'borde tienen menos. Un panel es un pico si su valor es mayor que el de cada uno de sus vecinos: si alguno ' +
        'lo iguala, ya no lo es. Por ejemplo:',
      '',
      block(EXAMPLE_PANELES),
      '',
      'Hay tres picos: el 9 de la segunda fila, el 9 del final de la cuarta y el 7 de la última, que tiene un 0 ' +
        'arriba y un 6 a cada lado. El 3 de la primera fila no es pico, porque abajo tiene un 4. La respuesta ' +
        'es **3**.',
      '',
      '¿Cuántos picos hay en tu campo de paneles?',
    ),
    part2: md(
      'Los paneles que producen 5 o más brillan, y los que brillan y se tocan por un lado (no por una esquina) ' +
        'forman una misma *región*. Un panel que brilla sin vecinos que brillen es una región de tamaño 1.',
      '',
      'En el ejemplo hay tres regiones: el 9 y el 8 de la segunda fila (tamaño 2); el `556` y el `789` de la ' +
        'derecha de las filas tercera y cuarta (tamaño 6), y el `676` de la última fila (tamaño 3), que toca la ' +
        'región de seis solo por una esquina. La más grande tiene **6** paneles.',
      '',
      '¿Cuántos paneles tiene la región más grande de tu campo?',
    ),
    example: EXAMPLE_PANELES,
    exampleAnswers: [3, 6],
    generate: generatePanels,
    solve1: (input) => countPeaks(parseDigits(input)),
    solve2: (input) => largestBrightRegion(parseDigits(input)),
  },
  {
    id: 'bodega',
    day: 4,
    opensOn: '2026-12-04',
    title: 'Inventario de la bodega',
    difficulty: 1,
    part1: md(
      'El inventario de la bodega se anotó a medida que llegaban las entregas, sin ordenar nada. Cada línea de tu ' +
        'entrada es una entrega: el nombre de un objeto y cuántas unidades llegaron. Un mismo objeto aparece en ' +
        'varias líneas.',
      '',
      'Termi quiere saber de qué objetos hay 100 unidades o más en total. Por ejemplo:',
      '',
      block(EXAMPLE_BODEGA),
      '',
      'En total hay 115 `tornillo-4` (40 + 70 + 5), 105 `filtro-2`, 80 `cable-9` y 21 `junta-1`. Llegan a 100 ' +
        'dos objetos: la respuesta es **2**.',
      '',
      '¿De cuántos objetos distintos hay 100 unidades o más en tu bodega?',
    ),
    part2: md(
      'El informe del mes pide un número de control: el producto de los tres totales más grandes de la bodega. ' +
        'Nadie sabe para qué sirve, pero sin él el informe no se envía.',
      '',
      'En el ejemplo, los tres totales más grandes son 115, 105 y 80, y 115 × 105 × 80 = **966000**.',
      '',
      '¿Cuál es el producto de los tres totales más grandes de tu bodega?',
    ),
    example: EXAMPLE_BODEGA,
    exampleAnswers: [2, 966000],
    generate: generateStock,
    solve1: (input) => stockTotals(input).filter((total) => total >= 100).length,
    solve2: (input) =>
      stockTotals(input)
        .sort((x, y) => y - x)
        .slice(0, 3)
        .reduce((product, total) => product * total, 1),
  },
  {
    id: 'pila-de-carga',
    day: 5,
    opensOn: '2026-12-05',
    title: 'La pila de carga',
    difficulty: 2,
    part1: md(
      'La bodega de carga la maneja una máquina de pila más vieja que la nave: los paquetes se apilan uno sobre ' +
        'otro y solo se toca el de arriba, la *cima*. Tu entrada es su programa, una instrucción por línea:',
      '',
      '- `push N`: pone el número N en la cima.',
      '- `add`: saca los dos de arriba y pone en la cima su suma.',
      '- `mul`: saca los dos de arriba y pone en la cima su producto.',
      '- `dup`: pone en la cima una copia de la cima.',
      '- `swap`: intercambia los dos de arriba.',
      '- `drop`: saca la cima y la descarta.',
      '- `out`: saca la cima y la *emite*.',
      '',
      'Las cuentas se hacen módulo 10007: el resultado de cada `add` y de cada `mul` se cambia por el resto de ' +
        'dividirlo por 10007, así que en la pila nunca hay un número mayor que 10006. La pila empieza vacía, el ' +
        'programa nunca saca nada de una pila vacía y lo que queda en la pila al final no se emite. Por ejemplo:',
      '',
      block(EXAMPLE_PILA),
      '',
      'Escribiendo la pila de abajo hacia arriba (la cima es el último número):',
      '',
      '- `push 9000` y `push 3` dejan [9000, 3], y `mul` los cambia por 27000 mod 10007 = 6986.',
      '- `push 5`, `push 2` y `add` dejan [6986, 7], y `swap` deja [7, 6986].',
      '- `out` emite 6986; `dup` y `add` dejan [14], y el último `out` emite 14.',
      '',
      'La suma de lo emitido, una suma normal y sin módulo, es 6986 + 14 = **7000**.',
      '',
      '¿Cuánto suma lo que emite el programa de tu entrada?',
    ),
    part2: md(
      'Termi encontró los planos de la bodega: no es una pila, es una *cinta transportadora*. Lo que entra queda al ' +
        'final de la cinta y todo se toma del frente. Las mismas instrucciones significan:',
      '',
      '- `push N`: pone N al final de la cinta.',
      '- `add` y `mul`: sacan los dos primeros del frente y ponen el resultado (módulo 10007) al final.',
      '- `dup`: pone al final una copia del primero, que se queda donde está.',
      '- `swap`: intercambia los dos primeros.',
      '- `drop`: saca el primero y lo descarta.',
      '- `out`: saca el primero y lo emite.',
      '',
      'El programa tampoco saca nunca nada de una cinta vacía. En el ejemplo, escribiendo la cinta del frente ' +
        'hacia el final:',
      '',
      '- `push 9000`, `push 3` y `mul` dejan [6986], como antes.',
      '- `push 5` y `push 2` dejan [6986, 5, 2]; `add` saca 6986 y 5 y pone 6991 al final: [2, 6991]. `swap` ' +
        'deja [6991, 2].',
      '- `out` emite 6991; `dup` deja [2, 2], `add` deja [4] y el último `out` emite 4.',
      '',
      'Ahora la suma de lo emitido es 6991 + 4 = **6995**.',
      '',
      '¿Cuánto suma lo que emite tu programa en la cinta transportadora?',
    ),
    example: EXAMPLE_PILA,
    exampleAnswers: [7000, 6995],
    generate: generateCargo,
    solve1: (input) => runCargo(input, false),
    solve2: (input) => runCargo(input, true),
  },
  {
    id: 'ventanas',
    day: 6,
    opensOn: '2026-12-06',
    title: 'Ventanas de comunicación',
    difficulty: 2,
    part1: md(
      'La nave solo puede hablar con la Tierra cuando alguna antena tiene la línea libre, y la Tierra no contesta ' +
        'fuera de horario. Cada línea de tu entrada es una ventana de comunicación: `a-b` quiere decir que hay ' +
        'señal desde el minuto `a` hasta justo antes del minuto `b` (el intervalo [a, b), que dura b − a minutos). ' +
        'Las ventanas vienen desordenadas y a veces se pisan.',
      '',
      '¿Cuántos minutos en total hay señal, por al menos una ventana? Por ejemplo:',
      '',
      block(EXAMPLE_VENTANAS),
      '',
      '`10-25`, `12-30` y `29-35` se pisan y forman un solo tramo, de 10 a 35. `78-90` y `90-95` se tocan: la ' +
        'primera termina justo cuando empieza la segunda, así que con `50-80` forman un tramo de 50 a 95. Quedan ' +
        'tres tramos: 25 + 2 + 45 = **72** minutos.',
      '',
      '¿Cuántos minutos hay señal en tu entrada?',
    ),
    part2: md(
      'Control de misión quiere saber cuánto puede durar un silencio. Entre el primer minuto con señal y el último, ' +
        '¿cuál es el hueco más largo sin ninguna ventana?',
      '',
      'En el ejemplo, los huecos van de 35 a 40 (5 minutos) y de 42 a 50 (8 minutos). Lo de antes del minuto 10 y ' +
        'lo de después del 95 no cuenta. El hueco más largo dura **8** minutos.',
      '',
      '¿Cuántos minutos dura el hueco más largo de tu entrada?',
    ),
    example: EXAMPLE_VENTANAS,
    exampleAnswers: [72, 8],
    generate: generateWindows,
    solve1: (input) => sum(mergedWindows(input).map(([start, end]) => end - start)),
    solve2: (input) => {
      const merged = mergedWindows(input);
      let widest = 0;
      for (let i = 1; i < merged.length; i++) widest = Math.max(widest, merged[i][0] - merged[i - 1][1]);
      return widest;
    },
  },
  {
    id: 'sonda',
    day: 7,
    opensOn: '2026-12-07',
    title: 'Laberinto de la sonda',
    difficulty: 2,
    part1: md(
      'La sonda de exploración se metió en un laberinto de túneles y ahora pide instrucciones. Tu entrada es el ' +
        'mapa: `#` es roca, `.` es túnel, `S` es la sonda y `E` es la salida. La sonda avanza una casilla por paso ' +
        'hacia arriba, abajo, izquierda o derecha (nunca en diagonal), y solo por túnel; `S` y `E` también son ' +
        'túnel.',
      '',
      '¿Cuántos pasos necesita, como mínimo, para llegar de S a E? Por ejemplo:',
      '',
      block(EXAMPLE_SONDA),
      '',
      'El camino más corto baja por la izquierda, cruza la fila de abajo, sube por el centro, vuelve a la fila de ' +
        'arriba y baja por la derecha: **28** pasos.',
      '',
      '¿Cuántos pasos necesita la sonda de tu mapa?',
    ),
    part2: md(
      'La sonda trae un taladro con carga para un solo uso: en todo el camino puede atravesar a lo más **una** ' +
        'casilla de roca, como si fuera túnel. Entrar a esa casilla es un paso y salir de ella es otro. Del mapa no ' +
        'puede salir.',
      '',
      'En el ejemplo conviene perforar la roca que separa los dos tramos de túnel de la fila de S: así el camino ' +
        'queda de **12** pasos.',
      '',
      'Si puede atravesar una roca, ¿cuántos pasos necesita, como mínimo, la sonda de tu mapa?',
    ),
    example: EXAMPLE_SONDA,
    exampleAnswers: [28, 12],
    generate: generateMaze,
    solve1: (input) => probeSteps(input, 0),
    solve2: (input) => probeSteps(input, 1),
  },
  {
    id: 'orbita',
    day: 8,
    opensOn: '2026-12-08',
    title: 'La órbita del satélite',
    difficulty: 2,
    part1: md(
      'El satélite de comunicaciones sigue una órbita discreta (eso dice el manual; nadie a bordo sabe bien qué ' +
        'significa). En cada paso, su posición cambia con esta regla:',
      '',
      '`x(n+1) = (a · x(n) + c) mod m`',
      '',
      '`mod` es el resto de la división: 17 mod 5 = 2. Tu entrada trae a, c, m y la posición inicial, x(0). Por ' +
        'ejemplo:',
      '',
      block(EXAMPLE_ORBITA),
      '',
      'Con este ejemplo, las posiciones son x(0) = 6, x(1) = 21, x(2) = 15, x(3) = 23, x(4) = 3, x(5) = 11, ' +
        'x(6) = 19, x(7) = 27 y x(8) = 7, y x(9) vuelve a ser 15. Si sigues hasta el paso un millón, llegas a ' +
        'x(1000000) = **7**.',
      '',
      'Ojo: a · x(n) puede pasar de 2147483647. Si tu lenguaje usa enteros de 32 bits, usa los de 64.',
      '',
      '¿Cuánto vale x(1000000) con tu entrada?',
    ),
    part2: md(
      'Control de misión quiere la posición después de mil billones de pasos: x(1000000000000000). Un bucle que ' +
        'dé todos esos pasos sigue corriendo cuando se acabe diciembre. Y el siguiente.',
      '',
      'La órbita tiene una cantidad finita de posiciones, así que tarde o temprano repite una y desde ahí da ' +
        'vueltas en un ciclo. Pero no necesariamente desde x(0): puede dar unos pasos antes de entrar al ciclo. En ' +
        'el ejemplo, x(0) = 6 y x(1) = 21 no vuelven a salir; desde x(2), la órbita recorre un ciclo de 7 ' +
        'posiciones (15, 23, 3, 11, 19, 27 y 7). Así, x(1000000000000000) = **19**.',
      '',
      '¿Cuánto vale x(1000000000000000) con tu entrada?',
    ),
    example: EXAMPLE_ORBITA,
    exampleAnswers: [7, 19],
    generate: generateOrbit,
    solve1: (input) => orbitAt(parseOrbit(input), 1e6),
    solve2: (input) => orbitAt(parseOrbit(input), 1e15),
  },
  {
    id: 'reles',
    day: 9,
    opensOn: '2026-12-09',
    title: 'Red de relés',
    difficulty: 3,
    part1: md(
      'Los mensajes de la flota viajan por una red de relés. Cada línea de tu entrada es un enlace: `ALFA-BETA` ' +
        'quiere decir que ALFA y BETA se hablan directamente, en los dos sentidos. Un mensaje puede saltar de relé ' +
        'en relé por todos los enlaces que haga falta. No hay enlaces repetidos ni de un relé consigo mismo.',
      '',
      '¿Cuántos relés pueden hacerle llegar un mensaje a la `NAVE`? Cuenta también la `NAVE`. Por ejemplo:',
      '',
      block(EXAMPLE_RELES),
      '',
      'NAVE, ALFA, BETA, GAMA, DELTA y EPSI están conectados entre sí. ZETA, ETA, IOTA y KAPA forman otra red, que ' +
        'no toca a la NAVE. La respuesta es **6**.',
      '',
      '¿Cuántos relés de tu entrada están conectados con la NAVE, contándola a ella?',
    ),
    part2: md(
      'Mantenimiento quiere saber qué enlaces no se pueden tocar sin dejar a alguien incomunicado. Un enlace es ' +
        '*crítico* si, al cortarlo a él solo, hay dos relés que antes se comunicaban y ya no pueden. Un enlace que ' +
        'es parte de una vuelta no es crítico: el mensaje puede dar la vuelta por el otro lado.',
      '',
      'Cuenta los enlaces críticos de toda la red, no solo de la parte de la NAVE. En el ejemplo, NAVE, ALFA y BETA ' +
        'forman una vuelta, y GAMA, DELTA y EPSI otra: ninguno de esos seis enlaces es crítico. Sí lo son ' +
        '`BETA-GAMA`, que une las dos vueltas, y los tres enlaces de la otra red: **4**.',
      '',
      '¿Cuántos enlaces críticos tiene tu red?',
    ),
    example: EXAMPLE_RELES,
    exampleAnswers: [6, 4],
    generate: generateRelays,
    solve1: (input) => componentSize(parseRelays(input), 'NAVE'),
    solve2: (input) => countBridges(parseRelays(input)),
  },
  {
    id: 'escalera',
    day: 10,
    opensOn: '2026-12-10',
    title: 'Escalera de energía',
    difficulty: 3,
    part1: md(
      'Para encender el motor principal hay que armar una *escalera de energía*: una pila de celdas cuyos tamaños ' +
        'sumen exactamente la meta. Hay celdas de sobra de cada tamaño de la lista, y la lista no repite tamaños.',
      '',
      'Dos escaleras son la misma si usan las mismas celdas, aunque sea en otro orden: 3 + 5 + 7 y 7 + 3 + 5 ' +
        'cuentan una sola vez. Tu entrada trae los tamaños (`celdas`) y la `meta`; la línea `reserva` no la ' +
        'necesitas todavía. Por ejemplo:',
      '',
      block(EXAMPLE_ESCALERA),
      '',
      'La meta 15 se arma de tres formas: 3 + 3 + 3 + 3 + 3, 5 + 5 + 5 y 3 + 5 + 7. La respuesta es **3**.',
      '',
      'Con tus celdas, el número de formas es enorme: entrega el resto de dividirlo por 1000000007. ¿De cuántas ' +
        'formas se arma tu meta?',
    ),
    part2: md(
      'La reserva de la nave necesita una escalera de exactamente `reserva` unidades, y cada celda pesa lo mismo, ' +
        'sea del tamaño que sea. ¿Cuál es la menor cantidad de celdas que suman exactamente la reserva? Siempre se ' +
        'puede.',
      '',
      'En el ejemplo, 1000000 se arma con 142856 celdas de 7, una de 3 y una de 5: son **142858** celdas, y con ' +
        'menos no se puede.',
      '',
      'Ojo: tu reserva es tan grande que una tabla con una casilla por cada valor hasta la reserva no cabe en la ' +
        'memoria de la nave. Piensa en cuántas celdas que no son de la más grande puede tener, como mucho, una ' +
        'escalera con la menor cantidad de celdas.',
      '',
      '¿Cuál es la menor cantidad de celdas que suman tu reserva?',
    ),
    example: EXAMPLE_ESCALERA,
    exampleAnswers: [3, 142858],
    generate: generateLadder,
    solve1: (input) => {
      const { cells, goal } = parseLadder(input);
      return countLadders(cells, goal);
    },
    solve2: (input) => {
      const { cells, reserve } = parseLadder(input);
      return fewestCells(cells, reserve);
    },
  },
  {
    id: 'reparaciones',
    day: 11,
    opensOn: '2026-12-11',
    title: 'Cola de reparaciones',
    difficulty: 3,
    part1: md(
      'Las reparaciones se acumulan en la cola del robot de mantenimiento. Cada línea de tu entrada es una tarea: ' +
        'su nombre, el minuto en que llega, cuántos minutos dura y su prioridad (un número más alto es más ' +
        'urgente). Las líneas no vienen en orden.',
      '',
      'El robot hace una tarea a la vez, de principio a fin, y empieza libre en el minuto 0. Cada vez que queda ' +
        'libre, elige entre las tareas que ya llegaron (también las que llegan justo en ese minuto) la de mayor ' +
        'prioridad; si hay empate, la que llegó antes, y si sigue el empate, la de nombre menor, comparando ' +
        'carácter por carácter (`filtro-2` va antes que `sensor-8`, y `antena-17` antes que `antena-2`). Si no ' +
        'llegó ninguna, espera a la próxima. Por ejemplo:',
      '',
      block(EXAMPLE_REPARACIONES),
      '',
      '- En el minuto 0 solo está `radar-1`, que va del 0 al 5.',
      '- En el 5 esperan cuatro tareas, y `antena-4` tiene la mayor prioridad: del 5 al 11.',
      '- Quedan tres de prioridad 7: primero `bomba-3`, que llegó antes (11 a 14); después `filtro-2` y ' +
        '`sensor-8`, que llegaron juntas, en ese orden por el nombre (14 a 16 y 16 a 20).',
      '- `motor-9` va del 20 al 22, y el robot espera a `ducto-5`, que llega en el minuto 30 (30 a 31).',
      '',
      'Para cada tarea, calcula cuánto tardó en quedar lista desde que llegó: fin − llegada. En el ejemplo, ' +
        'siguiendo el orden de las líneas, son 5, 13, 18, 14, 19, 7 y 1, que suman **77**.',
      '',
      '¿Cuánto suman los fin − llegada de todas las tareas de tu entrada?',
    ),
    part2: md(
      'Llegó un segundo robot, del mismo modelo (todavía con el plástico protector). Los dos trabajan a la vez con ' +
        'las mismas reglas: cada uno, cuando queda libre, toma la tarea que va primero en la cola. Si los dos ' +
        'quedan libres en el mismo minuto, elige primero el robot 1.',
      '',
      'En el ejemplo:',
      '',
      '- En el minuto 0 el robot 1 toma `radar-1` (0 a 5), y en el 1 el robot 2 toma `bomba-3` (1 a 4).',
      '- En el 4 el robot 2 queda libre, justo cuando llega `antena-4`, y la toma (4 a 10).',
      '- En el 5 el robot 1 toma `filtro-2` (5 a 7), y en el 7, `sensor-8` (7 a 11).',
      '- En el 10 el robot 2 toma `motor-9` (10 a 12), y en el 30 el robot 1 toma `ducto-5` (30 a 31).',
      '',
      'Ahora los fin − llegada, en el orden de las líneas, son 5, 3, 9, 5, 9, 6 y 1: suman **38**.',
      '',
      'Con dos robots, ¿cuánto suman los fin − llegada de todas las tareas de tu entrada?',
    ),
    example: EXAMPLE_REPARACIONES,
    exampleAnswers: [77, 38],
    generate: generateRepairs,
    solve1: (input) => repairTurnaround(input, 1),
    solve2: (input) => repairTurnaround(input, 2),
  },
  {
    id: 'mapa-estelar',
    day: 12,
    opensOn: '2026-12-12',
    title: 'Mapa estelar',
    difficulty: 3,
    part1: md(
      'Es hora de volver a la `BASE`. Cada línea de tu entrada es una ruta del mapa estelar entre dos puntos y lo ' +
        'que cuesta en combustible: `NAVE VEGA 4` quiere decir que ir de NAVE a VEGA, o de VEGA a NAVE, cuesta 4. ' +
        'Un viaje cuesta la suma de las rutas que recorre, y siempre hay alguno que llega.',
      '',
      '¿Cuál es el costo mínimo para ir de `NAVE` a `BASE`? Por ejemplo:',
      '',
      block(EXAMPLE_MAPA),
      '',
      'NAVE → LIRA → VEGA → BASE cuesta 2 + 1 + 9 = 12, y NAVE → LIRA → ORION → BASE también: 2 + 6 + 4 = 12. ' +
        'Ningún viaje cuesta menos: la respuesta es **12**.',
      '',
      '¿Cuál es el costo mínimo de NAVE a BASE en tu mapa?',
    ),
    part2: md(
      'El tanque no alcanza: antes de llegar a la BASE hay que cargar en **todos** los depósitos de combustible, ' +
        'los puntos cuyo nombre empieza con `COMBUSTIBLE`, en el orden que quieras. En tu mapa hay pocos, entre ' +
        'tres y cinco. Puedes pasar por un mismo punto más de una vez; el viaje termina al llegar a la BASE ' +
        'después de pasar por todos los depósitos.',
      '',
      'En el ejemplo hay dos. El viaje más barato es NAVE → LIRA → VEGA → COMBUSTIBLE-1 → ORION → COMBUSTIBLE-2 → ' +
        'ORION → BASE, que cuesta 2 + 1 + 3 + 5 + 2 + 2 + 4 = **19**. Ir primero a COMBUSTIBLE-2 sale más caro.',
      '',
      '¿Cuál es el costo mínimo de un viaje de NAVE a BASE que pase por todos los depósitos de tu mapa?',
    ),
    example: EXAMPLE_MAPA,
    exampleAnswers: [12, 19],
    generate: generateStarMap,
    solve1: (input) => cheapestFrom(parseStarMap(input), 'NAVE').get('BASE')!,
    solve2: cheapestTour,
  },
];
