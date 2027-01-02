// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const INVERNADERO_LIST: readonly PuzzleDef[] = [
  { id: 'primera-fila', title: 'Primera fila', difficulty: 1 },
  { id: 'bandeja-completa', title: 'La bandeja completa', difficulty: 1 },
  { id: 'sembrar-y-esperar', title: 'Sembrar y esperar', difficulty: 1 },
  { id: 'solo-lo-maduro', title: 'Solo lo maduro', difficulty: 2 },
  { id: 'hongos-a-la-sombra', title: 'Hongos a la sombra', difficulty: 2 },
  { id: 'turno-de-riego', title: 'Turno de riego', difficulty: 2 },
  { id: 'plaga-en-la-bahia', title: 'Plaga en la bahía', difficulty: 3 },
  { id: 'ruta-entre-pilares', title: 'Ruta entre pilares', difficulty: 3 },
];
