// El service worker con un `caches` en memoria y una red de mentira: qué guarda al instalarse, qué contesta con red, sin
// red o con una red lenta, y qué pasa cuando llega una versión nueva. La misma función corre en el navegador
// (service-worker.ts); la e2e `estatico/sinconexion.e2e.ts` lo prueba en Chromium con el build de verdad.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { NETWORK_WAIT_MS, PROGRESS_EVERY_MS, serveOffline, type OfflineConfig, type PythonReply, type WorkerScope } from './worker';

const SCOPE = 'https://poliglota.example/';
const PYTHON = 'assets/pyodide-1.0.0/';

/** Lo que contesta el servidor por ruta: un texto, un estado (con redirección o no) o un cuerpo que llega en trozos. */
type Site = Record<string, string | { status: number; body?: string; redirected?: boolean } | { chunks: string[]; gap: number }>;

/** Un `CacheStorage` en memoria, con lo que usa el worker. `keys()` va en orden de creación, como en el navegador. */
class MemoryCaches {
  readonly all = new Map<string, Map<string, Response>>();
  async open(name: string) {
    const entries = this.all.get(name) ?? new Map<string, Response>();
    this.all.set(name, entries);
    return {
      match: async (url: string) => entries.get(url)?.clone(),
      put: async (url: string, res: Response) => void entries.set(url, res),
    };
  }
  async match(url: string) {
    for (const entries of this.all.values()) if (entries.has(url)) return entries.get(url)!.clone();
    return undefined;
  }
  async keys() {
    return [...this.all.keys()];
  }
  async has(name: string) {
    return this.all.has(name);
  }
  async delete(name: string) {
    return this.all.delete(name);
  }
}

class Browser {
  readonly caches = new MemoryCaches();
  readonly pages: { type: string; files: string[] }[] = [];
  /** Lo que el servidor contesta hoy; `null`, sin red. */
  site: Site | null = {};
  /** Lo que tarda la red, en ms. */
  delay = 0;
  requests: string[] = [];
  private listeners: Record<string, (e: never) => void> = {};

  constructor(private readonly scope = SCOPE) {}

  readonly fetch = async (input: string | Request): Promise<Response> => {
    const url = typeof input === 'string' ? input : input.url;
    this.requests.push(url.replace(this.scope, '/'));
    if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
    if (!this.site) throw new TypeError('Failed to fetch');
    const found = this.site[url.replace(this.scope, '/')];
    if (found === undefined) return new Response('no está', { status: 404 });
    if (typeof found === 'string') return new Response(found);
    if ('chunks' in found) {
      // Una red lenta: cada trozo llega `gap` ms después del anterior.
      const { chunks, gap } = found;
      const bytes = new TextEncoder();
      return new Response(
        new ReadableStream({
          async start(controller) {
            for (const chunk of chunks) {
              await new Promise((r) => setTimeout(r, gap));
              controller.enqueue(bytes.encode(chunk));
            }
            controller.close();
          },
        }),
      );
    }
    return Object.defineProperty(new Response(found.body ?? '', { status: found.status }), 'redirected', { value: found.redirected ?? false });
  };

  /** Publica el worker de una versión: se instala y, si pudo guardar todo, queda a cargo. */
  async deploy(config: OfflineConfig): Promise<boolean> {
    const listeners: typeof this.listeners = {};
    const worker: WorkerScope = {
      registration: { scope: this.scope },
      skipWaiting: async () => {},
      clients: { claim: async () => {}, matchAll: async () => [{ postMessage: (m) => void this.pages.push(m as (typeof this.pages)[0]) }] },
      addEventListener: (type: string, fn: (e: never) => void) => void (listeners[type] = fn),
    };
    serveOffline(worker, { caches: this.caches as unknown as CacheStorage, fetch: this.fetch as typeof fetch }, config);
    try {
      await run(listeners.install);
    } catch {
      return false;
    }
    await run(listeners.activate);
    this.listeners = listeners;
    return true;
  }

  /** Lo que contesta el worker; `null` si deja pasar el pedido al navegador sin tocarlo. */
  async ask(path: string, init: { method?: string; mode?: string; base?: string } = {}): Promise<Response | null> {
    let answer: Promise<Response> | Response | null = null;
    const pending: Promise<unknown>[] = [];
    this.listeners.fetch({
      request: { url: new URL(path, init.base ?? this.scope).href, method: init.method ?? 'GET', mode: init.mode ?? 'cors' },
      respondWith: (r: Promise<Response>) => void (answer = r),
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
    } as never);
    const res = answer && (await answer);
    await Promise.all(pending);
    return res;
  }

