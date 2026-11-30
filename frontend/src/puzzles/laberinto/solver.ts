// El camino más corto de un laberinto, en teclas, con el motor Vim de verdad. Lo usan las pruebas para comprobar
// que el par de cada laberinto es el óptimo (y no una cota que alguien con más ingenio rompe).
//
// Es un Dijkstra sobre (casilla, monedas recogidas, última búsqueda con f/t). Las aristas son comandos completos
// (`3j`, `f*`, `gg`, `;`) que cuestan lo que se tipean. Con filas del mismo largo, la columna «deseada» del motor
// (la que `j` y `k` intentan conservar) siempre coincide con la del cursor, así que la casilla alcanza para
// describir la posición. La última búsqueda solo cuenta si el laberinto deja usar `;` o `,`.

import type { Pos } from '../../core/types';
import { Vim } from '../../vim/engine';
import { allCoins, collect, isWall, parseMaze, samePos, type LaberintoDef } from './logic';

const COUNTED = ['h', 'j', 'k', 'l', 'w', 'b', 'e', 'W', 'B', 'E', '$', '+', '-', '{', '}', ';', ','];
// Sin conteo: el 0 es un dígito, `^` lo ignora y `%` con conteo, en Vim, salta a un porcentaje del archivo.
const UNCOUNTED = ['0', '^', '%'];
const FINDS = ['f', 'F', 't', 'T'];

/** Los comandos que permite el laberinto, con los conteos que pueden servir. */
function commands(def: LaberintoDef): string[][] {
  const allowed = new Set(def.allowed);
  const counts = allowed.has('1');
  const height = def.rows.length;
  const reach = Math.max(height, def.rows[0].length);
  const chars = [...new Set(def.rows.join(''))];
  const out: string[][] = [];
  const add = (body: string[], max: number) => {
    out.push(body);
    if (counts) for (let n = 2; n <= max; n++) out.push([...String(n), ...body]);
  };
  for (const m of COUNTED) if (allowed.has(m)) add([m], reach);
  for (const m of UNCOUNTED) if (allowed.has(m)) out.push([m]);
  for (const f of FINDS) if (allowed.has(f)) for (const ch of chars) add([f, ch], 4);
  // `G` y `gg` sin conteo van a la última y a la primera línea; con conteo, a esa línea (`1G` también vale).
  if (allowed.has('G')) {
    out.push(['G']);
    if (counts) for (let n = 1; n <= height; n++) out.push([...String(n), 'G']);
  }
  if (allowed.has('g')) {
    out.push(['g', 'g']);
    if (counts) for (let n = 1; n <= height; n++) out.push([...String(n), 'g', 'g']);
    if (allowed.has('e')) add(['g', 'e'], reach);
  }
  return out;
}

export interface Solved {
  /** Cuántas teclas. */
  cost: number;
  /** Una solución de ese largo, tecla por tecla. */
  keys: string[];
}

/** La solución más corta, o null si el laberinto no tiene salida. */
export function solve(def: LaberintoDef): Solved | null {
  const maze = parseMaze(def);
  const width = def.rows[0].length;
  const cmds = commands(def);
  const repeats = def.allowed.includes(';') || def.allowed.includes(',');
  // Las búsquedas posibles, para recordar la última: la 0 es «ninguna».
  const finds: string[][] = [[]];
  const findIndex = new Map<string, number>([['', 0]]);
  if (repeats) {
    for (const c of cmds) {
      const at = c.findIndex((k) => FINDS.includes(k));
      if (at < 0) continue;
      const f = c.slice(at, at + 2);
      if (!findIndex.has(f.join(''))) {
        findIndex.set(f.join(''), finds.length);
        finds.push(f);
      }
    }
  }
  const nf = finds.length;
  const coinBits = maze.coins.length;
  const full = allCoins(maze);

  // Las aristas salen de (casilla, búsqueda) y no dependen de las monedas: se calculan una vez.
  const edgeCache = new Map<number, { to: Pos; find: number; keys: string[] }[]>();
  const edges = (pos: Pos, find: number) => {
    const id = (pos[0] * width + pos[1]) * nf + find;
    const cached = edgeCache.get(id);
    if (cached) return cached;
    const best = new Map<number, { to: Pos; find: number; keys: string[] }>();
    for (const keys of cmds) {
      const last = keys[keys.length - 1];
      const isRepeat = last === ';' || last === ',';
      if (isRepeat && find === 0) continue;
      const vim = new Vim(maze.text, pos);
      if (isRepeat) {
        // Para que `;` sepa qué repetir, se hace la búsqueda y se vuelve a la casilla (`row` y `col` son públicos).
        for (const k of finds[find]) vim.feed(k);
        vim.row = pos[0];
        vim.col = pos[1];
      }
      for (const k of keys) vim.feed(k);
      if (vim.mode !== 'normal' || vim.pendingKeys.length > 0 || vim.text !== maze.text) continue;
      const to = vim.cursor;
      if (isWall(maze, to)) continue;
      const at = keys.findIndex((k) => FINDS.includes(k));
      const nextFind = repeats && at >= 0 ? findIndex.get(keys.slice(at, at + 2).join(''))! : find;
      if (samePos(to, pos) && nextFind === find) continue;
      const target = (to[0] * width + to[1]) * nf + nextFind;
      const prev = best.get(target);
      if (!prev || prev.keys.length > keys.length) best.set(target, { to, find: nextFind, keys });
    }
    const list = [...best.values()];
    edgeCache.set(id, list);
    return list;
  };

  // Dijkstra con cubetas: los costos son enteros chicos.
  type State = { pos: Pos; got: number; find: number };
  const keyOf = (s: State) => ((s.pos[0] * width + s.pos[1]) * nf + s.find) * 2 ** coinBits + s.got;
  const start: State = { pos: maze.cursor, got: collect(maze, 0, maze.cursor), find: 0 };
  const dist = new Map<number, number>([[keyOf(start), 0]]);
  const from = new Map<number, { prev: number; keys: string[] }>();
  const states = new Map<number, State>([[keyOf(start), start]]);
  const buckets: number[][] = [[keyOf(start)]];
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const id of buckets[cost] ?? []) {
      if (dist.get(id) !== cost) continue;
      const s = states.get(id)!;
      if (s.got === full && samePos(s.pos, maze.exit)) {
        const keys: string[] = [];
        let cur = id;
        while (from.has(cur)) {
          const step = from.get(cur)!;
          keys.unshift(...step.keys);
          cur = step.prev;
        }
        return { cost, keys };
      }
      for (const e of edges(s.pos, s.find)) {
        const next: State = { pos: e.to, got: collect(maze, s.got, e.to), find: e.find };
        const nid = keyOf(next);
        const nd = cost + e.keys.length;
        if ((dist.get(nid) ?? Infinity) <= nd) continue;
        dist.set(nid, nd);
        states.set(nid, next);
        from.set(nid, { prev: id, keys: e.keys });
        (buckets[nd] ??= []).push(nid);
      }
    }
  }
  return null;
}
