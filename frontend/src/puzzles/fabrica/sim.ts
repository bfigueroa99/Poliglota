// El simulador de la Fábrica: la cubierta de producción de la nave, una grilla donde el programa del jugador arma la
// fábrica (cintas y máquinas) y después la fábrica corre sola hasta cumplir el pedido o quedarse sin tiempo.
//
// Hay dos momentos:
//
// 1. **Construir**: el programa manda órdenes por líneas, igual que en el Invernadero («place belt 3 0 east»,
//    «tile 4 2»), a través de `Factory.handle(línea)`. Así cualquier lenguaje sirve: el que corre en el navegador
//    usa su biblioteca (api.ts, python.ts) y el que corre afuera las escribe en su salida estándar (bridge.ts).
// 2. **Producir**: con la fábrica armada, `step()` avanza un tic: las piezas se mueven, las máquinas trabajan y las
//    fuentes entregan materia prima. Es determinista (sin azar ni reloj): la fábrica es su lista de edificios
//    (layout.ts), y con ella el navegador verifica lo que se armó afuera.
//
// El puntaje es lo que cuesta la fábrica: tres estrellas si cumple el pedido costando el par o menos.

export type Item = 'ore' | 'ice' | 'metal' | 'plate' | 'alloy' | 'module';
export type Dir = 'north' | 'south' | 'east' | 'west';
export type Kind = 'belt' | 'smelter' | 'press' | 'mixer';
export type MixRecipe = 'alloy' | 'module';

export const ITEMS: readonly Item[] = ['ore', 'ice', 'metal', 'plate', 'alloy', 'module'];
export const KINDS: readonly Kind[] = ['belt', 'smelter', 'press', 'mixer'];
export const DIRS: readonly Dir[] = ['north', 'south', 'east', 'west'];

export const ITEM_NAMES: Readonly<Record<Item, { one: string; many: string }>> = {
  ore: { one: 'mineral', many: 'minerales' },
  ice: { one: 'hielo', many: 'hielos' },
  metal: { one: 'metal', many: 'metales' },
  plate: { one: 'lámina', many: 'láminas' },
  alloy: { one: 'aleación', many: 'aleaciones' },
  module: { one: 'módulo', many: 'módulos' },
};

export const KIND_NAMES: Readonly<Record<Kind, string>> = { belt: 'cinta', smelter: 'horno', press: 'prensa', mixer: 'mezcladora' };

/** Lo que cuesta cada edificio. */
export const COST: Readonly<Record<Kind, number>> = { belt: 1, smelter: 4, press: 4, mixer: 6 };

export interface Recipe {
  inputs: readonly Item[];
  output: Item;
  /** Tics de trabajo. */
  time: number;
}

/** Lo que hace cada máquina. La mezcladora tiene dos recetas: se elige al ponerla. */
export const RECIPES: { smelter: Recipe; press: Recipe; mixer: Readonly<Record<MixRecipe, Recipe>> } = {
  smelter: { inputs: ['ore'], output: 'metal', time: 2 },
  press: { inputs: ['metal'], output: 'plate', time: 2 },
  mixer: {
    alloy: { inputs: ['metal', 'ice'], output: 'alloy', time: 3 },
    module: { inputs: ['plate', 'alloy'], output: 'module', time: 3 },
  },
};

const STEP: Readonly<Record<Dir, readonly [number, number]>> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

const DIR_ALIASES: Readonly<Record<string, Dir>> = { n: 'north', north: 'north', s: 'south', south: 'south', e: 'east', east: 'east', w: 'west', west: 'west' };

/** Una fuente de materia prima: entrega una pieza a la casilla de su lado `dir` cada `every` tics. */
export interface Source {
  x: number;
  y: number;
  item: Item;
  dir: Dir;
  every: number;
}

/** Lo que necesita el simulador de un puzzle; el resto (título, historia) vive en puzzles.ts. */
export interface FactoryDef {
  /** Filas de la cubierta, de norte a sur: `.` piso, `#` muro, `S` fuente (ver `sources`), `R` bodega. */
  rows: readonly string[];
  sources: readonly Source[];
  /** El pedido: cuántas piezas de qué tienen que llegar a la bodega. */
  goal: { item: Item; count: number };
  /** Cuántos tics corre la fábrica. */
  ticks: number;
}