  /** Un mensaje de una página al worker, con su puerto; devuelve todo lo que el worker contestó por él. */
  async tell(data: unknown, withPort = true): Promise<PythonReply[]> {
    const replies: PythonReply[] = [];
    const pending: Promise<unknown>[] = [];
    this.listeners.message({
      data,
      ports: withPort ? [{ postMessage: (r: PythonReply) => void replies.push(r) }] : [],
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
    } as never);
    await Promise.all(pending);
    return replies;
  }

  python(action: string): Promise<PythonReply[]> {
    return this.tell({ type: 'poliglota:python', action });
  }

  async read(path: string, init: Parameters<Browser['ask']>[1] = {}): Promise<string | null> {
    const res = await this.ask(path, init);
    return res && res.type !== 'error' ? res.text() : null;
  }
}

async function run(listener: (e: never) => void): Promise<void> {
  const pending: Promise<unknown>[] = [];
  listener({ waitUntil: (p: Promise<unknown>) => void pending.push(p) } as never);
  await Promise.all(pending);
}

// Python, con lo que pesa cada archivo (el build lo mide).
const PYTHON_FILES = { [`${PYTHON}pyodide.asm.wasm`]: 9, [`${PYTHON}python_stdlib.zip`]: 3, [`${PYTHON}pyodide-lock.json`]: 1 };
const PYTHON_SITE: Site = { [`/${PYTHON}pyodide.asm.wasm`]: 'wasm', [`/${PYTHON}python_stdlib.zip`]: 'stdlib', [`/${PYTHON}pyodide-lock.json`]: 'lock' };
const v1: OfflineConfig = { version: 'v1', files: ['./', 'manifest.webmanifest', 'assets/app-1.js', 'assets/rust-1.js'], python: PYTHON, pythonFiles: PYTHON_FILES, onDemand: ['assets/type-checker-1.js'] };
const site1: Site = { '/': 'página 1', '/manifest.webmanifest': 'manifest 1', '/assets/app-1.js': 'app 1', '/assets/rust-1.js': 'rust' };
const v2: OfflineConfig = { version: 'v2', files: ['./', 'manifest.webmanifest', 'assets/app-2.js', 'assets/rust-1.js'], python: PYTHON, pythonFiles: PYTHON_FILES, onDemand: ['assets/type-checker-1.js'] };
const site2: Site = { '/': 'página 2', '/manifest.webmanifest': 'manifest 2', '/assets/app-2.js': 'app 2', '/assets/rust-1.js': 'rust' };

const NAVIGATE = { mode: 'navigate' };

