// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const GHOST_LIST: readonly PuzzleDef[] = [
  { id: 'haiku-del-bug', title: 'Haiku del bug', difficulty: 1 },
  { id: 'trabalenguas-del-nandu', title: 'Trabalenguas del ñandú', difficulty: 1 },
  { id: 'dd-p-u', title: 'Tres teclas de Vim', difficulty: 1 },
  { id: 'pato-de-goma', title: 'El pato de goma', difficulty: 2 },
  { id: 'en-mi-maquina', title: 'En mi máquina funciona', difficulty: 2 },
  { id: 'commit-optimista', title: 'El commit optimista', difficulty: 2 },
  { id: 'euler-uno', title: 'Euler, problema 1', difficulty: 3 },
  { id: 'el-podio', title: 'El podio', difficulty: 3 },
];
