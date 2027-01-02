// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const SUBREDES_LIST: readonly PuzzleDef[] = [
  { id: 'dos-en-un-switch', title: 'Dos en un switch', difficulty: 1 },
  { id: 'la-mascara-que-falta', title: 'La máscara que falta', difficulty: 1 },
  { id: 'cuatro-bloques', title: 'Cuatro bloques', difficulty: 2 },
  { id: 'ni-la-primera-ni-la-ultima', title: 'Ni la primera ni la última', difficulty: 2 },
  { id: 'la-puerta-de-enlace', title: 'La puerta de enlace', difficulty: 1 },
  { id: 'dos-oficinas', title: 'Dos oficinas', difficulty: 2 },
  { id: 'dos-routers-en-fila', title: 'Dos routers en fila', difficulty: 3 },
  { id: 'salida-a-internet', title: 'Salida a internet', difficulty: 3 },
];
