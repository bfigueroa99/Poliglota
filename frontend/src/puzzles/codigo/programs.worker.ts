// Corre el programa del jugador lejos de la página: un worker no ve el DOM ni el progreso. Recibe el juego, el
// puzzle, el lenguaje y el código; contesta con lo que pasó (games.ts). La página lo termina si tarda demasiado (un
// bucle que no llama al juego), y entonces arma otro.
//
// Sucrase (TypeScript), el revisor de tipos de los talleres y Pyodide (Python) se cargan la primera vez que hacen falta, y Python queda cargado para las
// corridas siguientes, de cualquier juego: tarda unos segundos en despertar.

import { pythonLoadError } from './errors';
import { runGame, type GameId, type Outcomes } from './games';
import type { Lang, PythonRuntime } from './run';

export type WorkerRequest = { id: number; game: GameId; puzzleId: string; lang: Lang; code: string; pyodideBase: string; data: string };
export type WorkerReply =
  | { id: number; kind: 'loading' }
  | { id: number; kind: 'started' }
  | { id: number; kind: 'done'; outcome: Outcomes[GameId] }
  | { id: number; kind: 'failed'; message: string };

const post = (m: WorkerReply) => (self as unknown as Worker).postMessage(m);

let python: Promise<PythonRuntime> | null = null;

function loadPython(base: string, id: number): Promise<PythonRuntime> {
  if (!python) {
    post({ id, kind: 'loading' });
    python = (async () => {
      // Los dos módulos de Pyodide se piden por su URL: no pasan por el empaquetador (ver vite.config.ts).
      const [{ loadPyodide }, asm] = await Promise.all([
        import(/* @vite-ignore */ `${base}pyodide.esm.js`) as Promise<{ loadPyodide: (o: object) => Promise<PythonRuntime> }>,
        import(/* @vite-ignore */ `${base}pyodide.asm.js`) as Promise<{ default: unknown }>,
      ]);
      return loadPyodide({ indexURL: base, createPyodideModule: asm.default });
    })();
    // Si falló (sin conexión la primera vez), la próxima corrida lo vuelve a intentar.
    python.catch(() => {
      python = null;
    });
  }
  return python;
}

async function stripTypes(code: string): Promise<string> {
  const { transform } = await import('sucrase');
  return transform(code, { transforms: ['typescript'], disableESTransforms: true }).code;
}

let checker: Promise<typeof import('../../workshops/type-checker')> | null = null;

function loadChecker(id: number) {
  if (!checker) {
    post({ id, kind: 'loading' });
    checker = import('../../workshops/type-checker').then((m) => {
      m.warmUp();
      return m;
    });
    checker.catch(() => {
      checker = null;
    });
  }
  return checker;
}

let reader: Promise<typeof import('../../workshops/jsx-reader')> | null = null;

/** El lector de los talleres de React: lleva el compilador de TypeScript, así que se baja la primera vez que hace falta. */
function loadReader(id: number) {
  if (!reader) {
    post({ id, kind: 'loading' });
    reader = import('../../workshops/jsx-reader');
    reader.catch(() => {
      reader = null;
    });
  }
  return reader;
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { id, game, puzzleId, lang, code, pyodideBase, data } = e.data;
  try {
    // Lo lento de la primera vez (cargar Python o Sucrase) no cuenta para el tope de tiempo del programa.
    if (lang === 'python') await loadPython(pyodideBase, id);
    if (lang === 'typescript') await Promise.all([import('sucrase'), game === 'taller' && loadChecker(id)]);
    if (game === 'react') await loadReader(id);
    post({ id, kind: 'started' });
    const running = runGame(game, puzzleId, lang, code, { loadPython: () => loadPython(pyodideBase, id), stripTypes, checkTypes: async (source, snippets) => (await loadChecker(id)).checkTypes(source, snippets), loadReact: () => loadReader(id) }, data);
    if (!running) {
      post({ id, kind: 'failed', message: `No hay un puzzle «${puzzleId}».` });
      return;
    }
    post({ id, kind: 'done', outcome: await running });
  } catch (err) {
    post({ id, kind: 'failed', message: lang === 'python' ? pythonLoadError(err, navigator.onLine) : lang === 'typescript' && !navigator.onLine ? 'Para revisar los tipos hace falta bajar TypeScript la primera vez, y no hay conexión.' : game === 'react' && !navigator.onLine ? 'Para leer tu componente hace falta bajar el lector de React la primera vez, y no hay conexión.' : err instanceof Error ? err.message : String(err) });
  }
};
