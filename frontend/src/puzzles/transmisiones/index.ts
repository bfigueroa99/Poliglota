// El tipo `transmisiones` de la sección Puzzles: un acertijo por día del 1 al 12 de diciembre, en dos partes, con una
// entrada propia; se resuelve en cualquier lenguaje y se entrega solo la respuesta.

import type { PuzzleKind } from '../types';
import { HOW_TO, TRANSMISIONES } from './days';
import { Transmisiones } from './Transmisiones';
import type { TransmisionDef } from './types';

export type { TransmisionDef } from './types';

export const transmisiones: PuzzleKind<TransmisionDef> = {
  id: 'transmisiones',
  name: 'Transmisiones',
  tagline: 'Cada día de diciembre llega una señal a la nave: descífrala con tu código, en el lenguaje que quieras, y entrega solo la respuesta.',
  howTo: HOW_TO,
  puzzles: TRANSMISIONES,
  Component: Transmisiones,
};
