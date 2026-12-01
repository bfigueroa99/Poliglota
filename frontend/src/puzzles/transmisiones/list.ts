// Lo que el catálogo de la sección necesita de cada día (id, título, dificultad y cuándo llega), sin los enunciados,
// los generadores ni las soluciones: así el JavaScript inicial de la app no carga el contenido de las Transmisiones,
// que llega con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la de ./days.ts, en el mismo
// orden.

import type { PuzzleDef } from '../types';

export const DAY_LIST: readonly PuzzleDef[] = [
  { id: 'baterias', title: 'Bancos de baterías', difficulty: 1, opensOn: '2026-12-01' },
  { id: 'compuertas', title: 'Registro de compuertas', difficulty: 1, opensOn: '2026-12-02' },
  { id: 'paneles', title: 'Paneles solares', difficulty: 1, opensOn: '2026-12-03' },
  { id: 'bodega', title: 'Inventario de la bodega', difficulty: 1, opensOn: '2026-12-04' },
  { id: 'pila-de-carga', title: 'La pila de carga', difficulty: 2, opensOn: '2026-12-05' },
  { id: 'ventanas', title: 'Ventanas de comunicación', difficulty: 2, opensOn: '2026-12-06' },
  { id: 'sonda', title: 'Laberinto de la sonda', difficulty: 2, opensOn: '2026-12-07' },
  { id: 'orbita', title: 'La órbita del satélite', difficulty: 2, opensOn: '2026-12-08' },
  { id: 'reles', title: 'Red de relés', difficulty: 3, opensOn: '2026-12-09' },
  { id: 'escalera', title: 'Escalera de energía', difficulty: 3, opensOn: '2026-12-10' },
  { id: 'reparaciones', title: 'Cola de reparaciones', difficulty: 3, opensOn: '2026-12-11' },
  { id: 'mapa-estelar', title: 'Mapa estelar', difficulty: 3, opensOn: '2026-12-12' },
];
