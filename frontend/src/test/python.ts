// Para las pruebas que corren código del jugador en Node: TypeScript con Sucrase (como en el worker) y Python con el
// mismo Pyodide que sirve la app, cargado desde node_modules (sin red). Python se carga una sola vez por archivo de
// pruebas: tarda unos segundos.

import { join } from 'node:path';
import { transform } from 'sucrase';
import type { PythonRuntime, RunOptions } from '../puzzles/codigo/run';

export const stripTypes = async (code: string) => transform(code, { transforms: ['typescript'], disableESTransforms: true }).code;

let python: Promise<PythonRuntime> | null = null;

export const loadPython = () => {
  python ??= (async () => {
    const dir = join(process.cwd(), 'node_modules', 'pyodide');
    const { loadPyodide } = (await import(/* @vite-ignore */ join(dir, 'pyodide.mjs'))) as { loadPyodide: (o: object) => Promise<PythonRuntime> };
    return loadPyodide({ indexURL: `${dir}/` });
  })();
  return python;
};

export const nodeRunOptions: RunOptions = { stripTypes, loadPython, checkTypes: async (code, snippets) => (await import('../workshops/type-checker')).checkTypes(code, snippets) };
