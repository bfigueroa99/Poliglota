// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const PERMISOS_LIST: readonly PuzzleDef[] = [
  { id: 'solo-el-equipo', title: 'Solo el equipo', difficulty: 1 },
  { id: 'el-script-no-corre', title: 'El script no corre', difficulty: 1 },
  { id: 'la-carpeta-cerrada', title: 'La carpeta cerrada', difficulty: 1 },
  { id: 'el-dueno-primero', title: 'El dueño va primero', difficulty: 2 },
  { id: 'solo-ops', title: 'Nadie más que ops', difficulty: 2 },
  { id: 'el-sitio-de-luis', title: 'El sitio pasa a luis', difficulty: 2 },
  { id: 'carpeta-compartida', title: 'Una carpeta para el equipo', difficulty: 3 },
  { id: 'el-camino-entero', title: 'El camino entero', difficulty: 3 },
];
