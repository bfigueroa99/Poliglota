// El código de repetición: una corrida guardada como su lista de acciones. Como el simulador es determinista, volver a
// correr esas acciones da exactamente el mismo resultado, y así el navegador verifica una corrida hecha en otra parte
// (el puente de Node, con un programa en cualquier lenguaje) sin creerle nada.
//
// Formato: `inv1.<puzzle>.<cuántas acciones>.<acciones>`. Cada acción es una letra y una racha de la misma letra va
// comprimida con su largo (`EEEEH` → `E4H`). El número de acciones detecta un código cortado al copiarlo.

import { Bay, type Action, type BayDef, type Crop } from './sim';

const PREFIX = 'inv1';

const LETTER: Record<string, string> = {
  'move:north': 'N',
  'move:south': 'S',
  'move:east': 'E',
  'move:west': 'W',
  harvest: 'H',
  'plant:lettuce': 'l',
  'plant:tomato': 't',
  'plant:mushroom': 'm',
  water: 'A',
  refill: 'R',
  wait: 'Z',
};

const keyOf = (a: Action) => (a.kind === 'move' ? `move:${a.dir}` : a.kind === 'plant' ? `plant:${a.crop}` : a.kind);

const ACTION_OF: Record<string, Action> = Object.fromEntries(
  Object.entries(LETTER).map(([key, letter]) => {
    const [kind, arg] = key.split(':');
    const action: Action =
      kind === 'move'
        ? { kind: 'move', dir: arg as 'north' }
        : kind === 'plant'
          ? { kind: 'plant', crop: arg as Crop }
          : ({ kind } as Action);
    return [letter, action];
  }),
);

/** Las acciones en letras, con las rachas comprimidas. */
export function encodeActions(actions: readonly Action[]): string {
  let out = '';
  let i = 0;
  while (i < actions.length) {
    const letter = LETTER[keyOf(actions[i])];
    let n = 1;
    while (i + n < actions.length && LETTER[keyOf(actions[i + n])] === letter) n++;
    out += n > 1 ? `${letter}${n}` : letter;
    i += n;
  }
  return out;
}

export function decodeActions(text: string): Action[] {
  const actions: Action[] = [];
  const re = /([A-Za-z])(\d*)/gy;
  let m: RegExpExecArray | null;
  let consumed = 0;
  while ((m = re.exec(text))) {
    const action = ACTION_OF[m[1]];
    if (!action) throw new ReplayError(`la letra «${m[1]}» no es una acción`);
    const n = m[2] ? Number(m[2]) : 1;
    if (n < 1 || n > 100_000) throw new ReplayError('una racha de acciones fuera de rango');
    for (let k = 0; k < n; k++) actions.push(action);
    consumed = re.lastIndex;
    if (actions.length > 1_000_000) throw new ReplayError('demasiadas acciones');
  }
  if (consumed !== text.length) throw new ReplayError(`hay algo que no es una acción en la posición ${consumed + 1}`);
  return actions;
}

export class ReplayError extends Error {}

export function encodeReplay(puzzleId: string, actions: readonly Action[]): string {
  return `${PREFIX}.${puzzleId}.${actions.length}.${encodeActions(actions)}`;
}

/** Lee un código pegado (con saltos de línea o espacios en medio, como queda al copiarlo de una terminal). */
export function decodeReplay(code: string): { puzzleId: string; actions: Action[] } {
  const clean = code.replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts.length !== 4 || parts[0] !== PREFIX) throw new ReplayError('no parece un código del Invernadero: empieza con «inv1.»');
  const [, puzzleId, count, body] = parts;
  if (!/^[a-z0-9-]+$/.test(puzzleId)) throw new ReplayError('el nombre del puzzle no es válido');
  if (!/^\d+$/.test(count)) throw new ReplayError('falta el número de acciones');
  const actions = decodeActions(body);
  if (actions.length !== Number(count)) {
    throw new ReplayError(`dice ${count} acciones y trae ${actions.length}: ¿se cortó al copiarlo?`);
  }
  return { puzzleId, actions };
}

/** Vuelve a correr una lista de acciones desde el comienzo del puzzle. */
export function replay(def: BayDef, actions: readonly Action[]): Bay {
  const bay = new Bay(def);
  for (const a of actions) {
    if (bay.status !== 'running') break;
    bay.act(a);
  }
  return bay;
}
