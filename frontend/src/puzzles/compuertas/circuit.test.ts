// El simulador de Compuertas: las piezas con su tabla de verdad, un circuito que se evalúa en orden, el rechazo de lo
// que no se puede evaluar (una salida o una entrada sin conectar, un ciclo) y la comparación con la tabla pedida.

import { describe, expect, it } from 'vitest';
import { checkCircuit, compile, compuertasResult, inputRows, PARTS, starsFor, type Circuit, type PartId } from './circuit';

const bits = (s: string) => [...s].map((c) => c === '1');
const show = (row: readonly boolean[]) => row.map((b) => (b ? '1' : '0')).join('');
/** La tabla de una pieza: la salida de cada fila de entradas, en el orden de `inputRows`. */
const tableOf = (part: PartId) => inputRows(PARTS[part].inputs.length).map((row) => show(PARTS[part].fn(row)));

describe('las piezas', () => {
  it('cada una tiene la tabla de verdad que dice su nombre', () => {
    expect(inputRows(2).map(show)).toEqual(['00', '01', '10', '11']);
    expect(tableOf('nand')).toEqual(['1', '1', '1', '0']);
    expect(tableOf('not')).toEqual(['1', '0']);
    expect(tableOf('and')).toEqual(['0', '0', '0', '1']);
    expect(tableOf('or')).toEqual(['0', '1', '1', '1']);
    expect(tableOf('xor')).toEqual(['0', '1', '1', '0']);
    // Medio sumador: suma y acarreo de dos bits.
    expect(tableOf('half-adder')).toEqual(['00', '10', '10', '01']);
    // Multiplexor (sel, si 0, si 1): con sel en 0 pasa «si 0»; con sel en 1, «si 1».
    expect(inputRows(3).map((r) => `${show(r)}→${show(PARTS.mux.fn(r))}`)).toEqual(['000→0', '001→0', '010→1', '011→1', '100→0', '101→1', '110→0', '111→1']);
    // Sumador completo: a + b + acarreo, como número de dos bits (suma, acarreo).
    for (const row of inputRows(3)) {
      const n = row.filter(Boolean).length;
      expect(show(PARTS['full-adder'].fn(row)), show(row)).toBe(show([n % 2 === 1, n >= 2]));
    }
    expect(inputRows(1).map(show)).toEqual(['0', '1']);
    expect(inputRows(4)).toHaveLength(16);
  });
});

