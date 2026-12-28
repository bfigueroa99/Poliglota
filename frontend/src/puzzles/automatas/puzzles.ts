// Los ocho puzzles de Autómatas, de fácil a difícil: un lenguaje dicho en palabras, las cadenas de ejemplo de «Probar»
// y un autómata de referencia, mínimo, contra el que se compara el del jugador. Una prueba (puzzles.test.ts) corre cada
// referencia contra el lenguaje escrito como función, en todas las cadenas hasta largo 10.

import type { PuzzleDef } from '../types';
import type { Dfa } from './dfa';

export interface AutomataDef extends PuzzleDef {
  /** Los símbolos: `a` y `b`, o `0` y `1`. */
  alphabet: readonly string[];
  /** El lenguaje que hay que aceptar, en mini-markdown. */
  statement: string;
  /** Las cadenas que corre «Probar», con la vacía cuando importa. */
  examples: readonly string[];
  /** El autómata de referencia, con el mínimo de estados (sin trampa): de ahí sale el par. */
  solution: Dfa;
  /** Qué representa cada estado de la referencia, en mini-markdown: se muestra al resolverlo. */
  explain: string;
}

const AB = ['a', 'b'] as const;
const BIN = ['0', '1'] as const;

export const AUTOMATAS: AutomataDef[] = [
  {
    id: 'termina-en-b',
    title: 'Termina en b',
    difficulty: 1,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` que **terminan en `b`**: `b`, `ab` y `aab` sí; `ba` y la cadena vacía no.',
    examples: ['', 'a', 'b', 'ab', 'ba', 'abb'],
    solution: { alphabet: AB, start: 0, accepting: [false, true], delta: [[0, 1], [0, 1]] },
    explain: '`q0` es «lo último no fue `b`» (o no hay nada todavía) y `q1` es «lo último fue `b`». Cada símbolo lleva al estado de ese símbolo, venga de donde venga.',
  },
  {
    id: 'empieza-con-a',
    title: 'Empieza con a',
    difficulty: 1,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` que **empiezan con `a`**: `a`, `ab` y `abba` sí; `ba` y la cadena vacía no.',
    examples: ['', 'a', 'b', 'ab', 'ba', 'aab'],
    solution: { alphabet: AB, start: 0, accepting: [false, true], delta: [[1, null], [1, 1]] },
    explain: 'Desde `q0`, una `a` lleva a `q1`, que acepta y se queda ahí con lo que venga. Una `b` al comienzo no tiene transición: la cadena ya no puede empezar con `a` y se rechaza. Escribir ese estado trampa también vale, pero no cuenta para el par.',
  },
  {
    id: 'a-par',
    title: 'Un número par de a',
    difficulty: 1,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` con un **número par de `a`**. Cero es par: la cadena vacía, `bb` y `aba` sí; `a` y `ab` no.',
    examples: ['', 'a', 'b', 'aa', 'aba', 'bab'],
    solution: { alphabet: AB, start: 0, accepting: [true, false], delta: [[1, 0], [0, 1]] },
    explain: '`q0` es «van pares» y `q1` es «van impares». Cada `a` cambia de uno a otro y cada `b` deja todo igual. No hace falta contar: basta la paridad.',
  },
  {
    id: 'contiene-ab',
    title: 'Contiene ab',
    difficulty: 2,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` que **contienen `ab`** en algún lugar (una `a` seguida de una `b`): `ab`, `bab` y `aaba` sí; `ba`, `bbaa` y la cadena vacía no.',
    examples: ['', 'ab', 'ba', 'aab', 'bba', 'abaa'],
    solution: { alphabet: AB, start: 0, accepting: [false, false, true], delta: [[1, 0], [1, 2], [2, 2]] },
    explain: '`q0`: todavía no hay una `a` que pueda empezar `ab`. `q1`: lo último fue `a`. `q2`: ya apareció `ab`, y acepta pase lo que pase después, porque lo que viene no lo borra. Ojo con `aab`: la segunda `a` deja en `q1`, porque esa `a` también puede ser el comienzo de `ab`.',
  },
  {
    id: 'sin-aa',
    title: 'Sin dos a seguidas',
    difficulty: 2,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` que **no tienen dos `a` seguidas**: `aba`, `bab` y la cadena vacía sí; `aa` y `baab` no.',
    examples: ['', 'a', 'aa', 'aba', 'baab', 'bab'],
    solution: { alphabet: AB, start: 0, accepting: [true, true], delta: [[1, 0], [null, 0]] },
    explain: '`q0`: lo último no fue `a`. `q1`: lo último fue `a`. Los dos aceptan. Desde `q1`, otra `a` forma `aa`: sin transición, y la cadena se rechaza aunque siga.',
  },
  {
    id: 'a-y-b-pares',
    title: 'Pares de a y de b',
    difficulty: 2,
    alphabet: AB,
    statement: 'Acepta las cadenas de `a` y `b` con un **número par de `a` y también un número par de `b`**: `abab`, `bb` y la cadena vacía sí; `ab` y `aab` no.',
    examples: ['', 'ab', 'aa', 'abab', 'aab', 'bb'],
    solution: {
      alphabet: AB,
      start: 0,
      accepting: [true, false, false, false],
      delta: [
        [1, 2],
        [0, 3],
        [3, 0],
        [2, 1],
      ],
    },
    explain: 'Cada estado es una combinación de paridades: `q0` pares y pares, `q1` impares de `a`, `q2` impares de `b`, `q3` impares de las dos. Una `a` cambia solo la paridad de las `a`; una `b`, solo la de las `b`. Son dos autómatas de dos estados funcionando a la vez: 2 × 2 = 4.',
  },
  {
    id: 'penultimo-es-1',
    title: 'El penúltimo es 1',
    difficulty: 3,
    alphabet: BIN,
    statement: 'Acepta las cadenas de `0` y `1` cuyo **penúltimo símbolo es `1`**: `10`, `11` y `0110` sí; `01`, `1` y la cadena vacía no.',
    examples: ['', '1', '10', '01', '110', '0011'],
    solution: {
      alphabet: BIN,
      start: 0,
      accepting: [false, false, true, true],
      delta: [
        [0, 1],
        [2, 3],
        [0, 1],
        [2, 3],
      ],
    },
    explain: 'Cada estado corresponde a los dos últimos símbolos: `q0` es `00` (y el comienzo), `q1` es `01`, `q2` es `10` y `q3` es `11`. Leer un símbolo corre la ventana: de `01` con un `0` se pasa a `10`. Aceptan los que tienen un `1` adelante: `q2` y `q3`.',
  },
  {
    id: 'multiplo-de-3',
    title: 'Múltiplos de 3 en binario',
    difficulty: 3,
    alphabet: BIN,
    statement: 'Acepta las cadenas de `0` y `1` que, leídas como un **número en binario, son múltiplo de 3**: `11` (3), `110` (6) y `1001` (9) sí; `101` (5) no. Los ceros a la izquierda no cambian el número, y la cadena vacía vale 0, que es múltiplo de 3.',
    examples: ['', '0', '11', '101', '110', '1001'],
    solution: {
      alphabet: BIN,
      start: 0,
      accepting: [true, false, false],
      delta: [
        [0, 1],
        [2, 0],
        [1, 2],
      ],
    },
    explain: 'Cada estado es el resto de dividir por 3 lo leído hasta ahí: `q0`, `q1` y `q2`. Leer un dígito `d` multiplica el número por 2 y le suma `d`, así que el resto `r` pasa a `(2r + d) mod 3`: de `q1` con un `1` se va a `(2 + 1) mod 3 = 0`. No hace falta guardar el número, solo su resto.',
  },
];
