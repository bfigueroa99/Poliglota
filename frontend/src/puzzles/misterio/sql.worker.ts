// El worker de SQL (el Misterio SQL y los talleres de SQL): carga SQLite (sql.js, WebAssembly servido por la misma app, sin red) la primera vez que
// se consulta y corre cada consulta sobre la base del caso. Va en un worker por dos razones: la CSP de la página no
// deja compilar WebAssembly (los archivos de /assets/ no llevan CSP, ver nginx.conf) y una consulta lenta no cuelga la
// página, porque client.ts la corta.

import initSqlJs, { type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { runSqlStep } from '../../workshops/sql';
import type { Inspect, StepRun } from '../../workshops/types';
import { runQuery, type QueryOutcome } from './engine';

export interface SqlRequest {
  id: number;
  setup: string;
  query: string;
  /** Si viene, `query` es el programa de un taller y esto lo que su paso pide mirar; se contesta con `step`. */
  inspect?: Inspect;
}

/** `ready`: SQLite ya cargó y la consulta empieza (desde ahí corre su tope); `done`: lo que dio. */
export type SqlReply = { id: number; kind: 'ready' } | { id: number; kind: 'done'; outcome: QueryOutcome } | { id: number; kind: 'step'; run: StepRun };

let sql: Promise<SqlJsStatic> | null = null;

self.onmessage = async (e: MessageEvent<SqlRequest>) => {
  const { id, setup, query, inspect } = e.data;
  let outcome: QueryOutcome;
  try {
    sql ??= initSqlJs({ locateFile: () => wasmUrl });
    const ready = await sql;
    self.postMessage({ id, kind: 'ready' } satisfies SqlReply);
    if (inspect) {
      self.postMessage({ id, kind: 'step', run: runSqlStep(ready, query, inspect) } satisfies SqlReply);
      return;
    }
    outcome = runQuery(ready, setup, query);
  } catch {
    sql = null;
    outcome = { ok: false, local: true, error: 'No se pudo cargar SQLite en este navegador. Recarga la página y vuelve a intentarlo.' };
  }
  self.postMessage({ id, kind: 'done', outcome } satisfies SqlReply);
};
