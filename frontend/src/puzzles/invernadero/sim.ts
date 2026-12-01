// El simulador del Invernadero: la bahía de cultivo de la nave, una grilla de bandejas, y el bot que la trabaja.
//
// Todo pasa por `Bay.handle(línea)`: el programa del jugador manda una orden en una línea de texto («move east»,
// «harvest», «look») y recibe una línea de respuesta. Es el mismo protocolo en los tres caminos: el JavaScript, el
// TypeScript y el Python que corren en el navegador lo usan a través de su biblioteca (clients.ts), y cualquier otro
// lenguaje lo habla por su entrada y su salida estándar, con el puente de Node (bridge.ts). Por eso el simulador no
// sabe en qué lenguaje está escrito el programa: solo lee líneas.
//
// Es determinista: sin azar ni reloj. Un mismo puzzle con la misma lista de acciones termina siempre igual, y eso
// permite guardar una corrida como su lista de acciones (replay.ts) y verificarla en el navegador volviéndola a correr.
//
// Las reglas, en corto: cada acción gasta 1 de batería y deja pasar un tic; mirar es gratis y no deja pasar el tiempo.
// En cada tic las plantas crecen (con agua, si el puzzle la exige) y la plaga, si hay, salta a sus vecinas cada tantos
// tics. La corrida se gana al juntar lo que pide la meta y se pierde al quedar sin batería.

export type Crop = 'lettuce' | 'tomato' | 'mushroom';
export type Floor = 'tray' | 'dark' | 'pillar';
export type Dir = 'north' | 'south' | 'east' | 'west';

export const CROPS: readonly Crop[] = ['lettuce', 'tomato', 'mushroom'];

/** Cuántos tics de crecimiento necesita cada cultivo para madurar. */
export const GROW: Readonly<Record<Crop, number>> = { lettuce: 5, tomato: 10, mushroom: 7 };

/** Dónde se siembra cada cultivo: los hongos solo en la sombra, lo demás solo en bandeja con luz. */
export const SOIL: Readonly<Record<Crop, Floor>> = { lettuce: 'tray', tomato: 'tray', mushroom: 'dark' };

/** Los nombres para el jugador, en singular y plural. */
export const CROP_NAMES: Readonly<Record<Crop, { one: string; many: string }>> = {
  lettuce: { one: 'lechuga', many: 'lechugas' },
  tomato: { one: 'tomate', many: 'tomates' },
  mushroom: { one: 'hongo', many: 'hongos' },
};

/** Hacia dónde mueve cada dirección: x crece hacia el este, y hacia el sur (el muelle está arriba a la izquierda). */
const STEP: Readonly<Record<Dir, readonly [number, number]>> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

const DIR_ALIASES: Readonly<Record<string, Dir>> = {
  n: 'north',
  north: 'north',
  s: 'south',
  south: 'south',
  e: 'east',
  east: 'east',
  w: 'west',
  west: 'west',
};

export interface Cell {
  floor: Floor;
  crop: Crop | null;
  /** Tics de crecimiento acumulados; madura al llegar a GROW[crop]. */
  age: number;
  /** Tics de crecimiento que le quedan al agua de la bandeja (solo importa con la regla de riego). */
  water: number;
  /** Una planta con plaga no crece ni se puede cosechar: solo sacarla. */
  pest: boolean;
}

export interface Rules {
  /** Riego: las plantas solo crecen con agua. `tank` es lo que carga el bot; `fill`, cuánto deja cada riego. */
  water?: { tank: number; fill: number };
  /** Plaga: cada `every` tics, cada planta con plaga contagia a sus vecinas (norte, sur, este y oeste). */
  pests?: { every: number };
}

/** Lo que necesita el simulador de un puzzle: el resto (título, historia) vive en puzzles.ts. */
export interface BayDef {
  /** Filas de la bahía, de norte a sur; cada carácter es una casilla (ver `parseCell`). */
  rows: readonly string[];
  /** Edades de las plantas, si no están recién sembradas ni maduras: filas paralelas a `rows`, un dígito o `-`. */
  ages?: readonly string[];
  /** Dónde empieza el bot, que es también el muelle donde se recarga el agua. */
  start: { x: number; y: number };
  goal: Partial<Record<Crop, number>>;
  /** La batería: cuántas acciones hay para cumplir la meta. */
  battery: number;
  rules?: Rules;
}

/**
 * Las casillas del mapa: `.` bandeja vacía, `:` bandeja en sombra vacía, `#` pilar. Las letras son plantas: en
 * mayúscula maduras, en minúscula recién sembradas (o con la edad que diga `ages`): `L`/`l` lechuga, `T`/`t` tomate,
 * `M`/`m` hongo (los hongos van sobre sombra). `x` es un tomate con plaga.
 */
