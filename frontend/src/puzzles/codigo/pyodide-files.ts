// Los archivos de Pyodide que publica la app (vite.config.ts) y de dónde salen en node_modules/pyodide. La versión
// tiene que ser la instalada: el build se niega a seguir si no lo es.

export const PYODIDE_VERSION = '314.0.8';

/** La carpeta, relativa a la raíz de la app: con la versión en el nombre, se puede guardar en caché para siempre. */
export const pyodideDir = () => `assets/pyodide-${PYODIDE_VERSION}/`;

/** Nombre publicado → archivo en node_modules/pyodide y su tipo. */
export const PYODIDE_FILES: Readonly<Record<string, { from: string; type: string }>> = {
  'pyodide.esm.js': { from: 'pyodide.mjs', type: 'text/javascript' },
  'pyodide.asm.js': { from: 'pyodide.asm.mjs', type: 'text/javascript' },
  'pyodide.asm.wasm': { from: 'pyodide.asm.wasm', type: 'application/wasm' },
  'python_stdlib.zip': { from: 'python_stdlib.zip', type: 'application/zip' },
  'pyodide-lock.json': { from: 'pyodide-lock.json', type: 'application/json' },
};
