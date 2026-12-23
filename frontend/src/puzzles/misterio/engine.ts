// Correr una consulta del jugador sobre la base de un caso, con SQLite de verdad (sql.js). Sin DOM ni worker: lo usan el
// worker de la app (sql.worker.ts) y las pruebas, que corren sql.js en Node.

import type { SqlJsStatic, SqlValue } from 'sql.js';

/** Las filas que se muestran como mucho: una consulta sin filtro sobre un cruce de tablas puede traer miles. */
export const MAX_ROWS = 200;

export type Cell = string | number | null;

export interface QueryResult {
  columns: string[];
  /** Hasta `MAX_ROWS` filas. */
  rows: Cell[][];
  /** Todas las filas que devolvió la consulta. */
  total: number;
}

export type QueryOutcome =
  /** `result` es null si ninguna sentencia devuelve columnas (por ejemplo, un UPDATE). */
  | { ok: true; result: QueryResult | null }
  | { ok: false; error: string; timedOut?: boolean };

const cell = (v: SqlValue): Cell => (v instanceof Uint8Array ? `[${v.length} bytes]` : v);

/**
 * Arma la base del caso, corre la consulta y la cierra: cada consulta empieza de la base intacta, así un DELETE o un DROP
 * no cambia la verdad del caso. Si la consulta trae varias sentencias, se muestra la última que devuelve columnas.
 */
export function runQuery(SQL: SqlJsStatic, setup: string, query: string, maxRows = MAX_ROWS): QueryOutcome {
  const db = new SQL.Database();
  try {
    db.run(setup);
    let result: QueryResult | null = null;
    for (const stmt of db.iterateStatements(query)) {
      try {
        const columns = stmt.getColumnNames();
        const rows: Cell[][] = [];
        let total = 0;
        while (stmt.step()) {
          if (total < maxRows) rows.push(stmt.get().map(cell));
          total++;
        }
        if (columns.length > 0) result = { columns, rows, total };
      } finally {
        stmt.free();
      }
    }
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    db.close();
  }
}

/**
 * El error de SQLite (en inglés) con una pista en español de los más comunes al empezar. El mensaje original va
 * igual: es el que se busca en internet.
 */
export function explainError(message: string): string {
  const table = /^no such table: (.+)$/.exec(message);
  if (table) return `No existe la tabla «${table[1]}». Mira los nombres en «Las tablas del caso».`;
  const column = /^no such column: (.+)$/.exec(message);
  if (column) return `No existe la columna «${column[1]}» en las tablas de la consulta. Si es un texto, va entre comillas simples: 'así'.`;
  const near = /^near "(.*)": syntax error$/.exec(message);
  if (near) return `SQL no entiende lo que hay cerca de «${near[1]}». Revisa comas, comillas y paréntesis.`;
  const token = /^unrecognized token: "(.*)"$/.exec(message);
  if (token) return `SQL no reconoce «${token[1]}». Si es un texto, ciérralo con otra comilla simple.`;
  if (/^incomplete input$/.test(message)) return 'La consulta quedó a medias: falta cerrar algo (una comilla, un paréntesis) o terminarla.';
  if (/^ambiguous column name: /.test(message)) return 'Esa columna está en más de una tabla: di de cuál, con `tabla.columna`.';
  return 'SQLite no pudo correr la consulta.';
}
