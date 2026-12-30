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

      it('el ejemplo de «Cómo se juega» corre en su base y trae filas (es el mismo para todos los casos)', () => {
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

describe('La nota anónima', () => {
  const c = CASES.find((x) => x.id === 'nota-anonima')!;
  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const DINER = "EXISTS (SELECT 1 FROM accesos AS a WHERE a.tripulante_id = t.id AND a.puerta = 'Comedor' AND a.hora >= '22:00')";
    const { all, withoutEach } = suspects(c, ["t.nombre LIKE 'M%'", 't.cubierta = 3', DINER]);
    expect(all).toEqual(['Marta Olea']);
    expect(withoutEach).toEqual([
      ['Marta Olea', 'Nicolás Araya'],
      ['Marta Olea', 'Mateo Bravo'],
      ['Marta Olea', 'Miriam Castro'],
    ]);
  });
});

describe('La mochila olvidada', () => {
  const c = CASES.find((x) => x.id === 'mochila-olvidada')!;
  const FROM = 'SELECT t.nombre FROM mochilas AS m JOIN tripulantes AS t ON t.id = m.tripulante_id JOIN accesos AS a ON a.tripulante_id = t.id WHERE';
  const COLOR = "m.color = 'Verde'";
  const WEIGHT = 'm.kilos > 8';
  const DOCK = "a.puerta = 'Muelle' AND a.hora < '08:00'";

  it('con las tres pistas queda una persona; con dos, quedan sospechosos de más', () => {
    expect(names(c, `${FROM} ${COLOR} AND ${WEIGHT} AND ${DOCK}`)).toEqual(['Daniela Figueroa']);
    expect(names(c, `${FROM} ${WEIGHT} AND ${DOCK}`)).toEqual(['Abel Cárdenas', 'Cristóbal Elgueta', 'Daniela Figueroa']);
    expect(names(c, `${FROM} ${COLOR} AND ${DOCK}`)).toEqual(['Abel Cárdenas', 'Daniela Figueroa']);
    expect(names(c, `${FROM} ${COLOR} AND ${WEIGHT}`)).toEqual(['Bárbara Donoso', 'Daniela Figueroa']);
  });

  it('la trampa del epílogo: Abel tiene una verde y una pesada, pero no son la misma', () => {
    const bag = (cond: string) => `EXISTS (SELECT 1 FROM mochilas AS m WHERE m.tripulante_id = t.id AND ${cond})`;
    const early = `EXISTS (SELECT 1 FROM accesos AS a WHERE a.tripulante_id = t.id AND ${DOCK})`;
    expect(suspects(c, [bag(COLOR), bag(WEIGHT), early]).all).toEqual(['Abel Cárdenas', 'Daniela Figueroa']);
  });
});

describe('Raciones de más', () => {
  const c = CASES.find((x) => x.id === 'raciones-de-mas')!;
  const total = (cond: string) => `(SELECT sum(r.cantidad) FROM retiros AS r WHERE r.tripulante_id = t.id AND r.producto = 'Chocolate') ${cond}`;
  const AREA = "t.area = 'Navegación'";
  const NIGHT = "EXISTS (SELECT 1 FROM accesos AS a WHERE a.tripulante_id = t.id AND a.puerta = 'Bodega' AND a.hora BETWEEN '00:00' AND '05:00')";

  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const { all, withoutEach } = suspects(c, [total('> 10'), AREA, NIGHT]);
    expect(all).toEqual(['Amparo Lillo']);
    expect(withoutEach).toEqual([
      ['Amparo Lillo', 'Cecilia Neira'],
      ['Amparo Lillo', 'Boris Muñoz'],
      ['Amparo Lillo', 'Dante Olguín'],
    ]);
  });

  it('las trampas del epílogo: ningún retiro pasa de 10, «10 o más» y sumar el café dan a alguien de más', () => {
    expect(rows(c, 'SELECT count(*) FROM retiros WHERE cantidad > 10')).toEqual([[0]]);
    expect(suspects(c, [total('>= 10'), AREA, NIGHT]).all).toEqual(['Amparo Lillo', 'Cecilia Neira']);
    const everything = '(SELECT sum(r.cantidad) FROM retiros AS r WHERE r.tripulante_id = t.id) > 10';
    expect(suspects(c, [everything, AREA, NIGHT]).all).toEqual(['Amparo Lillo', 'Cecilia Neira']);
  });
});

