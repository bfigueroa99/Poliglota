// Las pruebas end-to-end: la app de verdad en Chromium (ver e2e/ y la sección «Pruebas en el navegador» del
// README). Dos proyectos, cada uno con su servidor:
//
// - `estatico`: el build de producción servido por `vite preview` sin backend, con las cabeceras de nginx (CSP).
// - `django`: el mismo build con `/api` derivado a un Django de prueba (runserver, SQLite temporal).
//
// No entran a `npm run verificar`: necesitan un navegador y el backend. Se corren con `npm run e2e`.

import { defineConfig, devices } from '@playwright/test';
import type { OpcionesE2E } from './e2e/fixtures/prueba';

const APP = 'http://127.0.0.1:5205';
const APP_CON_DJANGO = 'http://127.0.0.1:5206';
const DJANGO = 'http://127.0.0.1:8005';

const PREVIEW = 'npx vite preview --config e2e/servidores/preview.config.ts --host 127.0.0.1 --strictPort';
// La config de las e2e importa vite.config.ts sin extensión; el aviso del cargador nativo de Vite sobra aquí.
const ENV_VITE = { VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' };
// Sin GPU (un contenedor, un CI), Chrome contesta `navigator.gpu.requestAdapter()` con null y lo anota en la consola. Es
// la pregunta con que los puzzles con mundo deciden entre el 3D y el tablero 2D (src/puzzles/mundo3d/soporte.ts), no un
// error: lo que sigue es el 2D de siempre, que es lo que prueban las e2e. Solo vale en las páginas de un puzzle.
const SIN_GPU = /^consola \(warning\): No available adapters\. \[http:\/\/127\.0\.0\.1:520[56]\/#puzzle-[a-z0-9-]+\]$/;
// SIGTERM y no SIGKILL: el servidor de Django borra su base temporal al cerrarse.
const CIERRE = { signal: 'SIGTERM', timeout: 10_000 } as const;

export default defineConfig<OpcionesE2E>({
  testDir: './e2e',
  // `.e2e.ts` y no `.spec.ts`: vitest toma `*.spec.ts` como pruebas suyas y la puerta las correría sin navegador.
  testMatch: '**/*.e2e.ts',
  outputDir: 'test-results',
  fullyParallel: true,
  // No hay CI que ataje un `test.only` olvidado: se rechaza siempre.
  forbidOnly: true,
  // Sin reintentos: una prueba inestable se arregla (ver «Pruebas inestables» en el README), no se repite hasta que pase.
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    // `npm run e2e` pasa `--trace off`; para depurar, `npx playwright test --trace on`.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: 'estatico',
      testDir: './e2e/estatico',
      use: {
        baseURL: APP,
        // Sin backend, la app pregunta una vez por /api/auth/me/ y el hosting estático responde 404: Chrome lo anota
        // en la consola. Es la forma en que la app sabe que está sola (src/api.ts), no un error.
        consolaEsperada: [/^consola \(error\): Failed to load resource: the server responded with a status of 404 \(Not Found\) \[http:\/\/127\.0\.0\.1:5205\/api\/auth\/me\/\]$/, SIN_GPU],
      },
    },
    {
      name: 'django',
      testDir: './e2e/django',
      use: { baseURL: APP_CON_DJANGO, consolaEsperada: [SIN_GPU] },
    },
  ],
  webServer: [
    {
      name: 'app',
      // El build va a e2e/dist (no a dist/): así no choca con el de `npm run verificar` si corren a la vez.
      command: `npx vite build --config e2e/servidores/preview.config.ts --logLevel warn && ${PREVIEW} --port 5205`,
      url: APP,
      env: ENV_VITE,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: CIERRE,
    },
    {
      name: 'app+django',
      command: `${PREVIEW} --port 5206`,
      url: APP_CON_DJANGO,
      env: { ...ENV_VITE, POLIGLOTA_BACKEND: DJANGO },
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: CIERRE,
    },
    {
      name: 'django',
      command: 'node e2e/servidores/django.mjs 8005',
      url: `${DJANGO}/api/auth/me/`,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: CIERRE,
    },
  ],
});
