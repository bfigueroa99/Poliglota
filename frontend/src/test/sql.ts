// SQLite (sql.js) en el mismo hilo, para las pruebas: con el WebAssembly leído del disco, sin red ni workers. Las
// pruebas de pantalla reemplazan con esto el cliente del Misterio SQL (puzzles/misterio/client.ts), que en el navegador
// corre las consultas en un worker:
//
//   vi.mock('../puzzles/misterio/client', async () => (await import('../test/sql')).clientHere);

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { runSqlStep } from '../workshops/sql';
import type { Inspect } from '../workshops/types';
import { runQuery, type QueryOutcome } from '../puzzles/misterio/engine';

const require = createRequire(import.meta.url);

let sql: Promise<SqlJsStatic> | null = null;

/** SQLite, cargado una vez por archivo de pruebas. */
export function loadSql(): Promise<SqlJsStatic> {
  sql ??= initSqlJs({ wasmBinary: readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm')) });
  return sql;
}

export const clientHere = {
  QUERY_LIMIT_MS: 6000,
  runSqlWorkshop: (code: string, inspect: Inspect) => ({ run: loadSql().then((SQL) => runSqlStep(SQL, code, inspect)), cancel() {} }),
  runSql: async (setup: string, query: string): Promise<QueryOutcome> => runQuery(await loadSql(), setup, query),
};
