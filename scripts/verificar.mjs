// La puerta del repo: la herramienta del loop (su validador y sus pruebas), frontend (tipos, tests con todo el
// contenido y build) y backend (tests, migraciones al día y chequeo de Django). Termina con una línea
// `verificar: VERDE` o `verificar: ROJO (…)`.
//
// VERIFICAR_HILOS=<n> limita los workers de Vitest: en un contenedor compartido con otras corridas, todos los
// núcleos para una sola suite la hacen más lenta para todos (y a veces la hace caer por tiempo).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const frontend = join(root, 'frontend');
const backend = join(root, 'backend');
const venvPython = join(backend, '.venv', 'bin', 'python');
const python = existsSync(venvPython) ? venvPython : 'python3';

const hilos = process.env.VERIFICAR_HILOS;
const vitest = ['vitest', 'run', ...(hilos ? [`--maxWorkers=${hilos}`] : [])];

const pasos = [
  // Primero lo barato: el validador del loop y sus pruebas no necesitan el frontend ni el backend.
  ['loop: check', root, 'python3', ['loop/loop.py', 'check']],
  ['loop: pruebas', root, 'python3', ['-m', 'unittest', '-q', 'loop.test_loop']],
  ['frontend: tipos', frontend, 'npx', ['tsc', '--noEmit']],
  ['frontend: tests', frontend, 'npx', vitest],
  ['frontend: build', frontend, 'npx', ['vite', 'build']],
  ['backend: tests', backend, python, ['manage.py', 'test', '--noinput']],
  ['backend: migraciones', backend, python, ['manage.py', 'makemigrations', '--check', '--dry-run']],
  ['backend: chequeo', backend, python, ['manage.py', 'check']],
];

if (!existsSync(join(frontend, 'node_modules'))) {
  console.error('Falta instalar el frontend: npm --prefix frontend install');
}
if (python === 'python3') {
  console.error(
    'No encontré backend/.venv: uso python3 del sistema. Para crear el entorno:\n' +
      '  python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt',
  );
}

const fallidos = [];
for (const [nombre, cwd, cmd, args] of pasos) {
  console.error(`\n── ${nombre} ──`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, DJANGO_DEBUG: process.env.DJANGO_DEBUG ?? '1' } });
  if (r.status !== 0) fallidos.push(nombre);
}

console.log(fallidos.length === 0 ? 'verificar: VERDE' : `verificar: ROJO (${fallidos.join(', ')})`);
process.exit(fallidos.length === 0 ? 0 : 1);
