// La entrada de sw.js: el worker de worker.ts con lo de verdad. `OFFLINE_CONFIG` lo escribe el build delante de este
// código (build-worker.ts).

import { serveOffline, type OfflineConfig, type WorkerScope } from './worker';

declare const OFFLINE_CONFIG: OfflineConfig;

serveOffline(self as unknown as WorkerScope, { caches, fetch: (input, init) => fetch(input, init) }, OFFLINE_CONFIG);