async function installed(): Promise<Browser> {
  const b = new Browser();
  b.site = site1;
  expect(await b.deploy(v1)).toBe(true);
  b.requests = [];
  return b;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('sin red', () => {
  it('abre la app y da todo lo que guardó al instalarse, también una pista que nunca se jugó', async () => {
    const b = await installed();
    b.site = null;
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
    expect(await b.read('./?utm=x', NAVIGATE)).toBe('página 1');
    expect(await b.read('index.html', NAVIGATE)).toBe('página 1');
    expect(await b.read('assets/app-1.js')).toBe('app 1');
    expect(await b.read('assets/rust-1.js')).toBe('rust');
    expect(await b.read('manifest.webmanifest')).toBe('manifest 1');
  });

  it('Python queda guardado recién cuando alguien lo usa', async () => {
    const b = await installed();
    b.site = null;
    await expect(b.ask(`${PYTHON}pyodide.asm.wasm`)).rejects.toThrow('Failed to fetch');
    b.site = { [`/${PYTHON}pyodide.asm.wasm`]: 'wasm' };
    expect(await b.read(`${PYTHON}pyodide.asm.wasm`)).toBe('wasm');
    b.site = null;
    expect(await b.read(`${PYTHON}pyodide.asm.wasm`)).toBe('wasm');
  });

  it('el revisor de tipos de los talleres, también: no se baja al instalar y queda al usarlo', async () => {
    const b = await installed();
    b.site = { '/assets/type-checker-1.js': 'revisor' };
    expect(await b.read('assets/type-checker-1.js')).toBe('revisor');
    b.site = null;
    expect(await b.read('assets/type-checker-1.js')).toBe('revisor');
  });

  it('no guarda como Python la página a la que redirige un proxy', async () => {
    const b = await installed();
    b.site = { [`/${PYTHON}pyodide.asm.wasm`]: { status: 200, body: 'Entra con tu cuenta', redirected: true } };
    expect(await b.read(`${PYTHON}pyodide.asm.wasm`)).toBe('Entra con tu cuenta');
    b.site = null;
    await expect(b.ask(`${PYTHON}pyodide.asm.wasm`)).rejects.toThrow('Failed to fetch');
  });

  it('no guarda una respuesta fallida de Python', async () => {
    const b = await installed();
    b.site = { [`/${PYTHON}pyodide.asm.wasm`]: { status: 502 } };
    expect((await b.ask(`${PYTHON}pyodide.asm.wasm`))?.status).toBe(502);
    b.site = null;
    await expect(b.ask(`${PYTHON}pyodide.asm.wasm`)).rejects.toThrow();
  });
});

describe('Python guardado a pedido, desde el perfil (#412)', () => {
  const saved = (total = 13): PythonReply => ({ type: 'state', state: 'saved', total });
  const missing = (total = 13): PythonReply => ({ type: 'state', state: 'missing', total });

  it('baja la carpeta entera, dice cuánto lleva, y después corre sin red', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE };
    expect(await b.python('status')).toEqual([missing()]);
    expect(await b.python('save')).toEqual([
      { type: 'progress', done: 0, total: 13 },
      { type: 'progress', done: 9, total: 13 },
      { type: 'progress', done: 12, total: 13 },
      { type: 'progress', done: 13, total: 13 },
      saved(),
    ]);
    b.site = null;
    expect(await b.python('status')).toEqual([saved()]);
    expect(await b.read(`${PYTHON}pyodide.asm.wasm`)).toBe('wasm');
    expect(await b.read(`${PYTHON}python_stdlib.zip`)).toBe('stdlib');
    expect(await b.read(`${PYTHON}pyodide-lock.json`)).toBe('lock');
  });

  it('con una red lenta, avisa el avance también mientras baja un archivo, no solo al terminarlo', async () => {
    const b = await installed();
    // El wasm (9 de 13 bytes aquí, casi tres cuartos como el de verdad) llega en tres trozos espaciados.
    b.site = { ...site1, ...PYTHON_SITE, [`/${PYTHON}pyodide.asm.wasm`]: { chunks: ['wasm', 'wasm', 'w'], gap: PROGRESS_EVERY_MS + 50 } };
    const replies = await b.python('save');
    const during = replies.filter((r) => r.type === 'progress' && r.done > 0 && r.done < 9);
    expect(during.length).toBeGreaterThan(0);
    expect(replies.at(-1)).toEqual(saved());
    b.site = null;
    expect(await b.read(`${PYTHON}pyodide.asm.wasm`)).toBe('wasmwasmw');
  });

  it('lo que ya quedó al usar Python no se vuelve a bajar', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE };
    await b.read(`${PYTHON}pyodide.asm.wasm`);
    b.requests = [];
    expect((await b.python('save')).at(-1)).toEqual(saved());
    expect(b.requests.sort()).toEqual([`/${PYTHON}pyodide-lock.json`, `/${PYTHON}python_stdlib.zip`]);
  });

  it('sin red, o si un archivo falla o lo redirige un proxy, dice que no se pudo y no lo da por guardado', async () => {
    for (const site of [null, { ...site1, ...PYTHON_SITE, [`/${PYTHON}python_stdlib.zip`]: { status: 503 } }, { ...site1, ...PYTHON_SITE, [`/${PYTHON}pyodide-lock.json`]: { status: 200, body: 'Entra con tu cuenta', redirected: true } }]) {
      const b = await installed();
      b.site = site;
      expect((await b.python('save')).at(-1)).toEqual({ type: 'failed', total: 13 });
      expect(await b.python('status')).toEqual([missing()]);
    }
  });

  it('si se cortó a medias, al reintentar baja solo lo que faltaba', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE, [`/${PYTHON}python_stdlib.zip`]: { status: 503 } };
    await b.python('save');
    b.site = { ...site1, ...PYTHON_SITE };
    b.requests = [];
    expect((await b.python('save')).at(-1)).toEqual(saved());
    expect(b.requests.sort()).toEqual([`/${PYTHON}pyodide-lock.json`, `/${PYTHON}python_stdlib.zip`]);
  });

  it('quitarlo libera el espacio: sin red ya no corre', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE };
    await b.python('save');
    expect(await b.python('remove')).toEqual([missing()]);
    expect([...b.caches.all.keys()].filter((k) => k.includes('pyodide'))).toEqual([]);
    b.site = null;
    await expect(b.ask(`${PYTHON}pyodide.asm.wasm`)).rejects.toThrow('Failed to fetch');
  });

  it('una versión nueva con el mismo Python lo conserva; con otro, borra el viejo y no queda una segunda copia', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE };
    await b.python('save');
    b.site = site2;
    await b.deploy(v2);
    expect(await b.python('status')).toEqual([saved()]);

    const NEW = 'assets/pyodide-2.0.0/';
    b.site = { ...site2, '/assets/app-3.js': 'app 3', [`/${NEW}pyodide.asm.wasm`]: 'wasm 2' };
    await b.deploy({ ...v2, version: 'v3', files: ['./', 'manifest.webmanifest', 'assets/app-3.js', 'assets/rust-1.js'], python: NEW, pythonFiles: { [`${NEW}pyodide.asm.wasm`]: 10 } });
    expect([...b.caches.all.keys()].filter((k) => k.includes('pyodide'))).toEqual([]);
    expect(await b.python('status')).toEqual([missing(10)]);
    expect((await b.python('save')).at(-1)).toEqual(saved(10));
    expect([...b.caches.all.keys()].filter((k) => k.includes('pyodide'))).toEqual([expect.stringContaining(NEW)]);
  });

  it('un mensaje que no es este pedido, o sin puerto para contestar, no hace nada', async () => {
    const b = await installed();
    b.site = { ...site1, ...PYTHON_SITE };
    for (const data of [null, 'save', { type: 'poliglota:python' }, { type: 'poliglota:python', action: 'fetch', url: 'https://otro.example/x' }, { type: 'otra', action: 'save' }]) {
      expect(await b.tell(data), JSON.stringify(data)).toEqual([]);
    }
    expect(await b.tell({ type: 'poliglota:python', action: 'save' }, false)).toEqual([]);
    expect(b.requests).toEqual([]);
    expect([...b.caches.all.keys()].filter((k) => k.includes('pyodide'))).toEqual([]);
  });
});

