// Lo que el catálogo de la sección necesita de cada kata (id, título y dificultad), sin el enunciado, las pruebas ni
// las soluciones: así el JavaScript inicial de la app no carga el contenido del Banco, que llega con la sección.
// Una prueba (core/puzzles.test.ts) exige que esta lista sea la de ./katas.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const KATA_LIST: readonly PuzzleDef[] = [
  { id: 'senal-mas-fuerte', title: 'La señal más fuerte', difficulty: 1 },
  { id: 'bitacora-comprimida', title: 'Bitácora comprimida', difficulty: 1 },
  { id: 'escotillas-balanceadas', title: 'Escotillas balanceadas', difficulty: 1 },
  { id: 'par-de-combustible', title: 'Par de combustible', difficulty: 2 },
  { id: 'ventana-de-lecturas', title: 'Ventana de lecturas', difficulty: 2 },
  { id: 'turnos-que-se-pisan', title: 'Turnos que se pisan', difficulty: 2 },
  { id: 'conteo-de-orbitas', title: 'Conteo de órbitas', difficulty: 3 },
  { id: 'ruta-de-la-sonda', title: 'Ruta de la sonda', difficulty: 3 },
];
