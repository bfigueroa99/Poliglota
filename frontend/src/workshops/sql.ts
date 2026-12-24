// El corredor de los talleres de SQL: corre el programa sobre una base vacía, con SQLite de verdad (sql.js), y junta lo que
// las pruebas miran: lo que devolvió cada consulta, lo que contestan las consultas del paso y qué da la última consulta
// del jugador con otros datos. Sin DOM ni worker: lo usan el worker de SQL (puzzles/misterio/sql.worker.ts) y las pruebas.

import type { SqlJsStatic } from 'sql.js';
import { outputCollector } from '../puzzles/codigo/run';
import { explainError, runStatements, type Cell, type QueryOutcome, type QueryResult } from '../puzzles/misterio/engine';
import type { Inspect, StepRun } from './types';

/** Lo ancho de una columna en la consola. */
const MAX_COLUMN = 24;

const shown = (c: Cell) => {
  const text = c === null ? 'NULL' : String(c).replace(/\s+/g, ' ');
  return text.length > MAX_COLUMN ? `${text.slice(0, MAX_COLUMN - 1)}…` : text;
};

/** Un resultado como lo muestra la consola de SQLite: los nombres, una línea y las filas, en columnas parejas. */
export function resultLines(r: QueryResult): string[] {
  const table = [r.columns.map(shown), ...r.rows.map((row) => row.map(shown))];
  const widths = r.columns.map((_, i) => Math.max(...table.map((row) => row[i].length)));
  // Los números van a la derecha, como en una planilla.
  const right = r.columns.map((_, i) => r.rows.some((row) => typeof row[i] === 'number'));
  const line = (row: string[]) => row.map((c, i) => (right[i] ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join(' | ').trimEnd();
  const [head, ...rows] = table;
  const lines = [line(head), widths.map((w) => '-'.repeat(w)).join('-+-'), ...rows.map(line)];
  if (r.total === 0) lines.push('(ninguna fila)');
  if (r.total > r.rows.length) lines.push(`(${r.rows.length} de ${r.total} filas)`);
  return lines;
}

export function runSqlStep(SQL: SqlJsStatic, code: string, inspect: Inspect = {}): StepRun {
  const { output, write } = outputCollector();
  const db = new SQL.Database();
  try {
    // SQLite revisa las claves foráneas solo si se le pide.
    db.run('PRAGMA foreign_keys = ON;');
    const run = runStatements(db, code);
    run.results.forEach(({ result }, i) => {
      if (i > 0) write('out', '');
      for (const line of resultLines(result)) write('out', line);
    });
    const { error } = run;
    if (error) {
      const why = error.local ? error.message : `${explainError(error.message, 'en tus CREATE TABLE')} SQLite dice: ${error.message}`;
      return { output, error: `Línea ${error.line}: ${why}`, vars: {}, calls: [] };
    }
    if (run.results.length === 0 && run.statements > 0) write('out', `Listo: ${run.statements === 1 ? '1 sentencia' : `${run.statements} sentencias`}, sin filas que mostrar.`);
    /** Corre algo sobre la base y la deja como estaba. */
    const aside = (sql: string): QueryOutcome => {
      db.run('SAVEPOINT prueba;');
      try {
        const r = runStatements(db, sql);
        return r.error ? { ok: false, error: r.error.message } : { ok: true, result: r.results.at(-1)?.result ?? null };
      } finally {
        // Una regla con `ON CONFLICT ROLLBACK` deshace la transacción entera, y el savepoint se va con ella: la base ya
        // quedó como estaba.
        try {
          db.run('ROLLBACK TO prueba; RELEASE prueba;');
        } catch {
          /* no queda nada que deshacer */
        }
      }
    };
    const last = run.results.at(-1)?.sql;
    const again = inspect.again && last ? aside(`${inspect.again}\n${last}`) : null;
    return {
      output,
      error: null,
      vars: {},
      calls: [],
      sql: { results: run.results.map((r) => r.result), probes: (inspect.probes ?? []).map(aside), again: again?.ok ? again.result : null },
    };
  } catch (e) {
    // Una transacción que el programa dejó abierta, por ejemplo.
    return { output, error: `SQLite dice: ${e instanceof Error ? e.message : String(e)}`, vars: {}, calls: [] };
  } finally {
    db.close();
  }
}
