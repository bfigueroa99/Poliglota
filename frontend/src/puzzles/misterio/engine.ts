// Correr una consulta del jugador sobre la base de un caso, con SQLite de verdad (sql.js). Sin DOM ni worker: lo usan el
// worker de la app (sql.worker.ts) y las pruebas, que corren sql.js en Node.

import type { Database, SqlJsStatic, SqlValue, Statement } from 'sql.js';

/** Las filas que se muestran como mucho: una consulta sin filtro sobre un cruce de tablas puede traer miles. */
export const MAX_ROWS = 200;
/** Los caracteres de una celda que se muestran: un `zeroblob` o un `printf` enorme trae megas en una sola. */
export const MAX_CELL = 1000;
/** Los caracteres de todo el resultado: pasado esto se dejan de guardar filas (se siguen contando). Mandar y dibujar
 *  megas de texto congelaba la página aun después de que la consulta terminara. */
export const MAX_RESULT_CHARS = 200_000;

/**
 * Lo que no se deja correr: ATTACH y VACUUM INTO escriben archivos en el sistema de archivos del worker, que se
 * reutiliza entre consultas; con eso una consulta le dejaría datos a la siguiente y la memoria crecería sin tope.
 * DETACH va con ATTACH. Se mira el comienzo de cada sentencia, después de los comentarios.
 */
const FORBIDDEN = /^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*(ATTACH|DETACH|VACUUM)\b/i;

export type Cell = string | number | null;

export interface QueryResult {
  columns: string[];
  /** Hasta `MAX_ROWS` filas. */
  rows: Cell[][];
  /** Todas las filas que devolvió la consulta. */
  total: number;
  /** Se recortaron celdas largas, o se dejaron de guardar filas por el tope de caracteres. */
  clipped: boolean;
}

export type QueryOutcome =
  /** `result` es null si ninguna sentencia devuelve columnas (por ejemplo, un UPDATE). */
  | { ok: true; result: QueryResult | null }
  /** `local`: el mensaje es nuestro, en español, y no de SQLite; `timedOut`: se cortó por tiempo. */
  | { ok: false; error: string; timedOut?: boolean; local?: boolean };

const cell = (v: SqlValue): Cell => {
  if (v instanceof Uint8Array) return `[${v.length} bytes]`;
  return typeof v === 'string' && v.length > MAX_CELL ? `${v.slice(0, MAX_CELL)}…` : v;
};

/** El largo de una celda tal como se va a mostrar. */
const size = (c: Cell) => (c === null ? 4 : String(c).length);

/** Una sentencia que no se deja correr: el mensaje es nuestro y va tal cual. */
class NotAllowed extends Error {}

/** Corre una sentencia ya preparada y guarda sus filas; null si no devuelve columnas (por ejemplo, un UPDATE). */
function collect(stmt: Statement, maxRows: number): QueryResult | null {
  const forbidden = FORBIDDEN.exec(stmt.getSQL());
  if (forbidden) throw new NotAllowed(`${forbidden[1].toUpperCase()} no se puede usar aquí: cada corrida trabaja solo con su propia base.`);
  const columns = stmt.getColumnNames();
  const rows: Cell[][] = [];
  let total = 0;
  let chars = 0;
  let clipped = false;
  while (stmt.step()) {
    total++;
    if (rows.length >= maxRows || chars > MAX_RESULT_CHARS) {
      if (rows.length < maxRows) clipped = true;
      continue;
    }
    const raw = stmt.get();
    const row = raw.map(cell);
    if (row.some((c, i) => c !== raw[i] && !(raw[i] instanceof Uint8Array))) clipped = true;
    chars += row.reduce<number>((n, c) => n + size(c), 0);
    if (chars > MAX_RESULT_CHARS) {
      clipped = true;
      continue;
    }
    rows.push(row);
  }
  return columns.length > 0 ? { columns, rows, total, clipped } : null;
}

export interface ScriptRun {
  /** Lo que devolvió cada sentencia con columnas, en orden, con su texto. */
  results: { sql: string; result: QueryResult }[];
  /** Cuántas sentencias corrieron. */
  statements: number;
  /** El error que cortó la corrida, con la línea donde empieza la sentencia. */
  error: { message: string; local: boolean; line: number } | null;
}

/** Corre las sentencias de un texto sobre una base abierta, hasta la primera que falla. */
export function runStatements(db: Database, sql: string, maxRows = MAX_ROWS): ScriptRun {
  const run: ScriptRun = { results: [], statements: 0, error: null };
  const statements = db.iterateStatements(sql);
  // Dónde empieza lo que se está corriendo: para decir la línea de la sentencia que falla.
  let rest = sql;
  try {
    for (const stmt of statements) {
      try {
        const result = collect(stmt, maxRows);
        if (result) run.results.push({ sql: stmt.getSQL(), result });
        run.statements++;
      } finally {
        stmt.free();
      }
      rest = statements.getRemainingSQL();
    }
  } catch (e) {
    // Los espacios y comentarios de antes no son de la sentencia.
    const skipped = /^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/.exec(rest)![0].length;
    const line = sql.slice(0, sql.length - rest.length + skipped).split('\n').length;
    run.error = { message: e instanceof Error ? e.message : String(e), local: e instanceof NotAllowed, line };
  }
  return run;
}

/**
 * Arma la base del caso, corre la consulta y la cierra: cada consulta empieza de la base intacta, así un DELETE o un DROP
 * no cambia la verdad del caso. Si la consulta trae varias sentencias, se muestra la última que devuelve columnas.
 */
export function runQuery(SQL: SqlJsStatic, setup: string, query: string, maxRows = MAX_ROWS): QueryOutcome {
  const db = new SQL.Database();
  try {
    db.run(setup);
    const { results, error } = runStatements(db, query, maxRows);
    if (error) return error.local ? { ok: false, error: error.message, local: true } : { ok: false, error: error.message };
    return { ok: true, result: results.at(-1)?.result ?? null };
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
export function explainError(message: string, where = 'en «Las tablas del caso»'): string {
  const table = /^no such table: (.+)$/.exec(message);
  if (table) return `No existe la tabla «${table[1]}». Mira los nombres ${where}.`;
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
