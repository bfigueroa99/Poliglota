import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { toSummary } from './src/content/summary';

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

// `base: './'` deja que el build funcione abierto desde cualquier carpeta (o desde un hosting estático).
// En desarrollo, /api, /admin y /static van al backend de Django (python manage.py runserver, puerto 8000).
const BACKEND = process.env.POLIGLOTA_BACKEND ?? 'http://127.0.0.1:8000';

export default defineConfig({
  base: './',
  plugins: [react(), contentManifest()],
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
