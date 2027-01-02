// Los puzzles de Registros, de fácil a difícil: una entrada de ejemplo, otras que «Enviar» corre sin mostrarlas antes,
// la función que dice qué salida se pide y un programa de referencia. Los dos pares salen de la referencia: sus
// instrucciones y los pasos que da en la entrada que más pide. puzzles.test.ts corre la referencia con cada entrada y
// con cientos al azar, y compara todo con casos_registros.py (que trae estos mismos puzzles), que además recorre por
// fuerza bruta los programas cortos: ninguno más corto resuelve, y ninguno de los que resuelven hace trampa.

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';
import { assemble, run, type Instr, type RunError } from './machine';

export interface RegistrosDef extends PuzzleDef {
  /** Lo que hay que hacer, en mini-markdown. */
  story: string;
  /** La entrada que corre «Probar» y que se ve. */
  example: readonly number[];
  /** Las otras que corre «Enviar», después del ejemplo. */
  hidden: readonly (readonly number[])[];
  /** La salida pedida para una entrada. */
  spec: (input: readonly number[]) => number[];
  /** El programa de referencia: cumple los dos pares. */
  solution: string;
  /** Instrucciones de la referencia (sin contar etiquetas ni comentarios). */
  parSize: number;
  /** Los pasos de la referencia en la entrada que más pasos le pide. */
  parSteps: number;
  hint: string;
  /** Lo que se explica al resolverlo. */
  explain: string;
}

const pairs = (f: (a: number, b: number) => number) => (e: readonly number[]) => {
  const out: number[] = [];
  for (let k = 0; k + 1 < e.length; k += 2) out.push(f(e[k], e[k + 1]));
  return out;
};

