// La carrera contra el fantasma, el tipo de puzzle de mecanografía (ver ../types.ts).

import type { PuzzleKind } from '../types';
import { GhostRace } from './GhostRace';
import { GHOST_PUZZLES, type GhostPuzzle } from './puzzles';

export type { GhostPuzzle } from './puzzles';

export const fantasma: PuzzleKind<GhostPuzzle> = {
  id: 'fantasma',
  name: 'Carrera contra el fantasma',
  tagline: 'Escribe un texto corto antes que el fantasma, que después es tu mejor carrera: velocidad y precisión al teclear.',
  howTo: [
    'Escribe el texto antes de que llegue el **fantasma**. El reloj y el fantasma largan con tu primera tecla.',
    '',
    '- La primera vez, el fantasma es un rival a ritmo fijo: de 25 a 50 PPM, según el texto.',
    '- Después, el fantasma es **tu mejor carrera** en ese texto, repetida tecla por tecla. Con **Revancha** vuelves a correr contra ella.',
    '- Tu cursor subraya la letra que sigue y dice «Tú»; el del fantasma la enmarca con una línea punteada y dice «Fantasma».',
    '- Una tecla equivocada no avanza: no hace falta borrar, escribe la que va.',
    '',
    '**Estrellas**: tres si le ganas con 95 % de precisión o más; dos si le ganas con menos, o si pierdes por poco (a menos de un 10 % de su tiempo); una por terminar.',
    '',
    'Si mejoras tu tiempo, esa carrera queda guardada en este dispositivo como el nuevo fantasma.',
  ].join('\n'),
  puzzles: GHOST_PUZZLES,
  Component: GhostRace,
};

export default fantasma;
