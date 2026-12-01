// El puente: corre el programa del jugador en su computador, en cualquier lenguaje, y le hace de bot. Lo que el
// programa escribe en su salida estándar son órdenes (una por línea); lo que lee de su entrada estándar, las
// respuestas. Lo que escribe en su salida de errores pasa tal cual a la terminal, para que pueda depurar.
//
// Al terminar, el puente imprime un código de repetición (replay.ts) que se pega en el puzzle: el navegador vuelve
// a correr esas acciones en su propio simulador, así que no tiene que creerle al puente.
//
// Solo usa Node: se empaqueta en un archivo (`invernadero.mjs`, ver codigo/build-bridge.ts) que se descarga desde el
// puzzle. Lo de correr el programa y hablarle es común con la Fábrica (codigo/bridge.ts).

import { runProcess, type BridgeOptions } from '../codigo/bridge';
import { encodeReplay } from './replay';
import { Bay, GROW, type BayDef } from './sim';

export type { BridgeOptions } from '../codigo/bridge';

export interface BridgeResult {
  bay: Bay;
  code: string;
  /** Por qué terminó, si no fue que el programa se cerró solo: para explicarlo en la terminal. */
  problem: string | null;
}

export async function runBridge(puzzleId: string, def: BayDef, command: readonly string[], options: BridgeOptions = {}): Promise<BridgeResult> {
  const bay = new Bay(def);
  const { problem } = await runProcess({ handle: (line) => bay.handle(line), finished: () => bay.status !== 'running' }, command, options);
  return { bay, code: encodeReplay(puzzleId, bay.actions), problem };
}

/** La bahía en texto, para la terminal: `@` es el bot. Las mayúsculas son plantas maduras y `x`, plaga. */
export function drawBay(bay: Bay): string {
  const glyph = (x: number, y: number) => {
    if (x === bay.x && y === bay.y) return '@';
    const c = bay.at(x, y)!;
    if (c.floor === 'pillar') return '#';
    if (!c.crop) return c.floor === 'dark' ? ':' : '.';
    if (c.pest) return 'x';
    const letter = c.crop[0];
    return c.age >= GROW[c.crop] ? letter.toUpperCase() : letter;
  };
  const rows: string[] = [];
  for (let y = 0; y < bay.height; y++) rows.push(Array.from({ length: bay.width }, (_, x) => glyph(x, y)).join(' '));
  return rows.join('\n');
}
