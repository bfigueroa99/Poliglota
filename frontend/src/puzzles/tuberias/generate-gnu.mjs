// Genera gnu.json: lo que escriben bash y GNU coreutils de verdad (LC_ALL=C) con cada caso de cases.ts y con la
// solución de cada puzzle. Vitest no ejecuta shell: las pruebas comparan el simulador con lo que este script guardó.
// Se corre a mano cuando cambian los casos, los puzzles o la forma de escribir un comando como línea de shell:
//
//   cd frontend && node src/puzzles/tuberias/generate-gnu.mjs
//
// La línea de shell sale de `pipelineShell`, la misma que ve el jugador al resolver: si se escribe mal, GNU da otra
// cosa y la prueba lo nota.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));
const load = async (file) => (await runnerImport(join(here, file), { configFile: false })).module;

const { pipelineShell } = await load('sim.ts');
const { SIM_CASES, CASE_FILE } = await load('cases.ts');
const { PUZZLES } = await load('puzzles.ts');

const env = { PATH: process.env.PATH, LC_ALL: 'C' };

/** Corre la línea en bash, en una carpeta con el archivo de entrada. Un mensaje en stderr es un error del caso. */
function gnu(fileName, content, shell) {
  const dir = mkdtempSync(join(tmpdir(), 'tuberias-'));
  try {
    writeFileSync(join(dir, fileName), content);
    const run = spawnSync('bash', ['-c', shell], { cwd: dir, env, encoding: 'utf8' });
    if (run.error) throw run.error;
    if (run.stderr) throw new Error(`«${shell}» escribió en stderr: ${run.stderr}`);
    return run.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const version = (cmd) => spawnSync(cmd, ['--version'], { env, encoding: 'utf8' }).stdout.split('\n')[0];
const awkVersion = spawnSync('awk', ['-W', 'version'], { env, encoding: 'utf8' }).stdout.split('\n')[0];

const names = new Set();
const cases = SIM_CASES.map(({ name, input, pipeline }) => {
  if (names.has(name)) throw new Error(`Caso repetido: ${name}`);
  names.add(name);
  const shell = pipelineShell(CASE_FILE, pipeline);
  return { name, shell, output: gnu(CASE_FILE, input, shell) };
});

const puzzles = PUZZLES.map(({ id, file, solution, target }) => {
  const shell = pipelineShell(file.name, solution);
  const output = gnu(file.name, file.content, shell);
  if (output !== target) console.warn(`El objetivo de ${id} no es lo que da GNU:\n${JSON.stringify(output)}`);
  return { id, shell, output };
});

const data = {
  generatedWith: {
    LC_ALL: 'C',
    bash: version('bash'),
    coreutils: version('sort'),
    grep: version('grep'),
    awk: awkVersion,
    rev: version('rev'),
  },
  cases,
  puzzles,
};

writeFileSync(join(here, 'gnu.json'), `${JSON.stringify(data, null, 2)}\n`);
console.log(`gnu.json: ${cases.length} casos y ${puzzles.length} puzzles.`);
