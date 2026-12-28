// El taller y el lab de SQL. El programa es un archivo que arma la base desde cero y termina en una consulta, que va
// cambiando de paso en paso. Las pruebas miran qué quedó en la base (`probes`) y qué contesta la última consulta, también
// con otros datos (`again`): una respuesta escrita a mano no pasa. Los ids son claves del progreso guardado: no se
// renombran.

import { columnsAre, lastResult, probe, refused, rowsAre, sqlOnly } from '../grade';
import type { WorkshopDef } from '../types';

// ── Taller: La bodega en tablas ──────────────────────────────────────────────

const TABLA = `-- La bodega de la nave
CREATE TABLE cargas (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  toneladas REAL NOT NULL
);
`;
const FILAS = `
INSERT INTO cargas (id, nombre, toneladas) VALUES
  (1, 'Agua', 12),
  (2, 'Repuestos', 5),
  (3, 'Semillas', 2),
  (4, 'Combustible', 20);
`;
const CORRECCION = `
UPDATE cargas SET toneladas = 10 WHERE nombre = 'Agua';
`;
const RETIROS = `
CREATE TABLE retiros (
  id INTEGER PRIMARY KEY,
  carga_id INTEGER NOT NULL REFERENCES cargas (id),
  toneladas REAL NOT NULL
);
INSERT INTO retiros (id, carga_id, toneladas) VALUES
  (1, 1, 3),
  (2, 1, 4),
  (3, 4, 8),
  (4, 2, 1);
`;
const BASE = `${TABLA}${FILAS}`;
const RESUMEN = `
SELECT COUNT(*) AS cantidad, SUM(toneladas) AS total
FROM cargas;
`;
const COMPLETA = `${BASE}${CORRECCION}${RETIROS}`;

/** Una carga y un retiro de más, para ver si la última consulta mira los datos o los trae escritos. */
const HIELO = "INSERT INTO cargas (id, nombre, toneladas) VALUES (90, 'Hielo', 7);";

