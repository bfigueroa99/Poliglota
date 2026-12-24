// El corredor de los talleres de SQL, con SQLite de verdad: lo que ven las pruebas de un paso y cómo se dice un error.

import { describe, expect, it } from 'vitest';
import { loadSql } from '../test/sql';
import { SQL_WORKSHOPS } from './content/sql';
import { columnsAre, gradeStep, lastResult, printed, probe, refused, rowsAre, sqlOnly } from './grade';
import { resultLines, runSqlStep } from './sql';

const SQL = await loadSql();
const TABLA = "CREATE TABLE t (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);\nINSERT INTO t VALUES (1, 'uno'), (2, 'dos');\n";

describe('el corredor de SQL', () => {
  it('junta lo que devolvió cada consulta y lo escribe en columnas, con los números a la derecha', () => {
    const run = runSqlStep(SQL, `${TABLA}SELECT id * 50 AS n, nombre FROM t;\nSELECT COUNT(*) AS total FROM t;`);
    expect(run.error).toBeNull();
    expect(run.sql!.results).toHaveLength(2);
    expect(rowsAre(lastResult(run), [[2]])).toBe(true);
    expect(printed(run)).toEqual(['  n | nombre', '----+-------', ' 50 | uno', '100 | dos', '', 'total', '-----', '    2']);
  });

  it('un programa sin consultas dice que corrió, y uno vacío no dice nada', () => {
    expect(printed(runSqlStep(SQL, TABLA))).toEqual(['Listo: 2 sentencias, sin filas que mostrar.']);
    expect(printed(runSqlStep(SQL, '-- nada\n'))).toEqual([]);
  });

  it('un error dice la línea de su sentencia, con la pista en español y lo que dice SQLite; lo de antes se ve', () => {
    const run = runSqlStep(SQL, `${TABLA}SELECT id FROM t;\n\n-- la que falla\nSELECT id\nFROM te;`);
    expect(run.error).toBe('Línea 6: No existe la tabla «te». Mira los nombres en tus CREATE TABLE. SQLite dice: no such table: te');
    expect(printed(run)).toContain('id');
    expect(run.sql).toBeUndefined();
    // Una que se prepara bien y falla al correr.
    expect(runSqlStep(SQL, `${TABLA}INSERT INTO t VALUES (1, 'otro');`).error).toMatch(/^Línea 3: .*UNIQUE constraint failed: t\.id$/);
  });

  it('las consultas del paso ven la base como quedó, y ninguna la cambia para la siguiente', () => {
    const run = runSqlStep(SQL, TABLA, { probes: ['DELETE FROM t; SELECT COUNT(*) FROM t;', 'SELECT COUNT(*) FROM t;', 'INSERT INTO t VALUES (3, NULL);'] });
    expect(rowsAre(probe(run, 0), [[0]])).toBe(true);
    expect(rowsAre(probe(run, 1), [[2]])).toBe(true);
    expect(probe(run, 2)).toBeUndefined();
    expect([0, 1, 2].map((i) => refused(run, i))).toEqual([false, false, true]);
  });

  it('la última consulta se vuelve a correr con otros datos: una respuesta escrita a mano se nota', () => {
    const again = "INSERT INTO t VALUES (3, 'tres');";
    expect(rowsAre(runSqlStep(SQL, `${TABLA}SELECT COUNT(*) FROM t;`, { again }).sql!.again, [[3]])).toBe(true);
    expect(rowsAre(runSqlStep(SQL, `${TABLA}SELECT 2;`, { again }).sql!.again, [[3]])).toBe(false);
    expect(runSqlStep(SQL, TABLA, { again }).sql!.again).toBeNull();
  });

  it('las claves foráneas se revisan, y ATTACH no se deja correr', () => {
    const run = runSqlStep(SQL, `${TABLA}CREATE TABLE u (t_id INTEGER REFERENCES t (id));`, { probes: ['INSERT INTO u VALUES (9);'] });
    expect(refused(run, 0)).toBe(true);
    expect(runSqlStep(SQL, "ATTACH 'x.db' AS x;").error).toBe('Línea 1: ATTACH no se puede usar aquí: cada corrida trabaja solo con su propia base.');
  });

  it('una regla que deshace la transacción entera cuenta como un rechazo, y las consultas siguientes corren', () => {
    const run = runSqlStep(SQL, 'CREATE TABLE t (nombre TEXT NOT NULL ON CONFLICT ROLLBACK);', { probes: ['INSERT INTO t VALUES (NULL);', "INSERT INTO t VALUES ('a'); SELECT COUNT(*) FROM t;"] });
    expect(run.error).toBeNull();
    expect(refused(run, 0)).toBe(true);
    expect(rowsAre(probe(run, 1), [[1]])).toBe(true);
  });

  it.each([
    ['bodega', 'retiros'],
    ['horas', 'vuelos'],
  ])('en «%s», una tabla `%s` sin clave primaria no pasa', (id, table) => {
    const step = SQL_WORKSHOPS.find((w) => w.id.includes(id))!.steps.find((s) => s.solution.includes(`TABLE ${table}`))!;
    const at = step.solution.indexOf(`TABLE ${table}`);
    const weak = step.solution.slice(0, at) + step.solution.slice(at).replace('id INTEGER PRIMARY KEY', 'id INTEGER');
    expect(weak).not.toBe(step.solution);
    const failed = (code: string) => gradeStep(step, runSqlStep(SQL, code, step.inspect), code).filter((r) => !r.passed).length;
    expect([failed(step.solution), failed(weak)]).toEqual([0, 1]);
  });

  it('con una transacción abierta también se puede mirar', () => {
    const run = runSqlStep(SQL, `${TABLA}BEGIN;\nDELETE FROM t;`, { probes: ['SELECT COUNT(*) FROM t;'] });
    expect(run.error).toBeNull();
    expect(rowsAre(probe(run, 0), [[0]])).toBe(true);
  });
});

describe('las ayudas para comparar', () => {
  const r = { columns: ['Nombre', 'n'], rows: [['a', 1], ['b', null], ['a', 1]], total: 3, clipped: false };

  it('las filas, con repetidas y sin contar el orden salvo que se pida', () => {
    expect(rowsAre(r, [['b', null], ['a', 1], ['a', 1]])).toBe(true);
    expect(rowsAre(r, [['b', null], ['a', 1], ['a', 1]], true)).toBe(false);
    expect(rowsAre(r, [['a', 1], ['b', null], ['b', null]])).toBe(false);
    expect(rowsAre(r, [['a', 1], ['b', null]])).toBe(false);
    expect(rowsAre({ ...r, rows: [[0.1 + 0.2]], total: 1 }, [[0.3]])).toBe(true);
    expect(rowsAre(undefined, [])).toBe(false);
  });

  it('las columnas, sin contar mayúsculas; el código, sin comentarios ni textos', () => {
    expect(columnsAre(r, ['nombre', 'N'])).toBe(true);
    expect(columnsAre(r, ['n', 'nombre'])).toBe(false);
    expect(sqlOnly("select 'where; ''x''' -- join\n from  t /* group\nby */;")).toBe("SELECT '' FROM T ;");
  });

  it('en la consola, un texto largo se corta, un NULL se ve y se dice cuando no hay filas', () => {
    expect(resultLines({ columns: ['x'], rows: [['a'.repeat(40)], [null]], total: 2, clipped: false }).slice(2)).toEqual([`${'a'.repeat(23)}…`, 'NULL']);
    expect(resultLines({ columns: ['x'], rows: [], total: 0, clipped: false }).at(-1)).toBe('(ninguna fila)');
  });
});