describe('compilar un circuito', () => {
  // XOR con cuatro NAND: P1 = a NAND b, P2 = a NAND P1, P3 = b NAND P1, salida = P2 NAND P3. Declaradas al revés, para
  // que el orden de evaluación salga del cableado y no de la lista.
  const xor4: Circuit = {
    gates: [
      { id: 4, part: 'nand', inputs: [{ gate: 2, output: 0 }, { gate: 3, output: 0 }] },
      { id: 3, part: 'nand', inputs: [{ input: 1 }, { gate: 1, output: 0 }] },
      { id: 2, part: 'nand', inputs: [{ input: 0 }, { gate: 1, output: 0 }] },
      { id: 1, part: 'nand', inputs: [{ input: 0 }, { input: 1 }] },
    ],
    outputs: [{ gate: 4, output: 0 }],
  };

  it('ordena las piezas por su cableado y calcula la tabla entera', () => {
    const r = compile(xor4);
    expect(r.ok && r.value.order.map((g) => g.id)).toEqual([1, 2, 3, 4]);
    const check = checkCircuit(xor4, 2, PARTS.xor.fn);
    expect(check.ok && check.value.rows.map((row) => show(row.got))).toEqual(['0', '1', '1', '0']);
    expect(check.ok && check.value.firstBad).toBeNull();
  });

  it('cuenta solo las piezas que llegan a una salida', () => {
    const extra: Circuit = { ...xor4, gates: [...xor4.gates, { id: 9, part: 'not', inputs: [null] }] };
    const r = compile(extra);
    // La pieza suelta no estorba aunque le falte su entrada, y no cuenta.
    expect(r.ok && r.value.order).toHaveLength(4);
  });

  it('una salida que viene directo de una entrada, sin piezas, vale', () => {
    const wire: Circuit = { gates: [], outputs: [{ input: 0 }] };
    const r = checkCircuit(wire, 1, (ins) => [ins[0]]);
    expect(r.ok && r.value.used).toBe(0);
    expect(r.ok && r.value.firstBad).toBeNull();
  });

  it('las piezas de dos salidas se cablean por cada una', () => {
    // Un sumador completo con dos medios sumadores y un OR.
    const full: Circuit = {
      gates: [
        { id: 1, part: 'half-adder', inputs: [{ input: 0 }, { input: 1 }] },
        { id: 2, part: 'half-adder', inputs: [{ gate: 1, output: 0 }, { input: 2 }] },
        { id: 3, part: 'or', inputs: [{ gate: 1, output: 1 }, { gate: 2, output: 1 }] },
      ],
      outputs: [
        { gate: 2, output: 0 },
        { gate: 3, output: 0 },
      ],
    };
    const r = checkCircuit(full, 3, PARTS['full-adder'].fn);
    expect(r.ok && r.value.firstBad).toBeNull();
    expect(r.ok && r.value.used).toBe(3);
  });

  it('rechaza una salida sin conectar, antes que nada', () => {
    const r = compile({ gates: [], outputs: [{ input: 0 }, null] });
    expect(r).toEqual({ ok: false, error: { code: 'output-open', output: 1 } });
  });

  it('rechaza una entrada sin conectar en una pieza que llega a la salida, con la pieza y la entrada', () => {
    const r = compile({ gates: [{ id: 5, part: 'and', inputs: [{ input: 0 }, null] }], outputs: [{ gate: 5, output: 0 }] });
    expect(r).toEqual({ ok: false, error: { code: 'input-open', gate: 5, input: 1 } });
  });

  it('una referencia a una pieza que ya no está cuenta como sin conectar', () => {
    expect(compile({ gates: [], outputs: [{ gate: 7, output: 0 }] })).toEqual({ ok: false, error: { code: 'output-open', output: 0 } });
    const r = compile({ gates: [{ id: 1, part: 'not', inputs: [{ gate: 7, output: 0 }] }], outputs: [{ gate: 1, output: 0 }] });
    expect(r).toEqual({ ok: false, error: { code: 'input-open', gate: 1, input: 0 } });
    // Tampoco vale una salida que la pieza no tiene.
    expect(compile({ gates: [{ id: 1, part: 'not', inputs: [{ input: 0 }] }], outputs: [{ gate: 1, output: 1 }] })).toEqual({
      ok: false,
      error: { code: 'output-open', output: 0 },
    });
  });

  it('rechaza un ciclo y nombra las piezas que lo forman, en el orden del ciclo', () => {
    // P1 toma de P3, P3 de P2 y P2 de P1: un circuito combinacional no puede depender de sí mismo.
    const loop: Circuit = {
      gates: [
        { id: 1, part: 'nand', inputs: [{ input: 0 }, { gate: 3, output: 0 }] },
        { id: 2, part: 'not', inputs: [{ gate: 1, output: 0 }] },
        { id: 3, part: 'not', inputs: [{ gate: 2, output: 0 }] },
      ],
      outputs: [{ gate: 1, output: 0 }],
    };
    expect(compile(loop)).toEqual({ ok: false, error: { code: 'cycle', gates: [1, 3, 2] } });
    // Una pieza conectada a sí misma también es un ciclo.
    const self: Circuit = { gates: [{ id: 4, part: 'not', inputs: [{ gate: 4, output: 0 }] }], outputs: [{ gate: 4, output: 0 }] };
    expect(compile(self)).toEqual({ ok: false, error: { code: 'cycle', gates: [4] } });
    // Un ciclo fuera del camino a la salida no estorba: esas piezas no se evalúan.
    expect(compile({ ...loop, outputs: [{ input: 0 }] }).ok).toBe(true);
  });

  it('marca la primera fila que no da lo pedido', () => {
    // Un AND donde se pedía un OR: fallan las filas 01 y 10; la primera es la 01.
    const and: Circuit = { gates: [{ id: 1, part: 'and', inputs: [{ input: 0 }, { input: 1 }] }], outputs: [{ gate: 1, output: 0 }] };
    const r = checkCircuit(and, 2, PARTS.or.fn);
    expect(r.ok && r.value.rows.map((row) => row.ok)).toEqual([true, false, false, true]);
    expect(r.ok && r.value.firstBad).toBe(1);
    expect(r.ok && show(r.value.rows[1].want)).toBe('1');
    expect(r.ok && show(r.value.rows[1].got)).toBe('0');
    expect(bits('01')).toEqual(r.ok && r.value.rows[1].inputs);
  });
});

describe('las estrellas', () => {
  it('tres en el par o bajo él, dos con una o dos piezas de más, una con más', () => {
    expect([1, 3, 4, 5, 6].map((n) => starsFor(n, 3))).toEqual([3, 3, 2, 2, 1]);
    expect(compuertasResult(3, 3)).toEqual({ stars: 3, detail: '3 piezas (par 3)' });
    expect(compuertasResult(1, 1)).toEqual({ stars: 3, detail: '1 pieza (par 1)' });
    expect(compuertasResult(6, 4)).toEqual({ stars: 2, detail: '6 piezas (par 4)' });
  });
});
