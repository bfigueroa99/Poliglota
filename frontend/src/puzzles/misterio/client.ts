// La página le pide al worker (sql.worker.ts) que corra una consulta y lo termina si tarda demasiado: un cruce de
// tablas sin condición puede no acabar nunca. El worker se reutiliza entre consultas, para no volver a cargar SQLite;
// solo se arma otro después de cortarlo. Las pruebas de pantalla (jsdom, sin workers) reemplazan este módulo.

import type { Inspect, StepRun } from '../../workshops/types';
import type { QueryOutcome } from './engine';
import type { SqlReply, SqlRequest } from './sql.worker';

/** El tope de una consulta, desde que SQLite está listo. */
export const QUERY_LIMIT_MS = 6000;
/** El tope para cargar SQLite (unos 700 kB, solo la primera vez), aparte del de la consulta. */
export const LOAD_LIMIT_MS = 20_000;

let worker: Worker | null = null;
let nextId = 1;

type Failed = Extract<QueryOutcome, { ok: false }>;

export async function runSql(setup: string, query: string): Promise<QueryOutcome> {
  const reply = await ask({ setup, query }).reply;
  return 'kind' in reply ? (reply.kind === 'done' ? reply.outcome : { ok: true, result: null }) : reply;
}

/** Corre el programa de un taller de SQL sobre una base vacía. Lo que no llegó a correr (SQLite no cargó, se cayó o se cortó) llega aparte. */
export function runSqlWorkshop(code: string, inspect: Inspect): { run: Promise<StepRun | Failed>; cancel(): void } {
  const { reply, cancel } = ask({ setup: '', query: code, inspect });
  // A un pedido con `inspect`, el worker contesta `step`, o `done` con un error si SQLite no pudo cargar.
  const other = (o: QueryOutcome): Failed => (o.ok ? { ok: false, local: true, error: 'SQLite contestó algo que no se le pidió.' } : o);
  return { cancel, run: reply.then((r) => (!('kind' in r) ? r : r.kind === 'step' ? r.run : other(r.outcome))) };
}

/** Le manda un pedido al worker. `cancel` lo corta (y al worker con él): su respuesta no llega nunca. */
function ask(request: Omit<SqlRequest, 'id'>): { reply: Promise<Exclude<SqlReply, { kind: 'ready' }> | Failed>; cancel(): void } {
  if (typeof Worker === 'undefined') {
    return { reply: Promise.resolve({ ok: false, local: true, error: 'Este navegador no puede correr SQLite aquí: no tiene Web Workers.' }), cancel() {} };
  }
  worker ??= new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  const id = nextId++;
  let cancel = () => {};
  const reply = new Promise<Exclude<SqlReply, { kind: 'ready' }> | Failed>((resolve) => {
    const settle = () => {
      window.clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    };
    const finish = (outcome: Exclude<SqlReply, { kind: 'ready' }> | Failed) => {
      settle();
      resolve(outcome);
    };
    const kill = () => {
      w.terminate();
      if (worker === w) worker = null;
    };
    const onMessage = (e: MessageEvent<SqlReply>) => {
      const m = e.data;
      if (m.id !== id) return;
      if (m.kind !== 'ready') return finish(m);
      // SQLite cargó: desde aquí corre el tope de la consulta.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        kill();
        finish({
          ok: false,
          timedOut: true,
          local: true,
          error: `La consulta siguió corriendo después de ${QUERY_LIMIT_MS / 1000} segundos y se cortó. Puede ser una recursión que no termina o un cruce enorme de tablas: revisa sus condiciones.`,
        });
      }, QUERY_LIMIT_MS);
    };
    const onError = () => {
      kill();
      finish({ ok: false, local: true, error: 'SQLite se cayó al correr la consulta. Vuelve a intentarlo.' });
    };
    let timer = window.setTimeout(() => {
      kill();
      finish({ ok: false, timedOut: true, local: true, error: `SQLite no terminó de cargar en ${LOAD_LIMIT_MS / 1000} segundos. Revisa la conexión y vuelve a intentarlo.` });
    }, LOAD_LIMIT_MS);
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    cancel = () => {
      settle();
      kill();
    };
    w.postMessage({ id, ...request } satisfies SqlRequest);
  });
  return { reply, cancel: () => cancel() };
}
