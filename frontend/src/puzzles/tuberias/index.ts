// Las Tuberías de Bash: un archivo, una salida objetivo y una tubería que se arma con bloques hasta que calce. La
// ejecución es un simulador de coreutils en TypeScript (sim.ts), fiel a GNU en la locale C.

import type { PuzzleKind } from '../types';
import type { TuberiasPuzzle } from './model';
import { PUZZLES } from './puzzles';
import { TuberiasBoard } from './TuberiasBoard';

export const tuberias: PuzzleKind<TuberiasPuzzle> = {
  id: 'tuberias',
  name: 'Tuberías de Bash',
  tagline: 'Encadena comandos de Bash con | hasta que la salida calce justo: grep, sort, cut, uniq y compañía.',
  howTo: [
    'Tienes un archivo y una **salida objetivo**. Arma una tubería: cada comando recibe lo que escribe el anterior a través del `|`.',
    '',
    '- Agrega comandos con los botones de abajo. Debajo de cada paso ves su salida: así sabes qué hizo.',
    '- Toca las opciones de cada paso: banderas como `-n` o `-v`, y valores como el patrón o el campo.',
    '- Cambia el orden con **Subir** y **Bajar** (↑ ↓), o saca un paso con **Quitar** (✕).',
    '- Está resuelto cuando la salida calza letra por letra con el objetivo, espacios incluidos.',
    '',
    '> El **par** es la cantidad de comandos de la mejor solución conocida (el `cat` del comienzo no cuenta). Igualarlo da 3 estrellas; con uno o dos de más, 2; con más, 1.',
  ].join('\n'),
  puzzles: PUZZLES,
  Component: TuberiasBoard,
};

export default tuberias;