describe('lo del servidor nunca pasa por el caché', () => {
  it('la API, el admin y lo que no es GET siguen de largo, con red o sin ella', async () => {
    const b = await installed();
    for (const site of [site1, null]) {
      b.site = site;
      for (const path of ['/api/auth/me/', '/api/progress/', '/api/leaderboard/?period=week', '/api/tracks/rust/', '/static/admin/css/base.css']) {
        expect(await b.ask(path), path).toBeNull();
      }
      expect(await b.ask('/admin/', NAVIGATE)).toBeNull();
      expect(await b.ask('/api/progress/', { method: 'PUT' })).toBeNull();
      expect(await b.ask('./', { method: 'POST', mode: 'navigate' })).toBeNull();
    }
    expect(b.requests).toEqual([]);
  });

  it('tampoco toca otro sitio ni una página que no es la app', async () => {
    const b = await installed();
    expect(await b.ask('https://github.com/assets/app-1.js')).toBeNull();
    expect(await b.ask('pistas/rust/', NAVIGATE)).toBeNull();
    expect(await b.ask('og-peuco.png')).toBeNull();
  });

  it('publicada en una carpeta, no toca lo de afuera de ella', async () => {
    const b = new Browser('https://ejemplo.example/poliglota/');
    b.site = site1;
    await b.deploy(v1);
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
    expect(await b.ask('https://ejemplo.example/', NAVIGATE)).toBeNull();
    expect(await b.ask('https://ejemplo.example/assets/app-1.js')).toBeNull();
    expect(await b.ask('https://ejemplo.example/api/auth/me/')).toBeNull();
  });
});

