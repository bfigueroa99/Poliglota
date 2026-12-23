// Los casos del Misterio SQL corridos en SQLite de verdad: la base se arma, las tablas que ve el jugador son las de la
// base, la solución da exactamente a quien hay que acusar y, en cada caso, con una pista menos quedan sospechosos de más.

import { beforeAll, describe, expect, it } from 'vitest';
import type { SqlJsStatic } from 'sql.js';
import { loadSql } from '../../test/sql';
import { CASES } from './cases';
import { runQuery, type Cell } from './engine';
import { CASE_LIST } from './list';
import type { MisterioDef } from './types';

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await loadSql();
});

const rows = (c: MisterioDef, query: string): Cell[][] => {
  const out = runQuery(SQL, c.setup, query);
  if (!out.ok) throw new Error(`${c.id}: ${out.error}`);
  return out.result?.rows ?? [];
};
/** Los nombres distintos de la primera columna. */
const names = (c: MisterioDef, query: string) => [...new Set(rows(c, query).map((r) => r[0]))].sort();

describe('los casos', () => {
  it('la lista liviana del catálogo calza con los casos, de fácil a difícil', () => {
    expect(CASE_LIST.map((p) => ({ id: p.id, title: p.title, difficulty: p.difficulty }))).toEqual(
      CASES.map((c) => ({ id: c.id, title: c.title, difficulty: c.difficulty })),
    );
    const levels = CASES.map((c) => c.difficulty);
    expect(levels).toEqual([...levels].sort());
  });

  for (const c of CASES) {
    describe(c.id, () => {
      it('las tablas que ve el jugador son las de la base, con sus columnas en orden', () => {
        expect(names(c, "SELECT name FROM sqlite_master WHERE type = 'table'")).toEqual(c.tables.map((t) => t.name).sort());
        for (const t of c.tables) expect(rows(c, `SELECT name FROM pragma_table_info('${t.name}')`).map((r) => r[0]), t.name).toEqual(t.columns);
      });

      it('la solución une tablas y da exactamente a quien hay que acusar', () => {
        expect(c.solution).toMatch(/\bJOIN\b/);
        expect(names(c, c.solution)).toEqual([c.answer]);
      });

      it('el editor se abre con una consulta que corre', () => {
        expect(runQuery(SQL, c.setup, c.starter).ok).toBe(true);
      });
    });
  }
});

describe('El tanque vacío', () => {
  const c = CASES.find((x) => x.id === 'tanque-vacio')!;
  const FROM = 'SELECT t.nombre FROM accesos AS a JOIN tripulantes AS t ON t.id = a.tripulante_id WHERE';
  const DOOR = "a.puerta = 'Tanque B'";
  const WINDOW = "a.hora BETWEEN '02:00' AND '04:00'";
  const AREA = "t.area = 'Ingeniería'";

  it('con las tres pistas queda una persona; con dos, quedan sospechosos de más', () => {
    expect(names(c, `${FROM} ${DOOR} AND ${WINDOW} AND ${AREA}`)).toEqual(['Elena Torres']);
    expect(names(c, `${FROM} ${DOOR} AND ${WINDOW}`)).toEqual(['Carla Méndez', 'Elena Torres', 'Gloria Pinto']);
    expect(names(c, `${FROM} ${DOOR} AND ${AREA}`)).toEqual(['Bruno Salas', 'Elena Torres']);
    expect(names(c, `${FROM} ${WINDOW} AND ${AREA}`)).toEqual(['Elena Torres', 'Inés Rojas']);
  });

  it('el registro de accesos no trae nombres: sin unirlo a tripulantes no se sabe quién fue', () => {
    expect(c.tables.find((t) => t.name === 'accesos')?.columns).not.toContain('nombre');
  });
});
