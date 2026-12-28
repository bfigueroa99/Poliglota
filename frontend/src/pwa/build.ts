// Lo que el build hace para que la app funcione sin red (issue #169): con todo ya escrito en la carpeta de salida, arma
// `sw.js`, el service worker de worker.ts con la lista de archivos de esa versión. Lo usan vite.config.ts y la e2e que
// publica una versión nueva. No entra al paquete del navegador.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';
import type { Plugin } from 'vite';
import { BRIDGES } from '../puzzles/codigo/build-bridge';
import { pyodideDir } from '../puzzles/codigo/pyodide-files';
import type { OfflineConfig } from './worker';

/** El compilador de TypeScript con sus mensajes (workshops/type-checker.ts): pesa y solo lo usan sus talleres. */
const onDemand = (file: string) => /^assets\/type-checker-[\w-]+\.js$/.test(file);

/** De los archivos del build, los que se guardan al instalar. Una lista de lo que sí: lo que se agregue al build no entra solo. */
export function offlineFiles(built: readonly string[]): string[] {
  const wanted = (file: string) =>
    (file.startsWith('assets/') && !file.startsWith(pyodideDir()) && !onDemand(file) && !file.endsWith('.map')) ||
    file.startsWith('icons/') ||
    file === 'manifest.webmanifest' ||
    Object.hasOwn(BRIDGES, file);
  return ['./', ...built.filter(wanted).sort()];
}

/** Las pistas cuyo contenido no quedó entre lo guardado: sin red no se podrían jugar. */
export function missingTracks(ids: readonly string[], chunks: readonly { fileName: string; moduleIds: readonly string[] }[], saved: readonly string[]): string[] {
  const kept = new Set(saved);
  return ids.filter((id) => !chunks.some((c) => kept.has(c.fileName) && c.moduleIds.some((m) => m.endsWith(`/seeds/${id}.json`))));
}

/**
 * El nombre de una versión: cambia con cualquier archivo guardado y también con el código del worker. Si no, un
 * despliegue que solo cambia el worker se instalaría sobre el caché de la versión en uso.
 */
export function versionOf(code: string, files: Iterable<readonly [string, string | Buffer]>): string {
  const sha = (content: string | Buffer) => createHash('sha256').update(content).digest();
  const version = createHash('sha256').update(sha(code));
  for (const [file, content] of files) version.update(`${file}\0`).update(sha(content));
  return version.digest('hex').slice(0, 12);
}

const read = (dir: string, file: string) => readFileSync(join(dir, file === './' ? 'index.html' : file));

/** Arma y escribe `sw.js` en una carpeta con el build. Devuelve los archivos que guarda. */
export async function writeWorker(dir: string): Promise<string[]> {
  const built = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(join(dir, sep).length).split(sep).join('/'));
  const files = offlineFiles(built);
  const result = await build({
    input: fileURLToPath(new URL('./service-worker.ts', import.meta.url)),
    platform: 'browser',
    write: false,
    logLevel: 'silent',
    output: { format: 'iife', minify: false },
  });
  const chunk = result.output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('No se pudo armar sw.js');
  const version = versionOf(chunk.code, files.map((file) => [file, read(dir, file)] as const));
  // Python con lo que pesa cada archivo: el perfil ofrece guardarlo entero y dice cuánto ocupa y cuánto lleva.
  const pythonFiles = Object.fromEntries(built.filter((file) => file.startsWith(pyodideDir())).sort().map((file) => [file, statSync(join(dir, file)).size]));
  const config: OfflineConfig = { version, files, python: pyodideDir(), pythonFiles, onDemand: built.filter(onDemand).sort() };
  writeFileSync(join(dir, 'sw.js'), `// El service worker de Políglota (frontend/src/pwa/). Lo arma el build: no se edita a mano.\nconst OFFLINE_CONFIG = ${JSON.stringify(config)};\n${chunk.code}`);
  return files;
}

/** El plugin de Vite: al terminar de escribir el build, `sw.js`. Corta el build si alguna pista de `orderFile` quedara fuera. */
export function offlineApp(orderFile: string): Plugin {
  return {
    name: 'poliglota-offline',
    apply: 'build',
    async writeBundle({ dir }, bundle) {
      if (!dir) return;
      const saved = await writeWorker(dir);
      const chunks = Object.values(bundle).flatMap((o) => (o.type === 'chunk' ? [o] : []));
      const missing = missingTracks(JSON.parse(readFileSync(orderFile, 'utf8')) as string[], chunks, saved);
      if (missing.length > 0) throw new Error(`sw.js no guarda estas pistas, que no se podrían jugar sin red: ${missing.join(', ')}`);
    },
  };
}
