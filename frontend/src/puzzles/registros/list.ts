// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const REGISTROS_LIST: readonly PuzzleDef[] = [
  { id: 'la-copia', title: 'La copia', difficulty: 1 },
  { id: 'de-a-pares', title: 'De a pares', difficulty: 1 },
  { id: 'sin-ceros', title: 'Sin ceros', difficulty: 1 },
  { id: 'el-mayor', title: 'El mayor de cada par', difficulty: 2 },
  { id: 'cuenta-atras', title: 'Cuenta regresiva', difficulty: 2 },
  { id: 'multiplica', title: 'Multiplicar sumando', difficulty: 3 },
  { id: 'al-reves', title: 'Al revés', difficulty: 3 },
  { id: 'el-maximo', title: 'El máximo', difficulty: 3 },
];
