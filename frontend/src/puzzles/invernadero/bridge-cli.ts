// La línea de comandos del puente: `node invernadero.mjs <puzzle> -- <cómo se corre tu programa>`. Se empaqueta en
// un solo archivo de Node (build-bridge.ts) que el jugador descarga desde el puzzle.

import { writeFileSync } from 'node:fs';
import { drawBay, runBridge } from './bridge';
import { INVERNADERO } from './puzzles';
import { CROP_NAMES, CROPS, starsFor } from './sim';
import { BRIDGE_FILE } from './starters';

const USAGE = `Uso:
  node ${BRIDGE_FILE} <puzzle> -- <cómo se corre tu programa>
  node ${BRIDGE_FILE} --list

Ejemplos:
  node ${BRIDGE_FILE} primera-fila -- python3 bot.py
  node ${BRIDGE_FILE} primera-fila -- go run bot.go
  node ${BRIDGE_FILE} primera-fila -- ./bot

Tu programa escribe una orden por línea en su salida estándar («move east», «harvest», «look»…) y lee la respuesta
en su entrada estándar. Lo que escriba en su salida de errores aparece aquí, para depurar.`;

const out = (text: string) => process.stdout.write(`${text}\n`);
const err = (text: string) => process.stderr.write(`${text}\n`);

async function main(argv: string[]): Promise<number> {
  if (argv[0] === '--list' || argv[0] === '-l') {
    for (const p of INVERNADERO) out(`${p.id.padEnd(22)} ${p.title}`);
    return 0;
  }
  const dash = argv.indexOf('--');
  const puzzleId = argv[0];
  const command = dash >= 0 ? argv.slice(dash + 1) : [];
  if (!puzzleId || puzzleId.startsWith('-') || command.length === 0) {
    err(USAGE);
    return 2;
  }
  const puzzle = INVERNADERO.find((p) => p.id === puzzleId);
  if (!puzzle) {
    err(`No hay un puzzle «${puzzleId}». Los que hay:`);
    for (const p of INVERNADERO) err(`  ${p.id}`);
    return 2;
  }

  const goal = CROPS.filter((c) => puzzle.goal[c]).map((c) => `${puzzle.goal[c]} ${CROP_NAMES[c].many}`).join(' y ');
  err(`Invernadero · ${puzzle.title}`);
  err(`Meta: ${goal}. Batería: ${puzzle.battery}. Par: ${puzzle.par}.`);
  err(`Corriendo: ${command.join(' ')}\n`);

  let result;
  try {
    result = await runBridge(puzzle.id, puzzle, command);
  } catch (e) {
    err(`No pude correr tu programa: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
  const { bay, code, problem } = result;
  err(`\n${drawBay(bay)}\n`);
  const got = CROPS.filter((c) => puzzle.goal[c]).map((c) => `${bay.inventory[c]} de ${puzzle.goal[c]} ${CROP_NAMES[c].many}`).join(', ');
  if (bay.status === 'won') {
    const stars = starsFor(bay.used, puzzle.par);
    err(`¡Meta cumplida! ${got}. Batería usada: ${bay.used} (par ${puzzle.par}) ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
  } else if (bay.status === 'out') {
    err(`Se acabó la batería: ${got}.`);
  } else {
    err(`Tu programa terminó sin cumplir la meta: ${got}. Batería usada: ${bay.used} de ${puzzle.battery}.`);
  }
  if (bay.lost) err(`Arrancaste ${bay.lost} ${bay.lost === 1 ? 'planta verde' : 'plantas verdes'}.`);
  if (problem) err(`Ojo: ${problem}`);

  const file = `invernadero-${puzzle.id}.txt`;
  try {
    writeFileSync(file, `${code}\n`);
  } catch {
    // Sin permiso para escribir aquí: el código igual sale en la pantalla.
  }
  err(`\nCódigo para el puzzle (pégalo en «Otro lenguaje», o sube ${file}):`);
  out(code);
  return bay.status === 'won' ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    err(String(e));
    process.exit(1);
  },
);
