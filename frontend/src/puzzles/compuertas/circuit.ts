// Los circuitos del puzzle Compuertas, en funciones puras: las piezas con su tabla de verdad, compilar un circuito (el
// orden en que se evalúan sus piezas, o por qué no se puede: una salida o una entrada sin conectar, o un ciclo) y
// compararlo, fila por fila, con la tabla de verdad pedida.
//
// Los errores son valores con su código, no textos ni excepciones: el componente decide cómo decírselos al jugador, y
// las pruebas comparan el código y lo que nombra (qué salida, qué pieza, qué ciclo).

import { plural } from '../../ui/plural';
import type { PuzzleResult } from '../types';

export type PartId = 'nand' | 'not' | 'and' | 'or' | 'xor' | 'mux' | 'half-adder' | 'full-adder';

export interface Part {
  id: PartId;
  /** Como se nombra en la lista de piezas y en el diagrama. */
  name: string;
  /** Los nombres de sus entradas y de sus salidas, en orden. */
  inputs: readonly string[];
  outputs: readonly string[];
  fn: (ins: readonly boolean[]) => boolean[];
}

const count = (ins: readonly boolean[]) => ins.filter(Boolean).length;

export const PARTS: Readonly<Record<PartId, Part>> = {
  nand: { id: 'nand', name: 'NAND', inputs: ['1', '2'], outputs: ['salida'], fn: ([a, b]) => [!(a && b)] },
  not: { id: 'not', name: 'NOT', inputs: ['1'], outputs: ['salida'], fn: ([a]) => [!a] },
  and: { id: 'and', name: 'AND', inputs: ['1', '2'], outputs: ['salida'], fn: ([a, b]) => [a && b] },
  or: { id: 'or', name: 'OR', inputs: ['1', '2'], outputs: ['salida'], fn: ([a, b]) => [a || b] },
  xor: { id: 'xor', name: 'XOR', inputs: ['1', '2'], outputs: ['salida'], fn: ([a, b]) => [a !== b] },
  // Con `sel` en 0 pasa la entrada «si 0»; con `sel` en 1, la «si 1».
  mux: { id: 'mux', name: 'MUX', inputs: ['sel', 'si 0', 'si 1'], outputs: ['salida'], fn: ([sel, if0, if1]) => [sel ? if1 : if0] },
  'half-adder': { id: 'half-adder', name: 'Medio sumador', inputs: ['1', '2'], outputs: ['suma', 'acarreo'], fn: ([a, b]) => [a !== b, a && b] },
  'full-adder': {
    id: 'full-adder',
    name: 'Sumador completo',
    inputs: ['1', '2', 'acarreo'],
    outputs: ['suma', 'acarreo'],
    fn: (ins) => [count(ins) % 2 === 1, count(ins) >= 2],
  },
};

/** De dónde sale una señal: una entrada del circuito, una salida de una pieza o nada (sin conectar). */
export type Source = { input: number } | { gate: number; output: number } | null;

export interface Gate {
  /** Su número, que no cambia aunque se quiten otras: se muestra como P1, P2… */
  id: number;
  part: PartId;
  /** De dónde viene cada entrada, en el orden de `PARTS[part].inputs`. */
  inputs: readonly Source[];
}

export interface Circuit {
  gates: readonly Gate[];
  /** De dónde viene cada salida del circuito. */
  outputs: readonly Source[];
}

export type CircuitError =
  | { code: 'output-open'; output: number }
  | { code: 'input-open'; gate: number; input: number }
  /** Las piezas del ciclo, en el orden en que se toman una a otra. */
  | { code: 'cycle'; gates: number[] };

export type Result<T> = { ok: true; value: T } | { ok: false; error: CircuitError };

export const gateName = (id: number) => `P${id}`;

/** Las filas de una tabla de verdad de `n` entradas, contando en binario: la primera entrada es el bit más alto. */
export function inputRows(n: number): boolean[][] {
  return Array.from({ length: 2 ** n }, (_, r) => Array.from({ length: n }, (_, i) => ((r >> (n - 1 - i)) & 1) === 1));
}

