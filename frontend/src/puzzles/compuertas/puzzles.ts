// Los ocho puzzles de Compuertas, de fácil a difícil: desde una sola NAND hasta un sumador de 2 bits. Cada uno arma una
// pieza que queda disponible en los siguientes (`builds`), como en NAND Game. Su tabla de verdad es la de esa pieza (o,
// en el último, la suma de dos números de 2 bits). Una prueba (puzzles.test.ts) resuelve cada uno con su solución
// guardada, que usa justo el par de piezas, y busca entre todos los circuitos más chicos que ninguno lo resuelve.

import type { PuzzleDef } from '../types';
import { PARTS, type Circuit, type PartId } from './circuit';

export interface CompuertaDef extends PuzzleDef {
  /** Lo que hay que armar, en mini-markdown. */
  statement: string;
  /** Los nombres de las entradas y de las salidas del circuito, en el orden de la tabla de verdad. */
  inputs: readonly string[];
  outputs: readonly string[];
  /** La tabla pedida: las salidas para cada fila de entradas. */
  want: (ins: readonly boolean[]) => boolean[];
  /** La pieza que se arma aquí: desde el puzzle siguiente, se puede usar. */
  builds?: PartId;
  /** Las piezas con que se arma: la NAND y lo armado en los puzzles anteriores. */
  parts: readonly PartId[];
  /** El mínimo de piezas: una prueba busca entre todos los circuitos más chicos. */
  par: number;
  /** Una solución en el par. */
  solution: Circuit;
  /** Por qué funciona la solución, en mini-markdown: se muestra al resolverlo. */
  explain: string;
}

const g = (gate: number, output = 0) => ({ gate, output });
const i = (input: number) => ({ input });

type Base = Omit<CompuertaDef, 'parts' | 'want'> & { want?: CompuertaDef['want'] };

