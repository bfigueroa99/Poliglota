// Lo que el catálogo de la sección necesita de cada puzzle (id, título y dificultad), sin sus datos: así el JavaScript
// inicial de la app no los carga, y llegan con la sección. Una prueba (core/puzzles.test.ts) exige que esta lista sea la
// de ./puzzles.ts, en el mismo orden.

import type { PuzzleDef } from '../types';

export const AUTOMATAS_LIST: readonly PuzzleDef[] = [
  { id: 'termina-en-b', title: 'Termina en b', difficulty: 1 },
  { id: 'empieza-con-a', title: 'Empieza con a', difficulty: 1 },
  { id: 'a-par', title: 'Un número par de a', difficulty: 1 },
  { id: 'largo-par', title: 'De largo par', difficulty: 1 },
  { id: 'contiene-ab', title: 'Contiene ab', difficulty: 2 },
  { id: 'sin-aa', title: 'Sin dos a seguidas', difficulty: 2 },
  { id: 'a-y-b-pares', title: 'Pares de a y de b', difficulty: 2 },
  { id: 'termina-en-abb', title: 'Termina en abb', difficulty: 2 },
  { id: 'contiene-101', title: 'Contiene 101', difficulty: 2 },
  { id: 'penultimo-es-1', title: 'El penúltimo es 1', difficulty: 3 },
  { id: 'multiplo-de-3', title: 'Múltiplos de 3 en binario', difficulty: 3 },
  { id: 'multiplo-de-5', title: 'Múltiplos de 5 en binario', difficulty: 3 },
];
