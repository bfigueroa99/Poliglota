// Cómo es una transmisión: el acertijo de un día de diciembre, en dos partes, con una entrada propia de cada
// dispositivo que arma un generador. El jugador corre su programa donde quiera y entrega solo la respuesta; la app la
// compara con la de las soluciones de referencia, que corren aquí mismo sobre la misma entrada.

import type { Rng } from '../codigo/rng';
import type { PuzzleDef } from '../types';

export type Answer = number | string;

export interface TransmisionDef extends PuzzleDef {
  /** El día de diciembre en que se abre, del 1 al 12. */
  day: number;
  /** El enunciado de la primera parte, en mini-markdown (ui/Markdown.tsx). Cita el ejemplo y su respuesta. */
  part1: string;
  /** El de la segunda, que se muestra al resolver la primera. Sobre la misma entrada. */
  part2: string;
  /** La entrada de ejemplo del enunciado (la misma para las dos partes). */
  example: string;
  /** Las respuestas del ejemplo, de cada parte. Las pruebas comprueban que `solve1` y `solve2` las den. */
  exampleAnswers: [Answer, Answer];
  /** Arma la entrada de un jugador. Texto plano, líneas separadas por «\n», sin línea vacía al final. */
  generate: (rng: Rng) => string;
  solve1: (input: string) => Answer;
  solve2: (input: string) => Answer;
}
