// La página le pide al worker que corra un programa (bot.worker.ts) y lo termina si tarda demasiado. El worker se
// reutiliza entre corridas, para no volver a cargar Python cada vez; solo se arma otro después de cortarlo.
//
// Donde no hay workers (las pruebas de pantalla, en jsdom), JavaScript y TypeScript corren en el mismo hilo.

import type { WorkerReply, WorkerRequest } from './bot.worker';
import { pyodideDir } from './pyodide-files';
import { INVERNADERO } from './puzzles';
import { runProgram, type Lang, type RunOutcome } from './run';

/** El tope para el programa, sin contar lo que tarda en cargar Python. */
export const RUN_LIMIT_MS = 8000;

export interface RunCallbacks {
  /** Python se está cargando: tarda unos segundos la primera vez. */
  loading(): void;
  done(outcome: RunOutcome): void;
  failed(message: string): void;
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

export function startRun(puzzleId: string, lang: Lang, code: string, on: RunCallbacks): RunHandle {
  if (typeof Worker === 'undefined') return runHere(puzzleId, lang, code, on);

  worker ??= new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' });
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
      // Un bucle que no llama al bot no termina nunca: se corta y se arma otro worker.
      timer = window.setTimeout(() => {
        finish();
        killWorker();
        on.failed(`Tu programa siguió corriendo después de ${RUN_LIMIT_MS / 1000} segundos sin terminar. ¿Hay un bucle que no llama al bot o que nunca se cumple?`);
      }, RUN_LIMIT_MS);
    }
    if (m.kind === 'done') {
      finish();
      on.done(m.outcome);
    }
    if (m.kind === 'failed') {
      finish();
      on.failed(m.message);
    }
  };
  const onError = (e: ErrorEvent) => {
    finish();
    killWorker();
    on.failed(e.message || 'El worker del bot falló.');
  };
  w.addEventListener('message', onMessage);
  w.addEventListener('error', onError);
  const request: WorkerRequest = { id, puzzleId, lang, code, pyodideBase: new URL(pyodideDir(), document.baseURI).href };
  w.postMessage(request);
  return {
    cancel() {
      if (over) return;
      finish();
      killWorker();
    },
  };
}

function runHere(puzzleId: string, lang: Lang, code: string, on: RunCallbacks): RunHandle {
  let cancelled = false;
  const puzzle = INVERNADERO.find((p) => p.id === puzzleId);
  if (!puzzle) {
    on.failed(`No hay un puzzle «${puzzleId}».`);
    return { cancel() {} };
  }
  if (lang === 'python') {
    on.failed('Python necesita un navegador con workers.');
    return { cancel() {} };
  }
  const stripTypes = async (source: string) => (await import('sucrase')).transform(source, { transforms: ['typescript'], disableESTransforms: true }).code;
  runProgram(puzzle, lang, code, { stripTypes }).then(
    (outcome) => !cancelled && on.done(outcome),
    (e) => !cancelled && on.failed(e instanceof Error ? e.message : String(e)),
  );
  return {
    cancel() {
      cancelled = true;
    },
  };
}
