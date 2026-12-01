// El puente de la Fábrica con programas de verdad: arma `fabrica.mjs` como lo publica el build, escribe cada
// iniciador en una carpeta temporal, lo compila si hace falta y lo corre con `node fabrica.mjs <puzzle> -- <programa>`.
// Python, JavaScript, TypeScript y Bash se prueban siempre; Rust, Go, C y Ruby, si su compilador está instalado (la
// puerta no exige tenerlos). Nada de esto toca la red.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBridge } from '../codigo/build-bridge';
import type { StarterId } from '../invernadero/starters';
import { runBridge } from './bridge';
import { buildFactory, decodeLayout } from './layout';
import { FABRICA } from './puzzles';
import { STARTERS } from './starters';

const first = FABRICA[0];
const has = (tool: string) => spawnSync(tool, ['--version'], { stdio: 'ignore' }).status === 0;
const OPTIONAL: Partial<Record<StarterId, string>> = { rust: 'rustc', go: 'go', c: 'cc', ruby: 'ruby' };

let dir = '';
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'fabrica-'));
  writeFileSync(join(dir, 'fabrica.mjs'), await buildBridge('fabrica.mjs'));
  for (const s of STARTERS) writeFileSync(join(dir, s.file), s.code);
}, 60_000);
afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const sh = (line: string) => spawnSync('sh', ['-c', line], { cwd: dir, encoding: 'utf8' });

describe('cada iniciador, con el puente armado', { timeout: 120_000 }, () => {
  it.each(STARTERS.map((s) => [s.name, s] as const))('%s arma la primera cinta', (_name, s) => {
    const tool = OPTIONAL[s.id];
    if (tool && !has(tool)) return; // sin ese compilador aquí: el resto de los lenguajes sí se prueba
    if (s.build) {
      const built = sh(s.build);
      expect(built.status, built.stderr).toBe(0);
    }
    const run = sh(`node fabrica.mjs primera-cinta -- ${s.run}`);
    expect(run.stderr).toContain('¡Pedido cumplido');
    expect(run.status).toBe(0);
    const { layout } = decodeLayout(run.stdout.trim());
    const factory = buildFactory(first, layout);
    expect(factory.cost).toBe(first.par);
    expect(factory.run()).toBe('won');
  });

  it('lista los puzzles y explica el uso', () => {
    expect(sh('node fabrica.mjs --list').stdout).toContain('linea-de-montaje');
    const usage = sh('node fabrica.mjs primera-cinta');
    expect(usage.status).toBe(2);
    expect(usage.stderr).toContain('Uso:');
  });
});

describe('runBridge', { timeout: 30_000 }, () => {
  it('arma la fábrica y deja pasar la salida de errores', async () => {
    let seen = '';
    const code = 'import sys\nfor x in range(1, 8):\n    print(f"place belt {x} 0 east", flush=True); input()\nprint("listo", file=sys.stderr)';
    const r = await runBridge('primera-cinta', first, ['python3', '-c', code], { stderr: (t) => (seen += t) });
    expect(seen).toBe('listo\n');
    expect(r.problem).toBeNull();
    expect(r.factory.cost).toBe(7);
    expect(r.code).toBe('fab1.primera-cinta.7.b1,0e;b2,0e;b3,0e;b4,0e;b5,0e;b6,0e;b7,0e');
  });

  it('corta a un programa que no manda nada', async () => {
    const r = await runBridge('primera-cinta', first, ['python3', '-c', 'import time\ntime.sleep(30)'], { idleMs: 300, stderr: () => {} });
    expect(r.problem).toMatch(/no mandó ninguna orden/);
  });
});
