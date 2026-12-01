import { createReadStream, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { toSummary } from './src/content/summary';
import { buildBridge } from './src/puzzles/invernadero/build-bridge';
import { PYODIDE_FILES, PYODIDE_VERSION, pyodideDir } from './src/puzzles/invernadero/pyodide-files';

// Las semillas del contenido viven en el backend: es la fuente que carga Django y la que empaqueta la app.
const SEEDS = resolve(fileURLToPath(new URL('.', import.meta.url)), '../backend/content/seeds');

/**
 * `virtual:poliglota-manifest`: el índice de las pistas (sin lecciones ni ejercicios), armado al compilar
 * desde las semillas. Si una semilla cambia, el módulo se rearma.
 */
function contentManifest(): Plugin {
  const id = 'virtual:poliglota-manifest';
  const resolved = `\0${id}`;
  return {
    name: 'poliglota-manifest',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(source) {
      if (source !== resolved) return;
      const orderFile = join(SEEDS, 'order.json');
      this.addWatchFile(orderFile);
      const order: string[] = JSON.parse(readFileSync(orderFile, 'utf8'));
      const tracks = order.map((trackId) => {
        const file = join(SEEDS, `${trackId}.json`);
        this.addWatchFile(file);
        return toSummary(JSON.parse(readFileSync(file, 'utf8')));
      });
      return `export default ${JSON.stringify(tracks)};`;
    },
  };
}

/**
 * Lo que el Invernadero sirve aparte del paquete de la app:
 *
 * - Pyodide (Python en WebAssembly), en `assets/pyodide-<versión>/`. Se baja solo si alguien elige Python. Los dos
 *   módulos van con extensión `.js` y no `.mjs`: nginx sirve `/assets/` con `nosniff`, y un `.mjs` podría llegar con un
 *   tipo que el navegador no acepta como JavaScript.
 * - El puente (`invernadero.mjs`), que corre en Node un programa en cualquier lenguaje. Se arma con el mismo simulador
 *   y los mismos puzzles que la app, así que nunca se separan.
 *
 * En desarrollo, los dos se sirven desde la memoria y node_modules.
 */
function invernaderoFiles(): Plugin {
  const pyodideRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), 'node_modules/pyodide');
  const installed = JSON.parse(readFileSync(join(pyodideRoot, 'package.json'), 'utf8')).version;
  if (installed !== PYODIDE_VERSION) {
    throw new Error(`Pyodide instalado es ${installed} y pyodide-files.ts dice ${PYODIDE_VERSION}: deja los dos iguales.`);
  }
  const dir = pyodideDir();
  return {
    name: 'invernadero-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (path === '/invernadero.mjs') {
          buildBridge().then(
            (code) => {
              res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
              res.end(code);
            },
            (e) => next(e),
          );
          return;
        }
        const file = path.startsWith(`/${dir}`) ? PYODIDE_FILES[path.slice(dir.length + 1)] : undefined;
        if (!file) return next();
        res.setHeader('Content-Type', file.type);
        createReadStream(join(pyodideRoot, file.from)).pipe(res);
      });
    },
    async generateBundle() {
      for (const [name, file] of Object.entries(PYODIDE_FILES)) {
        this.emitFile({ type: 'asset', fileName: `${dir}${name}`, source: readFileSync(join(pyodideRoot, file.from)) });
      }
      this.emitFile({ type: 'asset', fileName: 'invernadero.mjs', source: await buildBridge() });
    },
  };
}

// `base: './'` deja que el build funcione abierto desde cualquier carpeta (o desde un hosting estático).
// En desarrollo, /api, /admin y /static van al backend de Django (python manage.py runserver, puerto 8000).
const BACKEND = process.env.POLIGLOTA_BACKEND ?? 'http://127.0.0.1:8000';

export default defineConfig({
  base: './',
  plugins: [react(), contentManifest(), invernaderoFiles()],
  // Los workers como módulos: el del Invernadero carga Sucrase y Pyodide solo cuando hacen falta (import dinámico).
  worker: { format: 'es' },
  server: {
    fs: { allow: ['..'] },
    // Sin `changeOrigin` (el atajo `'/api': BACKEND` lo enciende): Django tiene que ver el mismo Host que el navegador,
    // o rechaza por CSRF todo POST (registro, login, guardar el progreso). nginx hace lo mismo con `Host $http_host`.
    proxy: {
      '/api': { target: BACKEND, changeOrigin: false },
      '/admin': { target: BACKEND, changeOrigin: false },
      '/static': { target: BACKEND, changeOrigin: false },
    },
  },
  test: {
    globals: true,
    environment: 'node',
  },
});
