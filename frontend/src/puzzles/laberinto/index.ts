// El tipo `laberinto` de la sección Puzzles: el Laberinto Vim.

import type { PuzzleKind } from '../types';
import { HOW_TO, LABERINTOS } from './data';
import { Laberinto } from './Laberinto';
import type { LaberintoDef } from './logic';

export type { LaberintoDef } from './logic';

export const laberinto: PuzzleKind<LaberintoDef> = {
  id: 'laberinto',
  name: 'Laberinto Vim',
  tagline: 'Recoge las monedas y sal del laberinto con movimientos de Vim: hjkl, conteos, palabras, f, t y %.',
  howTo: HOW_TO,
  puzzles: LABERINTOS,
  Component: Laberinto,
};
