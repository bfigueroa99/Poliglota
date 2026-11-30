// Los textos de la carrera contra el fantasma: cortos (de 80 a 250 caracteres), propios y con tema de programación
// o de la app. La dificultad crece: el rival corre más rápido y aparecen mayúsculas, signos y código. Todo se puede
// escribir en el teclado latinoamericano de la pantalla (lo revisa puzzles.test.ts).

import type { PuzzleDef } from '../types';

export interface GhostPuzzle extends PuzzleDef {
  /** Lo que se escribe. Las reglas de un texto de mecanografía (content/validate.ts): sin tabulaciones ni espacios al final de línea. */
  text: string;
  /** El ritmo del rival de la primera vez, en palabras por minuto. */
  rivalWpm: number;
}

export const GHOST_PUZZLES: GhostPuzzle[] = [
  {
    id: 'haiku-del-bug',
    title: 'Haiku del bug',
    difficulty: 1,
    rivalWpm: 25,
    text: 'el bug espera\ndormido entre dos llaves\ndespierta el viernes\ny llega puntual a la demo',
  },
  {
    id: 'trabalenguas-del-nandu',
    title: 'Trabalenguas del ñandú',
    difficulty: 1,
    rivalWpm: 28,
    text: 'el ñandú añoso añade un año al código del ñandú pequeño; el ñandú pequeño, con maña, borra el año del ñandú añoso',
  },
  {
    id: 'dd-p-u',
    title: 'Tres teclas de Vim',
    difficulty: 1,
    rivalWpm: 32,
    text: 'dd corta la línea entera, p la pega debajo del cursor y u deshace el último cambio si te arrepientes',
  },
  {
    id: 'pato-de-goma',
    title: 'El pato de goma',
    difficulty: 2,
    rivalWpm: 35,
    text: 'Explícale tu código a un pato de goma. Si el pato se confunde, no es culpa del pato: es tu código.',
  },
  {
    id: 'en-mi-maquina',
    title: 'En mi máquina funciona',
    difficulty: 2,
    rivalWpm: 38,
    text: '¿Funciona en mi máquina? Sí. ¿En producción? No. ¡Entonces mandemos mi máquina a producción!',
  },
  {
    id: 'commit-optimista',
    title: 'El commit optimista',
    difficulty: 2,
    rivalWpm: 42,
    text: 'git commit -m "arreglo final" es la frase más optimista del mundo. La segunda es "ahora sí, el final".',
  },
  {
    id: 'euler-uno',
    title: 'Euler, problema 1',
    difficulty: 3,
    rivalWpm: 46,
    text: 'print(sum(n for n in range(1000) if n % 3 == 0 or n % 5 == 0))  # la respuesta es 233168',
  },
  {
    id: 'el-podio',
    title: 'El podio',
    difficulty: 3,
    rivalWpm: 50,
    text: 'const podio = puntajes.sort((a, b) => b - a).slice(0, 3);\nif (!podio[0]) throw new Error("¿Nadie jugó? ¡Qué silencio!");',
  },
];
