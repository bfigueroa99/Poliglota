// Los datos de un puzzle de Tuberías y de las piezas con que se arma. El jugador no escribe: agrega comandos de la
// caja de herramientas del puzzle y elige sus argumentos de las listas que el puzzle ofrece. Así es un puzzle y no
// una terminal libre, y en el teléfono todo se hace tocando.

import type { PuzzleDef } from '../types';
import type { Command, CommandName } from './sim';

export type GrepFlag = 'v' | 'i' | 'c' | 'E';
export type SortFlag = 'r' | 'n' | 'u';

/** Un conjunto de tr como lo pide el comando: `{ set1: ';', set2: '\\n' }` o `{ d: true, set1: '"' }`. */
export interface TrForm {
  set1: string;
  set2?: string;
  d?: boolean;
}

/**
 * Un comando de la caja de herramientas y lo que se puede elegir en él. Las banderas que se omiten quedan todas
 * disponibles; las listas de valores las pone el puzzle, y la primera es la que trae el comando al agregarlo.
 */
export type ToolSpec =
  | { name: 'grep'; patterns: string[]; flags?: GrepFlag[] }
  /** `keys` son los valores de `-k` («2,2»); `separators`, los de `-t`. Sin ellos se ordena la línea entera. */
  | { name: 'sort'; flags?: SortFlag[]; keys?: string[]; separators?: string[] }
  | { name: 'uniq'; flags?: 'c'[] }
  | { name: 'head'; counts: number[] }
  | { name: 'tail'; counts: number[] }
  | { name: 'wc' }
  | { name: 'cut'; delimiters: string[]; fields: string[] }
  | { name: 'tr'; forms: TrForm[] }
  | { name: 'rev' }
  | { name: 'nl' }
  | { name: 'awk'; fields: number[] };

export interface TuberiasPuzzle extends PuzzleDef {
  /** Una línea que cuenta qué hay que averiguar. */
  story: string;
  /** El archivo de entrada: lo lee el `cat` del comienzo de la tubería. Solo ASCII (ver sim.ts). */
  file: { name: string; content: string };
  /** La salida a la que hay que llegar, byte a byte. Es la que da GNU con la solución (ver gnu.json). */
  target: string;
  /** Los comandos que se pueden agregar, en el orden de la caja de herramientas. */
  tools: ToolSpec[];
  /** Cuántos comandos usa la mejor solución conocida (el `cat` del comienzo no cuenta). */
  par: number;
  /** Una solución en el par. */
  solution: Command[];
}

export type { Command, CommandName };
