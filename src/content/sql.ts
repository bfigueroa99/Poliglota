import type { Track } from '../core/types';

// SQL estándar, compatible con SQLite y PostgreSQL. Toda la pista usa las mismas tres tablas:
//   alumnos(id, nombre, edad, ciudad): (1 Ana 20 Lima) (2 Bruno 23 Quito) (3 Carla 19 Lima)
//                                      (4 Diego 25 Bogotá) (5 Elena 22 Quito) (6 Fabián 21 Lima)
//   cursos(id, nombre, creditos): (1 'Bases de datos' 6) (2 'Programación' 8) (3 'Redes' 4) (4 'Ética' 2)
//   inscripciones(alumno_id, curso_id, nota): (1 1 9) (1 2 7) (2 1 6) (2 3 8) (3 2 10) (4 1 5) (5 2 8) (5 3 4)
// Fabián no tiene inscripciones y Ética no tiene inscritos: sirven para los LEFT JOIN.
export const sql: Track = {
  id: 'sql',
  name: 'SQL',
  glyph: 'SQ',
  color: '#e38c00',
  tagline: 'Pregúntale cosas a tus datos.',
  syntax: 'sql',
  worlds: [
    {
      id: 'consultas',
      title: 'Consultas',
      description: 'Pedir datos: filtrar, ordenar, quitar repetidos y resumir.',
      levels: [
        {
          id: 'select-y-where',
          title: 'SELECT y WHERE',
          lesson: `### Las tablas de esta pista

Toda la pista usa la base de datos de una pequeña universidad, con tres tablas:

\`\`\`sql
-- alumnos(id, nombre, edad, ciudad)          6 alumnos: Ana, Bruno, Carla…
-- cursos(id, nombre, creditos)               4 cursos: Bases de datos, Redes…
-- inscripciones(alumno_id, curso_id, nota)   quién cursa qué, y con qué nota
\`\`\`

### Pedir columnas y filtrar filas

\`SELECT\` elige las columnas, \`FROM\` la tabla y \`WHERE\` se queda con las filas que cumplen la condición:

\`\`\`sql
SELECT nombre, edad
FROM alumnos
WHERE ciudad = 'Lima' AND edad >= 20;
\`\`\`

- Los textos van entre comillas **simples**: \`'Lima'\`.
- \`AND\` exige las dos condiciones; \`OR\`, al menos una. Si los mezclas, usa paréntesis.
- \`LIKE\` compara con un patrón: \`%\` es cualquier cantidad de caracteres y \`_\` exactamente uno. \`nombre LIKE 'A%'\` son los nombres que empiezan con A.
- \`SELECT *\` trae todas las columnas.

> Las palabras clave no distinguen mayúsculas: \`select\` vale lo mismo que \`SELECT\`. Se escriben en mayúsculas por costumbre, para separarlas de los nombres de tablas y columnas.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué consulta trae el nombre y la ciudad de todos los alumnos?',
              options: [
                'SELECT nombre, ciudad FROM alumnos;',
                'SELECT alumnos FROM nombre, ciudad;',
                'GET nombre, ciudad FROM alumnos;',
                'SELECT nombre AND ciudad FROM alumnos;',
              ],
              answer: 0,
              explain: 'Primero las columnas, separadas por comas, y después `FROM` con la tabla. `AND` no separa columnas: combina condiciones, y aquí calcularía un solo valor lógico.',
            },
            {
              kind: 'input',
              prompt: 'Completa para quedarte solo con los alumnos mayores de 21.',
              code: `SELECT nombre
FROM alumnos
___ edad > 21;`,
              answers: ['WHERE'],
              explain: '`WHERE` filtra filas: la consulta devuelve solo aquellas en las que la condición es verdadera. Va después de `FROM`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
WHERE ciudad = 'Lima' AND edad > 19;`,
              options: ['Ana y Fabián', 'Ana, Carla y Fabián', 'Carla', 'Ana, Bruno, Diego, Elena y Fabián'],
              answer: 0,
              explain: 'En Lima están Ana (20), Carla (19) y Fabián (21). Con `AND` también tiene que cumplirse `edad > 19`, y Carla no lo cumple: 19 no es mayor que 19.',
            },
            {
              kind: 'input',
              prompt: 'Completa para traer los alumnos cuyo nombre empieza con E.',
              code: `SELECT *
FROM alumnos
WHERE nombre ___ 'E%';`,
              answers: ['LIKE'],
              explain: "`LIKE` compara con un patrón en vez de buscar igualdad. `'E%'` significa «una E y después cualquier cosa». Con `=` buscaría a alguien llamado literalmente `E%`.",
            },
            {
              kind: 'choice',
              prompt: "¿Qué nombres cumplen `nombre LIKE '_a%'`?",
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
WHERE nombre LIKE '_a%';`,
              options: ['Carla y Fabián', 'Ana', 'Ana, Carla y Fabián', 'Ana, Carla y Elena'],
              answer: 0,
              explain: '`_` es exactamente un carácter, así que el patrón pide «cualquier letra, después una a, después lo que sea»: la **segunda** letra tiene que ser a. Carla y Fabián cumplen; Ana tiene una n en segundo lugar.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
WHERE ciudad = 'Lima' OR ciudad = 'Quito' AND edad > 21;`,
              options: [
                'Todos los de Lima, más Bruno y Elena',
                'Solo Bruno y Elena',
                'Ninguna fila',
                'Todos menos Carla',
              ],
              answer: 0,
              explain: "`AND` se evalúa antes que `OR`, como la multiplicación antes que la suma. La condición se lee `ciudad = 'Lima' OR (ciudad = 'Quito' AND edad > 21)`: entran todos los de Lima y los de Quito mayores de 21. Si querías otra cosa, pon paréntesis.",
            },
            {
              kind: 'bug',
              prompt: 'En PostgreSQL esta consulta falla con «column "Quito" does not exist». ¿Qué línea tiene el error?',
              code: ['SELECT nombre, edad', 'FROM alumnos', 'WHERE ciudad = "Quito";'],
              answer: 2,
              explain: 'En SQL estándar, las comillas dobles son para **nombres** (de columnas o tablas) y las simples para textos. `"Quito"` se lee como una columna que no existe. SQLite, por compatibilidad, la acepta como texto, pero no te acostumbres: va `\'Quito\'`.',
            },
          ],
        },
        {
          id: 'ordenar-y-resumir',
          title: 'Ordenar y resumir',
          lesson: `### Ordenar y recortar

\`\`\`sql
SELECT nombre, edad
FROM alumnos
ORDER BY edad DESC
LIMIT 3;
\`\`\`

\`ORDER BY\` ordena (de menor a mayor si no dices nada; \`DESC\` invierte el orden) y \`LIMIT\` se queda con las primeras filas. Sin \`ORDER BY\`, la base de datos no promete ningún orden.

\`DISTINCT\` quita las filas repetidas: \`SELECT DISTINCT ciudad FROM alumnos\` da cada ciudad una vez.

### Resumir con funciones de agregado

Una función de agregado convierte muchas filas en un solo valor:

- \`COUNT(*)\` cuenta filas; \`COUNT(columna)\` cuenta las que no son \`NULL\` en esa columna.
- \`SUM\`, \`AVG\`, \`MIN\` y \`MAX\` suman, promedian y buscan el mínimo y el máximo de una columna.

\`\`\`sql
SELECT COUNT(*), MIN(edad), MAX(edad)
FROM alumnos
WHERE ciudad = 'Quito';
\`\`\`

El \`WHERE\` filtra **antes** de resumir: esta consulta resume solo a los alumnos de Quito.

> El orden de las cláusulas es fijo: \`SELECT … FROM … WHERE … ORDER BY … LIMIT …\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT COUNT(*)
FROM alumnos
WHERE edad >= 21;`,
              answers: ['4'],
              explain: 'Cumplen `edad >= 21` Bruno (23), Diego (25), Elena (22) y Fabián (21). `>=` incluye el 21. `COUNT(*)` cuenta las filas que pasaron el filtro.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
ORDER BY edad DESC
LIMIT 2;`,
              options: ['Diego y Bruno', 'Carla y Ana', 'Ana y Bruno', 'Diego y Elena'],
              answer: 0,
              explain: '`ORDER BY edad DESC` pone primero a los mayores: Diego (25), Bruno (23), Elena (22)… y `LIMIT 2` se queda con los dos primeros. Sin `DESC` saldrían los más jóvenes, Carla y Ana.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que cada ciudad aparezca una sola vez.',
              code: `SELECT ___ ciudad
FROM alumnos;`,
              answers: ['DISTINCT'],
              explain: '`DISTINCT` elimina las filas repetidas del resultado. Sin él, Lima aparecería tres veces, una por cada alumno de Lima.',
            },
            {
              kind: 'choice',
              prompt: 'Hay 8 inscripciones y supón que 2 todavía no tienen nota (`NULL`). ¿Qué devuelve `SELECT COUNT(*), COUNT(nota) FROM inscripciones;`?',
              options: ['8 y 6', '8 y 8', '6 y 6', '6 y 8'],
              answer: 0,
              explain: '`COUNT(*)` cuenta filas, tengan lo que tengan. `COUNT(nota)` cuenta solo los valores que no son `NULL`. Lo mismo hacen `SUM`, `AVG`, `MIN` y `MAX`: ignoran los `NULL`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT AVG(nota)
FROM inscripciones
WHERE curso_id = 3;`,
              options: ['6', '12', '2', '8'],
              answer: 0,
              explain: 'El curso 3 tiene dos notas, 8 y 4. `AVG` suma y divide por la cantidad: 12 / 2 = 6. Según la base de datos lo verás como `6.0` o `6.0000000000000000`, pero es el mismo valor.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la consulta: los dos alumnos más jóvenes de Lima, con su edad.',
              lines: ['SELECT nombre, edad', 'FROM alumnos', "WHERE ciudad = 'Lima'", 'ORDER BY edad', 'LIMIT 2;'],
              explain: 'Las cláusulas van siempre en el mismo orden: `SELECT`, `FROM`, `WHERE`, `ORDER BY`, `LIMIT`. Primero se filtra, después se ordena lo que quedó y al final se recorta. Devuelve a Carla y Ana.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea está en el lugar equivocado?',
              code: ['SELECT nombre, edad', 'FROM alumnos', 'ORDER BY edad', 'WHERE edad > 20;'],
              answer: 3,
              explain: '`WHERE` va antes de `ORDER BY`: primero se eligen las filas y después se ordenan. Escrita así, la consulta es un error de sintaxis.',
            },
          ],
        },
        {
          id: 'jefe-consultas',
          title: 'Jefe: Consultas',
          boss: true,
          lesson: `### Repaso del mundo

\`\`\`sql
SELECT DISTINCT ciudad
FROM alumnos
WHERE edad > 20 AND nombre LIKE '%o'
ORDER BY ciudad
LIMIT 5;
\`\`\`

- \`SELECT\` elige columnas; \`FROM\`, la tabla; \`WHERE\`, las filas.
- \`AND\` se evalúa antes que \`OR\`: si los mezclas, pon paréntesis.
- En \`LIKE\`, \`%\` es cualquier cantidad de caracteres y \`_\` exactamente uno.
- \`ORDER BY … DESC\` invierte el orden; \`LIMIT\` recorta; \`DISTINCT\` quita repetidos.
- \`COUNT\`, \`SUM\`, \`AVG\`, \`MIN\` y \`MAX\` resumen muchas filas en un valor, después de aplicar el \`WHERE\`.

> Para responder «¿qué devuelve?», recorre las filas una por una y aplica las cláusulas en el orden en que se ejecutan: \`FROM\`, \`WHERE\`, \`SELECT\`, \`ORDER BY\` y \`LIMIT\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT DISTINCT ciudad
FROM alumnos
WHERE edad < 22;`,
              options: ['Una fila: Lima', 'Tres filas: Lima, Lima y Lima', 'Lima y Quito', 'Lima, Quito y Bogotá'],
              answer: 0,
              explain: 'Los menores de 22 son Ana, Carla y Fabián, y los tres son de Lima. `DISTINCT` junta las tres filas iguales en una sola.',
            },
            {
              kind: 'input',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- cursos
-- id | nombre         | creditos
--  1 | Bases de datos |        6
--  2 | Programación   |        8
--  3 | Redes          |        4
--  4 | Ética          |        2
SELECT SUM(creditos)
FROM cursos
WHERE creditos < 8;`,
              answers: ['12'],
              explain: 'Quedan Bases de datos (6), Redes (4) y Ética (2): 6 + 4 + 2 = 12. Programación tiene 8, y `8 < 8` es falso.',
            },
            {
              kind: 'input',
              prompt: 'Completa para ver primero las notas más altas.',
              code: `SELECT alumno_id, nota
FROM inscripciones
ORDER BY nota ___;`,
              answers: ['DESC'],
              explain: '`ORDER BY` ordena de menor a mayor (`ASC`) si no dices nada. `DESC` lo invierte.',
            },
            {
              kind: 'choice',
              prompt: "¿Qué nombres devuelve `WHERE nombre LIKE '%o'`?",
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
WHERE nombre LIKE '%o';`,
              options: ['Bruno y Diego', 'Ninguno', 'Bruno, Diego y Fabián', 'Todos los que tienen una o'],
              answer: 0,
              explain: "`'%o'` significa «cualquier cosa y una o al **final**». Bruno y Diego terminan en o. Para «tiene una o en cualquier lugar» el patrón sería `'%o%'`.",
            },
            {
              kind: 'bug',
              prompt: 'Querías los alumnos de Lima y de Quito, pero solo salen los de Lima (y en PostgreSQL, un error). ¿Qué línea está mal?',
              code: ['SELECT nombre', 'FROM alumnos', "WHERE ciudad = 'Lima' OR 'Quito';"],
              answer: 2,
              explain: "Cada lado de `OR` es una condición completa, y `'Quito'` solo no es una condición. Se escribe `ciudad = 'Lima' OR ciudad = 'Quito'`, o más corto: `ciudad IN ('Lima', 'Quito')`.",
            },
            {
              kind: 'choice',
              prompt: 'Quieres el nombre del alumno más joven. ¿Qué consulta lo da?',
              options: [
                'SELECT nombre FROM alumnos ORDER BY edad LIMIT 1;',
                'SELECT nombre FROM alumnos ORDER BY edad DESC LIMIT 1;',
                'SELECT MIN(nombre) FROM alumnos;',
                'SELECT nombre FROM alumnos LIMIT 1;',
              ],
              answer: 0,
              explain: 'Ordenar por edad de menor a mayor y quedarse con la primera fila da a Carla. `MIN(nombre)` da el primer nombre en orden alfabético (Ana), y `LIMIT 1` sin `ORDER BY` da una fila cualquiera.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la consulta: los cursos de 4 créditos o más, del que tiene más créditos al que tiene menos.',
              lines: ['SELECT nombre, creditos', 'FROM cursos', 'WHERE creditos >= 4', 'ORDER BY creditos DESC;'],
              explain: '`WHERE` descarta Ética (2 créditos) y `ORDER BY creditos DESC` deja primero a Programación (8), después Bases de datos (6) y al final Redes (4).',
            },
            {
              kind: 'choice',
              prompt: '¿Qué condición da los alumnos de Lima o de Quito que tienen más de 21 años?',
              options: [
                "(ciudad = 'Lima' OR ciudad = 'Quito') AND edad > 21",
                "ciudad = 'Lima' OR ciudad = 'Quito' AND edad > 21",
                "ciudad = 'Lima' OR 'Quito' AND edad > 21",
                "ciudad = 'Lima' AND ciudad = 'Quito' AND edad > 21",
              ],
              answer: 0,
              explain: 'Los paréntesis hacen que el `OR` se resuelva primero. Sin ellos, el `AND` se pegaría solo a Quito. Y una ciudad no puede ser Lima **y** Quito a la vez: esa versión no devuelve nada.',
            },
            {
              kind: 'input',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT MAX(nota) - MIN(nota)
FROM inscripciones
WHERE curso_id = 1;`,
              answers: ['4'],
              explain: 'El curso 1 tiene las notas 9, 6 y 5. La mayor menos la menor: 9 − 5 = 4. Puedes hacer cuentas con los resultados de los agregados como con cualquier número.',
            },
          ],
        },
      ],
    },
    {
      id: 'combinar',
      title: 'Combinar',
      description: 'Agrupar filas, juntar tablas y usar una consulta dentro de otra.',
      levels: [
        {
          id: 'agrupar',
          title: 'GROUP BY y HAVING',
          lesson: `### Un resumen por grupo

\`GROUP BY\` junta las filas que comparten un valor y calcula los agregados **por grupo**:

\`\`\`sql
SELECT ciudad, COUNT(*) AS cantidad
FROM alumnos
GROUP BY ciudad;
\`\`\`

Devuelve una fila por ciudad: Lima 3, Quito 2, Bogotá 1. \`AS\` le pone nombre a una columna del resultado.

Con \`GROUP BY\`, cada columna del \`SELECT\` tiene que estar en el \`GROUP BY\` o dentro de un agregado. Si pidieras \`nombre\`, ¿cuál de los tres de Lima mostraría?

### Filtrar grupos: HAVING

\`WHERE\` filtra filas **antes** de agrupar; \`HAVING\` filtra grupos **después**, y por eso puede usar agregados:

\`\`\`sql
SELECT curso_id, AVG(nota)
FROM inscripciones
GROUP BY curso_id
HAVING AVG(nota) >= 7;
\`\`\`

> El orden completo es \`SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT …\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuántas filas devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT ciudad, COUNT(*)
FROM alumnos
GROUP BY ciudad;`,
              options: ['3', '6', '1', '2'],
              answer: 0,
              explain: 'Hay una fila por cada valor distinto de `ciudad`: Lima, Quito y Bogotá. Los seis alumnos se reparten en esos tres grupos.',
            },
            {
              kind: 'input',
              prompt: 'Completa para contar cuántos inscritos tiene cada curso.',
              code: `SELECT curso_id, COUNT(*)
FROM inscripciones
___ curso_id;`,
              answers: ['GROUP BY'],
              explain: '`GROUP BY curso_id` arma un grupo por curso, y `COUNT(*)` cuenta las filas de cada grupo. Sin él, `COUNT(*)` contaría todas las inscripciones juntas.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT curso_id, AVG(nota)
FROM inscripciones
GROUP BY curso_id
HAVING AVG(nota) >= 7;`,
              options: ['Solo el curso 2', 'Los cursos 1 y 2', 'Los tres cursos', 'Ninguna fila'],
              answer: 0,
              explain: 'Los promedios son: curso 1, (9 + 6 + 5) / 3 ≈ 6,7; curso 2, (7 + 10 + 8) / 3 ≈ 8,3; curso 3, (8 + 4) / 2 = 6. `HAVING` deja pasar solo los grupos que cumplen la condición: el curso 2.',
            },
            {
              kind: 'choice',
              prompt: 'Quieres contar, por ciudad, solo a los alumnos mayores de 20. ¿Dónde va `edad > 20`?',
              options: [
                'En el WHERE: filtra filas antes de agrupar',
                'En el HAVING: filtra después de agrupar',
                'En el GROUP BY, junto a ciudad',
                'En el ORDER BY',
              ],
              answer: 0,
              explain: '`edad > 20` habla de cada alumno, no de un grupo, así que va en el `WHERE`: los menores se descartan antes de contar. `HAVING` es para condiciones sobre el grupo, como `COUNT(*) > 1`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea hace que esta consulta falle?',
              code: [
                'SELECT alumno_id, COUNT(*)',
                'FROM inscripciones',
                'WHERE COUNT(*) > 1',
                'GROUP BY alumno_id;',
              ],
              answer: 2,
              explain: 'Cuando corre el `WHERE`, todavía no hay grupos que contar: los agregados no se pueden usar ahí. La condición sobre el grupo va en un `HAVING COUNT(*) > 1`, después del `GROUP BY`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la consulta: la nota máxima de cada alumno, solo si llega a 9, ordenada por alumno.',
              lines: [
                'SELECT alumno_id, MAX(nota)',
                'FROM inscripciones',
                'GROUP BY alumno_id',
                'HAVING MAX(nota) >= 9',
                'ORDER BY alumno_id;',
              ],
              explain: '`GROUP BY` arma los grupos, `HAVING` descarta los que no llegan a 9 y `ORDER BY` ordena lo que queda. Devuelve al alumno 1 (9) y al 3 (10).',
            },
          ],
        },
        {
          id: 'join-y-subconsultas',
          title: 'JOIN y subconsultas',
          lesson: `### Juntar tablas

\`inscripciones\` solo guarda ids. Para ver nombres hay que juntarla con las otras tablas:

\`\`\`sql
SELECT a.nombre, c.nombre, i.nota
FROM inscripciones i
JOIN alumnos a ON a.id = i.alumno_id
JOIN cursos c ON c.id = i.curso_id;
\`\`\`

\`i\`, \`a\` y \`c\` son **alias**, nombres cortos para cada tabla, y \`ON\` dice qué filas van juntas.

- \`INNER JOIN\` (o solo \`JOIN\`) deja únicamente las filas que tienen pareja en las dos tablas.
- \`LEFT JOIN\` conserva todas las filas de la tabla de la izquierda; las que no tienen pareja quedan con \`NULL\` en las columnas de la derecha.

Fabián (id 6) no está inscrito en nada: con \`JOIN\` desaparece, con \`LEFT JOIN\` aparece con \`NULL\`.

### Subconsultas

Una consulta entre paréntesis puede ir dentro de otra:

\`\`\`sql
SELECT nombre FROM alumnos
WHERE edad > (SELECT AVG(edad) FROM alumnos);
\`\`\`

> \`NULL\` no es igual a nada, ni siquiera a otro \`NULL\`: se pregunta con \`IS NULL\`, nunca con \`= NULL\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: 'Hay 6 alumnos y 8 inscripciones, y Fabián no tiene ninguna. ¿Cuántas filas devuelve esta consulta?',
              code: `SELECT a.nombre, i.nota
FROM alumnos a
JOIN inscripciones i ON i.alumno_id = a.id;`,
              options: ['8', '6', '48', '14'],
              answer: 0,
              explain: 'Cada inscripción encuentra a su alumno, así que hay una fila por inscripción: 8. Fabián no tiene pareja y `JOIN` lo deja afuera. 48 serían todas las combinaciones posibles, lo que pasaría sin una condición `ON`.',
            },
            {
              kind: 'input',
              prompt: 'Completa la condición para juntar cada inscripción con su curso.',
              code: `SELECT c.nombre, i.nota
FROM inscripciones i
JOIN cursos c ON c.id = ___;`,
              answers: ['i.curso_id', 'curso_id'],
              explain: 'La fila de `cursos` que corresponde es la que tiene como `id` el `curso_id` de la inscripción. Como la tabla tiene el alias `i`, lo habitual es `i.curso_id`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `SELECT a.nombre, i.curso_id
FROM alumnos a
LEFT JOIN inscripciones i ON i.alumno_id = a.id
WHERE a.nombre = 'Fabián';`,
              options: [
                'Una fila: Fabián y NULL',
                'Ninguna fila',
                'Un error: Fabián no tiene inscripciones',
                'Una fila: Fabián y 0',
              ],
              answer: 0,
              explain: '`LEFT JOIN` conserva a cada alumno aunque no tenga pareja. Como Fabián no tiene inscripciones, las columnas de `i` quedan en `NULL`. Con un `JOIN` común, no saldría ninguna fila.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
SELECT nombre
FROM alumnos
WHERE edad > (SELECT AVG(edad) FROM alumnos);`,
              options: [
                'Bruno, Diego y Elena',
                'Solo Diego',
                'Bruno, Diego, Elena y Fabián',
                'Un error: no se puede usar AVG en un WHERE',
              ],
              answer: 0,
              explain: 'La subconsulta corre primero y da un solo número: (20 + 23 + 19 + 25 + 22 + 21) / 6 ≈ 21,7. Después el `WHERE` compara cada edad con ese número. El agregado no está en el `WHERE` de afuera, sino en su propia consulta.',
            },
            {
              kind: 'bug',
              prompt: 'Esta consulta busca a los alumnos sin inscripciones, pero no devuelve nada. ¿Qué línea está mal?',
              code: [
                'SELECT a.nombre',
                'FROM alumnos a',
                'LEFT JOIN inscripciones i ON i.alumno_id = a.id',
                'WHERE i.alumno_id = NULL;',
              ],
              answer: 3,
              explain: 'Comparar con `NULL` usando `=` nunca da verdadero (da «desconocido»), así que ninguna fila pasa. Se pregunta con `IS NULL`: `WHERE i.alumno_id IS NULL` devuelve a Fabián.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la consulta: el nombre del curso y la nota de cada inscripción con nota 8 o más, de la nota más alta a la más baja.',
              lines: [
                'SELECT c.nombre, i.nota',
                'FROM cursos c',
                'JOIN inscripciones i ON i.curso_id = c.id',
                'WHERE i.nota >= 8',
                'ORDER BY i.nota DESC;',
              ],
              explain: 'El `JOIN … ON` va pegado al `FROM`, porque juntar tablas es parte de decidir de dónde salen las filas. Después vienen `WHERE` y `ORDER BY`, como siempre.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- cursos
-- id | nombre         | creditos
--  1 | Bases de datos |        6
--  2 | Programación   |        8
--  3 | Redes          |        4
--  4 | Ética          |        2
SELECT nombre
FROM cursos
WHERE id NOT IN (SELECT curso_id FROM inscripciones);`,
              options: ['Ética', 'Ninguna fila', 'Bases de datos, Programación y Redes', 'Un error'],
              answer: 0,
              explain: 'La subconsulta da la lista de cursos que tienen inscritos (1, 2 y 3, con repetidos). `NOT IN` deja los cursos que no están en esa lista: solo Ética.',
            },
          ],
        },
        {
          id: 'jefe-combinar',
          title: 'Jefe: Combinar',
          boss: true,
          lesson: `### Repaso del mundo

\`\`\`sql
SELECT a.nombre, AVG(i.nota) AS promedio
FROM alumnos a
JOIN inscripciones i ON i.alumno_id = a.id
WHERE a.ciudad = 'Lima'
GROUP BY a.id, a.nombre
HAVING AVG(i.nota) >= 7
ORDER BY promedio DESC;
\`\`\`

- \`JOIN … ON\` junta tablas; \`LEFT JOIN\` conserva las filas de la izquierda que no tienen pareja, con \`NULL\` a la derecha.
- \`WHERE\` filtra filas antes de agrupar; \`GROUP BY\` arma los grupos; \`HAVING\` filtra grupos.
- Con \`GROUP BY\`, el \`SELECT\` solo puede tener columnas agrupadas o agregados.
- Una subconsulta entre paréntesis puede dar un valor (\`= (SELECT MAX(…) …)\`) o una lista (\`IN (SELECT …)\`).

> Antes de agrupar, piensa qué es una fila después del \`JOIN\`. Con \`COUNT(*)\` cuenta filas; con \`COUNT(columna)\`, solo las que no son \`NULL\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: 'Hay 6 alumnos y 8 inscripciones, y solo Fabián no tiene ninguna. ¿Qué devuelve esta consulta?',
              code: `SELECT COUNT(*)
FROM alumnos a
LEFT JOIN inscripciones i ON i.alumno_id = a.id;`,
              answers: ['9'],
              explain: 'Las 8 inscripciones encuentran su alumno, y `LEFT JOIN` agrega una fila más para Fabián, con `NULL` en las columnas de `i`. `COUNT(*)` cuenta filas, así que da 9.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT a.nombre, AVG(i.nota) AS promedio
FROM alumnos a
JOIN inscripciones i ON i.alumno_id = a.id
GROUP BY a.id, a.nombre
HAVING AVG(i.nota) >= 8;`,
              options: ['Ana y Carla', 'Solo Carla', 'Ana, Bruno y Carla', 'Carla y Elena'],
              answer: 0,
              explain: 'Los promedios son: Ana (9 + 7) / 2 = 8, Bruno 7, Carla 10, Diego 5 y Elena 6. `>= 8` incluye el 8, así que pasan Ana y Carla. Fabián ni siquiera aparece: el `JOIN` lo dejó afuera.',
            },
            {
              kind: 'bug',
              prompt: 'PostgreSQL rechaza esta consulta. ¿Qué línea tiene el error?',
              code: ['SELECT ciudad, nombre, COUNT(*)', 'FROM alumnos', 'GROUP BY ciudad;'],
              answer: 0,
              explain: 'Cada ciudad es una sola fila del resultado, pero tiene varios nombres: ¿cuál mostraría? `nombre` no está en el `GROUP BY` ni dentro de un agregado. SQLite la acepta y elige un nombre cualquiera, lo que es peor: un resultado que parece correcto y no lo es.',
            },
            {
              kind: 'input',
              prompt: 'Completa para ver solo las ciudades con al menos dos alumnos.',
              code: `SELECT ciudad, COUNT(*)
FROM alumnos
GROUP BY ciudad
___ COUNT(*) >= 2;`,
              answers: ['HAVING'],
              explain: 'La condición es sobre el grupo (cuántos alumnos tiene), así que va en `HAVING`, después del `GROUP BY`. Quedan Lima (3) y Quito (2).',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT DISTINCT c.nombre
FROM cursos c
JOIN inscripciones i ON i.curso_id = c.id
JOIN alumnos a ON a.id = i.alumno_id
WHERE a.ciudad = 'Quito';`,
              options: [
                'Bases de datos, Programación y Redes',
                'Redes',
                'Bases de datos y Redes',
                'Los cuatro cursos',
              ],
              answer: 0,
              explain: 'Los de Quito son Bruno (cursos 1 y 3) y Elena (cursos 2 y 3). Eso da Bases de datos, Redes, Programación y Redes otra vez; `DISTINCT` deja una sola Redes. Ética no tiene inscritos.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la consulta que devuelve los alumnos sin ninguna inscripción.',
              lines: [
                'SELECT a.nombre',
                'FROM alumnos a',
                'LEFT JOIN inscripciones i ON i.alumno_id = a.id',
                'WHERE i.alumno_id IS NULL;',
              ],
              explain: 'Es el patrón clásico para encontrar lo que no tiene pareja: `LEFT JOIN` conserva a todos y deja `NULL` donde no hubo pareja, y el `WHERE … IS NULL` se queda justo con esos. Devuelve a Fabián.',
            },
            {
              kind: 'choice',
              prompt: 'Quieres cada curso con su cantidad de inscritos, **incluidos** los que tienen 0. ¿Qué consulta lo hace?',
              options: [
                'SELECT c.nombre, COUNT(i.curso_id) FROM cursos c LEFT JOIN inscripciones i ON i.curso_id = c.id GROUP BY c.id, c.nombre;',
                'SELECT c.nombre, COUNT(i.curso_id) FROM cursos c JOIN inscripciones i ON i.curso_id = c.id GROUP BY c.id, c.nombre;',
                'SELECT c.nombre, COUNT(*) FROM cursos c LEFT JOIN inscripciones i ON i.curso_id = c.id GROUP BY c.id, c.nombre;',
                'SELECT c.nombre, COUNT(i.curso_id) FROM cursos c LEFT JOIN inscripciones i ON i.curso_id = c.id;',
              ],
              answer: 0,
              explain: 'Con `JOIN` Ética desaparece. Con `LEFT JOIN` aparece una vez, con `NULL` en `i`: `COUNT(*)` contaría esa fila y daría 1, pero `COUNT(i.curso_id)` ignora el `NULL` y da 0. Sin `GROUP BY`, todo se resumiría en una sola fila.',
            },
            {
              kind: 'input',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- cursos
-- id | nombre         | creditos
--  1 | Bases de datos |        6
--  2 | Programación   |        8
--  3 | Redes          |        4
--  4 | Ética          |        2
SELECT nombre
FROM cursos
WHERE creditos = (SELECT MAX(creditos) FROM cursos);`,
              answers: ['Programación', 'Programacion'],
              explain: 'La subconsulta da 8, el máximo de créditos, y la consulta de afuera busca el curso que tiene exactamente 8. Así se obtiene la fila completa del máximo, no solo el número.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve esta consulta?',
              code: `-- alumnos
-- id | nombre | edad | ciudad
--  1 | Ana    |   20 | Lima
--  2 | Bruno  |   23 | Quito
--  3 | Carla  |   19 | Lima
--  4 | Diego  |   25 | Bogotá
--  5 | Elena  |   22 | Quito
--  6 | Fabián |   21 | Lima
-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
SELECT nombre
FROM alumnos
WHERE id IN (SELECT alumno_id FROM inscripciones WHERE nota = 10);`,
              options: ['Carla', 'Ana y Carla', 'Ninguna fila', 'El número 3'],
              answer: 0,
              explain: 'La subconsulta devuelve los ids con alguna nota 10: solo el 3. `IN` busca los alumnos cuyo id está en esa lista, y el de id 3 es Carla.',
            },
          ],
        },
      ],
    },
    {
      id: 'modificar-y-disenar',
      title: 'Modificar y diseñar',
      description: 'Cambiar datos sin romper nada y diseñar tablas que se defienden solas.',
      levels: [
        {
          id: 'modificar-datos',
          title: 'INSERT, UPDATE y DELETE',
          lesson: `### Agregar, cambiar y borrar

\`\`\`sql
INSERT INTO alumnos (id, nombre, edad, ciudad)
VALUES (7, 'Gael', 24, 'Bogotá');

UPDATE alumnos
SET edad = edad + 1, ciudad = 'Lima'
WHERE id = 7;

DELETE FROM alumnos
WHERE id = 7;
\`\`\`

- \`INSERT\` agrega filas. Nombrar las columnas hace que la sentencia no dependa del orden en que se crearon.
- \`UPDATE\` cambia las filas que cumplen el \`WHERE\`. A la derecha del \`=\` puedes usar el valor actual, como en \`edad + 1\`.
- \`DELETE\` borra las filas que cumplen el \`WHERE\`.

### El WHERE que falta

\`UPDATE\` y \`DELETE\` sin \`WHERE\` no fallan: afectan **todas** las filas. \`DELETE FROM alumnos;\` vacía la tabla, y no hay papelera de reciclaje.

> Antes de un \`UPDATE\` o un \`DELETE\`, corre un \`SELECT\` con el mismo \`WHERE\` y mira qué filas vas a tocar.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuántas filas cambia esta sentencia en la tabla de 6 alumnos?',
              code: "UPDATE alumnos SET ciudad = 'Cusco';",
              options: [
                'Las 6: sin WHERE, cambia todas',
                'Ninguna: sin WHERE no hace nada',
                'Ninguna: da un error porque falta el WHERE',
                'Solo la primera',
              ],
              answer: 0,
              explain: 'El `WHERE` es opcional, y sin él la sentencia se aplica a todas las filas. Ahora los seis alumnos viven en Cusco. Es uno de los errores más caros de SQL.',
            },
            {
              kind: 'input',
              prompt: 'Completa para agregar un curso nuevo.',
              code: `___ cursos (id, nombre, creditos)
VALUES (5, 'Algoritmos', 6);`,
              answers: ['INSERT INTO'],
              explain: '`INSERT INTO tabla (columnas) VALUES (valores)`. Los valores van en el mismo orden que las columnas que nombraste.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que Carla pase a vivir en Quito.',
              code: `UPDATE alumnos
___ ciudad = 'Quito'
WHERE id = 3;`,
              answers: ['SET'],
              explain: "`SET` dice qué columnas cambian y a qué valor; para varias, se separan con comas: `SET ciudad = 'Quito', edad = 20`.",
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea tiene el error?',
              code: ['DELETE alumnos', 'WHERE id = 6;'],
              answer: 0,
              explain: 'La sintaxis es `DELETE FROM tabla WHERE …`. Sin `FROM`, SQLite y PostgreSQL dan un error de sintaxis. Fíjate en que no hay columnas: `DELETE` borra filas enteras.',
            },
            {
              kind: 'input',
              prompt: 'La tabla `cursos` empieza con sus 4 cursos (créditos 6, 8, 4 y 2). ¿Qué devuelve el `SELECT` final?',
              code: `INSERT INTO cursos (id, nombre, creditos)
VALUES (5, 'Algoritmos', 6), (6, 'Taller', 1);
DELETE FROM cursos WHERE creditos < 3;
SELECT COUNT(*) FROM cursos;`,
              answers: ['4'],
              explain: 'Con los dos nuevos hay 6 cursos. El `DELETE` borra los de menos de 3 créditos: Ética (2) y Taller (1). Quedan 4. Un solo `INSERT` puede agregar varias filas, separadas por comas.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la sentencia: sube un punto las notas del curso 3 que todavía no son 10.',
              lines: ['UPDATE inscripciones', 'SET nota = nota + 1', 'WHERE curso_id = 3', 'AND nota < 10;'],
              explain: '`UPDATE` con la tabla, `SET` con el cambio y `WHERE` con las filas. La segunda condición se agrega con `AND`, dentro del mismo `WHERE`.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál es la forma más segura de borrar las inscripciones del curso 3?',
              options: [
                'Correr SELECT * FROM inscripciones WHERE curso_id = 3, revisar las filas y después correr DELETE FROM inscripciones WHERE curso_id = 3',
                'Correr DELETE FROM inscripciones y volver a insertar las que sirven',
                'Correr DELETE * FROM inscripciones WHERE curso_id = 3',
                'Correr DROP TABLE inscripciones',
              ],
              answer: 0,
              explain: 'Probar el `WHERE` con un `SELECT` te muestra exactamente qué vas a borrar. `DELETE *` no es SQL válido, y `DROP TABLE` borra la tabla entera, estructura incluida.',
            },
          ],
        },
        {
          id: 'disenar-tablas',
          title: 'Diseñar tablas',
          lesson: `### Tablas que se defienden solas

\`\`\`sql
CREATE TABLE inscripciones (
  alumno_id INTEGER NOT NULL REFERENCES alumnos (id),
  curso_id  INTEGER NOT NULL REFERENCES cursos (id),
  nota      INTEGER,
  PRIMARY KEY (alumno_id, curso_id)
);
\`\`\`

- La **clave primaria** identifica cada fila: no se repite y no puede ser \`NULL\`. Puede tener varias columnas: aquí, un alumno se inscribe una sola vez en cada curso.
- Una **clave foránea** (\`REFERENCES\`) exige que el valor exista en la otra tabla: no puede haber inscripciones en un curso inventado.
- \`NOT NULL\` obliga a dar un valor. \`nota\` puede quedar en \`NULL\` mientras no haya calificación.

### Índices y transacciones

Un **índice** acelera las búsquedas por una columna, a cambio de espacio y de escrituras un poco más lentas:

\`\`\`sql
CREATE INDEX idx_inscripciones_curso ON inscripciones (curso_id);
\`\`\`

Una **transacción** agrupa cambios que tienen que aplicarse todos o ninguno. Entre \`BEGIN\` y \`COMMIT\`, nadie ve los cambios a medias, y \`ROLLBACK\` los deshace todos.

> En SQLite, las claves foráneas solo se revisan si activas \`PRAGMA foreign_keys = ON;\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué garantiza una clave primaria?',
              options: [
                'Que cada valor sea único y no sea NULL',
                'Que la tabla se guarde ordenada por esa columna',
                'Que esa columna no se pueda modificar nunca',
                'Que esa columna apunte a otra tabla',
              ],
              answer: 0,
              explain: 'La clave primaria sirve para identificar cada fila sin ambigüedad: por eso no admite repetidos ni `NULL`. Apuntar a otra tabla es lo que hace una clave foránea.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que todo curso tenga nombre obligatoriamente.',
              code: `CREATE TABLE cursos (
  id       INTEGER PRIMARY KEY,
  nombre   TEXT ___,
  creditos INTEGER NOT NULL
);`,
              answers: ['NOT NULL'],
              explain: '`NOT NULL` hace que la base de datos rechace cualquier `INSERT` o `UPDATE` que deje `nombre` vacío. Así un error del programa no termina guardado como un curso sin nombre.',
            },
            {
              kind: 'choice',
              prompt: 'Con las claves foráneas activas y sin un curso con id 99, ¿qué pasa con este `INSERT`?',
              code: `INSERT INTO inscripciones (alumno_id, curso_id, nota)
VALUES (1, 99, 7);`,
              options: [
                'Falla: viola la clave foránea de curso_id',
                'Se inserta y crea el curso 99',
                'Se inserta con curso_id en NULL',
                'Se inserta sin problemas',
              ],
              answer: 0,
              explain: '`curso_id REFERENCES cursos (id)` exige que el 99 exista en `cursos`. Como no existe, la base de datos rechaza la fila. Esa es la idea: que los datos no puedan quedar apuntando a la nada.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué `INSERT` falla?',
              code: [
                'INSERT INTO inscripciones (alumno_id, curso_id, nota) VALUES (3, 1, 8);',
                'INSERT INTO inscripciones (alumno_id, curso_id, nota) VALUES (3, 3, 6);',
                'INSERT INTO inscripciones (alumno_id, curso_id, nota) VALUES (3, 1, 9);',
              ],
              answer: 2,
              explain: 'La clave primaria es el par `(alumno_id, curso_id)`, y el par `(3, 1)` ya se insertó en la primera línea. La base de datos rechaza el repetido: Carla no puede estar dos veces en el mismo curso. Para cambiarle la nota va un `UPDATE`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para crear la tabla con sus columnas en este orden: alumno_id, curso_id y nota, y la clave primaria al final.',
              lines: [
                'CREATE TABLE inscripciones (',
                '  alumno_id INTEGER NOT NULL REFERENCES alumnos (id),',
                '  curso_id INTEGER NOT NULL REFERENCES cursos (id),',
                '  nota INTEGER,',
                '  PRIMARY KEY (alumno_id, curso_id)',
                ');',
              ],
              explain: 'Las restricciones que abarcan varias columnas, como una clave primaria compuesta, se escriben después de las columnas. Cada elemento va separado por coma, salvo el último.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuándo conviene crear este índice?',
              code: 'CREATE INDEX idx_inscripciones_curso ON inscripciones (curso_id);',
              options: [
                'Cuando consultas seguido con WHERE curso_id = …: la búsqueda deja de recorrer toda la tabla',
                'Siempre, en todas las columnas: los índices no cuestan nada',
                'Cuando quieres que curso_id no se repita',
                'Cuando quieres que SELECT devuelva las filas ordenadas sin ORDER BY',
              ],
              answer: 0,
              explain: 'Un índice es como el índice de un libro: permite ir directo a las filas con cierto `curso_id`. Ocupa espacio y hay que actualizarlo en cada escritura, así que se crea para las búsquedas frecuentes. Para evitar repetidos existe `CREATE UNIQUE INDEX`.',
            },
            {
              kind: 'choice',
              prompt: 'Entre `BEGIN` y `COMMIT` hiciste un `DELETE`, y el `INSERT` siguiente falló. ¿Qué escribes para que el `DELETE` no quede aplicado?',
              options: ['ROLLBACK;', 'COMMIT;', 'DELETE FROM inscripciones;', 'Nada: SQL deshace todo solo'],
              answer: 0,
              explain: '`ROLLBACK` deshace todo lo hecho desde el `BEGIN`. No confíes en que se deshaga solo: en SQLite, un error en una sentencia no cancela la transacción, y un `COMMIT` guardaría el `DELETE`.',
            },
          ],
        },
        {
          id: 'jefe-modificar-y-disenar',
          title: 'Jefe: Modificar y diseñar',
          boss: true,
          lesson: `### Repaso del mundo

- \`INSERT INTO … VALUES\`, \`UPDATE … SET … WHERE\` y \`DELETE FROM … WHERE\`. Sin \`WHERE\`, \`UPDATE\` y \`DELETE\` tocan todas las filas.
- \`PRIMARY KEY\`: único y no nulo. \`REFERENCES\`: el valor tiene que existir en la otra tabla. \`NOT NULL\`: obligatorio.
- Un índice acelera las búsquedas y cuesta espacio y escrituras.
- \`BEGIN\` … \`COMMIT\` aplica todo junto; \`ROLLBACK\` lo deshace.

\`\`\`sql
BEGIN;
INSERT INTO cursos (id, nombre, creditos) VALUES (5, 'Algoritmos', 6);
INSERT INTO inscripciones (alumno_id, curso_id) VALUES (6, 5);
COMMIT;
\`\`\`

> Antes de cada sentencia que modifica datos, pregúntate dos cosas: ¿qué filas toca? y ¿qué restricción podría rechazarla?`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué hace `DELETE FROM inscripciones;`?',
              options: [
                'Borra todas las filas; la tabla sigue existiendo, vacía',
                'Borra la tabla completa, con su estructura',
                'Nada: da un error porque falta el WHERE',
                'Borra solo la última fila',
              ],
              answer: 0,
              explain: 'Sin `WHERE`, `DELETE` borra todas las filas, pero la tabla queda definida y vacía. Borrar la tabla misma es `DROP TABLE`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué devuelve el `SELECT`?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
UPDATE inscripciones SET nota = nota + 2 WHERE nota < 6;
SELECT MIN(nota) FROM inscripciones;`,
              answers: ['6'],
              explain: 'Las notas menores que 6 son el 5 de Diego y el 4 de Elena, que pasan a 7 y 6. Ahora la más baja es 6: la de Bruno en el curso 1 y la de Elena, que antes era un 4.',
            },
            {
              kind: 'bug',
              prompt: 'Solo Ana (id 1) se mudó a Quito. ¿Qué línea hay que corregir antes del `COMMIT`?',
              code: ['BEGIN;', "UPDATE alumnos SET ciudad = 'Quito';", 'COMMIT;'],
              answer: 1,
              explain: 'Sin `WHERE`, el `UPDATE` muda a los seis alumnos. Va `WHERE id = 1`. La transacción no protege de esto por sí sola; sí te da la oportunidad de mirar y hacer `ROLLBACK` antes del `COMMIT`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `curso_id` tenga que existir en `cursos`.',
              code: `CREATE TABLE inscripciones (
  alumno_id INTEGER NOT NULL REFERENCES alumnos (id),
  curso_id  INTEGER NOT NULL ___ cursos (id),
  nota      INTEGER,
  PRIMARY KEY (alumno_id, curso_id)
);`,
              answers: ['REFERENCES'],
              explain: '`REFERENCES tabla (columna)` declara una clave foránea en la misma línea de la columna. También se puede escribir al final: `FOREIGN KEY (curso_id) REFERENCES cursos (id)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué devuelve el `SELECT` final?',
              code: `BEGIN;
DELETE FROM inscripciones WHERE curso_id = 1;
ROLLBACK;
SELECT COUNT(*) FROM inscripciones;`,
              options: ['8', '5', '0', '3'],
              answer: 0,
              explain: 'El `DELETE` borró las 3 inscripciones del curso 1, pero `ROLLBACK` deshizo todo lo de la transacción. La tabla vuelve a tener sus 8 filas.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la transacción: crea el curso 5 e inscribe a Fabián (id 6) en él, con las claves foráneas activas.',
              lines: [
                'BEGIN;',
                "INSERT INTO cursos (id, nombre, creditos) VALUES (5, 'Algoritmos', 6);",
                'INSERT INTO inscripciones (alumno_id, curso_id) VALUES (6, 5);',
                'COMMIT;',
              ],
              explain: 'La clave foránea exige que el curso 5 exista antes de la inscripción que lo usa, así que el orden de los `INSERT` importa. Y van dentro de una transacción para que no quede un curso creado sin la inscripción si algo falla en medio.',
            },
            {
              kind: 'choice',
              prompt: '`nombre` es `NOT NULL` en `cursos`. ¿Qué pasa con esta sentencia?',
              code: 'INSERT INTO cursos (id, creditos) VALUES (5, 6);',
              options: [
                'Falla: nombre quedaría en NULL y la columna no lo permite',
                'Se inserta con nombre vacío',
                'Se inserta con nombre NULL',
                'Se inserta con el nombre del curso anterior',
              ],
              answer: 0,
              explain: 'Una columna que no nombras en el `INSERT` recibe su valor por omisión, que si no se definió otro es `NULL`. `NOT NULL` lo rechaza. Para un valor por omisión distinto existe `DEFAULT`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué devuelve el `SELECT`?',
              code: `-- inscripciones
-- alumno_id | curso_id | nota
--         1 |        1 |    9
--         1 |        2 |    7
--         2 |        1 |    6
--         2 |        3 |    8
--         3 |        2 |   10
--         4 |        1 |    5
--         5 |        2 |    8
--         5 |        3 |    4
DELETE FROM inscripciones WHERE nota >= 8;
SELECT COUNT(*) FROM inscripciones;`,
              answers: ['4'],
              explain: 'Las notas de 8 o más son 9, 8, 10 y 8: cuatro filas borradas. De las 8 quedan 4 (las notas 7, 6, 5 y 4).',
            },
            {
              kind: 'choice',
              prompt: '¿Qué cuesta crear un índice?',
              options: [
                'Espacio extra, y que INSERT, UPDATE y DELETE sean un poco más lentos',
                'Nada: solo tiene ventajas',
                'Que las búsquedas por esa columna sean más lentas',
                'Que ya no se puedan repetir valores en esa columna',
              ],
              answer: 0,
              explain: 'El índice es una estructura aparte que la base de datos mantiene al día: cada escritura en la tabla también lo actualiza. Por eso se crean para las columnas que se buscan seguido, no para todas.',
            },
          ],
        },
      ],
    },
  ],
};
