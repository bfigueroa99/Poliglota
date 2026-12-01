// La biblioteca de la Fábrica para JavaScript y TypeScript en el navegador: cada función arma una línea del protocolo
// (sim.ts), la manda y traduce la respuesta. Un nombre que no existe (un edificio, una dirección, una receta) lanza
// un error que lo explica; un lugar ocupado o un muro no es un error del programa: `place` devuelve `false` y la
// consola lo cuenta.

import { BotError, DIRECTIONS_HELP, int, RUN_ENDED, show, word } from '../codigo/errors';

export const KINDS_HELP = '"belt", "smelter", "press" o "mixer"';
export const RECIPES_HELP = '"alloy" o "module"';

export interface TileInfo {
  /** `floor`, `wall`, `receiver`, `source` o el edificio que hay (`belt`, `smelter`, `press`, `mixer`). */
  kind: string;
  /** Hacia dónde entrega un edificio o una fuente. */
  dir: string | null;
  /** Lo que entrega una fuente. */
  item: string | null;
  /** Cada cuántos tics entrega una fuente. */
  every: number | null;
  /** La receta de una mezcladora. */
  recipe: string | null;
}

export function parseTile(reply: string): TileInfo {
  const [kind, ...rest] = reply.split(' ');
  if (kind === 'source') return { kind, item: rest[0], dir: rest[1], every: Number(rest[2]), recipe: null };
  return { kind, dir: rest[0] ?? null, recipe: rest[1] ?? null, item: null, every: null };
}

export function makeApi(send: (line: string) => string, print: (text: string) => void): Record<string, (...args: never[]) => unknown> {
  const ask = (line: string) => {
    const reply = send(line);
    if (reply === 'end') throw RUN_ENDED;
    return reply;
  };
  return {
    place: (kind: unknown, x: unknown, y: unknown, dir: unknown, recipe?: unknown) => {
      const k = word('place', kind, 'el edificio');
      const line = `place ${k} ${int('place', x, 'x')} ${int('place', y, 'y')} ${word('place', dir, 'la dirección')}`;
      const reply = ask(recipe === undefined ? line : `${line} ${word('place', recipe, 'la receta')}`);
      if (reply === 'err kind') throw new BotError(`place: no conozco el edificio ${JSON.stringify(kind)}. Usa ${KINDS_HELP}.`);
      if (reply === 'err direction') throw new BotError(`place: no conozco la dirección ${JSON.stringify(dir)}. Usa ${DIRECTIONS_HELP}.`);
      if (reply === 'err recipe') {
        throw new BotError(
          k === 'mixer'
            ? `place: la mezcladora necesita su receta: ${RECIPES_HELP}.`
            : `place: solo la mezcladora lleva receta; ${JSON.stringify(kind)} no.`,
        );
      }
      return reply === 'ok';
    },
    remove: (x: unknown, y: unknown) => ask(`remove ${int('remove', x, 'x')} ${int('remove', y, 'y')}`) === 'ok',
    tile: (x: unknown, y: unknown) => {
      const reply = ask(`tile ${int('tile', x, 'x')} ${int('tile', y, 'y')}`);
      return reply === 'err range' ? null : parseTile(reply);
    },
    size: () => {
      const [width, height] = ask('size').split(' ').map(Number);
      return { width, height };
    },
    cost: () => Number(ask('cost')),
    goal: () => {
      const [item, count, ticks] = ask('goal').split(' ');
      return { item, count: Number(count), ticks: Number(ticks) };
    },
    print: (...args: unknown[]) => print(args.map(show).join(' ')),
  };
}
