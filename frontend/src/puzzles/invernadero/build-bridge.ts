// Arma el puente en un solo archivo de Node (`invernadero.mjs`), con el mismo simulador y los mismos puzzles que la
// app: así nunca se separan. Lo usan el build (el plugin de vite.config.ts lo publica junto a la app) y las pruebas
// (bridge.test.ts lo corre con `node`). No entra al paquete del navegador.

import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const ENTRY = fileURLToPath(new URL('./bridge-cli.ts', import.meta.url));

export async function buildBridge(): Promise<string> {
  const result = await build({
    input: ENTRY,
    platform: 'node',
    write: false,
    logLevel: 'silent',
    output: { format: 'esm', minify: false },
  });
  const chunk = result.output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('No se pudo armar el puente');
  return `#!/usr/bin/env node\n// El puente del Invernadero de Políglota: corre tu programa, en cualquier lenguaje, y le hace de bot.\n// Uso: node invernadero.mjs <puzzle> -- <cómo se corre tu programa>   (node invernadero.mjs --list)\n${chunk.code}`;
}
