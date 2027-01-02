// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const MAQUETAR_LIST: readonly PuzzleDef[] = [
  { id: 'al-centro', title: 'Al centro de la fila', difficulty: 1 },
  { id: 'al-rincon', title: 'Al rincón', difficulty: 1 },
  { id: 'columna-a-la-derecha', title: 'Una columna a la derecha', difficulty: 2 },
  { id: 'orden-de-carga', title: 'El orden de carga', difficulty: 2 },
  { id: 'dos-filas', title: 'Dos filas con pasillo', difficulty: 3 },
  { id: 'columnas-a-medida', title: 'Columnas a medida', difficulty: 2 },
  { id: 'una-caja-a-lo-ancho', title: 'Una caja a lo ancho', difficulty: 2 },
  { id: 'bodega-completa', title: 'La bodega completa', difficulty: 3 },
];
