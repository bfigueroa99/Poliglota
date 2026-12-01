// El tipo `fabrica` de la sección Puzzles: armar con un programa, en cualquier lenguaje, la fábrica de la nave.

import type { PuzzleKind } from '../types';
import { Fabrica } from './Fabrica';
import { FABRICA, HOW_TO, type FabricaDef } from './puzzles';

export type { FabricaDef } from './puzzles';

export const fabrica: PuzzleKind<FabricaDef> = {
  id: 'fabrica',
  name: 'Fábrica',
  tagline: 'Escribe el programa que arma la fábrica de la nave, en el lenguaje que quieras: cintas, hornos y mezcladoras para cumplir el pedido gastando poco.',
  howTo: HOW_TO,
  puzzles: FABRICA,
  Component: Fabrica,
};