/** Un edificio puesto por el programa. */
export interface Placement {
  kind: Kind;
  x: number;
  y: number;
  dir: Dir;
  recipe?: MixRecipe;
}

interface Building extends Placement {
  /** En una cinta, la pieza que lleva; en una máquina, lo que ya hizo y espera salir. */
  slot: Item | null;
  /** El número de esa pieza: no cambia mientras avanza, así la vista 3D la anima de casilla en casilla. */
  slotId: number | null;
  /** Lo que la máquina ya tiene para su próxima tanda (a lo más una pieza de cada entrada). */
  inputs: Item[];
  /** Tics que le faltan a la tanda en curso (0: libre). */
  busy: number;
  /** Lo que sale de la tanda en curso, o lo que no pudo salir todavía. */
  making: Item | null;
  /** La pieza llegó en este tic: no se vuelve a mover hasta el próximo. */
  arrived: boolean;
}

export type Status = 'building' | 'running' | 'won' | 'out';

/** El tope de órdenes al construir (mirar incluido): corta un bucle que nunca termina. */
export const MAX_COMMANDS = 500_000;

export function recipeOf(b: Pick<Placement, 'kind' | 'recipe'>): Recipe | null {
  if (b.kind === 'smelter') return RECIPES.smelter;
  if (b.kind === 'press') return RECIPES.press;
  if (b.kind === 'mixer' && b.recipe) return RECIPES.mixer[b.recipe];
  return null;
}

export class Factory {
  readonly def: FactoryDef;
  readonly width: number;
  readonly height: number;
  readonly buildings = new Map<string, Building>();
  tick = 0;
  status: Status = 'building';
  readonly delivered: Record<Item, number> = { ore: 0, ice: 0, metal: 0, plate: 0, alloy: 0, module: 0 };
  /** Piezas que una fuente no pudo entregar porque su salida estaba ocupada o no había dónde dejarlas. */
  lost = 0;
  commands = 0;
  /** El número de la próxima pieza que aparezca (en una fuente o a la salida de una máquina). */
  private nextId = 1;

  constructor(def: FactoryDef) {
    this.def = def;
    this.height = def.rows.length;
    this.width = def.rows[0]?.length ?? 0;
    def.rows.forEach((row, y) => {
      if (row.length !== this.width) throw new Error(`La fila ${y} del mapa tiene otro largo`);
      [...row].forEach((ch, x) => {
        if (!'.#SR'.includes(ch)) throw new Error(`Casilla desconocida en el mapa: «${ch}»`);
        if (ch === 'S' && !def.sources.some((s) => s.x === x && s.y === y)) throw new Error(`La fuente de (${x}, ${y}) no está en «sources»`);
      });
    });
    for (const s of def.sources) {
      if (def.rows[s.y]?.[s.x] !== 'S') throw new Error(`La fuente de (${s.x}, ${s.y}) no está marcada con S en el mapa`);
    }
  }

  /** Qué hay en el mapa (sin los edificios): piso, muro, fuente, bodega, o nada si está fuera. */
  ground(x: number, y: number): '.' | '#' | 'S' | 'R' | undefined {
    return x >= 0 && y >= 0 && x < this.width && y < this.height ? (this.def.rows[y][x] as '.' | '#' | 'S' | 'R') : undefined;
  }

  building(x: number, y: number): Building | undefined {
    return this.buildings.get(`${x},${y}`);
  }

  source(x: number, y: number): Source | undefined {
    return this.def.sources.find((s) => s.x === x && s.y === y);
  }

  get cost(): number {
    let total = 0;
    for (const b of this.buildings.values()) total += COST[b.kind];
    return total;
  }

  /** Los edificios en orden de lectura (por filas, de norte a sur y de oeste a este): el orden del código de la fábrica. */
  layout(): Placement[] {
    return [...this.buildings.values()]
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map(({ kind, x, y, dir, recipe }) => (recipe ? { kind, x, y, dir, recipe } : { kind, x, y, dir }));
  }

  // ── Construir ──────────────────────────────────────────────────────────────

