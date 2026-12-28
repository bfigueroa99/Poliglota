// El service worker: con él, la app instalada (o abierta en una pestaña) funciona sin red. Lo arma el build
// (build-worker.ts) con la lista de archivos de esa versión y queda en `sw.js`, junto a index.html.
//
// Qué hace con cada pedido, y nada más que con estos:
//
// - La página: primero la red. Quien tiene conexión ve siempre la última versión publicada, aunque este worker sea de
//   una anterior; si la red falla o no contesta a tiempo, la página guardada.
// - Lo de `assets/` (con un hash en el nombre, no cambia nunca): lo guardado, y si no está, la red.
// - Los demás archivos de la app (el manifest, los íconos, los puentes): la red, y sin ella lo guardado.
// - Python (Pyodide, 13,5 MB) y lo demás que pesa y pocos usan (`onDemand`): no se guarda al instalar, sino la primera
//   vez que alguien lo usa. Python, además, se guarda entero cuando el jugador lo pide desde su perfil (issue #412): la
//   página le manda un `PythonRequest` y el worker contesta por el puerto que viene con él.
//
// Todo lo demás sigue de largo, como si no hubiera worker: la API (cuentas, progreso, ranking), el admin, lo que no es
// GET. Por eso nada de una cuenta queda en el caché.
//
// Una versión nueva se instala entera o no se instala, y toma el control al tiro. Las pestañas que siguen abiertas con
// la anterior encuentran sus archivos, porque su caché se borra recién con la versión siguiente.

export interface OfflineConfig {
  /** Cambia con cualquier archivo de la app y con el código del worker: es el nombre del caché. */
  version: string;
  /** Lo que se guarda al instalar, relativo a la carpeta de la app (`./` es la página). */
  files: readonly string[];
  /** La carpeta de Pyodide, con su versión en el nombre. */
  python: string;
  /** Los archivos de esa carpeta, relativos a la de la app, con lo que pesa cada uno en bytes. */
  pythonFiles: Readonly<Record<string, number>>;
  /** Archivos de `assets/` que no están en `files` y se guardan al usarlos: el revisor de tipos de los talleres. */
  onDemand: readonly string[];
}

/** Lo que el worker les dice a las páginas abiertas al tomar el control: los archivos de su versión. */
export interface VersionMessage {
  type: 'poliglota:version';
  files: readonly string[];
}

/** Lo que una página le pide al worker sobre Python: si está guardado entero, guardarlo o quitarlo. */
export interface PythonRequest {
  type: 'poliglota:python';
  action: 'status' | 'save' | 'remove';
}

/**
 * Lo que el worker contesta por el puerto: el avance mientras guarda (en bytes de los archivos ya guardados) y, al
 * final, cómo quedó. `failed` es que no se pudo guardar entero: sin red, o sin espacio en el dispositivo.
 */
export type PythonReply =
  | { type: 'progress'; done: number; total: number }
  | { type: 'state'; state: 'saved' | 'missing'; total: number }
  | { type: 'failed'; total: number };

interface LifeEvent {
  waitUntil(work: Promise<unknown>): void;
}

interface MessageLike extends LifeEvent {
  data: unknown;
  ports: readonly { postMessage(reply: PythonReply): void }[];
}

interface RequestEvent extends LifeEvent {
  request: Request;
  respondWith(answer: Promise<Response>): void;
}

/** Lo que se usa de `ServiceWorkerGlobalScope`: sus tipos chocan con los del DOM, que usa el resto de la app. */
export interface WorkerScope {
  registration: { scope: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void>; matchAll(options: { type: 'window' }): Promise<readonly { postMessage(message: VersionMessage): void }[]> };
  addEventListener(type: 'install' | 'activate', listener: (e: LifeEvent) => void): void;
  addEventListener(type: 'fetch', listener: (e: RequestEvent) => void): void;
  addEventListener(type: 'message', listener: (e: MessageLike) => void): void;
}

/** Cada cuánto, a lo más, se avisa el avance mientras baja un archivo de Python. */
export const PROGRESS_EVERY_MS = 250;

/** Cuánto se espera a la red para abrir la app antes de usar lo guardado. */
export const NETWORK_WAIT_MS = 4000;

