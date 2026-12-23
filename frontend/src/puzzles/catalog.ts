// El catálogo de los puzzles, sin sus componentes: qué tipos hay, en el orden de la sección, y los puzzles de cada
// uno (id, título y dificultad, más los datos de su tipo). Lo usan las reglas del juego (core/game.ts, los logros) y
// la lectura del progreso (core/storage.ts), que no cargan React. Las pantallas usan ./index.ts, que agrega el
// componente de cada tipo.

import { KATA_LIST } from './banco/list';
import { FABRICA } from './fabrica/puzzles';
import { GHOST_PUZZLES } from './fantasma/puzzles';
import { INVERNADERO } from './invernadero/puzzles';
import { LABERINTOS } from './laberinto/data';
import { CASE_LIST } from './misterio/list';
import { REGEX_PUZZLES } from './regex/puzzles';
import { DAY_LIST } from './transmisiones/list';
import { PUZZLES as TUBERIAS } from './tuberias/puzzles';
import type { PuzzleDef, PuzzleKindId } from './types';

/** Los tipos, en el orden en que los muestra la sección. Son parte de la clave del progreso: no se renombran. */
export const PUZZLE_KIND_IDS: readonly PuzzleKindId[] = ['laberinto', 'regex', 'tuberias', 'fantasma', 'invernadero', 'fabrica', 'banco', 'transmisiones', 'misterio'];

/** Los puzzles de cada tipo, de fácil a difícil. */
export const PUZZLE_CATALOG: Readonly<Record<PuzzleKindId, readonly PuzzleDef[]>> = {
  laberinto: LABERINTOS,
  regex: REGEX_PUZZLES,
  tuberias: TUBERIAS,
  fantasma: GHOST_PUZZLES,
  invernadero: INVERNADERO,
  fabrica: FABRICA,
  // Del Banco, las Transmisiones y el Misterio SQL, solo lo que se lista (list.ts): su contenido es pesado y llega con la sección.
  banco: KATA_LIST,
  transmisiones: DAY_LIST,
  misterio: CASE_LIST,
};

export function isPuzzleKindId(id: string): id is PuzzleKindId {
  return (PUZZLE_KIND_IDS as readonly string[]).includes(id);
}

/** La clave de un puzzle en el progreso guardado: `tipo/id`. */
export const puzzleKey = (kind: PuzzleKindId, id: string) => `${kind}/${id}`;

/** Las claves de todos los puzzles, en el orden de la sección. */
export const ALL_PUZZLE_KEYS: readonly string[] = PUZZLE_KIND_IDS.flatMap((kind) => PUZZLE_CATALOG[kind].map((p) => puzzleKey(kind, p.id)));

/**
 * Si un puzzle ya se puede jugar: los que tienen `opensOn` (las Transmisiones) se abren ese día, en hora local. `today`
 * va como `AAAA-MM-DD` (core/game.ts, `dayOf`), así la comparación de textos es la de las fechas.
 */
export function isPuzzleOpen(p: Pick<PuzzleDef, 'opensOn'>, today: string): boolean {
  return !p.opensOn || p.opensOn <= today;
}
