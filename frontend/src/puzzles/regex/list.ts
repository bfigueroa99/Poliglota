// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const REGEX_LIST: readonly PuzzleDef[] = [
  { id: 'dos-lenguajes', title: 'Dos lenguajes', difficulty: 1 },
  { id: 'editor-y-versiones', title: 'Editor y versiones', difficulty: 1 },
  { id: 'gestores-de-paquetes', title: 'Gestores de paquetes', difficulty: 1 },
  { id: 'datos-y-formatos', title: 'Datos y formatos', difficulty: 1 },
  { id: 'repeticiones', title: 'Repeticiones', difficulty: 2 },
  { id: 'lo-que-no-es', title: 'Lo que no es', difficulty: 2 },
  { id: 'verbos-de-maquina', title: 'Verbos de máquina', difficulty: 2 },
  { id: 'dos-pistas-a-la-vez', title: 'Dos pistas a la vez', difficulty: 2 },
  { id: 'ecos', title: 'Ecos', difficulty: 3 },
  { id: 'cuatro-por-cuatro', title: 'Cuatro por cuatro', difficulty: 3 },
  { id: 'pruebas-y-ecos', title: 'Pruebas y ecos', difficulty: 3 },
];
