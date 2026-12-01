// El puente de la Fábrica: corre en el computador del jugador el programa que arma la fábrica, en cualquier lenguaje
// (lo de correrlo y hablarle es común con el Invernadero: codigo/bridge.ts). Devuelve la fábrica armada y su código
// para el puzzle (layout.ts): el navegador la vuelve a armar y la corre, así que no tiene que creerle al puente.

import { runProcess, type BridgeOptions } from '../codigo/bridge';
import { encodeLayout } from './layout';
import { Factory, type FactoryDef } from './sim';

export type { BridgeOptions } from '../codigo/bridge';

export interface BridgeResult {
  /** La fábrica armada, todavía sin correr. */
  factory: Factory;
  code: string;
  problem: string | null;
}

export async function runBridge(puzzleId: string, def: FactoryDef, command: readonly string[], options: BridgeOptions = {}): Promise<BridgeResult> {
  const factory = new Factory(def);
  // Construir no tiene final: termina cuando el programa se cierra.
  const { problem } = await runProcess({ handle: (line) => factory.handle(line), finished: () => false }, command, options);
  return { factory, code: encodeLayout(puzzleId, factory.layout()), problem };
}

const ARROW = { north: '^', south: 'v', east: '>', west: '<' } as const;
const MACHINE = { smelter: 'H', press: 'P', mixer: 'X' } as const;

/** La cubierta en texto, para la terminal: flechas para las cintas, H horno, P prensa, X mezcladora, S fuente, R bodega. */
export function drawFactory(f: Factory): string {
  const rows: string[] = [];
  for (let y = 0; y < f.height; y++) {
    let row = '';
    for (let x = 0; x < f.width; x++) {
      const b = f.building(x, y);
      const g = f.ground(x, y)!;
      row += b ? (b.kind === 'belt' ? ARROW[b.dir] : MACHINE[b.kind]) : g;
      row += ' ';
    }
    rows.push(row.trimEnd());
  }
  return rows.join('\n');
}