const LEGEND: Readonly<Record<string, Omit<Cell, 'water'>>> = {
  '.': { floor: 'tray', crop: null, age: 0, pest: false },
  ':': { floor: 'dark', crop: null, age: 0, pest: false },
  '#': { floor: 'pillar', crop: null, age: 0, pest: false },
  L: { floor: 'tray', crop: 'lettuce', age: GROW.lettuce, pest: false },
  l: { floor: 'tray', crop: 'lettuce', age: 0, pest: false },
  T: { floor: 'tray', crop: 'tomato', age: GROW.tomato, pest: false },
  t: { floor: 'tray', crop: 'tomato', age: 0, pest: false },
  M: { floor: 'dark', crop: 'mushroom', age: GROW.mushroom, pest: false },
  m: { floor: 'dark', crop: 'mushroom', age: 0, pest: false },
  x: { floor: 'tray', crop: 'tomato', age: 0, pest: true },
};

export function parseCell(ch: string, age?: string): Cell {
  const base = LEGEND[ch];
  if (!base) throw new Error(`Casilla desconocida en el mapa: «${ch}»`);
  const cell: Cell = { ...base, water: 0 };
  if (age !== undefined && age !== '-' && age !== ' ') {
    const n = Number.parseInt(age, 36);
    if (!cell.crop || Number.isNaN(n)) throw new Error(`Edad «${age}» en una casilla sin planta («${ch}»)`);
    cell.age = Math.min(n, GROW[cell.crop]);
  }
  return cell;
}

/** Las acciones (lo que gasta batería), con la letra que las representa en un código de repetición. */
export type Action =
  | { kind: 'move'; dir: Dir }
  | { kind: 'harvest' }
  | { kind: 'plant'; crop: Crop }
  | { kind: 'water' }
  | { kind: 'refill' }
  | { kind: 'wait' };

export type Status = 'running' | 'won' | 'out';

/** Lo que pasó en la última acción, para que la pantalla lo pueda mostrar (un destello, un aviso). */
export interface Event {
  action: Action;
  reply: string;
}

/** El tope de órdenes por corrida (mirar incluido): corta un bucle que solo mira sin hacer nada. */
export const MAX_COMMANDS = 500_000;

export class Bay {
  readonly width: number;
  readonly height: number;
  readonly cells: Cell[];
  readonly def: BayDef;
  x: number;
  y: number;
  tank: number;
  /** Batería gastada (una por acción). */
  used = 0;
  readonly inventory: Record<Crop, number> = { lettuce: 0, tomato: 0, mushroom: 0 };
  /** Plantas que se arrancaron sin madurar. */
  lost = 0;
  /** Plantas con plaga que se sacaron. */
  cleaned = 0;
  status: Status = 'running';
  /** Todas las acciones, en orden: con esto se repite la corrida. */
  readonly actions: Action[] = [];
  commands = 0;
  last: Event | null = null;

  constructor(def: BayDef) {
    this.def = def;
    this.height = def.rows.length;
    this.width = def.rows[0]?.length ?? 0;
    this.cells = [];
    def.rows.forEach((row, y) => {
      if (row.length !== this.width) throw new Error(`La fila ${y} del mapa tiene otro largo`);
      [...row].forEach((ch, x) => this.cells.push(parseCell(ch, def.ages?.[y]?.[x])));
    });
    this.x = def.start.x;
    this.y = def.start.y;
    this.tank = def.rules?.water?.tank ?? 0;
    if (this.at(this.x, this.y)?.floor === 'pillar') throw new Error('El bot no puede empezar sobre un pilar');
  }

  at(x: number, y: number): Cell | undefined {
    return x >= 0 && y >= 0 && x < this.width && y < this.height ? this.cells[y * this.width + x] : undefined;
  }

  /** Cuánto falta de la meta para un cultivo. */
  need(crop: Crop): number {
    return Math.max(0, (this.def.goal[crop] ?? 0) - this.inventory[crop]);
  }

  get battery(): number {
    return this.def.battery - this.used;
  }

  /** Atiende una línea del protocolo y devuelve la respuesta (una línea, sin el salto). */
  handle(line: string): string {
    this.commands++;
    const words = line.trim().split(/\s+/).filter(Boolean);
    const [name = '', ...args] = words;
    const command = name.toLowerCase();
    if (this.commands > MAX_COMMANDS) return 'end';

    // Mirar: gratis, sin tiempo, y vale también cuando la corrida terminó (para mostrar cómo quedó).
    switch (command) {
      case 'look':
        return args.length === 0 ? describe(this.at(this.x, this.y)!) : 'err args';
      case 'cell': {
        if (args.length !== 2 || !args.every((a) => /^-?\d+$/.test(a))) return 'err args';
        const cell = this.at(Number(args[0]), Number(args[1]));
        return cell ? describe(cell) : 'err range';
      }
      case 'pos':
        return `${this.x} ${this.y}`;
      case 'size':
        return `${this.width} ${this.height}`;
      case 'battery':
        return String(this.battery);
      case 'tank':
        return String(this.tank);
      case 'count':
      case 'need': {
        const crop = args[0] as Crop;
        if (args.length !== 1 || !CROPS.includes(crop)) return 'err crop';
        return String(command === 'count' ? this.inventory[crop] : this.need(crop));
      }
    }

    const action = parseAction(command, args);
    if (typeof action === 'string') return action;
    if (this.status !== 'running') return 'end';
    return this.act(action);
  }

