// El catálogo de los puzzles, sin sus componentes ni sus datos: qué tipos hay, en el orden de la sección, y los puzzles
// de cada uno (id, título y dificultad), de la lista liviana de cada tipo (./<tipo>/list.ts). Los enunciados, los
// tableros y las soluciones llegan con la sección (#544: con los datos completos, el JavaScript inicial crecía con cada
// puzzle nuevo). Lo usan las reglas del juego (core/game.ts, los logros) y la lectura del progreso (core/storage.ts),
// que no cargan React. Las pantallas usan ./index.ts, que agrega los datos y el componente de cada tipo.

import { AUTOMATAS_LIST } from './automatas/list';
import { KATA_LIST } from './banco/list';
import { COMPUERTAS_LIST } from './compuertas/list';
import { FABRICA_LIST } from './fabrica/list';
import { GHOST_LIST } from './fantasma/list';
import { INVERNADERO_LIST } from './invernadero/list';
import { LABERINTO_LIST } from './laberinto/list';
import { MAQUETAR_LIST } from './maquetar/list';
import { CASE_LIST } from './misterio/list';
import { PERMISOS_LIST } from './permisos/list';
import { PLANIFICADOR_LIST } from './planificador/list';
import { RAMAS_LIST } from './ramas/list';
import { REGEX_LIST } from './regex/list';
import { REGISTROS_LIST } from './registros/list';
import { SELECTORES_LIST } from './selectores/list';
import { SUBREDES_LIST } from './subredes/list';
import { DAY_LIST } from './transmisiones/list';
import { TUBERIAS_LIST } from './tuberias/list';
import type { PuzzleDef, PuzzleKindId } from './types';

/** Los tipos, en el orden en que los muestra la sección. Son parte de la clave del progreso: no se renombran. */
export const PUZZLE_KIND_IDS: readonly PuzzleKindId[] = ['laberinto', 'regex', 'tuberias', 'ramas', 'fantasma', 'invernadero', 'fabrica', 'banco', 'transmisiones', 'misterio', 'automatas', 'compuertas', 'maquetar', 'permisos', 'selectores', 'subredes', 'planificador', 'registros'];

/** Los puzzles de cada tipo, de fácil a difícil: solo lo que se lista (una prueba exige que calce con sus datos). */
export const PUZZLE_CATALOG: Readonly<Record<PuzzleKindId, readonly PuzzleDef[]>> = {
  laberinto: LABERINTO_LIST,
  regex: REGEX_LIST,
  tuberias: TUBERIAS_LIST,
  ramas: RAMAS_LIST,
  fantasma: GHOST_LIST,
  invernadero: INVERNADERO_LIST,
  fabrica: FABRICA_LIST,
  banco: KATA_LIST,
  transmisiones: DAY_LIST,
  misterio: CASE_LIST,
  automatas: AUTOMATAS_LIST,
  compuertas: COMPUERTAS_LIST,
  maquetar: MAQUETAR_LIST,
  permisos: PERMISOS_LIST,
  selectores: SELECTORES_LIST,
  subredes: SUBREDES_LIST,
  planificador: PLANIFICADOR_LIST,
  registros: REGISTROS_LIST,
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
