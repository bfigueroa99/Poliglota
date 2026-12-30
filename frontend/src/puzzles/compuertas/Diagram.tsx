// El diagrama del circuito, como ayuda visual: las entradas a la izquierda, cada pieza en la columna que le toca por lo
// que la alimenta, las salidas a la derecha y un cable por cada conexión. Repite lo que dicen las tarjetas, que son las
// que se leen y se usan con el teclado; por eso queda fuera del lector de pantalla.

import { PARTS, type Circuit, type PartId, type Source } from './circuit';

const SHORT: Record<PartId, string> = { nand: 'NAND', not: 'NOT', and: 'AND', or: 'OR', xor: 'XOR', mux: 'MUX', 'half-adder': '½ SUMA', 'full-adder': 'SUMA' };

const COL = 80;
const BOX_W = 54;
const PORT = 16;
const PAD = 14;

interface Box {
  x: number;
  y: number;
  h: number;
  /** El punto de cada entrada (a la izquierda) y de cada salida (a la derecha). */
  ins: { x: number; y: number }[];
  outs: { x: number; y: number }[];
}

/** La columna de cada pieza: una más que la más alta de las que la alimentan. Con un ciclo, se corta en el número de piezas. */
export function columns(circuit: Circuit): Map<number, number> {
  const col = new Map(circuit.gates.map((g) => [g.id, 1]));
  for (let round = 0; round < circuit.gates.length; round++) {
    for (const g of circuit.gates) {
      const from = g.inputs.map((s) => (s && 'gate' in s && col.has(s.gate) ? col.get(s.gate)! + 1 : 1));
      col.set(g.id, Math.min(circuit.gates.length, Math.max(1, ...from)));
    }
  }
  return col;
}

export function Diagram({ circuit, inputs, outputs }: { circuit: Circuit; inputs: readonly string[]; outputs: readonly string[] }) {
  const col = columns(circuit);
  const last = Math.max(0, ...col.values()) + 1;
  const stacks = new Map<number, number>();
  const boxes = new Map<number, Box>();
  let height = PAD * 2 + inputs.length * 30;
  for (const g of circuit.gates) {
    const part = PARTS[g.part];
    const c = col.get(g.id)!;
    const h = Math.max(part.inputs.length, part.outputs.length) * PORT + 20;
    const y = stacks.get(c) ?? PAD;
    stacks.set(c, y + h + 12);
    height = Math.max(height, y + h + PAD);
    const x = PAD + 20 + c * COL - COL / 2;
    const at = (n: number, k: number) => y + 20 + (h - 20) * ((k + 0.5) / n);
    boxes.set(g.id, {
      x,
      y,
      h,
      ins: part.inputs.map((_, k) => ({ x, y: at(part.inputs.length, k) })),
      outs: part.outputs.map((_, k) => ({ x: x + BOX_W, y: at(part.outputs.length, k) })),
    });
  }
  // A la derecha de las salidas queda lugar para su nombre («acarreo» es el más largo).
  const outX = PAD + 20 + last * COL - COL / 2 + 10;
  const width = outX + 64;
  const inAt = (k: number) => ({ x: PAD + 20, y: PAD + 10 + k * 30 });
  const outAt = (k: number) => ({ x: outX, y: PAD + 10 + k * 30 });
  const from = (s: Source) => (s === null ? null : 'input' in s ? inAt(s.input) : boxes.get(s.gate)?.outs[s.output] ?? null);
  const wire = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const bend = Math.max(24, Math.abs(b.x - a.x) / 2);
    return `M${a.x} ${a.y}C${a.x + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`;
  };

  const wires: string[] = [];
  for (const g of circuit.gates) {
    g.inputs.forEach((s, k) => {
      const a = from(s);
      if (a) wires.push(wire(a, boxes.get(g.id)!.ins[k]));
    });
  }
  circuit.outputs.forEach((s, k) => {
    const a = from(s);
    if (a) wires.push(wire(a, outAt(k)));
  });

  return (
    // Nunca más angosto que el 92 % de su tamaño: así el texto de 12 unidades no baja de 11 px.
    <svg className="cmp-diagram" viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.ceil(width * 0.92) }} aria-hidden="true" focusable="false">
      {inputs.map((name, k) => (
        <g key={name} className="cmp-pin">
          <circle cx={inAt(k).x} cy={inAt(k).y} r={4} />
          <text x={inAt(k).x - 8} y={inAt(k).y} textAnchor="end" dominantBaseline="central">
            {name}
          </text>
        </g>
      ))}
      {outputs.map((name, k) => (
        <g key={name} className="cmp-pin">
          <circle cx={outAt(k).x} cy={outAt(k).y} r={4} />
          <text x={outAt(k).x + 8} y={outAt(k).y} dominantBaseline="central">
            {name}
          </text>
        </g>
      ))}
      {circuit.gates.map((g) => {
        const b = boxes.get(g.id)!;
        return (
          <g key={g.id} className="cmp-box">
            <rect x={b.x} y={b.y} width={BOX_W} height={b.h} rx={6} />
            <text x={b.x + BOX_W / 2} y={b.y + 11} textAnchor="middle" dominantBaseline="central" className="cmp-box-id">
              P{g.id}
            </text>
            <text x={b.x + BOX_W / 2} y={b.y + b.h / 2 + 8} textAnchor="middle" dominantBaseline="central">
              {SHORT[g.part]}
            </text>
          </g>
        );
      })}
      {/* Los cables van encima de las piezas: uno que pasa de largo junto a una pieza se sigue viendo entero. */}
      {wires.map((d, k) => (
        <path key={k} className="cmp-wire" d={d} />
      ))}
    </svg>
  );
}
