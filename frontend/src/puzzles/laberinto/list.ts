// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./data.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const LABERINTO_LIST: readonly PuzzleDef[] = [
  { id: 'primeros-pasos', title: 'Primeros pasos', difficulty: 1 },
  { id: 'cuenta-los-pasos', title: 'Cuenta los pasos', difficulty: 1 },
  { id: 'salta-el-muro', title: 'Salta el muro', difficulty: 1 },
  { id: 'de-palabra-en-palabra', title: 'De palabra en palabra', difficulty: 2 },
  { id: 'de-punta-a-punta', title: 'De punta a punta', difficulty: 2 },
  { id: 'palabras-y-bordes', title: 'Palabras y bordes', difficulty: 2 },
  { id: 'busca-y-salta', title: 'Busca y salta', difficulty: 3 },
  { id: 'portales', title: 'Portales', difficulty: 3 },
];
