// La página le pide al worker (sql.worker.ts) que corra una consulta y lo termina si tarda demasiado: un cruce de
// tablas sin condición puede no acabar nunca. El worker se reutiliza entre consultas, para no volver a cargar SQLite;
// solo se arma otro después de cortarlo. Las pruebas de pantalla (jsdom, sin workers) reemplazan este módulo.

import type { QueryOutcome } from './engine';
import type { SqlReply, SqlRequest } from './sql.worker';

/** El tope de una consulta, contando la primera carga de SQLite (unos 700 kB). */
export const QUERY_LIMIT_MS = 6000;

let worker: Worker | null = null;
let nextId = 1;

export function runSql(setup: string, query: string): Promise<QueryOutcome> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve({ ok: false, error: 'Este navegador no puede correr SQLite aquí: no tiene Web Workers.' });
  }
  worker ??= new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  const id = nextId++;
  return new Promise((resolve) => {
    const finish = (outcome: QueryOutcome) => {
      window.clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      resolve(outcome);
    };
    const kill = () => {
      w.terminate();
      if (worker === w) worker = null;
    };
    const onMessage = (e: MessageEvent<SqlReply>) => {
      if (e.data.id === id) finish(e.data.outcome);
    };
    const onError = () => {
      kill();
      finish({ ok: false, error: 'SQLite se cayó al correr la consulta. Vuelve a intentarlo.' });
    };
    const timer = window.setTimeout(() => {
      kill();
      finish({
        ok: false,
        timedOut: true,
        error: `La consulta siguió corriendo después de ${QUERY_LIMIT_MS / 1000} segundos y se cortó. ¿Unes tablas sin \`ON\`? Cada fila se cruza con todas las de la otra.`,
      });
    }, QUERY_LIMIT_MS);
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, setup, query } satisfies SqlRequest);
  });
}
