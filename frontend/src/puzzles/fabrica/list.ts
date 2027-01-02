// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const FABRICA_LIST: readonly PuzzleDef[] = [
  { id: 'primera-cinta', title: 'Primera cinta', difficulty: 1 },
  { id: 'doblar-la-esquina', title: 'Doblar la esquina', difficulty: 1 },
  { id: 'el-primer-horno', title: 'El primer horno', difficulty: 1 },
  { id: 'dos-minas', title: 'Dos minas, una bodega', difficulty: 2 },
  { id: 'tres-minas', title: 'Tres minas', difficulty: 2 },
  { id: 'aleacion', title: 'Aleación', difficulty: 2 },
  { id: 'rodear-los-muros', title: 'Rodear los muros', difficulty: 3 },
  { id: 'linea-de-montaje', title: 'Línea de montaje', difficulty: 3 },
];
