// Los laberintos, de fácil a difícil. Cada uno lleva su par (el óptimo: `data.test.ts` lo comprueba con un
// buscador sobre el motor real), una solución de ese largo y las teclas que valen. Las filas son el texto del editor
// tal cual: `#` pared, espacio o `.` camino, `*` moneda, `S` salida. Todas las filas de un laberinto miden lo mismo.
//
// Los ids son parte de la clave del progreso guardado: no se renombran.

import type { LaberintoDef } from './logic';

const COUNTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Cómo se juega, en el mini-markdown de `ui/Markdown.tsx`. Las reglas viven en `logic.ts`. */
export const HOW_TO = [
  'Lleva el cursor por el laberinto con movimientos de Vim: recoge todas las monedas `*` y termina en la salida `S`.',
  '',
  '- **Solo cuenta dónde queda el cursor** después de cada tecla. Un salto (`5l`, `w`, `f*`, `%`, `G`) vuela por ' +
    'encima de lo que haya en medio: no choca con las paredes que cruza ni recoge las monedas que sobrevuela.',
  '- **Las paredes son `#`.** Si una tecla te dejaría sobre una, chocas: no te mueves y esa tecla no cuenta. Los ' +
    'choques se anotan, pero no quitan estrellas.',
  '- Una moneda se recoge al quedar encima de ella y se apaga, pero sigue en el texto: `f*` también la encuentra.',
  '- Cada laberinto dice qué teclas valen, y ninguna edita el texto: aquí solo te mueves. [[Esc]] cancela un ' +
    'comando a medias (y cuenta como tecla).',
  '- Los números de la izquierda son relativos: dicen cuántas filas hay hasta cada una, justo lo que pide un `3j`.',
  '- **Estrellas:** tres si terminas dentro del par de teclas; dos si te pasas por poco (hasta un cuarto del par, y ' +
    'al menos dos teclas); una si terminas.',
].join('\n');

export const LABERINTOS: LaberintoDef[] = [
  {
    id: 'primeros-pasos',
    title: 'Primeros pasos',
    difficulty: 1,
    tip: 'Solo [[h]] [[j]] [[k]] [[l]], de a una casilla. Recoge las dos monedas y sal por la **S**.',
    rows: [
      '###########',
      '#   #   * #',
      '# # # ### #',
      '#*#   #  S#',
      '###########',
    ],
    cursor: [1, 1],
    allowed: ['h', 'j', 'k', 'l'],
    par: 18,
    solution: 'jjkklljjllkklllljj',
  },
  {
    id: 'cuenta-los-pasos',
    title: 'Cuenta los pasos',
    difficulty: 1,
    tip:
      'Un número antes del movimiento lo repite: `4j` baja cuatro filas. Los números de la izquierda te dicen ' +
      'cuántas filas hay hasta cada una.',
    rows: [
      '##############',
      '#      #  *  #',
      '#  *         #',
      '#     ##     #',
      '#  #       # #',
      '#      *     #',
      '# ##      #  #',
      '#  *   #   S #',
      '##############',
    ],
    cursor: [1, 1],
    allowed: ['h', 'j', 'k', 'l', ...COUNTS],
    par: 14,
    solution: '9l4j3h4h3k5j8l',
  },
  {
    id: 'salta-el-muro',
    title: 'Salta el muro',
    difficulty: 1,
    tip:
      'Dos monedas encerradas y ninguna puerta. Un conteo vuela por encima de las paredes: solo importa dónde ' +
      'aterrizas.',
    rows: [
      '###################',
      '#       #         #',
      '# ##### # ####### #',
      '# #   # # #  *  # #',
      '# # * # # #     # #',
      '# #   #   ####### #',
      '# #####           #',
      '#        ###### S #',
      '###################',
    ],
    cursor: [1, 1],
    allowed: ['h', 'j', 'k', 'l', ...COUNTS],
    par: 12,
    solution: '3j3lk9l3j3lj',
  },
  {
    id: 'de-palabra-en-palabra',
    title: 'De palabra en palabra',
    difficulty: 2,
    tip:
      'Sin [[h]] ni [[l]]: [[w]] salta al comienzo de la palabra siguiente, [[e]] a su final y [[b]] vuelve al ' +
      'comienzo. Un `#` pegado a los puntos es parte de la palabra.',
    rows: [
      '..  #.*  ...  *.#  ...',
      '.#  ...  #.#  ...  #.*',
      'S.  ..#  *..  ##.  ...',
    ],
    cursor: [0, 0],
    allowed: ['w', 'b', 'e', 'j', 'k'],
    par: 14,
    solution: 'jwjwbkekwwjeew',
  },
  {
    id: 'de-punta-a-punta',
    title: 'De punta a punta',
    difficulty: 2,
    tip:
      '[[0]] va al comienzo de la línea y [[$]] al final, sin contar casillas. Con un conteo, `2$` va al final ' +
      'de la línea siguiente.',
    rows: [
      '*......#..........#',
      '#####.....####....*',
      '*...#....#.....####',
      '####...#....#.....#',
      '*....#.....#......S',
    ],
    cursor: [2, 7],
    allowed: ['0', '$', 'h', 'j', 'k', 'l', ...COUNTS],
    par: 9,
    solution: '02j4k2$3j',
  },
  {
    id: 'palabras-y-bordes',
    title: 'Palabras y bordes',
    difficulty: 2,
    tip: 'Lo de los dos anteriores, junto: palabras para avanzar y [[0]] y [[$]] para los bordes. Sin conteos.',
    rows: [
      '.   ..#   *.#   ..   #',
      '##  ..    ##.   #*   .',
      '*.  #.#   ...   ..#  *',
      '#   .*    #..   ..   S',
    ],
    cursor: [0, 0],
    allowed: ['w', 'b', 'e', '0', '$', 'j', 'k'],
    par: 12,
    solution: 'wwwejjw0eje$',
  },
  {
    id: 'busca-y-salta',
    title: 'Busca y salta',
    difficulty: 3,
    tip:
      '`f*` salta a la próxima moneda de la línea, [[;]] repite la búsqueda y `t#` para justo antes de una ' +
      'pared. Las tres van solo hacia la derecha: planea el orden.',
    rows: [
      '  * *  # .  #    *  # . ',
      '######.#######.####.####',
      '######  .*  *  #  .   S#',
    ],
    cursor: [0, 0],
    allowed: ['f', 't', ';', 'j', 'k'],
    par: 21,
    solution: 'f*;t#jjf*;t#kkf*t#jj;',
  },
  {
    id: 'portales',
    title: 'Portales',
    difficulty: 3,
    tip:
      'Los paréntesis son portales: [[%]] busca el primero a tu derecha y te lleva a su pareja, aunque esté en ' +
      'otra línea. `gg` y [[G]] van a la primera y a la última línea.',
    rows: [
      '  *  (  #  {  #  .  * ',
      '##########  [  # *  ##',
      '########### }  S######',
      '######################',
      ' *)  *  #  ]  ########',
    ],
    cursor: [0, 0],
    allowed: ['%', 'g', 'G', 'f', 't', ';', 'j', 'k'],
    par: 13,
    solution: 'f.jggf*G;%jfS',
  },
];
