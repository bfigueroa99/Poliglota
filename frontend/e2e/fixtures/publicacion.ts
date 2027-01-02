// Un sitio de verdad para probar el service worker: un servidor de archivos con una copia del build de las e2e, que se
// puede apagar (sin red de verdad, no una simulada) y donde se puede publicar otra versión de la app. Responde como
// nginx en producción: `no-cache` y la CSP en la página, guardar para siempre `/assets/`, 404 en `/api/`.

import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeWorker } from '../../src/pwa/build';
import { cspDeNginx } from '../servidores/nginx';

const BUILD = fileURLToPath(new URL('../dist', import.meta.url));

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.zip': 'application/zip',
};

export class Publicacion {
  readonly carpeta = mkdtempSync(join(tmpdir(), 'poliglota-publicada-'));
  /** Los pedidos que llegaron al servidor, sin la consulta. */
  readonly pedidos: string[] = [];
  private servidor: Server | null = null;
  private readonly conexiones = new Set<Socket>();
  private puerto = 0;
  private version = 1;

  constructor() {
    cpSync(BUILD, this.carpeta, { recursive: true });
  }

  get origen(): string {
    return `http://127.0.0.1:${this.puerto}`;
  }

  /** Prende el servidor; después de un corte, en el mismo puerto (el mismo origen). */
  async prender(): Promise<void> {
    const csp = cspDeNginx();
    this.servidor = createServer((req, res) => {
      const ruta = decodeURIComponent((req.url ?? '/').split('?')[0]);
      this.pedidos.push(ruta);
      if (ruta.startsWith('/api/')) return void res.writeHead(404).end();
      const archivo = join(this.carpeta, normalize(ruta === '/' ? '/index.html' : ruta));
      const existe = statSync(archivo, { throwIfNoEntry: false })?.isFile();
      const enAssets = ruta.startsWith('/assets/');
      if (!existe && enAssets) return void res.writeHead(404).end();
      const servido = existe ? archivo : join(this.carpeta, 'index.html');
      res.writeHead(200, {
        'Content-Type': TIPOS[extname(servido)] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': enAssets ? 'public, max-age=31536000, immutable' : 'no-cache',
        ...(enAssets ? {} : { 'Content-Security-Policy': csp }),
      });
      res.end(readFileSync(servido));
    });
    this.servidor.on('connection', (c) => {
      this.conexiones.add(c);
      c.on('close', () => this.conexiones.delete(c));
    });
    await new Promise<void>((listo) => this.servidor!.listen(this.puerto, '127.0.0.1', listo));
    this.puerto = (this.servidor.address() as AddressInfo).port;
  }

  /** Corta la red: el servidor deja de existir, también para las conexiones que seguían abiertas. */
  async apagar(): Promise<void> {
    const cerrado = new Promise((listo) => this.servidor?.close(listo) ?? listo(null));
    for (const c of this.conexiones) c.destroy();
    await cerrado;
    this.servidor = null;
  }

  /**
   * Publica una versión nueva, como un despliegue: el programa principal cambia (`buscar` por `poner`) y con eso su
   * nombre, y el archivo de la versión anterior desaparece del servidor. Como en el build, cambia también el nombre de
   * cada trozo cuyo contenido cambia, y con eso el de los que lo nombran (casi todos nombran al principal): `/assets/`
   * se guarda para siempre, y un trozo nuevo con el nombre de uno viejo podría llegar viejo de la caché. `sw.js` sale
   * de la misma función que en el build.
   */
  async publicarOtra(buscar: string, poner: string): Promise<void> {
    const assets = join(this.carpeta, 'assets');
    const pagina = readFileSync(join(this.carpeta, 'index.html'), 'utf8');
    const viejo = /assets\/(index-[\w-]+\.js)/.exec(pagina)![1];
    const version = ++this.version;
    const nombres = (readdirSync(assets, { recursive: true }) as string[]).filter((n) => n.endsWith('.js') && !n.includes('pyodide'));
    const codigo = new Map(nombres.map((n) => [n, readFileSync(join(assets, n), 'utf8')]));
    const principal = codigo.get(viejo)!;
    if (!principal.includes(buscar)) throw new Error(`No está «${buscar}» en ${viejo}`);
    codigo.set(viejo, principal.replaceAll(buscar, poner));
    const nuevos = new Map([[viejo, `index-version${version}.js`]]);
    const renombrar = (texto: string) => [...nuevos].reduce((t, [antes, despues]) => t.replaceAll(antes, despues), texto);
    for (let cambio = true; cambio; ) {
      cambio = false;
      for (const [nombre, texto] of codigo) {
        const despues = renombrar(texto);
        if (despues === texto) continue;
        codigo.set(nombre, despues);
        if (!nuevos.has(nombre)) {
          nuevos.set(nombre, nombre.replace(/\.js$/, `-v${version}.js`));
          cambio = true;
        }
      }
    }
    for (const [nombre, nuevo] of nuevos) {
      writeFileSync(join(assets, nuevo), codigo.get(nombre)!);
      rmSync(join(assets, nombre));
    }
    writeFileSync(join(this.carpeta, 'index.html'), renombrar(pagina));
    await writeWorker(this.carpeta);
  }

  async borrar(): Promise<void> {
    if (this.servidor) await this.apagar();
    rmSync(this.carpeta, { recursive: true, force: true });
  }
}