  /** Hace una acción: gasta batería, aplica el efecto y deja pasar un tic. */
  act(action: Action): string {
    if (this.status !== 'running') return 'end';
    this.actions.push(action);
    this.used++;
    const reply = this.apply(action);
    this.tick();
    if (CROPS.every((c) => this.need(c) === 0)) this.status = 'won';
    else if (this.battery <= 0) this.status = 'out';
    this.last = { action, reply };
    return reply;
  }

  private apply(action: Action): string {
    const here = this.at(this.x, this.y)!;
    switch (action.kind) {
      case 'move': {
        const [dx, dy] = STEP[action.dir];
        const next = this.at(this.x + dx, this.y + dy);
        if (!next || next.floor === 'pillar') return 'blocked';
        this.x += dx;
        this.y += dy;
        return 'ok';
      }
      case 'harvest': {
        if (!here.crop) return 'empty';
        const crop = here.crop;
        const ripe = here.age >= GROW[crop];
        const pest = here.pest;
        here.crop = null;
        here.age = 0;
        here.pest = false;
        if (pest) {
          this.cleaned++;
          return 'pest';
        }
        if (!ripe) {
          this.lost++;
          return 'lost';
        }
        this.inventory[crop]++;
        return `ok ${crop}`;
      }
      case 'plant': {
        if (here.floor !== SOIL[action.crop]) return 'err floor';
        if (here.crop) return 'err occupied';
        here.crop = action.crop;
        here.age = 0;
        return 'ok';
      }
      case 'water': {
        const rule = this.def.rules?.water;
        if (!rule) return 'err no-tank';
        if (this.tank <= 0) return 'err tank-empty';
        this.tank--;
        here.water = rule.fill;
        return 'ok';
      }
      case 'refill': {
        const rule = this.def.rules?.water;
        if (!rule) return 'err no-tank';
        if (this.x !== this.def.start.x || this.y !== this.def.start.y) return 'err not-at-dock';
        this.tank = rule.tank;
        return 'ok';
      }
      case 'wait':
        return 'ok';
    }
  }

  /** Un tic: crecen las plantas y, cuando toca, la plaga salta a las vecinas. */
  private tick() {
    const watered = Boolean(this.def.rules?.water);
    for (const cell of this.cells) {
      if (!cell.crop || cell.pest || cell.age >= GROW[cell.crop]) continue;
      if (watered) {
        if (cell.water <= 0) continue;
        cell.water--;
      }
      cell.age++;
    }
    const every = this.def.rules?.pests?.every;
    if (every && this.used % every === 0) {
      const infected: Cell[] = [];
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (!this.at(x, y)!.pest) continue;
          for (const [dx, dy] of Object.values(STEP)) {
            const n = this.at(x + dx, y + dy);
            if (n?.crop && !n.pest) infected.push(n);
          }
        }
      }
      for (const cell of infected) cell.pest = true;
    }
  }
}

/** La respuesta de `look` y `cell`: piso, cultivo, estado, agua y tics que le faltan para madurar. */
export function describe(cell: Cell): string {
  if (!cell.crop) return `${cell.floor} none none ${cell.water} 0`;
  const left = Math.max(0, GROW[cell.crop] - cell.age);
  const state = cell.pest ? 'pest' : left === 0 ? 'ripe' : 'growing';
  return `${cell.floor} ${cell.crop} ${state} ${cell.water} ${cell.pest ? 0 : left}`;
}

/** Lee una acción del protocolo. Si no es una acción válida devuelve la respuesta de error (sin gastar batería). */
export function parseAction(command: string, args: string[]): Action | string {
  switch (command) {
    case 'move': {
      const dir = args.length === 1 ? DIR_ALIASES[args[0].toLowerCase()] : undefined;
      return dir ? { kind: 'move', dir } : 'err direction';
    }
    case 'plant': {
      const crop = args[0]?.toLowerCase() as Crop;
      return args.length === 1 && CROPS.includes(crop) ? { kind: 'plant', crop } : 'err crop';
    }
    case 'harvest':
    case 'water':
    case 'refill':
    case 'wait':
      return args.length === 0 ? { kind: command } : 'err args';
    default:
      return 'err command';
  }
}

/** El resultado de una corrida terminada, en estrellas: tres dentro del par, dos hasta un 30 % más, una si se cumplió. */
export function starsFor(used: number, par: number): 1 | 2 | 3 {
  if (used <= par) return 3;
  if (used <= Math.ceil(par * 1.3)) return 2;
  return 1;
}
