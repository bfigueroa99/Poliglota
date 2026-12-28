// El tipo `misterio` de la sección Puzzles: un caso por resolver con SQL sobre una base SQLite de verdad, que corre en
// el navegador; se entrega solo el nombre de quien fue.

import type { PuzzleKind } from '../types';
import { CASES, HOW_TO } from './cases';
import { Misterio } from './Misterio';
import type { MisterioDef } from './types';

export type { MisterioDef } from './types';

export const misterio: PuzzleKind<MisterioDef> = {
  id: 'misterio',
  name: 'Misterio SQL',
  tagline: 'Un caso, una base de datos de verdad y tus consultas: une tablas con SQL hasta saber quién fue.',
  howTo: HOW_TO,
  puzzles: CASES,
  Component: Misterio,
};
