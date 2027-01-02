// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const SELECTORES_LIST: readonly PuzzleDef[] = [
  { id: 'las-notas', title: 'Las notas de la bodega', difficulty: 1 },
  { id: 'lo-fragil', title: 'Lo frágil', difficulty: 1 },
  { id: 'el-estante-b', title: 'El estante B', difficulty: 1 },
  { id: 'sueltas-en-el-estante', title: 'Sueltas en el estante', difficulty: 2 },
  { id: 'justo-despues', title: 'Justo después de lo frágil', difficulty: 2 },
  { id: 'despues-de-la-linea', title: 'Después de la línea', difficulty: 2 },
  { id: 'rumbo-a-marte', title: 'Rumbo a Marte', difficulty: 2 },
  { id: 'las-puntas', title: 'Las puntas de cada estante', difficulty: 3 },
  { id: 'cada-tercera', title: 'Cada tercera caja', difficulty: 3 },
  { id: 'menos-lo-fragil', title: 'Todo menos lo frágil', difficulty: 3 },
];
