// El tipo `invernadero` de la sección Puzzles: programar al bot de la bahía de cultivo en cualquier lenguaje.

import type { PuzzleKind } from '../types';
import { Invernadero } from './Invernadero';
import { HOW_TO, INVERNADERO, type InvernaderoDef } from './puzzles';

export type { InvernaderoDef } from './puzzles';

export const invernadero: PuzzleKind<InvernaderoDef> = {
  id: 'invernadero',
  name: 'Invernadero',
  tagline: 'Programa al bot de la bahía de cultivo en el lenguaje que quieras: siembra, riega, cosecha y gasta poca batería.',
  howTo: HOW_TO,
  puzzles: INVERNADERO,
  Component: Invernadero,
};