export interface Compiled {
  /** Las piezas que llegan a una salida, en un orden en que cada una va después de las que la alimentan. */
  order: Gate[];
  outputs: readonly Source[];
}

/**
 * El orden de evaluación, recorriendo en profundidad desde cada salida. Solo se miran las piezas que llegan a una salida:
 * una pieza suelta no estorba aunque le falte una entrada. Un cable a una pieza que no existe, o a una salida que la
 * pieza no tiene, cuenta como sin conectar.
 */
export function compile(circuit: Circuit): Result<Compiled> {
  const byId = new Map(circuit.gates.map((g) => [g.id, g]));
  const connected = (s: Source): s is NonNullable<Source> =>
    s !== null && ('input' in s || (byId.has(s.gate) && s.output >= 0 && s.output < PARTS[byId.get(s.gate)!.part].outputs.length));

  const open = circuit.outputs.findIndex((s) => !connected(s));
  if (open >= 0) return { ok: false, error: { code: 'output-open', output: open } };

  const order: Gate[] = [];
  const done = new Set<number>();
  const stack: number[] = [];
  const visit = (id: number): CircuitError | null => {
    if (done.has(id)) return null;
    const onStack = stack.indexOf(id);
    if (onStack >= 0) return { code: 'cycle', gates: stack.slice(onStack) };
    stack.push(id);
    const gate = byId.get(id)!;
    for (const [i, s] of gate.inputs.entries()) {
      if (!connected(s)) return { code: 'input-open', gate: id, input: i };
      if ('gate' in s) {
        const err = visit(s.gate);
        if (err) return err;
      }
    }
    stack.pop();
    done.add(id);
    order.push(gate);
    return null;
  };
  for (const s of circuit.outputs) {
    if (s && 'gate' in s) {
      const err = visit(s.gate);
      if (err) return { ok: false, error: err };
    }
  }
  return { ok: true, value: { order, outputs: circuit.outputs } };
}

/** Las salidas del circuito con unas entradas. */
export function evaluate(compiled: Compiled, inputs: readonly boolean[]): boolean[] {
  const values = new Map<number, boolean[]>();
  const read = (s: Source): boolean => (s === null ? false : 'input' in s ? inputs[s.input] : values.get(s.gate)![s.output]);
  for (const gate of compiled.order) values.set(gate.id, PARTS[gate.part].fn(gate.inputs.map(read)));
  return compiled.outputs.map(read);
}

export interface Row {
  inputs: boolean[];
  want: boolean[];
  got: boolean[];
  ok: boolean;
}

export interface Check {
  rows: Row[];
  /** La primera fila que no da lo pedido, o null si todas lo dan. */
  firstBad: number | null;
  /** Cuántas piezas llegan a una salida: las que cuentan para el par. */
  used: number;
}

/** La tabla de verdad entera del circuito, comparada con la pedida (`want`). */
export function checkCircuit(circuit: Circuit, inputCount: number, want: (ins: readonly boolean[]) => boolean[]): Result<Check> {
  const compiled = compile(circuit);
  if (!compiled.ok) return compiled;
  const rows = inputRows(inputCount).map((ins) => {
    const w = want(ins);
    const got = evaluate(compiled.value, ins);
    return { inputs: ins, want: w, got, ok: got.every((b, i) => b === w[i]) };
  });
  const bad = rows.findIndex((r) => !r.ok);
  return { ok: true, value: { rows, firstBad: bad < 0 ? null : bad, used: compiled.value.order.length } };
}

/** Tres estrellas en el par o bajo él; dos con una o dos piezas de más; una con más. */
export function starsFor(used: number, par: number): 1 | 2 | 3 {
  if (used <= par) return 3;
  return used <= par + 2 ? 2 : 1;
}

export function compuertasResult(used: number, par: number): PuzzleResult {
  return { stars: starsFor(used, par), detail: `${plural(used, 'pieza')} (par ${par})` };
}