const bodega: WorkshopDef = {
  id: 'la-bodega-en-tablas',
  kind: 'taller',
  lang: 'sql',
  trackId: 'sql',
  title: 'La bodega en tablas',
  tagline: 'Una base de datos para la bodega: crear las tablas, llenarlas y preguntar qué queda.',
  topics: ['CREATE TABLE', 'INSERT', 'WHERE', 'UPDATE', 'JOIN', 'GROUP BY'],
  intro:
    'El manifiesto en papel ya no alcanza. Vas a armar la **base de datos** de la bodega en un solo archivo de SQL: crea las ' +
    'tablas, guarda las cargas y termina en una consulta, que irá cambiando. Corre con SQLite de verdad y cada vez parte de una base vacía.',
  start: '-- La bodega de la nave\n',
  steps: [
    {
      instructions: [
        'Una tabla se crea con sus **columnas**: el nombre de cada una, su tipo y sus reglas.',
        '',
        '```sql',
        'CREATE TABLE planetas (',
        '  id INTEGER PRIMARY KEY,',
        '  nombre TEXT NOT NULL,',
        '  radio REAL NOT NULL',
        ');',
        '```',
        '',
        '`PRIMARY KEY` identifica cada fila, y `NOT NULL` prohíbe dejar el dato vacío. Crea la tabla `cargas`, con `id` ' +
          '(entero, clave primaria), `nombre` (texto) y `toneladas` (`REAL`). Las dos últimas son obligatorias.',
      ].join('\n'),
      tests: [
        {
          text: 'La tabla `cargas` tiene `id`, `nombre` y `toneladas`.',
          hint: 'Las tres columnas van entre los paréntesis, separadas por comas; después de la última no hay coma.',
          check: (run) => rowsAre(probe(run, 0), [['id'], ['nombre'], ['toneladas']]),
        },
        { text: '`id` es la clave primaria: no se repite.', hint: '`id INTEGER PRIMARY KEY`.', check: (run) => probe(run, 1) !== undefined && refused(run, 2) },
        { text: '`nombre` es obligatorio.', hint: 'Agrega `NOT NULL` después de `TEXT`.', check: (run) => probe(run, 1) !== undefined && refused(run, 3) },
        { text: '`toneladas` es obligatoria.', hint: 'Agrega `NOT NULL` después de `REAL`.', check: (run) => probe(run, 1) !== undefined && refused(run, 4) },
      ],
      solution: TABLA,
      inspect: {
        probes: [
          "SELECT name FROM pragma_table_info('cargas');",
          "INSERT INTO cargas (id, nombre, toneladas) VALUES (90, 'Hielo', 7); SELECT id FROM cargas;",
          "INSERT INTO cargas (id, nombre, toneladas) VALUES (90, 'Hielo', 7), (90, 'Sal', 1);",
          'INSERT INTO cargas (id, nombre, toneladas) VALUES (90, NULL, 7);',
          "INSERT INTO cargas (id, nombre, toneladas) VALUES (90, 'Hielo', NULL);",
        ],
      },
    },
    {
      instructions: [
        'Las filas se agregan con `INSERT`. Una sola sentencia puede traer varias:',
        '',
        '```sql',
        'INSERT INTO planetas (id, nombre, radio) VALUES',
        "  (1, 'Marte', 3390),",
        "  (2, 'Venus', 6052);",
        '```',
        '',
        'Los textos van entre comillas **simples**. Guarda estas cuatro cargas, con sus `id` del 1 al 4:',
        '',
        '- `Agua`, 12 toneladas',
        '- `Repuestos`, 5',
        '- `Semillas`, 2',
        '- `Combustible`, 20',
      ].join('\n'),
      tests: [
        {
          text: 'La tabla `cargas` tiene las cuatro cargas, con su `id` y su peso.',
          hint: 'Cada fila va entre paréntesis, en el orden `id`, `nombre`, `toneladas`. La primera es `(1, \'Agua\', 12)`.',
          check: (run) => rowsAre(probe(run, 0), [[1, 'Agua', 12], [2, 'Repuestos', 5], [3, 'Semillas', 2], [4, 'Combustible', 20]]),
        },
      ],
      solution: BASE,
      inspect: { probes: ['SELECT id, nombre, toneladas FROM cargas;'] },
    },
    {
      instructions: [
        'Ahora la primera pregunta. `SELECT` dice qué columnas quieres y `FROM`, de qué tabla:',
        '',
        '```sql',
        'SELECT nombre, radio',
        'FROM planetas;',
        '```',
        '',
        'Al final del archivo, pide el `nombre` y las `toneladas` de todas las cargas. El resultado aparece en la consola.',
      ].join('\n'),
      tests: [
        { text: 'La consulta trae dos columnas: `nombre` y `toneladas`.', hint: 'Nómbralas, separadas por una coma. `SELECT *` traería también el `id`.', check: (run) => columnsAre(lastResult(run), ['nombre', 'toneladas']) },
        {
          text: 'Trae todas las cargas, también las que se agreguen después.',
          hint: 'Sin `WHERE`, la consulta trae la tabla entera.',
          check: (run) => rowsAre(run.sql?.again, [['Agua', 12], ['Repuestos', 5], ['Semillas', 2], ['Combustible', 20], ['Hielo', 7]]),
        },
      ],
      solution: `${BASE}
SELECT nombre, toneladas
FROM cargas;
`,
      inspect: { again: HIELO },
    },
    {
      instructions: [
        '`WHERE` deja solo las filas que cumplen una condición, y `ORDER BY` las ordena. Con `DESC`, de mayor a menor:',
        '',
        '```sql',
        'SELECT nombre, radio',
        'FROM planetas',
        'WHERE radio > 5000',
        'ORDER BY radio DESC;',
        '```',
        '',
        '**Cambia** la consulta del final: que traiga solo las cargas de **5 toneladas o más**, de la más pesada a la más liviana.',
      ].join('\n'),
      tests: [
        { text: 'La consulta trae `nombre` y `toneladas`.', hint: 'Deja el `SELECT` como estaba.', check: (run) => columnsAre(lastResult(run), ['nombre', 'toneladas']) },
        {
          text: 'Trae las cargas de 5 toneladas o más, y ninguna otra.',
          hint: '«5 o más» incluye a los repuestos: `WHERE toneladas >= 5`.',
          check: (run) => rowsAre(run.sql?.again, [['Combustible', 20], ['Agua', 12], ['Hielo', 7], ['Repuestos', 5]]),
        },
        {
          text: 'Van de la más pesada a la más liviana.',
          hint: '`ORDER BY toneladas DESC`, después del `WHERE`.',
          check: (run) => rowsAre(run.sql?.again, [['Combustible', 20], ['Agua', 12], ['Hielo', 7], ['Repuestos', 5]], true),
        },
      ],
      solution: `${BASE}
SELECT nombre, toneladas
FROM cargas
WHERE toneladas >= 5
ORDER BY toneladas DESC;
`,
      inspect: { again: HIELO },
    },
    {
      instructions: [
        '`COUNT(*)` cuenta filas y `SUM(columna)` las suma: muchas filas se resumen en una. `AS` le pone nombre a la columna:',
        '',
        '```sql',
        'SELECT COUNT(*) AS cuantos, MAX(radio) AS mayor',
        'FROM planetas;',
        '```',
        '',
        'Cambia la consulta del final: que dé la `cantidad` de cargas y el `total` de toneladas de **toda** la bodega.',
      ].join('\n'),
      tests: [
        { text: 'Las columnas se llaman `cantidad` y `total`.', hint: 'Con `AS`: `COUNT(*) AS cantidad`.', check: (run) => columnsAre(lastResult(run), ['cantidad', 'total']) },
        { text: 'Hay `4` cargas y `39` toneladas.', hint: 'Si te da menos, todavía está el `WHERE` del paso anterior.', check: (run) => rowsAre(lastResult(run), [[4, 39]]) },
        { text: 'Si llega otra carga, la cuenta cambia sola.', hint: 'Usa `COUNT(*)` y `SUM(toneladas)`, no los números.', check: (run) => rowsAre(run.sql?.again, [[5, 46]]) },
      ],
      solution: `${BASE}${RESUMEN}`,
      inspect: { again: HIELO },
    },
    {
      instructions: [
        'Pesaron el agua de nuevo: son **10** toneladas, no 12. `UPDATE` cambia filas que ya están, y su `WHERE` dice cuáles:',
        '',
        '```sql',
        "UPDATE planetas SET radio = 6371 WHERE nombre = 'Tierra';",
        '```',
        '',
        'Sin `WHERE`, cambiaría **todas** las filas. Corrige el agua en una sentencia nueva, **antes** de la consulta del final.',
      ].join('\n'),
      tests: [
        { text: 'El agua pesa `10`.', hint: "`UPDATE cargas SET toneladas = 10 WHERE nombre = 'Agua';`", check: (run) => rowsAre(probe(run, 0), [[10]]) },
        { text: 'Las demás cargas no cambiaron.', hint: 'Si todas pesan 10, falta el `WHERE`.', check: (run) => rowsAre(probe(run, 1), [['Repuestos', 5], ['Semillas', 2], ['Combustible', 20]]) },
        { text: 'Lo corriges con un `UPDATE`.', hint: 'Deja el `INSERT` como estaba y agrega el `UPDATE` debajo.', check: (_run, code) => /\bUPDATE CARGAS SET\b/.test(sqlOnly(code)) },
        { text: 'La consulta del final ya da `37` toneladas.', hint: 'Las sentencias corren en orden: el `UPDATE` va antes del `SELECT`.', check: (run) => rowsAre(lastResult(run), [[4, 37]]) },
      ],
      solution: `${BASE}${CORRECCION}${RESUMEN}`,
      inspect: { probes: ["SELECT toneladas FROM cargas WHERE nombre = 'Agua';", "SELECT nombre, toneladas FROM cargas WHERE nombre <> 'Agua';"] },
    },
    {
      instructions: [
        'De la bodega se sacan cosas, y conviene anotar cada retiro. No va en `cargas`, porque una carga puede tener muchos: va ' +
          'en otra tabla, que dice de qué carga es con su `id`. Esa columna es una **clave foránea**:',
        '',
        '```sql',
        'CREATE TABLE lunas (',
        '  id INTEGER PRIMARY KEY,',
        '  planeta_id INTEGER NOT NULL REFERENCES planetas (id)',
        ');',
        '```',
        '',
        'SQLite revisa las claves foráneas solo si se lo piden con `PRAGMA foreign_keys = ON;`. Aquí ya está pedido; en tu ' +
          'computador, esa línea va al principio.',
        '',
        'Antes de la consulta, crea la tabla `retiros` con `id` (clave primaria), `carga_id` (entero, obligatoria, que apunta a ' +
          '`cargas`) y `toneladas` (`REAL`, obligatoria). Después guarda estos cuatro retiros:',
        '',
        '```sql',
        'INSERT INTO retiros (id, carga_id, toneladas) VALUES',
        '  (1, 1, 3),',
        '  (2, 1, 4),',
        '  (3, 4, 8),',
        '  (4, 2, 1);',
        '```',
      ].join('\n'),
      tests: [
        {
          text: 'La tabla `retiros` tiene los cuatro retiros.',
          hint: 'Crea la tabla primero y copia después el `INSERT` de las instrucciones.',
          check: (run) => rowsAre(probe(run, 0), [[1, 1, 3], [2, 1, 4], [3, 4, 8], [4, 2, 1]]),
        },
        { text: '`id` es la clave primaria de `retiros`.', hint: '`id INTEGER PRIMARY KEY`.', check: (run) => probe(run, 1) !== undefined && refused(run, 5) },
        {
          text: 'No se puede anotar un retiro de una carga que no existe.',
          hint: 'La columna es `carga_id INTEGER NOT NULL REFERENCES cargas (id)`.',
          check: (run) => probe(run, 1) !== undefined && refused(run, 2),
        },
        { text: '`carga_id` y `toneladas` son obligatorias.', hint: 'Las dos llevan `NOT NULL`.', check: (run) => probe(run, 1) !== undefined && refused(run, 3) && refused(run, 4) },
      ],
      solution: `${COMPLETA}${RESUMEN}`,
      inspect: {
        probes: [
          'SELECT id, carga_id, toneladas FROM retiros;',
          'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 3, 1); SELECT id FROM retiros;',
          'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 77, 1);',
          'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, NULL, 1);',
          'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 3, NULL);',
          'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 3, 1), (90, 3, 2);',
        ],
      },
    },
    {
      instructions: [
        'Un retiro dice `carga_id = 1`, y nadie se acuerda de qué es la 1. `JOIN` junta cada retiro con su carga, y `ON` dice ' +
          'cómo se encuentran:',
        '',
        '```sql',
        'SELECT planetas.nombre, lunas.nombre',
        'FROM lunas',
        'JOIN planetas ON planetas.id = lunas.planeta_id;',
        '```',
        '',
        'Como `toneladas` está en las dos tablas, hay que decir de cuál. Cambia la consulta del final: que traiga, por cada ' +
          'retiro, el `nombre` de la carga y las `toneladas` **retiradas**.',
      ].join('\n'),
      tests: [
        { text: 'La consulta trae `nombre` y `toneladas`.', hint: '`SELECT cargas.nombre, retiros.toneladas`.', check: (run) => columnsAre(lastResult(run), ['nombre', 'toneladas']) },
        {
          text: 'Hay una fila por retiro, con el nombre de su carga.',
          hint: '`FROM retiros JOIN cargas ON cargas.id = retiros.carga_id`. Si salen 16 filas, falta el `ON`.',
          check: (run) => rowsAre(lastResult(run), [['Agua', 3], ['Agua', 4], ['Combustible', 8], ['Repuestos', 1]]),
        },
        {
          text: 'Un retiro nuevo también aparece.',
          hint: 'La consulta mira las tablas; no lleva los nombres escritos.',
          check: (run) => rowsAre(run.sql?.again, [['Agua', 3], ['Agua', 4], ['Combustible', 8], ['Repuestos', 1], ['Semillas', 0.5]]),
        },
      ],
      solution: `${COMPLETA}
SELECT cargas.nombre, retiros.toneladas
FROM retiros
JOIN cargas ON cargas.id = retiros.carga_id;
`,
      inspect: { again: 'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 3, 0.5);' },
    },
    {
      instructions: [
        'El agua sale dos veces. `GROUP BY` junta las filas de una misma carga, y `SUM` suma dentro de cada grupo:',
        '',
        '```sql',
        'SELECT planetas.nombre, COUNT(*) AS lunas',
        'FROM lunas',
        'JOIN planetas ON planetas.id = lunas.planeta_id',
        'GROUP BY planetas.id;',
        '```',
        '',
        'Cambia la consulta: una fila por carga, con su `nombre` y el total `retirado`, de la que más salió a la que menos.',
      ].join('\n'),
      tests: [
        { text: 'Las columnas se llaman `nombre` y `retirado`.', hint: '`SUM(retiros.toneladas) AS retirado`.', check: (run) => columnsAre(lastResult(run), ['nombre', 'retirado']) },
        { text: 'Hay una fila por carga, con la suma de sus retiros.', hint: 'Agrega `GROUP BY cargas.id` después del `JOIN`.', check: (run) => rowsAre(run.sql?.again, [['Combustible', 8], ['Agua', 7], ['Semillas', 1.5], ['Repuestos', 1]]) },
        { text: 'Van de la que más salió a la que menos.', hint: 'Al final, `ORDER BY retirado DESC`.', check: (run) => rowsAre(run.sql?.again, [['Combustible', 8], ['Agua', 7], ['Semillas', 1.5], ['Repuestos', 1]], true) },
      ],
      solution: `${COMPLETA}
SELECT cargas.nombre, SUM(retiros.toneladas) AS retirado
FROM retiros
JOIN cargas ON cargas.id = retiros.carga_id
GROUP BY cargas.id
ORDER BY retirado DESC;
`,
      inspect: { again: 'INSERT INTO retiros (id, carga_id, toneladas) VALUES (90, 3, 1.5);' },
    },
    {
      instructions: [
        'La pregunta que importa: ¿cuánto **queda**? Las semillas no tienen retiros, y un `JOIN` las deja fuera. `LEFT JOIN` ' +
          'conserva todas las filas de la primera tabla; donde no hay pareja, pone `NULL`, y `COALESCE` lo cambia por otro valor:',
        '',
        '```sql',
        'SELECT planetas.nombre, COALESCE(MAX(lunas.radio), 0) AS mayor_luna',
        'FROM planetas',
        'LEFT JOIN lunas ON lunas.planeta_id = planetas.id',
        'GROUP BY planetas.id;',
        '```',
        '',
        'Cambia la consulta: el `nombre` de **cada** carga y lo que `queda` (sus toneladas menos todo lo retirado), en orden alfabético.',
      ].join('\n'),
      tests: [
        { text: 'Las columnas se llaman `nombre` y `queda`.', hint: 'Usa `AS queda` en la resta.', check: (run) => columnsAre(lastResult(run), ['nombre', 'queda']) },
        {
          text: 'Están todas las cargas, también las que no tienen retiros.',
          hint: 'Parte de `cargas` y usa `LEFT JOIN retiros`.',
          check: (run) => lastResult(run)?.total === 4,
        },
        {
          text: 'A cada una se le resta lo retirado, y a la que no tiene retiros, nada.',
          hint: '`cargas.toneladas - COALESCE(SUM(retiros.toneladas), 0) AS queda`. Sin `COALESCE`, restar `NULL` da `NULL`.',
          check: (run) => rowsAre(run.sql?.again, [['Agua', 3], ['Combustible', 12], ['Hielo', 7], ['Repuestos', 4], ['Semillas', 2]]),
        },
        {
          text: 'Van en orden alfabético.',
          hint: '`ORDER BY cargas.nombre`.',
          check: (run) => rowsAre(run.sql?.again, [['Agua', 3], ['Combustible', 12], ['Hielo', 7], ['Repuestos', 4], ['Semillas', 2]], true),
        },
      ],
      solution: `${COMPLETA}
SELECT cargas.nombre, cargas.toneladas - COALESCE(SUM(retiros.toneladas), 0) AS queda
FROM cargas
LEFT JOIN retiros ON retiros.carga_id = cargas.id
GROUP BY cargas.id
ORDER BY cargas.nombre;
`,
      inspect: { again: HIELO },
    },
  ],
};

