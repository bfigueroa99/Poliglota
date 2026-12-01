// La biblioteca del bot para JavaScript y TypeScript en el navegador: cada función arma una línea del protocolo
// (sim.ts), la manda y traduce la respuesta a un valor de JavaScript. No tiene reglas propias: todo lo decide el
// simulador, igual que cuando el programa corre afuera con el puente.
//
// Un error de escritura (una dirección o un cultivo que no existen) lanza un error con su explicación: la referencia
// del género los calla, y es una de las quejas más repetidas (docs/replica/invernadero/recon.md). Que el bot no pueda hacer algo
// (un pilar, una casilla ocupada) no es un error del programa: la función devuelve `false` y la consola lo avisa.

/** Se lanza cuando la corrida terminó (meta cumplida o sin batería): corta el programa sin que sea un error. */
export const RUN_ENDED = Symbol('fin de la corrida');

export class BotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BotError';
  }
}

export const DIRECTIONS_HELP = '"north", "south", "east" o "west"';
export const CROPS_HELP = '"lettuce", "tomato" o "mushroom"';

export interface CellInfo {
  floor: 'tray' | 'dark' | 'pillar';
  crop: 'lettuce' | 'tomato' | 'mushroom' | null;
  state: 'none' | 'growing' | 'ripe' | 'pest';
  water: number;
  left: number;
}

export function parseCellInfo(reply: string): CellInfo {
  const [floor, crop, state, water, left] = reply.split(' ');
  return {
    floor: floor as CellInfo['floor'],
    crop: crop === 'none' ? null : (crop as CellInfo['crop']),
    state: state as CellInfo['state'],
    water: Number(water),
    left: Number(left),
  };
}

/** Las funciones que ve el programa, en el orden de la documentación. */
export const API_NAMES = ['move', 'harvest', 'plant', 'water', 'refill', 'wait', 'look', 'cell', 'pos', 'size', 'battery', 'tank', 'count', 'need', 'print'] as const;

export type BotApi = Record<(typeof API_NAMES)[number], (...args: never[]) => unknown>;

/**
 * Arma la biblioteca sobre una función que manda una línea y devuelve la respuesta. `print` escribe en la consola del
 * puzzle.
 */
export function makeApi(send: (line: string) => string, print: (text: string) => void): BotApi {
  const ask = (line: string) => {
    const reply = send(line);
    if (reply === 'end') throw RUN_ENDED;
    return reply;
  };
  const word = (fn: string, value: unknown, what: string) => {
    if (typeof value !== 'string') throw new BotError(`${fn}: falta ${what}, entre comillas`);
    return value;
  };
  const cropReply = (fn: string, crop: unknown, reply: string) => {
    if (reply === 'err crop') throw new BotError(`${fn}: no conozco el cultivo ${JSON.stringify(crop)}. Usa ${CROPS_HELP}.`);
    return reply;
  };
  const int = (fn: string, value: unknown, name: string) => {
    if (typeof value !== 'number' || !Number.isInteger(value)) throw new BotError(`${fn}: ${name} tiene que ser un número entero`);
    return value;
  };
  return {
    move: (dir: unknown) => {
      const reply = ask(`move ${word('move', dir, 'la dirección')}`);
      if (reply === 'err direction') throw new BotError(`move: no conozco la dirección ${JSON.stringify(dir)}. Usa ${DIRECTIONS_HELP}.`);
      return reply === 'ok';
    },
    harvest: () => {
      const reply = ask('harvest');
      return reply.startsWith('ok ') ? reply.slice(3) : reply;
    },
    plant: (crop: unknown) => cropReply('plant', crop, ask(`plant ${word('plant', crop, 'el cultivo')}`)) === 'ok',
    water: () => ask('water') === 'ok',
    refill: () => ask('refill') === 'ok',
    wait: () => {
      ask('wait');
    },
    look: () => parseCellInfo(ask('look')),
    cell: (x: unknown, y: unknown) => {
      const reply = ask(`cell ${int('cell', x, 'x')} ${int('cell', y, 'y')}`);
      return reply === 'err range' ? null : parseCellInfo(reply);
    },
    pos: () => {
      const [x, y] = ask('pos').split(' ').map(Number);
      return { x, y };
    },
    size: () => {
      const [width, height] = ask('size').split(' ').map(Number);
      return { width, height };
    },
    battery: () => Number(ask('battery')),
    tank: () => Number(ask('tank')),
    count: (crop: unknown) => Number(cropReply('count', crop, ask(`count ${word('count', crop, 'el cultivo')}`))),
    need: (crop: unknown) => Number(cropReply('need', crop, ask(`need ${word('need', crop, 'el cultivo')}`))),
    print: (...args: unknown[]) => print(args.map(show).join(' ')),
  };
}

export function show(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
