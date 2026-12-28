// La puerta del repo: la herramienta del loop (su validador y sus pruebas), frontend (tipos, tests con todo el
// contenido y build) y backend (tests, migraciones al día y chequeo de Django). Termina con una línea
// `verificar: VERDE` o `verificar: ROJO (…)`.
//
// VERIFICAR_HILOS=<n> limita los workers de Vitest: en un contenedor compartido con otras corridas, todos los
// núcleos para una sola suite la hacen más lenta para todos (y a veces la hace caer por tiempo).
//
// Los pasos no dependen entre sí: los tests del frontend, que son más de la mitad del tiempo, corren a la vez que los
// demás, que siguen de a uno. Cada paso se imprime entero al terminar, así las salidas no se mezclan.
// VERIFICAR_CARRILES=1 los corre todos de a uno (`loop.py puerta` lo pone si la máquina ya viene cargada).
import { spawn } from 'node:child_process';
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

const correr = ([nombre, cwd, cmd, args]) =>
  new Promise((listo) => {
    const env = { ...process.env, DJANGO_DEBUG: process.env.DJANGO_DEBUG ?? '1' };
    const p = spawn(cmd, args, { cwd, stdio: ['inherit', 'pipe', 'pipe'], env });
    const trozos = [];
    let cerrado = false;
    const cerrar = (ok) => {
      if (cerrado) return;
      cerrado = true;
      process.stdout.write(`\n── ${nombre} ──\n${Buffer.concat(trozos).toString('utf8')}\n`);
      listo(ok ? [] : [nombre]);
    };
    p.stdout.on('data', (d) => trozos.push(d));
    p.stderr.on('data', (d) => trozos.push(d));
    // Una orden que ni siquiera arranca (falta el programa) es un paso rojo, no uno que se salta.
    p.on('error', (e) => {
      trozos.push(Buffer.from(`${e}\n`));
      cerrar(false);
    });
    p.on('close', (codigo) => cerrar(codigo === 0));
  });

const deAUno = async (lista) => {
  const rojos = [];
  for (const paso of lista) rojos.push(...(await correr(paso)));
  return rojos;
};

const LARGO = 'frontend: tests';
const carriles =
  process.env.VERIFICAR_CARRILES === '1'
    ? [pasos]
    : [pasos.filter(([nombre]) => nombre === LARGO), pasos.filter(([nombre]) => nombre !== LARGO)];
const rojos = (await Promise.all(carriles.map(deAUno))).flat();
const fallidos = pasos.map(([nombre]) => nombre).filter((nombre) => rojos.includes(nombre));

console.log(fallidos.length === 0 ? 'verificar: VERDE' : `verificar: ROJO (${fallidos.join(', ')})`);
process.exitCode = fallidos.length === 0 ? 0 : 1;