const BASE: Base[] = [
  {
    id: 'not-con-nand',
    title: 'NOT con una NAND',
    difficulty: 1,
    statement: 'Arma un **NOT**: la salida `s` es lo contrario de la entrada `a`. Solo tienes la NAND.',
    inputs: ['a'],
    outputs: ['s'],
    builds: 'not',
    par: 1,
    solution: { gates: [{ id: 1, part: 'nand', inputs: [i(0), i(0)] }], outputs: [g(1)] },
    explain: 'Con las dos entradas de la NAND en `a`, queda `a NAND a`, que es `NOT (a AND a)` = `NOT a`. Una entrada puede alimentar a varias a la vez.',
  },
  {
    id: 'and',
    title: 'AND',
    difficulty: 1,
    statement: 'Arma un **AND**: `s` es 1 solo si `a` y `b` son 1.',
    inputs: ['a', 'b'],
    outputs: ['s'],
    builds: 'and',
    par: 2,
    solution: {
      gates: [
        { id: 1, part: 'nand', inputs: [i(0), i(1)] },
        { id: 2, part: 'not', inputs: [g(1)] },
      ],
      outputs: [g(2)],
    },
    explain: 'NAND es un AND invertido: invertirlo otra vez con el NOT que armaste deja el AND.',
  },
  {
    id: 'or',
    title: 'OR',
    difficulty: 1,
    statement: 'Arma un **OR**: `s` es 1 si `a` o `b` es 1 (o las dos).',
    inputs: ['a', 'b'],
    outputs: ['s'],
    builds: 'or',
    par: 3,
    solution: {
      gates: [
        { id: 1, part: 'not', inputs: [i(0)] },
        { id: 2, part: 'not', inputs: [i(1)] },
        { id: 3, part: 'nand', inputs: [g(1), g(2)] },
      ],
      outputs: [g(3)],
    },
    explain: 'Es De Morgan: `a OR b` = `NOT ((NOT a) AND (NOT b))`, y un AND negado es una NAND. Se niegan las entradas y se juntan con una NAND.',
  },
  {
    id: 'xor',
    title: 'XOR',
    difficulty: 2,
    statement: 'Arma un **XOR**: `s` es 1 si `a` y `b` son distintas.',
    inputs: ['a', 'b'],
    outputs: ['s'],
    builds: 'xor',
    par: 3,
    solution: {
      gates: [
        { id: 1, part: 'or', inputs: [i(0), i(1)] },
        { id: 2, part: 'nand', inputs: [i(0), i(1)] },
        { id: 3, part: 'and', inputs: [g(1), g(2)] },
      ],
      outputs: [g(3)],
    },
    explain: '«Distintas» es «al menos una es 1» (OR) y «no las dos» (NAND) a la vez: un AND de las dos. Con NAND solas también sale, con cuatro.',
  },
  {
    id: 'multiplexor',
    title: 'Multiplexor',
    difficulty: 2,
    statement: 'Arma un **multiplexor**: con `sel` en 0, la salida `s` copia `a`; con `sel` en 1, copia `b`. Es un «si `sel` entonces `b`, si no `a`» hecho con cables.',
    inputs: ['sel', 'a', 'b'],
    outputs: ['s'],
    builds: 'mux',
    par: 3,
    solution: {
      gates: [
        { id: 1, part: 'xor', inputs: [i(1), i(2)] },
        { id: 2, part: 'and', inputs: [i(0), g(1)] },
        { id: 3, part: 'xor', inputs: [i(1), g(2)] },
      ],
      outputs: [g(3)],
    },
    explain: '`a XOR (sel AND (a XOR b))`. Con `sel` en 0, el AND da 0, y `a XOR 0` es `a`. Con `sel` en 1, queda `a XOR a XOR b`, y como `a XOR a` es 0, sale `b`. La forma de libro, `(a AND NOT sel) OR (b AND sel)`, usa cuatro piezas.',
  },
  {
    id: 'medio-sumador',
    title: 'Medio sumador',
    difficulty: 2,
    statement: 'Suma dos bits: `a + b` da un número de dos bits. La **suma** es el bit de las unidades y el **acarreo**, el que pasa a la columna siguiente: `1 + 1` es `10` en binario, suma 0 y acarreo 1.',
    inputs: ['a', 'b'],
    outputs: ['suma', 'acarreo'],
    builds: 'half-adder',
    par: 2,
    solution: {
      gates: [
        { id: 1, part: 'xor', inputs: [i(0), i(1)] },
        { id: 2, part: 'and', inputs: [i(0), i(1)] },
      ],
      outputs: [g(1), g(2)],
    },
    explain: 'La suma es 1 cuando hay un solo 1: es XOR. El acarreo es 1 solo con `1 + 1`: es AND. Desde ahora, el medio sumador es una pieza con dos salidas.',
  },
  {
    id: 'sumador-completo',
    title: 'Sumador completo',
    difficulty: 3,
    statement: 'Suma tres bits: `a`, `b` y `c`, el acarreo que llega de la columna anterior. Da la **suma** y el **acarreo** que sale, como en una suma a mano.',
    inputs: ['a', 'b', 'c'],
    outputs: ['suma', 'acarreo'],
    builds: 'full-adder',
    par: 3,
    solution: {
      gates: [
        { id: 1, part: 'half-adder', inputs: [i(0), i(1)] },
        { id: 2, part: 'half-adder', inputs: [g(1, 0), i(2)] },
        { id: 3, part: 'or', inputs: [g(1, 1), g(2, 1)] },
      ],
      outputs: [g(2, 0), g(3)],
    },
    explain: 'Un medio sumador suma `a + b`; otro le suma `c`, el acarreo que llega. Sale acarreo si lo dio cualquiera de los dos, y nunca los dos a la vez (el máximo es `1 + 1 + 1` = `11`): basta un OR. También sale con un XOR, un MUX y otro XOR.',
  },
  {
    id: 'sumador-de-2-bits',
    title: 'Sumador de 2 bits',
    difficulty: 3,
    statement: 'Suma dos números de 2 bits: `a1 a0` más `b1 b0` da `s2 s1 s0`. Por ejemplo, `11` (3) más `01` (1) es `100` (4).',
    inputs: ['a1', 'a0', 'b1', 'b0'],
    outputs: ['s2', 's1', 's0'],
    par: 2,
    want: ([a1, a0, b1, b0]) => {
      const n = (a1 ? 2 : 0) + (a0 ? 1 : 0) + (b1 ? 2 : 0) + (b0 ? 1 : 0);
      return [n >= 4, (n & 2) !== 0, (n & 1) !== 0];
    },
    solution: {
      gates: [
        { id: 1, part: 'half-adder', inputs: [i(1), i(3)] },
        { id: 2, part: 'full-adder', inputs: [i(0), i(2), g(1, 1)] },
      ],
      outputs: [g(2, 1), g(2, 0), g(1, 0)],
    },
    explain: 'Como a mano, de derecha a izquierda: la columna de las unidades no recibe acarreo y basta un medio sumador; la siguiente suma `a1`, `b1` y ese acarreo con un sumador completo, y su acarreo es `s2`. Encadenando más sumadores completos se suman números de cualquier largo.',
  },
];

export const COMPUERTAS: CompuertaDef[] = BASE.map((p, k) => ({
  ...p,
  parts: ['nand', ...BASE.slice(0, k).flatMap((q) => (q.builds ? [q.builds] : []))],
  want: p.want ?? PARTS[p.builds!].fn,
}));
