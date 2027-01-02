// El catálogo de los puzzles, sin sus componentes: qué tipos hay, en el orden de la sección, y los puzzles de cada
// uno (id, título y dificultad, más los datos de su tipo). Lo usan las reglas del juego (core/game.ts, los logros) y
// la lectura del progreso (core/storage.ts), que no cargan React. Las pantallas usan ./index.ts, que agrega el
// componente de cada tipo.

import { AUTOMATAS } from './automatas/puzzles';
import { KATA_LIST } from './banco/list';
import { COMPUERTAS } from './compuertas/puzzles';
import { FABRICA } from './fabrica/puzzles';
import { GHOST_PUZZLES } from './fantasma/puzzles';
import { INVERNADERO } from './invernadero/puzzles';
import { LABERINTOS } from './laberinto/data';
import { MAQUETAR } from './maquetar/puzzles';
import { CASE_LIST } from './misterio/list';
import { PERMISOS } from './permisos/puzzles';
import { RAMAS_LIST } from './ramas/list';
import { REGEX_PUZZLES } from './regex/puzzles';
import { PLANIFICADOR } from './planificador/puzzles';
import { REGISTROS } from './registros/puzzles';
import { SELECTORES } from './selectores/puzzles';
import { SUBREDES } from './subredes/puzzles';
import { DAY_LIST } from './transmisiones/list';
import { PUZZLES as TUBERIAS } from './tuberias/puzzles';
import type { PuzzleDef, PuzzleKindId } from './types';

/** Los tipos, en el orden en que los muestra la sección. Son parte de la clave del progreso: no se renombran. */
export const PUZZLE_KIND_IDS: readonly PuzzleKindId[] = ['laberinto', 'regex', 'tuberias', 'ramas', 'fantasma', 'invernadero', 'fabrica', 'banco', 'transmisiones', 'misterio', 'automatas', 'compuertas', 'maquetar', 'permisos', 'selectores', 'subredes', 'planificador', 'registros'];

/** Los puzzles de cada tipo, de fácil a difícil. */
export const PUZZLE_CATALOG: Readonly<Record<PuzzleKindId, readonly PuzzleDef[]>> = {
  laberinto: LABERINTOS,
  regex: REGEX_PUZZLES,
  tuberias: TUBERIAS,
  ramas: RAMAS_LIST,
  fantasma: GHOST_PUZZLES,
  invernadero: INVERNADERO,
  fabrica: FABRICA,
  // De las Ramas, el Banco, las Transmisiones y el Misterio SQL, solo lo que se lista (list.ts): su contenido es pesado y llega con la sección.
  banco: KATA_LIST,
  transmisiones: DAY_LIST,
  misterio: CASE_LIST,
  automatas: AUTOMATAS,
  compuertas: COMPUERTAS,
  maquetar: MAQUETAR,
  permisos: PERMISOS,
  selectores: SELECTORES,
  subredes: SUBREDES,
  planificador: PLANIFICADOR,
  registros: REGISTROS,
};

/**
 * El nombre de cada tipo, como lo muestra la sección (el `name` de su ./<tipo>/index.ts, que carga React): lo usa la línea
 * de tiempo del perfil (core/timeline.ts). Una prueba (core/puzzles.test.ts) exige que sean los mismos.
 */
export const PUZZLE_KIND_NAMES: Readonly<Record<PuzzleKindId, string>> = {
  laberinto: 'Laberinto Vim',
  regex: 'Crucigrama de regex',
  tuberias: 'Tuberías de Bash',
  ramas: 'Ramas de Git',
  fantasma: 'Carrera contra el fantasma',
  invernadero: 'Invernadero',
  fabrica: 'Fábrica',
  banco: 'Banco de pruebas',
  transmisiones: 'Transmisiones',
  misterio: 'Misterio SQL',
  automatas: 'Autómatas',
  compuertas: 'Compuertas',
  maquetar: 'Maquetar',
  permisos: 'Permisos',
  selectores: 'Selectores',
  subredes: 'Subredes',
  planificador: 'Planificador',
  registros: 'Registros',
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
