// Lo que el build pone en sw.js: qué archivos se guardan para jugar sin red y cuándo cambia la versión.

import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { missingTracks, offlineFiles, versionOf, writeWorker } from './build';

const BUILT = [
  'index.html', 'manifest.webmanifest', 'og-peuco.png', 'icons/peuco-192.png', 'fabrica.mjs', 'invernadero.mjs',
  'assets/index-A1.js', 'assets/index-B2.css', 'assets/rust-C3.js', 'assets/inter-D4.woff2',
  'assets/pyodide-314.0.8/pyodide.asm.wasm', 'assets/pyodide-314.0.8/pyodide.esm.js',
  'assets/type-checker-E5.js',
];

describe('lo que se guarda para jugar sin red', () => {
  it('es la página, todo el código y el contenido, el manifest, los íconos y los puentes', () => {
    expect(offlineFiles(BUILT)).toEqual([
      './', 'assets/index-A1.js', 'assets/index-B2.css', 'assets/inter-D4.woff2', 'assets/rust-C3.js', 'fabrica.mjs',
      'icons/peuco-192.png', 'invernadero.mjs', 'manifest.webmanifest',
    ]);
  });

  it('no trae Python (13 MB) ni el revisor de tipos (1 MB), que se guardan al usarlos, ni lo que la app no usa', () => {
    const files = offlineFiles([...BUILT, 'sw.js', 'robots.txt', 'pistas/rust/index.html', 'assets/index-A1.js.map']);
    expect(files.filter((f) => /pyodide|type-checker|og-peuco|sw\.js|robots|pistas|\.map$/.test(f))).toEqual([]);
  });
});

describe('las pistas de order.json', () => {
  const chunk = (id: string, fileName = `assets/${id}-X.js`) => ({ fileName, moduleIds: [`/repo/backend/content/seeds/${id}.json`] });
  const ids = BUNDLED_TRACKS.map((t) => t.id);

  it('se guardan todas', () => {
    expect(ids.length).toBeGreaterThan(30);
    expect(missingTracks(ids, ids.map((id) => chunk(id)), ids.map((id) => `assets/${id}-X.js`))).toEqual([]);
  });

  it('se nombra la que falta en el build o en lo guardado', () => {
    expect(missingTracks(['vim', 'rust'], [chunk('vim')], ['assets/vim-X.js'])).toEqual(['rust']);
    expect(missingTracks(['vim', 'rust'], [chunk('vim'), chunk('rust')], ['assets/vim-X.js'])).toEqual(['rust']);
  });
});

describe('sw.js', () => {
  let dir: string;
  const put = (file: string, content: string) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), content);
  };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'poliglota-sw-'));
    for (const f of BUILT) put(f, `contenido de ${f}`);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const config = () => JSON.parse(/^const OFFLINE_CONFIG = (.+);$/m.exec(readFileSync(join(dir, 'sw.js'), 'utf8'))![1]) as { version: string; files: string[]; python: string; pythonFiles: Record<string, number>; onDemand: string[] };

  it('lleva la lista de archivos y la carpeta de Python, y es un programa que se puede leer entero', async () => {
    await writeWorker(dir);
    expect(config().files).toEqual(offlineFiles(BUILT));
    expect(config().python).toBe('assets/pyodide-314.0.8/');
    // Cada archivo de Python con sus bytes: el perfil dice cuánto ocupa guardarlo.
    expect(config().pythonFiles).toEqual({
      'assets/pyodide-314.0.8/pyodide.asm.wasm': 'contenido de assets/pyodide-314.0.8/pyodide.asm.wasm'.length,
      'assets/pyodide-314.0.8/pyodide.esm.js': 'contenido de assets/pyodide-314.0.8/pyodide.esm.js'.length,
    });
    expect(config().onDemand).toEqual(['assets/type-checker-E5.js']);
    const code = readFileSync(join(dir, 'sw.js'), 'utf8');
    // Un worker clásico: sin import ni export, así lo entiende cualquier navegador con service workers.
    expect(() => new Function(code)).not.toThrow();
    expect(code).not.toMatch(/^\s*(import|export)\b/m);
  });

  it('la versión cambia también si solo cambia el código del worker', async () => {
    // Con el mismo nombre de caché que la versión en uso, una instalación a medias escribiría encima de ella.
    const files: [string, string][] = [['./', 'página'], ['assets/index-A1.js', 'app']];
    expect(versionOf('worker 1', files)).toBe(versionOf('worker 1', files));
    expect(versionOf('worker 2', files)).not.toBe(versionOf('worker 1', files));
    // Y es la que usa el build, con el código que publica.
    await writeWorker(dir);
    const [, code] = readFileSync(join(dir, 'sw.js'), 'utf8').split(/^const OFFLINE_CONFIG = .+;\n/m);
    const built = config().files.map((f): [string, Buffer] => [f, readFileSync(join(dir, f === './' ? 'index.html' : f))]);
    expect(config().version).toBe(versionOf(code, built));
  });

  it('la versión cambia con cualquier archivo guardado, y no con los demás', async () => {
    await writeWorker(dir);
    const { version } = config();
    await writeWorker(dir);
    expect(config().version).toBe(version);
    put('og-peuco.png', 'otra imagen');
    await writeWorker(dir);
    expect(config().version).toBe(version);
    // index.html no lleva hash en el nombre: cuenta lo que dice.
    put('index.html', 'otra página');
    await writeWorker(dir);
    expect(config().version).not.toBe(version);
  });
});