  /** Atiende una línea del protocolo y devuelve la respuesta (una línea, sin el salto). */
  handle(line: string): string {
    this.commands++;
    if (this.commands > MAX_COMMANDS) return 'end';
    const [name = '', ...args] = line.trim().split(/\s+/).filter(Boolean);
    switch (name.toLowerCase()) {
      case 'size':
        return args.length === 0 ? `${this.width} ${this.height}` : 'err args';
      case 'cost':
        return args.length === 0 ? String(this.cost) : 'err args';
      case 'goal':
        return args.length === 0 ? `${this.def.goal.item} ${this.def.goal.count} ${this.def.ticks}` : 'err args';
      case 'tile': {
        const at = coords(args);
        return typeof at === 'string' ? at : this.describe(at[0], at[1]);
      }
      case 'place': {
        if (args.length < 4) return 'err args';
        const [kind, xs, ys, dirName, recipe, ...rest] = args;
        if (rest.length) return 'err args';
        const at = coords([xs, ys]);
        if (typeof at === 'string') return at;
        return this.place(kind.toLowerCase(), at[0], at[1], dirName.toLowerCase(), recipe?.toLowerCase());
      }
      case 'remove': {
        const at = coords(args);
        if (typeof at === 'string') return at;
        if (this.status !== 'building') return 'end';
        if (!this.ground(at[0], at[1])) return 'err range';
        return this.buildings.delete(`${at[0]},${at[1]}`) ? 'ok' : 'err empty';
      }
      default:
        return 'err command';
    }
  }

  /** Lo que hay en una casilla, en palabras del protocolo. */
  describe(x: number, y: number): string {
    const g = this.ground(x, y);
    if (!g) return 'err range';
    if (g === '#') return 'wall';
    if (g === 'R') return 'receiver';
    if (g === 'S') {
      const s = this.source(x, y)!;
      return `source ${s.item} ${s.dir} ${s.every}`;
    }
    const b = this.building(x, y);
    if (!b) return 'floor';
    return b.recipe ? `${b.kind} ${b.dir} ${b.recipe}` : `${b.kind} ${b.dir}`;
  }

  /** Pone un edificio. Un nombre que no existe es un error de escritura; un lugar ocupado, una respuesta normal. */
  place(kindName: string, x: number, y: number, dirName: string, recipeName?: string): string {
    if (!KINDS.includes(kindName as Kind)) return 'err kind';
    const kind = kindName as Kind;
    const dir = DIR_ALIASES[dirName];
    if (!dir) return 'err direction';
    if (kind === 'mixer' ? recipeName !== 'alloy' && recipeName !== 'module' : recipeName !== undefined) return 'err recipe';
    if (this.status !== 'building') return 'end';
    const g = this.ground(x, y);
    if (!g) return 'err range';
    if (g === '#') return 'err wall';
    if (g !== '.' || this.building(x, y)) return 'err occupied';
    const placement: Placement = kind === 'mixer' ? { kind, x, y, dir, recipe: recipeName as MixRecipe } : { kind, x, y, dir };
    this.buildings.set(`${x},${y}`, { ...placement, slot: null, slotId: null, inputs: [], busy: 0, making: null, arrived: false });
    return 'ok';
  }

  // ── Producir ───────────────────────────────────────────────────────────────

  /** Un tic de producción: mover, trabajar, entregar. Devuelve el estado después del tic. */
  step(): Status {
    if (this.status === 'building') this.status = 'running';
    if (this.status !== 'running') return this.status;
    this.tick++;
    for (const b of this.buildings.values()) b.arrived = false;
    this.move();
    this.work();
    this.supply();
    if (this.delivered[this.def.goal.item] >= this.def.goal.count) this.status = 'won';
    else if (this.tick >= this.def.ticks) this.status = 'out';
    return this.status;
  }

  /** Corre la fábrica hasta el final. */
  run(): Status {
    while (this.step() === 'running');
    return this.status;
  }

  /** Si `item`, llegando desde (fx, fy), puede entrar a (x, y): una cinta libre que no mira hacia de donde viene, una máquina que lo usa y no lo tiene, o la bodega. */
  private accepts(x: number, y: number, item: Item, fx: number, fy: number): 'take' | 'deliver' | false {
    if (this.ground(x, y) === 'R') return 'deliver';
    const b = this.building(x, y);
    if (!b) return false;
    if (b.kind === 'belt') {
      const [dx, dy] = STEP[b.dir];
      // Una cinta no recibe por su frente: lo que viene de ahí chocaría con lo que ella entrega.
      if (x + dx === fx && y + dy === fy) return false;
      return b.slot === null ? 'take' : false;
    }
    const recipe = recipeOf(b);
    return recipe && recipe.inputs.includes(item) && !b.inputs.includes(item) ? 'take' : false;
  }

