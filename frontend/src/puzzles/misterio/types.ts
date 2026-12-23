// Un caso del Misterio SQL: la historia, la base donde está la verdad y a quién hay que acusar.

import type { PuzzleDef } from '../types';

/** Una tabla del caso, como la ve el jugador antes de consultarla. */
export interface CaseTable {
  name: string;
  /** Las columnas, en el orden de la tabla (una prueba lo compara con la base). */
  columns: string[];
  /** Qué guarda, en una frase. */
  about: string;
}

export interface MisterioDef extends PuzzleDef {
  /** El caso, en mini-markdown: qué pasó y qué se sabe. */
  story: string;
  /** El SQL que arma la base del caso (CREATE TABLE e INSERT). Cada consulta corre en una base recién armada. */
  setup: string;
  tables: CaseTable[];
  /** La consulta con que se abre el editor. */
  starter: string;
  /** El nombre que hay que entregar, tal como está en la base. */
  answer: string;
  /** Una consulta que lo encuentra: se muestra al cerrar el caso, y las pruebas la corren. */
  solution: string;
  /** Qué une la consulta, en mini-markdown: se muestra al cerrar el caso. */
  epilogue: string;
}
