// Lo que el catálogo de la sección necesita de cada caso (id, título y dificultad), sin las historias ni las bases: así
// el JavaScript inicial de la app no las carga. Una prueba (cases.test.ts) exige que esta lista sea la de ./cases.ts,
// en el mismo orden.

import type { PuzzleDef } from '../types';

export const CASE_LIST: readonly PuzzleDef[] = [
  { id: 'tanque-vacio', title: 'El tanque vacío', difficulty: 1 },
  { id: 'nota-anonima', title: 'La nota anónima', difficulty: 1 },
  { id: 'mochila-olvidada', title: 'La mochila olvidada', difficulty: 1 },
  { id: 'muestra-perdida', title: 'La muestra perdida', difficulty: 2 },
  { id: 'raciones-de-mas', title: 'Raciones de más', difficulty: 2 },
  { id: 'apagon-general', title: 'El apagón general', difficulty: 2 },
  { id: 'registro-borrado', title: 'El registro borrado', difficulty: 3 },
  { id: 'tarjeta-clonada', title: 'La tarjeta clonada', difficulty: 3 },
];
