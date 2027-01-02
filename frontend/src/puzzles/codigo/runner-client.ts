// La página le pide al worker que corra un programa (programs.worker.ts) y lo termina si tarda demasiado. El worker se
// reutiliza entre corridas y entre juegos, para no volver a cargar Python cada vez; solo se arma otro después de
// cortarlo.
//
// Donde no hay workers (las pruebas de pantalla, en jsdom), JavaScript y TypeScript corren en el mismo hilo.

import { runGame, type GameId, type Outcomes } from './games';
import type { WorkerReply, WorkerRequest } from './programs.worker';
import { pyodideDir } from './pyodide-files';
import type { Lang } from './run';

/** El tope para el programa, sin contar lo que tarda en cargar Python. */
export const RUN_LIMIT_MS = 8000;
/** Lo que se dice si el código de un taller o del reto de código pasa el tope: el aviso de siempre habla de un juego. */
export const CODE_TIMEOUT_MESSAGE = `Tu código siguió corriendo después de ${RUN_LIMIT_MS / 1000} segundos sin terminar. ¿Hay un bucle que nunca se corta?`;

export interface RunCallbacks<O> {
  /** Python, o el revisor de tipos de los talleres, se está cargando: tarda unos segundos la primera vez. */
  loading(): void;
  /** Ya cargó lo que hacía falta y el programa empieza a correr. */
  started?(): void;
  done(outcome: O): void;
  /** `timedOut`: el programa pasó el tope de tiempo y se cortó (un bucle sin fin, o un algoritmo lento). */
  failed(message: string, timedOut?: boolean): void;
}

/** Lo que algunos juegos piden además del código. */
export interface RunExtra {
  /** La tanda de pruebas del Banco, la entrada de una Transmisión (games.ts). */
  data?: string;
  /** Otro tope, en milisegundos (la prueba grande del Banco), y lo que se dice si se pasa. */
  limitMs?: number;
  timeoutMessage?: string;
}

export interface RunHandle {
  cancel(): void;
}

let worker: Worker | null = null;
let nextId = 1;

function killWorker() {
  worker?.terminate();
  worker = null;
}

export function startRun<G extends GameId>(game: G, puzzleId: string, lang: Lang, code: string, on: RunCallbacks<Outcomes[G]>, extra: RunExtra = {}): RunHandle {
  const data = extra.data ?? '';
  if (typeof Worker === 'undefined') return runHere(game, puzzleId, lang, code, on, data);
  const limit = extra.limitMs ?? RUN_LIMIT_MS;

  worker ??= new Worker(new URL('./programs.worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  const id = nextId++;
  let timer: number | undefined;
  let over = false;
  const finish = () => {
    over = true;
    window.clearTimeout(timer);
    w.removeEventListener('message', onMessage);
    w.removeEventListener('error', onError);
  };
  const onMessage = (e: MessageEvent<WorkerReply>) => {
    const m = e.data;
    if (m.id !== id || over) return;
    if (m.kind === 'loading') on.loading();
    if (m.kind === 'started') {
      on.started?.();
      // Un bucle que no llama al juego no termina nunca: se corta y se arma otro worker.
      timer = window.setTimeout(() => {
        finish();
        killWorker();
        on.failed(
          extra.timeoutMessage ?? `Tu programa siguió corriendo después de ${limit / 1000} segundos sin terminar. ¿Hay un bucle que no llama al juego o que nunca se cumple?`,
          true,
        );
      }, limit);
    }
    if (m.kind === 'done') {
      finish();
      on.done(m.outcome as Outcomes[G]);
    }
    if (m.kind === 'failed') {
      finish();
      on.failed(m.message);
    }
  };
  const onError = (e: ErrorEvent) => {
    finish();
    killWorker();
    on.failed(e.message || 'El worker de los programas falló.');
  };
  w.addEventListener('message', onMessage);
  w.addEventListener('error', onError);
  const request: WorkerRequest = { id, game, puzzleId, lang, code, data, pyodideBase: new URL(pyodideDir(), document.baseURI).href };
  w.postMessage(request);
  return {
    cancel() {
      if (over) return;
      finish();
      killWorker();
    },
  };
}

function runHere<G extends GameId>(game: G, puzzleId: string, lang: Lang, code: string, on: RunCallbacks<Outcomes[G]>, data: string): RunHandle {
  let cancelled = false;
  if (lang === 'python') {
    on.failed('Python necesita un navegador con workers.');
    return { cancel() {} };
  }
  const stripTypes = async (source: string) => (await import('sucrase')).transform(source, { transforms: ['typescript'], disableESTransforms: true }).code;
  // Solo en las pruebas: en el build sería otra copia del compilador, además de la del worker.
  const checkTypes = import.meta.env.MODE === 'test' ? async (source: string, snippets?: readonly string[]) => (await import('../../workshops/type-checker')).checkTypes(source, snippets) : undefined;
  const loadReact = import.meta.env.MODE === 'test' ? () => import('../../workshops/jsx-reader') : undefined;
  const running = runGame(game, puzzleId, lang, code, { stripTypes, checkTypes, loadReact }, data);
  if (!running) {
    on.failed(`No hay un puzzle «${puzzleId}».`);
    return { cancel() {} };
  }
  running.then(
    (outcome) => !cancelled && on.done(outcome),
    (e) => !cancelled && on.failed(e instanceof Error ? e.message : String(e)),
  );
  return {
    cancel() {
      cancelled = true;
    },
  };
}
