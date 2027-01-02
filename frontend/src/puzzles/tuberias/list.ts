// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const TUBERIAS_LIST: readonly PuzzleDef[] = [
  { id: 'paginas-perdidas', title: 'Páginas perdidas', difficulty: 1 },
  { id: 'ajustes-de-verdad', title: 'Comentarios por todas partes', difficulty: 1 },
  { id: 'el-podio', title: 'El podio', difficulty: 1 },
  { id: 'ultimos-errores', title: 'Los últimos errores', difficulty: 1 },
  { id: 'ciudades', title: '¿Dónde están los clientes?', difficulty: 2 },
  { id: 'la-vitrina', title: 'La vitrina', difficulty: 2 },
  { id: 'ventas-del-mes', title: 'Cierre de mes', difficulty: 2 },
  { id: 'visitantes-distintos', title: 'Visitantes distintos', difficulty: 2 },
  { id: 'la-ip-insistente', title: 'La IP insistente', difficulty: 3 },
  { id: 'lo-mas-pedido', title: 'Lo más pedido', difficulty: 3 },
  { id: 'que-se-rompe-mas', title: '¿Qué se rompe más?', difficulty: 3 },
];