const PAGE = './';
/** Los archivos con hash: los mismos que nginx manda guardar para siempre (nginx.conf). */
const HASHED = 'assets/';
// Un `Vary` del servidor no cambia lo que hay en estos archivos.
const ANY = { ignoreVary: true };

export function serveOffline(sw: WorkerScope, { caches, fetch }: { caches: CacheStorage; fetch: typeof globalThis.fetch }, config: OfflineConfig): void {
  const root = sw.registration.scope;
  const href = (file: string) => new URL(file, root).href;
  // Con la carpeta en el nombre: otra copia de la app en el mismo dominio tiene los suyos.
  const prefix = `poliglota ${new URL(root).pathname} `;
  const own = `${prefix}app ${config.version}`;
  const pythonCache = `${prefix}${config.python}`;
  const files = new Set(config.files);
  const onDemand = new Set(config.onDemand);

  async function save(): Promise<void> {
    const cache = await caches.open(own);
    await Promise.all(
      config.files.map(async (file) => {
        const url = href(file);
        const hashed = file.startsWith(HASHED);
        // Lo que ya bajó otra versión se copia; lo que no lleva hash se pide sin confiar en el caché del navegador.
        const res = (hashed && (await caches.match(url, ANY))) || (await fetch(url, { cache: hashed ? 'default' : 'no-cache' }));
        // Una redirección es otra cosa que la app (la entrada de un proxy, por ejemplo).
        if (!res.ok || res.redirected) throw new Error(`No se pudo guardar ${file} (${res.status})`);
        await cache.put(url, res);
      }),
    );
    // Lo que ya se usó y sigue igual pasa a la versión nueva; si no, se perdería al borrarse la anterior.
    for (const file of config.onDemand) {
      const kept = await caches.match(href(file), ANY);
      if (kept) await cache.put(href(file), kept).catch(() => {});
    }
  }

  sw.addEventListener('install', (e) => {
    e.waitUntil(
      (async () => {
        // Al volver a una versión que ya se publicó, su caché puede existir y ser el que está en uso: ese no se borra.
        const inUse = await caches.has(own);
        try {
          await save();
        } catch (why) {
          if (!inUse) await caches.delete(own);
          throw why;
        }
        await sw.skipWaiting();
      })(),
    );
  });

  sw.addEventListener('activate', (e) => {
    e.waitUntil(
      (async () => {
        const names = (await caches.keys()).filter((name) => name.startsWith(prefix));
        const previous = names.filter((name) => name.startsWith(`${prefix}app `) && name !== own).at(-1);
        await Promise.all(names.filter((name) => ![own, previous, pythonCache].includes(name)).map((name) => caches.delete(name)));
        await sw.clients.claim();
        for (const page of await sw.clients.matchAll({ type: 'window' })) page.postMessage({ type: 'poliglota:version', files: config.files });
      })(),
    );
  });

  const saved = async (file: string) => (await caches.open(own)).match(href(file), ANY);

  /** La red y, si falla, da un error del servidor o no contesta a tiempo, lo guardado de esta versión. */
  async function networkFirst(request: Request, file: string): Promise<Response> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), NETWORK_WAIT_MS);
    });
    const network = fetch(request);
    const first = await Promise.race([network.catch(() => undefined), late]);
    clearTimeout(timer);
    if (first && first.status < 500) return first;
    return (await saved(file)) ?? network;
  }

  async function savedFirst(request: Request): Promise<Response> {
    return (await caches.match(request.url, ANY)) ?? fetch(request);
  }

  /** Lo guardado; si no está, la red, y queda guardado para la próxima. */
  async function keepOnUse(e: RequestEvent, name: string): Promise<Response> {
    const hit = await caches.match(e.request.url, ANY);
    if (hit) return hit;
    const res = await fetch(e.request);
    // Una redirección es otra cosa (la entrada de un proxy, por ejemplo): se entrega, pero no se guarda como si fuera esto.
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      // Sin espacio para guardarlo, funciona igual: la próxima vez se baja de nuevo.
      e.waitUntil(caches.open(name).then((cache) => cache.put(e.request.url, copy)).catch(() => {}));
    }
    return res;
  }

  // Python, cuando el jugador lo pide: siempre los archivos de esta versión y a su caché, el mismo que llena `keepOnUse`.
  // Así no hay una copia aparte que pueda quedar vieja: una versión con otra carpeta de Pyodide trae otro caché, y
  // `activate` borra el anterior.
  const pythonFiles = Object.keys(config.pythonFiles);
  const pythonTotal = Object.values(config.pythonFiles).reduce((a, b) => a + b, 0);

  async function pythonSaved(): Promise<boolean> {
    if (pythonFiles.length === 0 || !(await caches.has(pythonCache))) return false;
    const cache = await caches.open(pythonCache);
    for (const file of pythonFiles) if (!(await cache.match(href(file), ANY))) return false;
    return true;
  }

  async function savePython(tell: (reply: PythonReply) => void): Promise<void> {
    const cache = await caches.open(pythonCache);
    let done = 0;
    tell({ type: 'progress', done, total: pythonTotal });
    // Uno por uno: el avance dice algo, y un dispositivo lento no baja 13,5 MB a la vez.
    for (const file of pythonFiles) {
      const url = href(file);
      const size = config.pythonFiles[file];
      if (!(await cache.match(url, ANY))) {
        const res = await fetch(url);
        if (!res.ok || res.redirected) throw new Error(`No se pudo bajar ${file} (${res.status})`);
        // El avance también dentro de un archivo: pyodide.asm.wasm es casi tres cuartos del total, y con una red lenta
        // pasarían minutos sin un aviso (la página da por perdido el guardado si no oye nada en PYTHON_STALL_MS).
        const reading = res.clone().body?.getReader();
        const count = async () => {
          if (!reading) return;
          let read = 0;
          let last = Date.now();
          for (let chunk = await reading.read(); !chunk.done; chunk = await reading.read()) {
            read += chunk.value.byteLength;
            if (Date.now() - last < PROGRESS_EVERY_MS) continue;
            last = Date.now();
            // Lo que se lee viene sin comprimir, como lo midió el build: el tope es por si el servidor manda otra cosa.
            tell({ type: 'progress', done: done + Math.min(read, size), total: pythonTotal });
          }
        };
        await Promise.all([cache.put(url, res), count()]);
      }
      done += size;
      tell({ type: 'progress', done, total: pythonTotal });
    }
  }

  async function answerPython(action: PythonRequest['action'], tell: (reply: PythonReply) => void): Promise<void> {
    if (action === 'save') {
      try {
        await savePython(tell);
      } catch {
        // Lo que alcanzó a bajar queda: sirve igual, y la próxima vez se baja solo lo que falta.
        tell({ type: 'failed', total: pythonTotal });
        return;
      }
    } else if (action === 'remove') await caches.delete(pythonCache);
    tell({ type: 'state', state: (await pythonSaved()) ? 'saved' : 'missing', total: pythonTotal });
  }

  sw.addEventListener('message', (e) => {
    // Solo lo que se conoce: cualquier otro mensaje no hace nada. El worker baja siempre su propia lista, nunca una
    // dirección que venga en el mensaje.
    const request = e.data as Partial<PythonRequest> | null;
    const port = e.ports[0];
    if (request?.type !== 'poliglota:python' || !port || !['status', 'save', 'remove'].includes(request.action as string)) return;
    e.waitUntil(answerPython(request.action as PythonRequest['action'], (reply) => port.postMessage(reply)));
  });

  sw.addEventListener('fetch', (e) => {
    const { request } = e;
    if (request.method !== 'GET' || !request.url.startsWith(root)) return;
    const file = request.url.slice(root.length).replace(/[?#].*$/, '');
    if (request.mode === 'navigate') {
      if (file === '' || file === 'index.html') e.respondWith(networkFirst(request, PAGE));
    } else if (file.startsWith(config.python)) e.respondWith(keepOnUse(e, pythonCache));
    else if (onDemand.has(file)) e.respondWith(keepOnUse(e, own));
    else if (file.startsWith(HASHED)) e.respondWith(savedFirst(request));
    else if (files.has(file)) e.respondWith(networkFirst(request, file));
  });
}
