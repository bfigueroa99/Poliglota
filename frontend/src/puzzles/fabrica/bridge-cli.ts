// La línea de comandos del puente de la Fábrica: `node fabrica.mjs <puzzle> -- <cómo se corre tu programa>`. Se
// empaqueta en un solo archivo de Node (codigo/build-bridge.ts) que el jugador descarga desde el puzzle.

import { writeFileSync } from 'node:fs';
import { drawFactory, runBridge } from './bridge';
import { FABRICA } from './puzzles';
import { ITEM_NAMES, starsFor } from './sim';
import { BRIDGE_FILE } from './starters';

const USAGE = `Uso:
  node ${BRIDGE_FILE} <puzzle> -- <cómo se corre tu programa>
  node ${BRIDGE_FILE} --list

Ejemplos:
  node ${BRIDGE_FILE} primera-cinta -- python3 fabrica.py
  node ${BRIDGE_FILE} primera-cinta -- go run fabrica.go
  node ${BRIDGE_FILE} primera-cinta -- ./fabrica

Tu programa escribe una orden por línea en su salida estándar («place belt 3 0 east», «tile 4 2»…) y lee la
respuesta en su entrada estándar. Cuando termina, la fábrica corre sola. Lo que escriba en su salida de errores
aparece aquí, para depurar.`;

const out = (text: string) => process.stdout.write(`${text}\n`);
const err = (text: string) => process.stderr.write(`${text}\n`);

async function main(argv: string[]): Promise<number> {
  if (argv[0] === '--list' || argv[0] === '-l') {
    for (const p of FABRICA) out(`${p.id.padEnd(22)} ${p.title}`);
    return 0;
  }
  const dash = argv.indexOf('--');
  const puzzleId = argv[0];
  const command = dash >= 0 ? argv.slice(dash + 1) : [];
  if (!puzzleId || puzzleId.startsWith('-') || command.length === 0) {
    err(USAGE);
    return 2;
  }
  const puzzle = FABRICA.find((p) => p.id === puzzleId);
  if (!puzzle) {
    err(`No hay un puzzle «${puzzleId}». Los que hay:`);
    for (const p of FABRICA) err(`  ${p.id}`);
    return 2;
  }

  const want = `${puzzle.goal.count} ${ITEM_NAMES[puzzle.goal.item].many}`;
  err(`Fábrica · ${puzzle.title}`);
  err(`Pedido: ${want} en ${puzzle.ticks} tics. Par: costo ${puzzle.par}.`);
  err(`Corriendo: ${command.join(' ')}\n`);

  let result;
  try {
    result = await runBridge(puzzle.id, puzzle, command);
  } catch (e) {
    err(`No pude correr tu programa: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
  const { factory, code, problem } = result;
  err(`\n${drawFactory(factory)}\n`);
  const cost = factory.cost;
  factory.run();
  const got = `${factory.delivered[puzzle.goal.item]} de ${want}`;
  if (factory.status === 'won') {
    const stars = starsFor(cost, puzzle.par);
    err(`¡Pedido cumplido en el tic ${factory.tick}! Costo: ${cost} (par ${puzzle.par}) ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
  } else {
    err(`Se acabó el tiempo: llegaron ${got}. Costo: ${cost}.`);
  }
  if (factory.lost) err(`Las fuentes perdieron ${factory.lost} ${factory.lost === 1 ? 'pieza' : 'piezas'}: su salida estaba ocupada o no llevaba a ningún lado.`);
  if (problem) err(`Ojo: ${problem}`);

  const file = `fabrica-${puzzle.id}.txt`;
  try {
    writeFileSync(file, `${code}\n`);
  } catch {
    // Sin permiso para escribir aquí: el código igual sale en la pantalla.
  }
  err(`\nCódigo para el puzzle (pégalo en «Otro lenguaje», o sube ${file}):`);
  out(code);
  return factory.status === 'won' ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    err(String(e));
    process.exit(1);
  },
);
