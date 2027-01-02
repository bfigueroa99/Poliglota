// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const PLANIFICADOR_LIST: readonly PuzzleDef[] = [
  { id: 'el-convoy', title: 'El convoy', difficulty: 1 },
  { id: 'elige-la-politica', title: 'Elige la política', difficulty: 1 },
  { id: 'por-turnos', title: 'Por turnos', difficulty: 2 },
  { id: 'la-alarma', title: 'La alarma', difficulty: 2 },
  { id: 'el-que-menos-falta', title: 'El que menos falta', difficulty: 2 },
  { id: 'nadie-se-queda-atras', title: 'Nadie se queda atrás', difficulty: 3 },
  { id: 'dos-nucleos', title: 'Dos núcleos', difficulty: 2 },
  { id: 'a-tiempo', title: 'A tiempo', difficulty: 3 },
];