// ── Lab: Horas de vuelo ──────────────────────────────────────────────────────

const VUELOS_START = `-- Las horas de vuelo: cumple las historias de usuario.
`;
const VUELOS_SOLUTION = `${VUELOS_START}CREATE TABLE pilotos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL
);
CREATE TABLE vuelos (
  id INTEGER PRIMARY KEY,
  piloto_id INTEGER NOT NULL REFERENCES pilotos (id),
  destino TEXT NOT NULL,
  horas REAL NOT NULL
);

INSERT INTO pilotos (id, nombre) VALUES
  (1, 'Ada'),
  (2, 'Bruno'),
  (3, 'Carla');
INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES
  (1, 1, 'Marte', 40),
  (2, 2, 'Luna', 6),
  (3, 1, 'Luna', 5),
  (4, 2, 'Marte', 38);

SELECT pilotos.nombre, COUNT(vuelos.id) AS vuelos, COALESCE(SUM(vuelos.horas), 0) AS horas
FROM pilotos
LEFT JOIN vuelos ON vuelos.piloto_id = pilotos.id
GROUP BY pilotos.id
ORDER BY horas DESC;
`;

const vuelos: WorkshopDef = {
  id: 'horas-de-vuelo',
  kind: 'lab',
  lang: 'sql',
  trackId: 'sql',
  title: 'Horas de vuelo',
  tagline: 'Dos tablas y una consulta que dice cuánto ha volado cada piloto, también quien no ha volado. Sin guía.',
  topics: ['CREATE TABLE', 'INSERT', 'LEFT JOIN', 'GROUP BY', 'COALESCE'],
  intro: 'La nave necesita saber quién ha volado más y a quién le toca salir. Lee las historias de usuario y escribe el archivo que arma la base y la consulta que contesta.',
  start: VUELOS_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. La tabla `pilotos` tiene `id` (clave primaria) y `nombre` (texto, obligatorio).',
        '2. La tabla `vuelos` tiene `id` (clave primaria), `piloto_id`, `destino` (texto) y `horas` (`REAL`), todas obligatorias.',
        '3. No se puede anotar un vuelo de alguien que no está en `pilotos`.',
        '4. Hay tres pilotos: `Ada` (1), `Bruno` (2) y `Carla` (3).',
        '5. Hay cuatro vuelos: Ada fue a `Marte` (40 horas) y a la `Luna` (5); Bruno, a la `Luna` (6) y a `Marte` (38). Carla todavía no vuela.',
        '6. El archivo termina en una consulta con una fila por piloto y tres columnas: `nombre`, `vuelos` (cuántos) y `horas` (la suma). Quien no ha volado sale con `0` y `0`.',
        '7. Van de quien tiene más horas a quien tiene menos.',
      ].join('\n'),
      tests: [
        { text: '`pilotos` tiene a Ada, a Bruno y a Carla, con su `id`.', hint: "`INSERT INTO pilotos (id, nombre) VALUES (1, 'Ada'), …`.", check: (run) => rowsAre(probe(run, 0), [[1, 'Ada'], [2, 'Bruno'], [3, 'Carla']]) },
        { text: 'Un piloto sin `nombre` no se guarda.', hint: 'La columna lleva `NOT NULL`.', check: (run) => probe(run, 0) !== undefined && refused(run, 1) },
        {
          text: '`vuelos` tiene los cuatro vuelos.',
          hint: 'Cada vuelo dice de quién es con `piloto_id`: 1 es Ada y 2 es Bruno.',
          check: (run) => rowsAre(probe(run, 2), [[1, 'Marte', 40], [2, 'Luna', 6], [1, 'Luna', 5], [2, 'Marte', 38]]),
        },
        { text: 'Dos vuelos no pueden tener el mismo `id`.', hint: '`id INTEGER PRIMARY KEY`.', check: (run) => probe(run, 3) !== undefined && refused(run, 8) },
        { text: 'Un vuelo de un piloto que no existe no se guarda.', hint: '`piloto_id INTEGER NOT NULL REFERENCES pilotos (id)`.', check: (run) => probe(run, 3) !== undefined && refused(run, 4) },
        { text: 'A un vuelo no le puede faltar el piloto, el destino ni las horas.', hint: 'Las tres columnas llevan `NOT NULL`.', check: (run) => probe(run, 3) !== undefined && [5, 6, 7].every((i) => refused(run, i)) },
        { text: 'La consulta trae `nombre`, `vuelos` y `horas`.', hint: 'Ponles nombre con `AS`.', check: (run) => columnsAre(lastResult(run), ['nombre', 'vuelos', 'horas']) },
        {
          text: 'Cuenta los vuelos y suma las horas de cada piloto.',
          hint: 'Un `GROUP BY` por piloto. Si Carla sale con 1 vuelo, `COUNT(*)` está contando la fila vacía: usa `COUNT(vuelos.id)`.',
          check: (run) => rowsAre(lastResult(run), [['Ada', 2, 45], ['Bruno', 2, 44], ['Carla', 0, 0]]),
        },
        {
          text: 'Con otros vuelos también contesta bien, y ordenado de más a menos horas.',
          hint: 'Los números salen de las tablas, y al final va `ORDER BY horas DESC`.',
          check: (run) => rowsAre(run.sql?.again, [['Carla', 1, 60], ['Bruno', 3, 46], ['Ada', 2, 45], ['Dino', 0, 0]], true),
        },
      ],
      solution: VUELOS_SOLUTION,
      inspect: {
        probes: [
          'SELECT id, nombre FROM pilotos;',
          'INSERT INTO pilotos (id, nombre) VALUES (90, NULL);',
          'SELECT piloto_id, destino, horas FROM vuelos;',
          "INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 3, 'Venus', 9); SELECT id FROM vuelos;",
          "INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 77, 'Venus', 9);",
          "INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, NULL, 'Venus', 9);",
          'INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 3, NULL, 9);',
          "INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 3, 'Venus', NULL);",
          "INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 3, 'Venus', 9), (90, 3, 'Luna', 2);",
        ],
        again: "INSERT INTO pilotos (id, nombre) VALUES (90, 'Dino'); INSERT INTO vuelos (id, piloto_id, destino, horas) VALUES (90, 3, 'Venus', 60), (91, 2, 'Luna', 2);",
      },
    },
  ],
};

export const SQL_WORKSHOPS: readonly WorkshopDef[] = [bodega, vuelos];
