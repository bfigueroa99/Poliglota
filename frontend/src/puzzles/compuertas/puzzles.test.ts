// Los puzzles de Compuertas: cada solución guardada da la tabla pedida con el par de piezas, el par es el mínimo de
// verdad (una búsqueda entre todos los circuitos con una pieza menos no encuentra ninguno) y cada puzzle se arma con
// la NAND y lo armado en los anteriores. Las soluciones que nombran las explicaciones también se prueban.

import { describe, expect, it } from 'vitest';
import { checkCircuit, inputRows, PARTS, type Circuit, type PartId } from './circuit';
import { COMPUERTAS, type CompuertaDef } from './puzzles';

const byId = (id: string) => COMPUERTAS.find((p) => p.id === id)!;

function solves(puzzle: CompuertaDef, circuit: Circuit) {
  const r = checkCircuit(circuit, puzzle.inputs.length, puzzle.want);
  if (!r.ok) throw new Error(`${puzzle.id}: ${JSON.stringify(r.error)}`);
  return { ok: r.value.firstBad === null, used: r.value.used };
}

/**
 * Si algún circuito de `size` piezas (de las de `parts`, cableadas en orden, cada entrada desde una entrada del circuito
 * o una salida de una pieza anterior) da la tabla pedida. Cada señal es su columna de la tabla de verdad, como máscara
 * de bits: así una pieza se calcula de una vez para todas las filas. Un circuito sin ciclos siempre se puede ordenar
 * así, y uno con menos piezas útiles cabe con piezas sueltas de relleno: si `size` no alcanza, menos tampoco.
 */
function exists(puzzle: CompuertaDef, size: number): boolean {
  const rows = inputRows(puzzle.inputs.length);
  const column = (f: (row: boolean[], r: number) => boolean) => rows.reduce((m, row, r) => (f(row, r) ? m | (1 << r) : m), 0);
  const wanted = puzzle.outputs.map((_, o) => column((row) => puzzle.want(row)[o]));
  const inputs = puzzle.inputs.map((_, k) => column((row) => row[k]));
  const apply = (part: PartId, args: number[]) =>
    PARTS[part].outputs.map((_, o) => column((_row, r) => PARTS[part].fn(args.map((m) => ((m >> r) & 1) === 1))[o]));
  const search = (signals: number[], left: number): boolean => {
    if (wanted.every((w) => signals.includes(w))) return true;
    if (left === 0) return false;
    for (const part of puzzle.parts) {
      const arity = PARTS[part].inputs.length;
      const pick = (args: number[]): boolean =>
        args.length === arity ? search([...signals, ...apply(part, args)], left - 1) : signals.some((s) => pick([...args, s]));
      if (pick([])) return true;
    }
    return false;
  };
  return search(inputs, size);
}

describe('los puzzles de Compuertas', () => {
  it('son ocho, de fácil a difícil, con ids únicos', () => {
    expect(COMPUERTAS).toHaveLength(8);
    expect(new Set(COMPUERTAS.map((p) => p.id)).size).toBe(8);
    const d = COMPUERTAS.map((p) => p.difficulty);
    expect([...d].sort()).toEqual(d);
  });

  it('cada uno se arma con la NAND y lo armado antes', () => {
    expect(COMPUERTAS.map((p) => p.parts.length)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(COMPUERTAS[COMPUERTAS.length - 1].parts).toEqual(['nand', 'not', 'and', 'or', 'xor', 'mux', 'half-adder', 'full-adder']);
    for (const p of COMPUERTAS) expect(p.solution.gates.every((gate) => p.parts.includes(gate.part)), p.id).toBe(true);
  });

  it('la solución guardada da la tabla pedida con justo el par de piezas', () => {
    for (const p of COMPUERTAS) {
      expect(p.solution.outputs, p.id).toHaveLength(p.outputs.length);
      expect(solves(p, p.solution), p.id).toEqual({ ok: true, used: p.par });
    }
  });

  it('el par es el mínimo: ningún circuito con una pieza menos da la tabla', () => {
    for (const p of COMPUERTAS) {
      expect(exists(p, p.par), p.id).toBe(true);
      expect(exists(p, p.par - 1), p.id).toBe(false);
    }
  });

  it('la tabla del sumador de 2 bits es la suma de los dos números', () => {
    const p = byId('sumador-de-2-bits');
    for (const row of inputRows(4)) {
      const [a1, a0, b1, b0] = row.map(Number);
      const [s2, s1, s0] = p.want(row).map(Number);
      expect(4 * s2 + 2 * s1 + s0).toBe(2 * a1 + a0 + 2 * b1 + b0);
    }
  });

  it('lo que dicen las explicaciones: XOR con cuatro NAND, el MUX de libro en cuatro y el sumador completo con XOR, MUX y XOR', () => {
    const xor4: Circuit = {
      gates: [
        { id: 1, part: 'nand', inputs: [{ input: 0 }, { input: 1 }] },
        { id: 2, part: 'nand', inputs: [{ input: 0 }, { gate: 1, output: 0 }] },
        { id: 3, part: 'nand', inputs: [{ input: 1 }, { gate: 1, output: 0 }] },
        { id: 4, part: 'nand', inputs: [{ gate: 2, output: 0 }, { gate: 3, output: 0 }] },
      ],
      outputs: [{ gate: 4, output: 0 }],
    };
    expect(solves(byId('xor'), xor4)).toEqual({ ok: true, used: 4 });
    // Solo con NAND no alcanzan tres.
    expect(exists({ ...byId('xor'), parts: ['nand'] }, 3)).toBe(false);

    const mux4: Circuit = {
      gates: [
        { id: 1, part: 'not', inputs: [{ input: 0 }] },
        { id: 2, part: 'and', inputs: [{ input: 1 }, { gate: 1, output: 0 }] },
        { id: 3, part: 'and', inputs: [{ input: 2 }, { input: 0 }] },
        { id: 4, part: 'or', inputs: [{ gate: 2, output: 0 }, { gate: 3, output: 0 }] },
      ],
      outputs: [{ gate: 4, output: 0 }],
    };
    expect(solves(byId('multiplexor'), mux4)).toEqual({ ok: true, used: 4 });

    const full: Circuit = {
      gates: [
        { id: 1, part: 'xor', inputs: [{ input: 0 }, { input: 1 }] },
        { id: 2, part: 'xor', inputs: [{ gate: 1, output: 0 }, { input: 2 }] },
        { id: 3, part: 'mux', inputs: [{ gate: 1, output: 0 }, { input: 0 }, { input: 2 }] },
      ],
      outputs: [
        { gate: 2, output: 0 },
        { gate: 3, output: 0 },
      ],
    };
    expect(solves(byId('sumador-completo'), full)).toEqual({ ok: true, used: 3 });
    // Los dos acarreos nunca son 1 a la vez: con un XOR en vez del OR también sale.
    const sol = byId('sumador-completo').solution;
    const withXor = { ...sol, gates: sol.gates.map((gate) => (gate.part === 'or' ? { ...gate, part: 'xor' as const } : gate)) };
    expect(solves(byId('sumador-completo'), withXor).ok).toBe(true);
  });
});
