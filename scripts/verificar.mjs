// La puerta del repo: tipos, tests y build. Termina con una línea `verificar: VERDE` o `verificar: ROJO (…)`.
import { spawnSync } from 'node:child_process';

const pasos = [
  ['tipos', 'npx', ['tsc', '--noEmit']],
  ['tests', 'npx', ['vitest', 'run']],
  ['build', 'npx', ['vite', 'build']],
];

const fallidos = [];
for (const [nombre, cmd, args] of pasos) {
  console.error(`\n── ${nombre} ──`);
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) fallidos.push(nombre);
}

console.log(fallidos.length === 0 ? 'verificar: VERDE' : `verificar: ROJO (${fallidos.join(', ')})`);
process.exit(fallidos.length === 0 ? 0 : 1);
