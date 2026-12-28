// Lo que el catálogo de la sección necesita de cada reto (id, título y dificultad), sin las historias ni los grafos: así
// el JavaScript inicial de la app no los carga. Una prueba (puzzles.test.ts) exige que esta lista sea la de
// ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const RAMAS_LIST: readonly PuzzleDef[] = [
  { id: 'primera-rama', title: 'Una rama para probar', difficulty: 1 },
  { id: 'avance-rapido', title: 'El arreglo ya está listo', difficulty: 1 },
  { id: 'desde-un-commit-viejo', title: 'Desde un commit viejo', difficulty: 1 },
  { id: 'dos-caminos', title: 'Dos caminos que se juntan', difficulty: 2 },
  { id: 'que-quede-la-marca', title: 'Que quede la marca', difficulty: 2 },
  { id: 'una-sola-linea', title: 'Una sola línea', difficulty: 2 },
  { id: 'rama-sobre-rama', title: 'Una rama sobre otra', difficulty: 3 },
  { id: 'tres-en-fila', title: 'Tres en fila', difficulty: 3 },
];