describe('una versión nueva', () => {
  it('con red, abrir la app trae la página del servidor aunque el worker de la vieja siga a cargo', async () => {
    const b = await installed();
    b.site = site2;
    expect(await b.read('./', NAVIGATE)).toBe('página 2');
    // Lo que la página nueva pide y la vieja no tenía sale de la red.
    expect(await b.read('assets/app-2.js')).toBe('app 2');
  });

  it('al instalarse reemplaza lo guardado: sin red abre la nueva', async () => {
    const b = await installed();
    b.site = site2;
    expect(await b.deploy(v2)).toBe(true);
    b.site = null;
    expect(await b.read('./', NAVIGATE)).toBe('página 2');
    expect(await b.read('manifest.webmanifest')).toBe('manifest 2');
    expect(await b.read('assets/app-2.js')).toBe('app 2');
  });

  it('baja solo lo que cambió: los archivos con hash que ya estaban se copian', async () => {
    const b = await installed();
    b.site = site2;
    await b.deploy(v2);
    expect(b.requests.sort()).toEqual(['/', '/assets/app-2.js', '/manifest.webmanifest']);
  });

  it('una pestaña abierta con la versión anterior sigue encontrando sus archivos; los de hace dos versiones se borran', async () => {
    const b = await installed();
    b.site = site2;
    await b.deploy(v2);
    expect(await b.read('assets/app-1.js')).toBe('app 1');
    b.site = { ...site2, '/': 'página 3', '/assets/app-3.js': 'app 3' };
    await b.deploy({ ...v2, version: 'v3', files: ['./', 'manifest.webmanifest', 'assets/app-3.js', 'assets/rust-1.js'] });
    expect(await b.read('assets/app-2.js')).toBe('app 2');
    expect((await b.ask('assets/app-1.js'))?.status).toBe(404);
  });

  it('el revisor de tipos que ya se usó sigue guardado después de dos versiones', async () => {
    const b = await installed();
    b.site = { ...site1, '/assets/type-checker-1.js': 'revisor' };
    await b.read('assets/type-checker-1.js');
    b.site = site2;
    await b.deploy(v2);
    b.site = { ...site2, '/assets/app-3.js': 'app 3' };
    await b.deploy({ ...v2, version: 'v3', files: ['./', 'manifest.webmanifest', 'assets/app-3.js', 'assets/rust-1.js'] });
    b.site = null;
    expect(await b.read('assets/type-checker-1.js')).toBe('revisor');
  });

  it('si algo no se pudo bajar, no se instala y sigue la anterior completa', async () => {
    const b = await installed();
    b.site = { ...site2, '/assets/app-2.js': { status: 503 } };
    expect(await b.deploy(v2)).toBe(false);
    b.site = null;
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
    expect(await b.read('assets/app-1.js')).toBe('app 1');
    expect([...b.caches.all.keys()].filter((k) => k.includes('v2'))).toEqual([]);
  });

  it('si falla al instalarse con el nombre de la que está en uso, no borra la copia en uso', async () => {
    // Volver a una versión que ya estuvo publicada, por ejemplo: su caché todavía existe, y es de lo que vive la app.
    const b = await installed();
    b.site = { ...site1, '/manifest.webmanifest': { status: 503 } };
    expect(await b.deploy(v1)).toBe(false);
    b.site = null;
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
    expect(await b.read('assets/rust-1.js')).toBe('rust');
  });

  it('no guarda como si fuera la app la página a la que redirige un proxy', async () => {
    const b = await installed();
    b.site = { ...site2, '/': { status: 200, body: 'Entra con tu cuenta de la oficina', redirected: true } };
    expect(await b.deploy(v2)).toBe(false);
    b.site = null;
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
  });

  it('les avisa a las páginas abiertas qué archivos trae, para que sepan si quedaron viejas', async () => {
    const b = await installed();
    b.pages.length = 0;
    b.site = site2;
    await b.deploy(v2);
    expect(b.pages).toEqual([{ type: 'poliglota:version', files: v2.files }]);
  });

  it('no borra lo de otra copia de la app en el mismo dominio', async () => {
    const b = await installed();
    await b.caches.open('otra-app');
    const other = `${[...b.caches.all.keys()][0].replace(' / ', ' /otra/ ')}`;
    expect(other).toContain('/otra/');
    await b.caches.open(other);
    for (const version of ['v2', 'v3', 'v4']) {
      b.site = site2;
      await b.deploy({ ...v2, version });
    }
    expect([...b.caches.all.keys()]).toEqual(expect.arrayContaining(['otra-app', other]));
  });
});

describe('con la red a medias', () => {
  it('si el servidor falla (502), abre con lo guardado', async () => {
    const b = await installed();
    b.site = { ...site1, '/': { status: 502, body: 'Bad gateway' } };
    expect(await b.read('./', NAVIGATE)).toBe('página 1');
  });

  it(`si la red no contesta en ${NETWORK_WAIT_MS / 1000} segundos, abre con lo guardado`, async () => {
    const b = await installed();
    vi.useFakeTimers();
    b.delay = 60_000;
    const page = b.read('./', NAVIGATE);
    await vi.advanceTimersByTimeAsync(NETWORK_WAIT_MS);
    expect(await page).toBe('página 1');
  });
});
