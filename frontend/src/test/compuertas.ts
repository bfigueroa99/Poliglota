// Armar un circuito de Compuertas como lo hace alguien con el teclado y el mouse: elegir cada pieza y agregarla, elegir
// de dónde toma cada entrada y de dónde sale cada salida del circuito. Las piezas toman los números P1, P2… en el orden
// en que se agregan, así que se agregan en el orden de sus ids. Lo usan las pruebas del puzzle y de la sección.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { PARTS, type Circuit, type Source } from '../puzzles/compuertas/circuit';

/** El texto de la opción de una fuente, como se ve en la lista. */
export function sourceText(circuit: Circuit, inputs: readonly string[], s: Source): string {
  if (s === null) return '— sin conectar';
  if ('input' in s) return `entrada ${inputs[s.input]}`;
  const gate = circuit.gates.find((g) => g.id === s.gate)!;
  const part = PARTS[gate.part];
  const base = `P${gate.id} · ${part.name}`;
  return part.outputs.length === 1 ? base : `${base}: ${part.outputs[s.output]}`;
}

export async function fillCircuit(
  user: ReturnType<typeof userEvent.setup>,
  puzzle: { inputs: readonly string[]; outputs: readonly string[] },
  circuit: Circuit,
): Promise<void> {
  const gates = [...circuit.gates].sort((a, b) => a.id - b.id);
  for (const g of gates) {
    await user.selectOptions(screen.getByRole('combobox', { name: 'Pieza' }), PARTS[g.part].name);
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
  }
  for (const g of gates) {
    for (const [k, name] of PARTS[g.part].inputs.entries()) {
      await user.selectOptions(screen.getByRole('combobox', { name: `P${g.id}, entrada ${name}` }), sourceText(circuit, puzzle.inputs, g.inputs[k]));
    }
  }
  for (const [k, name] of puzzle.outputs.entries()) {
    await user.selectOptions(screen.getByRole('combobox', { name: `${name} sale de` }), sourceText(circuit, puzzle.inputs, circuit.outputs[k]));
  }
}
