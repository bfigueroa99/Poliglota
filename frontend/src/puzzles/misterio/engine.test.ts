// Correr consultas sobre la base de un caso con SQLite de verdad (sql.js en Node): lo que se muestra, el tope de filas,
// que cada consulta empiece de la base intacta y los errores con su pista en español.

import { beforeAll, describe, expect, it } from 'vitest';
import type { SqlJsStatic } from 'sql.js';
import { loadSql } from '../../test/sql';
import { explainError, runQuery } from './engine';

const SETUP = `CREATE TABLE t (id INTEGER PRIMARY KEY, nombre TEXT, nota REAL, foto BLOB);
INSERT INTO t VALUES (1, 'Ada', 6.5, NULL), (2, 'Bruno', NULL, x'0102');`;

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await loadSql();
});

describe('runQuery', () => {
  it('devuelve las columnas y las filas, con NULL como null y un BLOB como su tamaño', () => {
    expect(runQuery(SQL, SETUP, 'SELECT nombre, nota, foto FROM t ORDER BY id')).toEqual({
      ok: true,
      result: { columns: ['nombre', 'nota', 'foto'], rows: [['Ada', 6.5, null], ['Bruno', null, '[2 bytes]']], total: 2 },
    });
  });

  it('una consulta sin filas trae sus columnas y total 0; una sin columnas (un UPDATE) no trae resultado', () => {
    expect(runQuery(SQL, SETUP, "SELECT nombre FROM t WHERE nombre = 'Nadie'")).toEqual({ ok: true, result: { columns: ['nombre'], rows: [], total: 0 } });
    expect(runQuery(SQL, SETUP, "UPDATE t SET nombre = 'X'")).toEqual({ ok: true, result: null });
  });

  it('con varias sentencias muestra la última que devuelve columnas', () => {
    const out = runQuery(SQL, SETUP, "SELECT 1 AS a; DELETE FROM t WHERE id = 1; SELECT count(*) AS n FROM t;");
    expect(out).toEqual({ ok: true, result: { columns: ['n'], rows: [[1]], total: 1 } });
  });

  it('cada consulta empieza de la base intacta: un DELETE o un DROP no cambia la siguiente', () => {
    expect(runQuery(SQL, SETUP, 'DELETE FROM t; DROP TABLE t;').ok).toBe(true);
    expect(runQuery(SQL, SETUP, 'SELECT count(*) FROM t')).toMatchObject({ ok: true, result: { rows: [[2]] } });
  });

  it('muestra hasta el tope de filas, pero cuenta todas', () => {
    const out = runQuery(SQL, SETUP, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 450) SELECT i FROM n', 200);
    expect(out.ok && out.result?.rows).toHaveLength(200);
    expect(out.ok && out.result?.total).toBe(450);
  });

  it('un error trae el mensaje de SQLite', () => {
    expect(runQuery(SQL, SETUP, 'SELECT * FROM tripulantes')).toEqual({ ok: false, error: 'no such table: tripulantes' });
    expect(runQuery(SQL, SETUP, 'SELEC nombre FROM t')).toEqual({ ok: false, error: 'near "SELEC": syntax error' });
  });
});

describe('explainError', () => {
  it('da una pista en español para los errores de quien empieza', () => {
    expect(explainError('no such table: tripulante')).toBe('No existe la tabla «tripulante». Mira los nombres en «Las tablas del caso».');
    // Un texto sin comillas: SQLite lo lee como el nombre de una columna.
    expect(explainError('no such column: Ingeniería')).toContain("va entre comillas simples: 'así'");
    expect(explainError('near "FORM": syntax error')).toBe('SQL no entiende lo que hay cerca de «FORM». Revisa comas, comillas y paréntesis.');
    expect(explainError('unrecognized token: "\'Ada"')).toBe("SQL no reconoce «'Ada». Si es un texto, ciérralo con otra comilla simple.");
    expect(explainError('incomplete input')).toContain('quedó a medias');
    expect(explainError('ambiguous column name: id')).toContain('`tabla.columna`');
    expect(explainError('UNIQUE constraint failed: t.id')).toBe('SQLite no pudo correr la consulta.');
  });

  it('las pistas calzan con los mensajes que da SQLite de verdad', () => {
    const error = (q: string) => {
      const out = runQuery(SQL, SETUP, q);
      return out.ok ? '' : explainError(out.error);
    };
    expect(error('SELECT * FROM tripulante')).toMatch(/^No existe la tabla/);
    expect(error('SELECT * FROM t WHERE nombre = Ada')).toMatch(/^No existe la columna «Ada»/);
    expect(error('SELECT * FORM t')).toMatch(/^SQL no entiende lo que hay cerca de «FORM»/);
    expect(error("SELECT * FROM t WHERE nombre = 'Ada")).toMatch(/^SQL no reconoce «'Ada»/);
    expect(error('SELECT * FROM t WHERE')).toMatch(/^La consulta quedó a medias/);
    expect(error('SELECT id FROM t AS a JOIN t AS b ON a.id = b.id')).toMatch(/^Esa columna está en más de una tabla/);
  });
});