  /** Lo que sale de cada cinta y de cada máquina avanza una casilla, si hay dónde. Se repite hasta que nada más se mueva, para que una fila llena avance entera. */
  private move() {
    const order = [...this.buildings.values()].sort((a, b) => a.y - b.y || a.x - b.x);
    const moved = new Set<Building>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const b of order) {
        if (moved.has(b) || b.arrived || b.slot === null) continue;
        const [dx, dy] = STEP[b.dir];
        const tx = b.x + dx;
        const ty = b.y + dy;
        const how = this.accepts(tx, ty, b.slot, b.x, b.y);
        if (!how) continue;
        if (how === 'deliver') this.delivered[b.slot]++;
        else this.receive(this.building(tx, ty)!, b.slot, b.slotId ?? this.nextId++);
        b.slot = null;
        b.slotId = null;
        moved.add(b);
        changed = true;
      }
    }
  }

  private receive(target: Building, item: Item, id: number) {
    if (target.kind === 'belt') {
      target.slot = item;
      target.slotId = id;
      target.arrived = true;
    } else {
      target.inputs.push(item);
    }
  }

  /** Las máquinas terminan lo que estaban haciendo (si su salida está libre) y empiezan otra tanda si tienen todo. */
  private work() {
    for (const b of [...this.buildings.values()].sort((a, c) => a.y - c.y || a.x - c.x)) {
      const recipe = recipeOf(b);
      if (!recipe) continue;
      if (b.busy > 0) b.busy--;
      if (b.busy === 0 && b.making !== null && b.slot === null) {
        b.slot = b.making;
        b.slotId = this.nextId++;
        b.making = null;
        // Lo recién hecho sale en el próximo tic.
        b.arrived = true;
      }
      if (b.busy === 0 && b.making === null && recipe.inputs.every((i) => b.inputs.includes(i))) {
        b.inputs = b.inputs.filter((i) => !recipe.inputs.includes(i));
        b.making = recipe.output;
        b.busy = recipe.time;
      }
    }
  }

  /** Cada fuente entrega en su tic. Si su salida no puede recibir, esa pieza se pierde. */
  private supply() {
    for (const s of this.def.sources) {
      if ((this.tick - 1) % s.every !== 0) continue;
      const [dx, dy] = STEP[s.dir];
      const how = this.accepts(s.x + dx, s.y + dy, s.item, s.x, s.y);
      if (how === 'deliver') this.delivered[s.item]++;
      else if (how === 'take') this.receive(this.building(s.x + dx, s.y + dy)!, s.item, this.nextId++);
      else this.lost++;
    }
  }

  /** Las piezas que se ven en la cubierta, para dibujarlas: en cintas y a la salida de las máquinas. */
  items(): { id: number; x: number; y: number; item: Item; machine: boolean }[] {
    const out: { id: number; x: number; y: number; item: Item; machine: boolean }[] = [];
    for (const b of this.buildings.values()) if (b.slot) out.push({ id: b.slotId ?? 0, x: b.x, y: b.y, item: b.slot, machine: b.kind !== 'belt' });
    return out;
  }

  /** Lo que una máquina tiene adentro, para dibujarlo. */
  machineState(x: number, y: number): { inputs: Item[]; making: Item | null; busy: number } | null {
    const b = this.building(x, y);
    return b && b.kind !== 'belt' ? { inputs: [...b.inputs], making: b.making, busy: b.busy } : null;
  }
}

function coords(args: string[]): [number, number] | string {
  if (args.length !== 2 || !args.every((a) => /^-?\d+$/.test(a))) return 'err args';
  return [Number(args[0]), Number(args[1])];
}

/** Tres estrellas costando el par o menos; dos hasta un 30 % más; una si cumple el pedido. */
export function starsFor(cost: number, par: number): 1 | 2 | 3 {
  if (cost <= par) return 3;
  if (cost <= Math.ceil(par * 1.3)) return 2;
  return 1;
}

export { STEP };