export const REGISTROS: RegistrosDef[] = [
  {
    id: 'la-copia',
    title: 'La copia',
    difficulty: 1,
    story: 'Escribe en la salida cada número de la entrada, en el mismo orden.',
    example: [3, 8, -1, 5],
    hidden: [[0, 42], [], [-7, -7, 1, 12, 0, 9]],
    spec: (e) => [...e],
    solution: 'otra:\n  in x5\n  out x5\n  j otra',
    parSize: 3,
    parSteps: 19,
    hint: 'No hace falta saber cuántos números vienen: cuando `in` encuentra la entrada vacía, el programa termina solo.',
    explain:
      'Leer, escribir y volver arriba con `j`: un ciclo sin condición. Lo corta `in` cuando ya no quedan números, así que sirve igual para una entrada vacía o para una de mil. Con 6 números da 19 pasos: 3 por número y el último `in`, que encuentra la entrada vacía.',
  },
  {
    id: 'de-a-pares',
    title: 'De a pares',
    difficulty: 1,
    story: 'La entrada trae los números de a dos. Por cada par, escribe su suma.',
    example: [3, 4, 10, -2, 0, 7],
    hidden: [[5, 5], [], [-8, 3, 4, 4, 0, 5, 7, 0, 6, -6, 20, 22]],
    spec: pairs((a, b) => a + b),
    solution: 'otra:\n  in x5\n  in x6\n  add x7, x5, x6\n  out x7\n  j otra',
    parSize: 5,
    parSteps: 31,
    hint: 'Cada número tiene que quedar en su propio registro antes de sumarlos: `add` solo suma registros.',
    explain:
      '`add x7, x5, x6` suma dos registros y deja el resultado en el primero que se nombra: el destino va primero. También vale sumar en `x5` mismo (`add x5, x5, x6`): lo leído ya no hace falta después.',
  },
  {
    id: 'sin-ceros',
    title: 'Sin ceros',
    difficulty: 1,
    story: 'Copia la entrada a la salida, pero sin los ceros.',
    example: [4, 0, 0, 7, -2, 0],
    hidden: [[0, 0, 0], [5], [0, 1, 0, -1, 9, 0, 0, 3]],
    spec: (e) => e.filter((v) => v !== 0),
    solution: 'otra:\n  in x5\n  beq x5, x0, otra\n  out x5\n  j otra',
    parSize: 4,
    parSteps: 25,
    hint: '`x0` vale siempre 0: comparar con él es preguntar si un registro llegó a cero.',
    explain: '`beq x5, x0, otra` vuelve a leer sin escribir cuando lo leído es 0. Un salto condicional que va hacia arriba se salta todo lo que queda de la vuelta.',
  },
  {
    id: 'el-mayor',
    title: 'El mayor de cada par',
    difficulty: 2,
    story: 'La entrada trae los números de a dos. Por cada par, escribe el mayor de los dos (si son iguales, ese número).',
    example: [3, 9, 7, 2, -4, -1],
    hidden: [
      [5, 5],
      [0, 1, -6, -9],
      [12, 30, -3, 0, 8, 8, 40, 39],
    ],
    spec: pairs((a, b) => Math.max(a, b)),
    solution: 'otra:\n  in x5\n  in x6\n  blt x5, x6, listo\n  add x6, x5, x0\nlisto:\n  out x6\n  j otra',
    parSize: 6,
    parSteps: 23,
    hint: 'Si el primero es menor, el segundo ya es la respuesta. Si no, copia el primero encima del segundo, y los dos caminos pueden terminar con el mismo `out`.',
    explain:
      '`blt x5, x6, listo` salta cuando el primero es menor: el segundo ya está donde se escribe. Si no salta, `add x6, x5, x0` copia el primero (sumarle `x0` no lo cambia) y sigue al mismo `out`. Con dos `out`, uno en cada camino, son 7 instrucciones. `blt` compara con signo: -4 es menor que -1.',
  },
  {
    id: 'cuenta-atras',
    title: 'Cuenta regresiva',
    difficulty: 2,
    story: 'Por cada número de la entrada (todos de 1 para arriba), escribe la cuenta desde él hasta 1: con un 3, escribe 3, 2 y 1. En ninguna entrada la salida pasa de 64 números, el tope de la máquina.',
    example: [3, 1, 2],
    hidden: [[5], [], [1, 1, 4]],
    spec: (e) => e.flatMap((n) => Array.from({ length: n }, (_, k) => n - k)),
    solution: 'otra:\n  in x5\nbaja:\n  out x5\n  addi x5, x5, -1\n  bne x5, x0, baja\n  j otra',
    parSize: 5,
    parSteps: 25,
    hint: 'Dos ciclos, uno dentro del otro: el de adentro escribe y resta 1 hasta llegar a 0; el de afuera lee el número siguiente.',
    explain:
      'El ciclo de adentro tiene la condición al final: escribe, resta 1 con `addi x5, x5, -1` (RISC-V no tiene `subi`) y vuelve mientras no llegue a 0. Como la entrada trae números de 1 para arriba, se puede escribir antes de preguntar. Con un 0 en la entrada, contaría -1, -2… hasta el tope de pasos.',
  },
  {
    id: 'multiplica',
    title: 'Multiplicar sumando',
    difficulty: 3,
    story: 'La entrada trae los números de a dos, todos de 0 para arriba. Por cada par, escribe su producto. Este procesador no tiene una instrucción para multiplicar.',
    example: [3, 4, 5, 0, 2, 6],
    hidden: [
      [0, 3, 2, 5],
      [7, 1, 1, 7],
      [6, 6, 0, 0, 4, 2],
    ],
    spec: pairs((a, b) => a * b),
    solution: 'otra:\n  in x5\n  in x6\n  li x7, 0\n  beq x6, x0, listo\nsuma:\n  add x7, x7, x5\n  addi x6, x6, -1\n  bne x6, x0, suma\nlisto:\n  out x7\n  j otra',
    parSize: 9,
    parSteps: 49,
    hint: 'Multiplicar 3 por 4 es sumar 3 cuatro veces: un registro acumula y otro cuenta cuántas sumas faltan. Ojo con el 0: puede que no haya que sumar ninguna vez.',
    explain:
      'El acumulador parte en 0 con `li x7, 0`, y si el segundo es 0, `beq x6, x0, listo` se salta el ciclo entero. Si no, el ciclo lleva la condición al final: cada vuelta da 3 pasos (`add`, `addi` y `bne`). Con la condición arriba y un `j` abajo darían 4, con las mismas 9 instrucciones.',
  },
  {
    id: 'al-reves',
    title: 'Al revés',
    difficulty: 3,
    story: 'La entrada trae números de 1 para arriba, al menos uno y a lo más 16 (los que caben en la memoria), y termina en un 0. Escríbelos al revés, del último al primero, sin el 0.',
    example: [4, 9, 2, 0],
    hidden: [
      [7, 0],
      [1, 2, 3, 4, 5, 6, 7, 8, 0],
      [30, 30, 5, 0],
      [9, 4, 0],
    ],
    spec: (e) => e.slice(0, e.indexOf(0)).reverse(),
    solution: '  in x5\nguarda:\n  sw x5, 0(x10)\n  addi x10, x10, 4\n  in x5\n  bne x5, x0, guarda\nescribe:\n  addi x10, x10, -4\n  lw x5, 0(x10)\n  out x5\n  bne x10, x0, escribe',
    parSize: 9,
    parSteps: 65,
    hint: 'Lo leído tiene que esperar en la memoria: guárdalo con `sw` en 0, 4, 8… y después recórrelo hacia atrás con `lw`. Cada palabra ocupa 4 bytes.',
    explain:
      '`x10` es un puntero: parte en 0 (los registros empiezan en 0), y `sw x5, 0(x10)` guarda en la dirección que tiene. Sumarle 4 pasa a la palabra siguiente. Al llegar el 0, `x10` queda justo después del último guardado: se le resta 4 antes de cada `lw`, y al volver a 0 ya se escribió el primero. La memoria es una pila: lo último que entra es lo primero que sale.',
  },
  {
    id: 'el-maximo',
    title: 'El máximo',
    difficulty: 3,
    story: 'La entrada trae grupos de números de 1 para arriba, cada uno con al menos un número y terminado en un 0. Por cada grupo, escribe el mayor.',
    example: [3, 8, 5, 0, 6, 0],
    hidden: [[], [9, 9, 1, 0], [1, 2, 3, 0, 40, 7, 0, 4, 2, 12, 0]],
    spec: (e) => {
      const out: number[] = [];
      let best = 0;
      for (const v of e) {
        if (v === 0) {
          out.push(best);
          best = 0;
        } else best = Math.max(best, v);
      }
      return out;
    },
    solution: 'sigue:\n  blt x5, x6, menor\nmayor:\n  add x6, x5, x0\nmenor:\n  in x5\n  bne x5, x0, sigue\n  out x6\n  j mayor',
    parSize: 6,
    parSteps: 48,
    hint: 'Guarda el mayor hasta ahora en un registro. Como todos son de 1 para arriba, un 0 sirve para empezar: cualquier número del grupo le gana. ¿Y qué hay en los registros antes de leer nada?',
    explain:
      '`x6` es el mayor hasta ahora. Cada número que no es menor lo reemplaza, y el 0 del final cierra el grupo: se escribe `x6`, y `j mayor` copia ese 0 en `x6` para empezar el grupo siguiente desde 0. Al comienzo no hace falta nada: los registros ya están en 0, y la primera vuelta copia un 0 encima de otro. Se lee el número siguiente antes de preguntar si es el 0: así la misma pregunta cierra el ciclo. Con un `in` y un `li` al comienzo también resuelve, con 8 instrucciones.',
  },
];

