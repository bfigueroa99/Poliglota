// El Crucigrama de regex, el tipo de puzzle de expresiones regulares (ver ../types.ts).

import type { PuzzleKind } from '../types';
import type { RegexPuzzle } from './logic';
import { REGEX_PUZZLES } from './puzzles';
import { RegexCrossword } from './RegexCrossword';

export type { RegexClue, RegexPuzzle } from './logic';

export const regex: PuzzleKind<RegexPuzzle> = {
  id: 'regex',
  name: 'Crucigrama de regex',
  tagline: 'Llena una cuadrícula para que cada fila y cada columna calcen con su expresión regular: clases, repeticiones y grupos.',
  howTo: [
    'Llena la cuadrícula con letras de la **A** a la **Z**. Cada fila, leída de izquierda a derecha, tiene que calzar **entera** con sus pistas; cada columna, leída de arriba abajo, también.',
    '',
    '- Las pistas son expresiones regulares: `[ABC]` es una de esas letras, `.` es una letra cualquiera y `GO|JS` es una cosa o la otra. Más adelante llegan `+`, `*`, `?`, rangos como `[A-F]`, negaciones como `[^AEIOU]` y grupos con `\\1`.',
    '- Cada pista dice si **cumple** (✓), si **no cumple** (✗) o si está **incompleta** (○) porque a su línea le faltan letras.',
    '- Al escribir pasas a la casilla siguiente; las flechas te mueven y [[BS]] borra y vuelve.',
    '- **Revelar una casilla** pone una letra correcta, pero cuesta una estrella: tres sin revelar, dos con una, una con más.',
    '',
    'Al resolverlo, cada pista se explica en palabras simples.',
    '',
    '> Empieza por la pista más estricta: una casilla que admite una sola letra destraba a sus vecinas.',
  ].join('\n'),
  puzzles: REGEX_PUZZLES,
  Component: RegexCrossword,
};

export default regex;
