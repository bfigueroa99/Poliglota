// Arma cada puente en un solo archivo de Node, con el mismo simulador y los mismos puzzles que la app: así nunca se
// separan. Lo usan el build (el plugin de vite.config.ts los publica junto a la app) y las pruebas (bridge.test.ts de
// cada juego los corre con `node`). No entra al paquete del navegador.

import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

/** Los puentes que se publican: el nombre del archivo, su entrada y qué juego es. */
export const BRIDGES = {
  'invernadero.mjs': { entry: '../invernadero/bridge-cli.ts', what: 'del Invernadero', verb: 'le hace de bot' },
  'fabrica.mjs': { entry: '../fabrica/bridge-cli.ts', what: 'de la Fábrica', verb: 'arma la fábrica que construye' },
} as const;

export type BridgeFile = keyof typeof BRIDGES;

export async function buildBridge(file: BridgeFile): Promise<string> {
  const { entry, what, verb } = BRIDGES[file];
  const result = await build({
    input: fileURLToPath(new URL(entry, import.meta.url)),
    platform: 'node',
    write: false,
    logLevel: 'silent',
    output: { format: 'esm', minify: false },
  });
  const chunk = result.output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error(`No se pudo armar ${file}`);
  return `#!/usr/bin/env node\n// El puente ${what} de Políglota: corre tu programa, en cualquier lenguaje, y ${verb}.\n// Uso: node ${file} <puzzle> -- <cómo se corre tu programa>   (node ${file} --list)\n${chunk.code}`;
}