/** Cuántas instrucciones tiene un programa: lo que mide el par de tamaño. */
export const sizeOf = (program: readonly Instr[]) => program.length;

/** Todas las entradas de un puzzle, en el orden en que las corre «Enviar»: el ejemplo primero. */
export const casesOf = (p: RegistrosDef): readonly (readonly number[])[] => [p.example, ...p.hidden];

export interface CaseResult {
  input: readonly number[];
  expected: number[];
  output: number[];
  steps: number;
  error?: RunError;
  ok: boolean;
}

export function runCase(program: readonly Instr[], p: RegistrosDef, input: readonly number[]): CaseResult {
  const r = run(program, input);
  const expected = p.spec(input);
  const output = r.state.out;
  const ok = !r.error && output.length === expected.length && output.every((v, k) => v === expected[k]);
  return { input, expected, output, steps: r.state.steps, error: r.error, ok };
}

export type Submission =
  | {
      kind: 'asm';
      error: NonNullable<Extract<ReturnType<typeof assemble>, { error: unknown }>['error']>;
    }
  | { kind: 'fail'; failed: CaseResult; index: number; passed: number }
  | { kind: 'solved'; size: number; steps: number; results: CaseResult[] };

/** «Enviar»: corre el ejemplo y las demás entradas, y se detiene en la primera que no da lo pedido. */
export function submit(p: RegistrosDef, source: string): Submission {
  const a = assemble(source);
  if ('error' in a) return { kind: 'asm', error: a.error };
  const results: CaseResult[] = [];
  for (const [index, input] of casesOf(p).entries()) {
    const r = runCase(a.program, p, input);
    if (!r.ok) return { kind: 'fail', failed: r, index, passed: index };
    results.push(r);
  }
  return {
    kind: 'solved',
    size: sizeOf(a.program),
    steps: Math.max(...results.map((r) => r.steps)),
    results,
  };
}

/** Tres estrellas dentro de los dos pares; dos dentro de uno; una si no. */
export function registrosResult(p: RegistrosDef, size: number, steps: number): PuzzleResult {
  const inSize = size <= p.parSize;
  const inSteps = steps <= p.parSteps;
  const stars = (1 + Number(inSize) + Number(inSteps)) as 1 | 2 | 3;
  return {
    stars,
    detail: `${plural(size, 'instrucción', 'instrucciones')} (par ${p.parSize}) y ${plural(steps, 'paso')} (par ${p.parSteps})`,
  };
}

/** Una lista de números como se lee en pantalla: «3, 8, -1» o «nada». */
export const showList = (xs: readonly number[]) => (xs.length === 0 ? 'nada' : xs.join(', '));