describe('El apagón general', () => {
  const c = CASES.find((x) => x.id === 'apagon-general')!;
  const DOOR = "EXISTS (SELECT 1 FROM accesos AS a WHERE a.tripulante_id = t.id AND a.puerta = 'Generador' AND a.hora BETWEEN '20:00' AND '21:00')";
  const AREA = "t.area = 'Ingeniería'";
  const ABSENT = 'NOT EXISTS (SELECT 1 FROM asistencias AS s WHERE s.tripulante_id = t.id)';

  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const { all, withoutEach } = suspects(c, [DOOR, AREA, ABSENT]);
    expect(all).toEqual(['Berta Silva']);
    expect(withoutEach).toEqual([
      ['Berta Silva', 'Dora Ulloa'],
      ['Berta Silva', 'Ciro Toledo'],
      ['Aldo Riquelme', 'Berta Silva'],
    ]);
  });

  it('la trampa del epílogo: con NOT IN no sale nadie por el NULL, y sacándolo sí', () => {
    expect(suspects(c, [DOOR, AREA, 't.id NOT IN (SELECT tripulante_id FROM asistencias)']).all).toEqual([]);
    expect(suspects(c, [DOOR, AREA, 't.id NOT IN (SELECT tripulante_id FROM asistencias WHERE tripulante_id IS NOT NULL)']).all).toEqual(['Berta Silva']);
  });
});

describe('La tarjeta clonada', () => {
  const c = CASES.find((x) => x.id === 'tarjeta-clonada')!;
  const twice = (cond: string) =>
    `EXISTS (SELECT 1 FROM accesos AS a JOIN accesos AS b ON b.tripulante_id = a.tripulante_id AND b.hora = a.hora AND ${cond} WHERE a.tripulante_id = t.id)`;
  const TWO_DOORS = twice('b.puerta <> a.puerta');
  const MASTER = "(SELECT n.nivel FROM niveles AS n WHERE n.tripulante_id = t.id ORDER BY n.desde DESC LIMIT 1) = 'Maestra'";
  const NOT_LOST = "NOT EXISTS (SELECT 1 FROM reportes AS r WHERE r.tripulante_id = t.id AND r.motivo = 'Perdida')";

  it('con las tres pistas queda una persona; sin una cualquiera, quedan dos', () => {
    const { all, withoutEach } = suspects(c, [TWO_DOORS, MASTER, NOT_LOST]);
    expect(all).toEqual(['Celeste Durán']);
    expect(withoutEach).toEqual([
      ['Celeste Durán', 'Dionisio Erazo'],
      ['Agustín Bello', 'Celeste Durán'],
      ['Blanca Cuevas', 'Celeste Durán'],
    ]);
  });

  it('las trampas del epílogo: la misma puerta, un nivel que ya no vale y un reporte por otro motivo', () => {
    expect(suspects(c, [twice('1 = 1'), MASTER, NOT_LOST]).all).toEqual(['Celeste Durán', 'Dionisio Erazo']);
    const everMaster = "EXISTS (SELECT 1 FROM niveles AS n WHERE n.tripulante_id = t.id AND n.nivel = 'Maestra')";
    expect(suspects(c, [TWO_DOORS, everMaster, NOT_LOST]).all).toEqual(['Agustín Bello', 'Celeste Durán']);
    const noReport = 'NOT EXISTS (SELECT 1 FROM reportes AS r WHERE r.tripulante_id = t.id)';
    expect(suspects(c, [TWO_DOORS, MASTER, noReport]).all).toEqual([]);
  });
});
