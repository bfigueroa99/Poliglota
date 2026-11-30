// El backend para las pruebas e2e: Django con `runserver` y SQLite en una carpeta temporal nueva en cada corrida.
// Crea la base (`migrate`), carga el contenido de las semillas (`import_content`), levanta el servidor y, cuando
// Playwright lo detiene (SIGTERM), lo apaga y borra la carpeta. Nunca toca `backend/db.sqlite3`.
//
//   node e2e/servidores/django.mjs [puerto]      (por omisión, el 8005)

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const backend = join(aqui, '..', '..', '..', 'backend');
const puerto = process.argv[2] ?? '8005';

const python = join(backend, '.venv', 'bin', 'python');
if (!existsSync(python)) {
  console.error(
    'Las e2e con Django necesitan backend/.venv. Para crearlo:\n' +
      '  python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt',
  );
  process.exit(1);
}

const carpeta = mkdtempSync(join(tmpdir(), 'poliglota-e2e-'));
const env = {
  ...process.env,
  DJANGO_DEBUG: '1',
  DJANGO_SETTINGS_MODULE: 'ajustes_e2e',
  POLIGLOTA_E2E_DB: join(carpeta, 'e2e.sqlite3'),
  PYTHONPATH: [aqui, process.env.PYTHONPATH].filter(Boolean).join(delimiter),
  PYTHONUNBUFFERED: '1',
  // Sin __pycache__ junto a ajustes_e2e.py.
  PYTHONDONTWRITEBYTECODE: '1',
};
// Si quedó una conexión a PostgreSQL en el entorno, los ajustes del backend la preferirían: aquí no se usa.
delete env.POSTGRES_HOST;

let servidor = null;
let saliendo = false;
const limpiar = () => rmSync(carpeta, { recursive: true, force: true });

function salir(codigo) {
  if (saliendo) return;
  saliendo = true;
  if (servidor && servidor.exitCode === null && servidor.signalCode === null) {
    servidor.once('exit', () => {
      limpiar();
      process.exit(codigo);
    });
    servidor.kill('SIGTERM');
  } else {
    limpiar();
    process.exit(codigo);
  }
}
process.on('SIGTERM', () => salir(0));
process.on('SIGINT', () => salir(0));

for (const args of [['migrate', '--noinput', '-v', '0'], ['import_content']]) {
  const r = spawnSync(python, ['manage.py', ...args], { cwd: backend, env, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`django.mjs: falló manage.py ${args[0]}`);
    salir(1);
  }
}

// --noreload: los cambios en backend/ durante una corrida no reinician el servidor a mitad de una prueba.
servidor = spawn(python, ['manage.py', 'runserver', `127.0.0.1:${puerto}`, '--noreload'], { cwd: backend, env, stdio: 'inherit' });
servidor.on('exit', (codigo, senal) => {
  if (saliendo) return;
  // Playwright manda la señal a todo el grupo: runserver puede enterarse antes que este proceso.
  if (senal === 'SIGTERM' || senal === 'SIGINT') return salir(0);
  console.error(`django.mjs: runserver terminó solo (código ${codigo})`);
  salir(1);
});
