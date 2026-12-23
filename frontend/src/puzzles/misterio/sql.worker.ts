// El worker del Misterio SQL: carga SQLite (sql.js, WebAssembly servido por la misma app, sin red) la primera vez que
// se consulta y corre cada consulta sobre la base del caso. Va en un worker por dos razones: la CSP de la página no
// deja compilar WebAssembly (los archivos de /assets/ no llevan CSP, ver nginx.conf) y una consulta lenta no cuelga la
// página, porque client.ts la corta.

import initSqlJs, { type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { runQuery, type QueryOutcome } from './engine';

export interface SqlRequest {
  id: number;
  setup: string;
  query: string;
}

export interface SqlReply {
  id: number;
  outcome: QueryOutcome;
}

let sql: Promise<SqlJsStatic> | null = null;

self.onmessage = async (e: MessageEvent<SqlRequest>) => {
  const { id, setup, query } = e.data;
  let outcome: QueryOutcome;
  try {
    sql ??= initSqlJs({ locateFile: () => wasmUrl });
    outcome = runQuery(await sql, setup, query);
  } catch {
    sql = null;
    outcome = { ok: false, error: 'No se pudo cargar SQLite en este navegador. Recarga la página y vuelve a intentarlo.' };
  }
  self.postMessage({ id, outcome } satisfies SqlReply);
};
