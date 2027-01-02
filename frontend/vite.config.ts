import { createReadStream, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { buildSearchIndex } from './src/content/search';
import { fsAllow } from './src/fsAllow';
import { toSummary } from './src/content/summary';
import { trackPages } from './src/prerender/plugin';
import { publicOrigin } from './src/publicOrigin';
import { offlineApp } from './src/pwa/build';
import { initialBudget } from './src/pwa/initial';
import { BRIDGES, buildBridge, type BridgeFile } from './src/puzzles/codigo/build-bridge';
import { PYODIDE_FILES, PYODIDE_VERSION, pyodideDir } from './src/puzzles/codigo/pyodide-files';

// Las semillas del contenido viven en el backend: es la fuente que carga Django y la que empaqueta la app.
const SEEDS = resolve(fileURLToPath(new URL('.', import.meta.url)), '../backend/content/seeds');

const readTrack = (id: string) => toSummary(JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8')));
const readTracks = () => (JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8')) as string[]).map(readTrack);

// El dominio público, si está definido. Uno mal escrito corta el build.
const ORIGIN = publicOrigin(process.env.POLIGLOTA_PUBLIC_ORIGIN);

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
        this.addWatchFile(join(SEEDS, `${trackId}.json`));
        return readTrack(trackId);
      });
      return `export default ${JSON.stringify(tracks)};`;
    },
  };
}

/**
 * `virtual:poliglota-search`: el índice del buscador de lecciones (src/content/search.ts), armado al compilar desde las
 * semillas completas. La app lo importa recién al abrir el buscador, así que queda en un archivo aparte.
 */
function searchIndex(): Plugin {
  const id = 'virtual:poliglota-search';
  const resolved = `\0${id}`;
  return {
    name: 'poliglota-search',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(source) {
      if (source !== resolved) return;
      const orderFile = join(SEEDS, 'order.json');
      this.addWatchFile(orderFile);
      const order: string[] = JSON.parse(readFileSync(orderFile, 'utf8'));
      const tracks = order.map((trackId) => {
        const file = join(SEEDS, `${trackId}.json`);
        this.addWatchFile(file);
        return JSON.parse(readFileSync(file, 'utf8'));
      });
      return `export default ${JSON.stringify(buildSearchIndex(tracks))};`;
    },
  };
}

/**
 * En desarrollo (`vite`), un cambio en una semilla rearma el índice de las pistas y el del buscador: los dos módulos
 * virtuales se leen una vez y quedan en memoria, y `addWatchFile` solo sirve al compilar con `--watch`. Se invalidan y
 * la página se recarga entera (los dos se leen al arrancar la app o al abrir el buscador).
 */
function seedsReload(): Plugin {
  const virtual = ['\0virtual:poliglota-manifest', '\0virtual:poliglota-search'];
  return {
    name: 'poliglota-seeds-reload',
    apply: 'serve',
    configureServer(server) {
      server.watcher.add(SEEDS);
      const onSeed = (file: string) => {
        if (!resolve(file).startsWith(SEEDS)) return;
        for (const environment of Object.values(server.environments)) {
          for (const id of virtual) {
            const mod = environment.moduleGraph.getModuleById(id);
            if (mod) environment.moduleGraph.invalidateModule(mod);
          }
        }
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', onSeed);
      server.watcher.on('add', onSeed);
      server.watcher.on('unlink', onSeed);
    },
  };
}

/**
 * Lo que los juegos de programar (el Invernadero y la Fábrica) sirven aparte del paquete de la app:
 *
 * - Pyodide (Python en WebAssembly), en `assets/pyodide-<versión>/`. Se baja solo si alguien elige Python. Los dos
 *   módulos van con extensión `.js` y no `.mjs`: nginx sirve `/assets/` con `nosniff`, y un `.mjs` podría llegar con un
 *   tipo que el navegador no acepta como JavaScript.
 * - Los puentes (`invernadero.mjs`, `fabrica.mjs`), que corren en Node un programa en cualquier lenguaje. Se arman con
 *   el mismo simulador y los mismos puzzles que la app, así que nunca se separan.
 *
 * En desarrollo, los dos se sirven desde la memoria y node_modules.
 */
function programFiles(): Plugin {
  const pyodideRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), 'node_modules/pyodide');
  const installed = JSON.parse(readFileSync(join(pyodideRoot, 'package.json'), 'utf8')).version;
  if (installed !== PYODIDE_VERSION) {
    throw new Error(`Pyodide instalado es ${installed} y pyodide-files.ts dice ${PYODIDE_VERSION}: deja los dos iguales.`);
  }
  const dir = pyodideDir();
  return {
    name: 'poliglota-program-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        const bridge = path.slice(1);
        if (Object.hasOwn(BRIDGES, bridge)) {
          buildBridge(bridge as BridgeFile).then(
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
      for (const file of Object.keys(BRIDGES) as BridgeFile[]) {
        this.emitFile({ type: 'asset', fileName: file, source: await buildBridge(file) });
      }
    },
  };
}

// `base: './'` deja que el build funcione abierto desde cualquier carpeta (o desde un hosting estático).
// En desarrollo, /api, /admin y /static van al backend de Django (python manage.py runserver, puerto 8000).
const BACKEND = process.env.POLIGLOTA_BACKEND ?? 'http://127.0.0.1:8000';

export default defineConfig({
  base: './',
  plugins: [react(), contentManifest(), searchIndex(), seedsReload(), programFiles(), trackPages(readTracks, ORIGIN), offlineApp(join(SEEDS, 'order.json')), initialBudget()],
  // `%POLIGLOTA_PUBLIC_ORIGIN%` en index.html: el dominio público, para las direcciones completas de og:image y
  // twitter:image (src/publicOrigin.ts). Vite reemplaza en el HTML las claves `import.meta.env.*` de `define`.
  define: { 'import.meta.env.POLIGLOTA_PUBLIC_ORIGIN': JSON.stringify(ORIGIN) },
  // Los workers como módulos: el de los programas carga Sucrase y Pyodide solo cuando hacen falta (import dinámico).
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      output: {
        // React (react, react-dom y su planificador, unos 210 kB) va en un archivo propio, aparte del paquete
        // principal: son la mitad de lo que se baja al abrir la app y cambian solo cuando se sube su versión, así el
        // navegador los conserva entre un despliegue y otro. Se bajan igual al abrir (Vite los anuncia con un
        // modulepreload), en paralelo con el resto. Sin esto el paquete principal pasaba de los 500 kB que vigila Vite.
        codeSplitting: {
          groups: [{ name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
  server: {
    // La raíz del repo y, si node_modules es un enlace (el modo paralelo del loop), su destino real: src/fsAllow.ts.
    fs: { allow: fsAllow(fileURLToPath(new URL('.', import.meta.url))) },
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
