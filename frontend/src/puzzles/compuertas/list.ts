// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const COMPUERTAS_LIST: readonly PuzzleDef[] = [
  { id: 'not-con-nand', title: 'NOT con una NAND', difficulty: 1 },
  { id: 'and', title: 'AND', difficulty: 1 },
  { id: 'or', title: 'OR', difficulty: 1 },
  { id: 'xor', title: 'XOR', difficulty: 2 },
  { id: 'multiplexor', title: 'Multiplexor', difficulty: 2 },
  { id: 'medio-sumador', title: 'Medio sumador', difficulty: 2 },
  { id: 'sumador-completo', title: 'Sumador completo', difficulty: 3 },
  { id: 'sumador-de-2-bits', title: 'Sumador de 2 bits', difficulty: 3 },
];
