// Los casos del Misterio SQL corridos en SQLite de verdad: la base se arma, las tablas que ve el jugador son las de la
// base, la solución da exactamente a quien hay que acusar y, en cada caso, con una pista menos quedan sospechosos de más.

import { beforeAll, describe, expect, it } from 'vitest';
import type { SqlJsStatic } from 'sql.js';
import { loadSql } from '../../test/sql';
import { CASES, HOW_TO } from './cases';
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

      it('el ejemplo de «Cómo se juega» corre en su base y trae filas (es el mismo para los tres casos)', () => {
        const example = /```sql\n([\s\S]*?)\n```/.exec(HOW_TO)?.[1];
        expect(example).toBeDefined();
        expect(rows(c, example!).length).toBeGreaterThan(0);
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

/** Los sospechosos con todas las pistas y con cada par de ellas: cada pista es una condición sobre `t` (tripulantes). */
const suspects = (c: MisterioDef, clues: string[]) => {
  const query = (picked: string[]) => names(c, `SELECT t.nombre FROM tripulantes AS t WHERE ${picked.join(' AND ')}`);
  return { all: query(clues), withoutEach: clues.map((_, i) => query(clues.filter((__, j) => j !== i))) };
};

describe('La muestra perdida', () => {
  const c = CASES.find((x) => x.id === 'muestra-perdida')!;
  const LAB = "EXISTS (SELECT 1 FROM accesos AS a WHERE a.tripulante_id = t.id AND a.puerta = 'Laboratorio' AND a.hora BETWEEN '13:00' AND '15:00')";
  const FREEZER = "EXISTS (SELECT 1 FROM permisos AS p WHERE p.tripulante_id = t.id AND p.permiso = 'Congelador')";
  const SHIFT = "t.turno = 'Tarde'";

  it('es de dificultad media y su solución une las tres tablas', () => {
    expect(c.difficulty).toBe(2);
    for (const table of ['accesos', 'tripulantes', 'permisos']) expect(c.solution).toContain(table);
    expect(c.solution.match(/\bJOIN\b/g)).toHaveLength(2);
  });

  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const { all, withoutEach } = suspects(c, [LAB, FREEZER, SHIFT]);
    expect(all).toEqual(['Fernanda Ortiz']);
    expect(withoutEach).toEqual([
      ['Fernanda Ortiz', 'Helena Quiroga'],
      ['Daniel Ibáñez', 'Fernanda Ortiz'],
      ['Esteban Lagos', 'Fernanda Ortiz'],
    ]);
  });

  it('el permiso del Laboratorio abre la puerta, no el congelador: quien solo tiene ese no fue', () => {
    expect(names(c, `SELECT t.nombre FROM tripulantes AS t WHERE ${LAB} AND ${SHIFT} AND EXISTS (SELECT 1 FROM permisos AS p WHERE p.tripulante_id = t.id AND p.permiso = 'Laboratorio')`)).toEqual([
      'Daniel Ibáñez',
      'Fernanda Ortiz',
    ]);
  });
});

describe('El registro borrado', () => {
  const c = CASES.find((x) => x.id === 'registro-borrado')!;
  const SESSION = "EXISTS (SELECT 1 FROM sesiones AS s WHERE s.tripulante_id = t.id AND s.consola = 'C2' AND s.inicio <= '21:40' AND s.fin >= '21:40')";
  const LIED =
    "NOT EXISTS (SELECT 1 FROM declaraciones AS d JOIN accesos AS a ON a.tripulante_id = d.tripulante_id AND a.puerta = d.lugar WHERE d.tripulante_id = t.id AND a.hora BETWEEN '21:00' AND '22:00')";
  const OVER_QUOTA = '(SELECT count(*) FROM mensajes AS m WHERE m.remitente_id = t.id) > 4';

  it('es difícil: su solución une cinco tablas, cuenta mensajes y busca un acceso que no está', () => {
    expect(c.difficulty).toBe(3);
    for (const table of ['tripulantes', 'sesiones', 'declaraciones', 'accesos', 'mensajes']) expect(c.solution).toContain(table);
    expect(c.solution).toMatch(/\bcount\(\*\)/);
    expect(c.solution).toMatch(/\bNOT EXISTS\b/);
  });

  it('todos declararon dónde estaban', () => {
    expect(rows(c, 'SELECT count(*) FROM tripulantes WHERE id NOT IN (SELECT tripulante_id FROM declaraciones)')).toEqual([[0]]);
  });

  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const { all, withoutEach } = suspects(c, [SESSION, LIED, OVER_QUOTA]);
    expect(all).toEqual(['Irene Mora']);
    expect(withoutEach).toEqual([
      ['Irene Mora', 'Joaquín Núñez'],
      ['Alma Contreras', 'Irene Mora'],
      ['Damián Farías', 'Irene Mora'],
    ]);
  });

  it('las trampas de cada pista dan otra respuesta: la sesión que ya terminó, «4 o más» y la puerta fuera de la hora', () => {
    // Con solo la hora de inicio entra Joaquín, cuya sesión terminó a las 21:35.
    const startedBefore = "EXISTS (SELECT 1 FROM sesiones AS s WHERE s.tripulante_id = t.id AND s.consola = 'C2' AND s.inicio <= '21:40')";
    expect(suspects(c, [startedBefore, LIED, OVER_QUOTA]).all).toEqual(['Irene Mora', 'Joaquín Núñez']);
    // La cuota es 4: Damián mandó justo 4, así que no se pasó; con «4 o más» entra él también.
    expect(names(c, 'SELECT t.nombre FROM tripulantes AS t WHERE (SELECT count(*) FROM mensajes AS m WHERE m.remitente_id = t.id) = 4')).toEqual([
      'Clara Espinoza',
      'Damián Farías',
      'Leonel Pizarro',
    ]);
    expect(suspects(c, [SESSION, LIED, OVER_QUOTA.replace('> 4', '>= 4')]).all).toEqual(['Damián Farías', 'Irene Mora']);
    // Sin la hora, Irene parece decir la verdad: abrió el Gimnasio, pero a las 22:05.
    const anyTime = 'NOT EXISTS (SELECT 1 FROM declaraciones AS d JOIN accesos AS a ON a.tripulante_id = d.tripulante_id AND a.puerta = d.lugar WHERE d.tripulante_id = t.id)';
    expect(suspects(c, [SESSION, anyTime, OVER_QUOTA]).all).toEqual([]);
  });

  it('la mentira también se encuentra con NOT IN, lo que enseña la pista de SQL', () => {
    const notIn =
      "t.id NOT IN (SELECT d.tripulante_id FROM declaraciones AS d JOIN accesos AS a ON a.tripulante_id = d.tripulante_id AND a.puerta = d.lugar WHERE a.hora BETWEEN '21:00' AND '22:00')";
    expect(suspects(c, [SESSION, notIn, OVER_QUOTA]).all).toEqual(['Irene Mora']);
  });
});
