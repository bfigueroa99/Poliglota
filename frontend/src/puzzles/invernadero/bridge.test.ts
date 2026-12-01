// El puente con programas de verdad: arma `invernadero.mjs` como lo publica el build, escribe cada iniciador en una
// carpeta temporal, lo compila si hace falta y lo corre con `node invernadero.mjs <puzzle> -- <programa>`. Python,
// JavaScript, TypeScript y Bash se prueban siempre; Rust, Go, C y Ruby, si su compilador está instalado (la puerta
// no exige tenerlos). Nada de esto toca la red.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runBridge } from './bridge';
import { buildBridge } from '../codigo/build-bridge';
import { INVERNADERO } from './puzzles';
import { decodeReplay, replay } from './replay';
import { STARTERS, type StarterId } from './starters';

const row = INVERNADERO.find((p) => p.id === 'primera-fila')!;
const has = (tool: string) => spawnSync(tool, ['--version'], { stdio: 'ignore' }).status === 0;
const OPTIONAL: Partial<Record<StarterId, string>> = { rust: 'rustc', go: 'go', c: 'cc', ruby: 'ruby' };

let dir = '';
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'invernadero-'));
  writeFileSync(join(dir, 'invernadero.mjs'), await buildBridge('invernadero.mjs'));
  for (const s of STARTERS) writeFileSync(join(dir, s.file), s.code);
}, 60_000);
afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const sh = (line: string) => spawnSync('sh', ['-c', line], { cwd: dir, encoding: 'utf8' });

describe('cada iniciador, con el puente armado', { timeout: 120_000 }, () => {
  it.each(STARTERS.map((s) => [s.name, s] as const))('%s resuelve la primera fila', (_name, s) => {
    const tool = OPTIONAL[s.id];
    if (tool && !has(tool)) return; // sin ese compilador aquí: el resto de los lenguajes sí se prueba
    if (s.build) {
      const built = sh(s.build);
      expect(built.status, built.stderr).toBe(0);
    }
    const run = sh(`node invernadero.mjs primera-fila -- ${s.run}`);
    expect(run.stderr).toContain('¡Meta cumplida!');
    expect(run.status).toBe(0);
    // La salida estándar del puente es solo el código: se puede guardar con `>`.
    const code = run.stdout.trim();
    const bay = replay(row, decodeReplay(code).actions);
    expect(bay.status).toBe('won');
    expect(bay.used).toBe(row.par);
  });

  it('lista los puzzles y explica el uso', () => {
    expect(sh('node invernadero.mjs --list').stdout).toContain('ruta-entre-pilares');
    const usage = sh('node invernadero.mjs primera-fila');
    expect(usage.status).toBe(2);
    expect(usage.stderr).toContain('Uso:');
    expect(sh('node invernadero.mjs no-existe -- python3 bot.py').stderr).toContain('No hay un puzzle «no-existe»');
  });
});

describe('runBridge', { timeout: 30_000 }, () => {
  const python = (code: string) => ['python3', '-c', code];

  it('deja pasar lo que el programa escribe en su salida de errores', async () => {
    let seen = '';
    const r = await runBridge('primera-fila', row, python('import sys\nprint("hola", file=sys.stderr)\nprint("move east", flush=True)\nprint(input(), file=sys.stderr)'), {
      stderr: (t) => (seen += t),
    });
    expect(seen).toBe('hola\nok\n');
    expect(r.bay.used).toBe(1);
    expect(r.problem).toBeNull();
  });

  it('corta a un programa que no manda nada', async () => {
    const r = await runBridge('primera-fila', row, python('import time\ntime.sleep(30)'), { idleMs: 300, stderr: () => {} });
    expect(r.problem).toMatch(/no mandó ninguna orden/);
  });

  it('corta a un programa que sigue abierto después de terminar la corrida', async () => {
    const code = 'for _ in range(5):\n    print("move east", flush=True); input()\n    print("harvest", flush=True); input()\nimport time\ntime.sleep(30)';
    const r = await runBridge('primera-fila', row, python(code), { graceMs: 300, stderr: () => {} });
    expect(r.bay.status).toBe('won');
    expect(r.problem).toMatch(/siguió abierto/);
  });

  it('cuenta que el programa terminó con error', async () => {
    const r = await runBridge('primera-fila', row, python('raise ValueError("ups")'), { stderr: () => {} });
    expect(r.problem).toMatch(/terminó con el código 1/);
  });

  it('explica que no encontró el programa', async () => {
    await expect(runBridge('primera-fila', row, ['no-existe-este-programa'], { stderr: () => {} })).rejects.toThrow(/no encontré «no-existe-este-programa»/);
  });
});
