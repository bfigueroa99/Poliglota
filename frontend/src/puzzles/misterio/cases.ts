// Los casos del Misterio SQL, de fácil a difícil. Historias y datos propios. En cada uno, la respuesta sale solo de
// combinar tablas: una prueba (cases.test.ts) corre la solución en SQLite y comprueba que con una pista menos quedan
// sospechosos de más.

import type { MisterioDef } from './types';

export const HOW_TO = `Cada caso trae una historia y una base de datos de verdad: SQLite, corriendo en tu navegador. Escribe consultas SQL, córrelas con **Ejecutar** (o \`Ctrl+Enter\`) y mira sus filas. Cuando sepas quién fue, escribe su nombre y acúsalo.

- Consultar no cuesta nada: prueba todas las que quieras. Cada consulta corre sobre la base intacta, así que un \`DELETE\` no borra la verdad.
- Cada acusación equivocada quita una estrella.
- La respuesta nunca está en una sola tabla: hay que unirlas con \`JOIN\`.

\`\`\`sql
SELECT puerta, hora
FROM accesos
ORDER BY hora
LIMIT 5;
\`\`\``;

export const CASES: MisterioDef[] = [
  {
    id: 'tanque-vacio',
    title: 'El tanque vacío',
    difficulty: 1,
    story: `Esta mañana, el tanque B de la nave amaneció vacío: alguien sacó el combustible durante la noche. Lo que se sabe:

- El sensor del tanque marcó la caída del nivel **entre las 02:00 y las 04:00**.
- La cámara del pasillo no muestra caras, pero sí el overol: era de alguien de **Ingeniería**.
- Cada puerta de la nave anota qué tarjeta la abrió y a qué hora.

¿Quién abrió el tanque B en esa ventana y es de Ingeniería?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, area TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Ada Ríos', 'Mando'),
  (2, 'Bruno Salas', 'Ingeniería'),
  (3, 'Carla Méndez', 'Navegación'),
  (4, 'Diego Fuentes', 'Cocina'),
  (5, 'Elena Torres', 'Ingeniería'),
  (6, 'Félix Navarro', 'Medicina'),
  (7, 'Gloria Pinto', 'Comunicaciones'),
  (8, 'Hugo Vera', 'Navegación'),
  (9, 'Inés Rojas', 'Ingeniería'),
  (10, 'Julián Soto', 'Cocina');
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 1, 'Puente', '22:05'),
  (2, 4, 'Cocina', '22:30'),
  (3, 2, 'Tanque B', '23:15'),
  (4, 7, 'Comunicaciones', '23:50'),
  (5, 3, 'Puente', '00:40'),
  (6, 6, 'Enfermería', '01:10'),
  (7, 9, 'Sala de máquinas', '01:45'),
  (8, 3, 'Tanque B', '02:20'),
  (9, 8, 'Puente', '02:35'),
  (10, 5, 'Sala de máquinas', '02:50'),
  (11, 5, 'Tanque B', '03:12'),
  (12, 10, 'Cocina', '03:30'),
  (13, 7, 'Tanque B', '03:41'),
  (14, 9, 'Bodega', '03:55'),
  (15, 2, 'Sala de máquinas', '04:20'),
  (16, 2, 'Tanque B', '05:05'),
  (17, 1, 'Puente', '06:00'),
  (18, 4, 'Cocina', '06:15');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'area'], about: 'Quién va a bordo y en qué área trabaja.' },
      {
        name: 'accesos',
        columns: ['id', 'tripulante_id', 'puerta', 'hora'],
        about: 'Cada puerta abierta esa noche: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.',
      },
    ],
    starter: 'SELECT *\nFROM accesos\nLIMIT 10;',
    answer: 'Elena Torres',
    solution: `SELECT t.nombre, a.hora
FROM accesos AS a
JOIN tripulantes AS t ON t.id = a.tripulante_id
WHERE a.puerta = 'Tanque B'
  AND a.hora BETWEEN '02:00' AND '04:00'
  AND t.area = 'Ingeniería';`,
    epilogue: `El registro de \`accesos\` dice qué tarjeta abrió cada puerta y cuándo, pero no de qué área es: eso está en \`tripulantes\`. \`JOIN … ON t.id = a.tripulante_id\` pone cada acceso al lado de quien lo hizo, y el \`WHERE\` filtra con las tres pistas a la vez. Con dos de las tres quedaban sospechosos de más: tres personas abrieron el tanque en la ventana, y otra de Ingeniería lo abrió fuera de ella.`,
  },
  {
    id: 'nota-anonima',
    title: 'La nota anónima',
    difficulty: 1,
    story: `Alguien dejó una nota en la mesa del comedor: «El motor 2 suena raro. Revísenlo. — **M.**». Es un buen dato, y el equipo de máquinas quiere hablar con quien la escribió. Lo que se sabe:

- La firma es una inicial: su nombre **empieza con M**.
- El papel es de los que hay solo en los camarotes de la **cubierta 3**.
- A las 22:00 la mesa estaba limpia: la nota la dejó alguien que entró al **Comedor** a esa hora **o después**, antes de medianoche.

¿Quién escribió la nota?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, cubierta INTEGER NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Marta Olea', 3),
  (2, 'Nicolás Araya', 3),
  (3, 'Mateo Bravo', 2),
  (4, 'Miriam Castro', 3),
  (5, 'Omar Duarte', 1),
  (6, 'Paula Escobar', 2),
  (7, 'Rodrigo Fierro', 3),
  (8, 'Manuel Godoy', 1);
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 4, 'Comedor', '19:30'),
  (2, 5, 'Comedor', '20:10'),
  (3, 1, 'Enfermería', '21:15'),
  (4, 3, 'Comedor', '22:15'),
  (5, 7, 'Gimnasio', '22:20'),
  (6, 1, 'Comedor', '22:40'),
  (7, 6, 'Comedor', '22:55'),
  (8, 2, 'Comedor', '23:05'),
  (9, 4, 'Camarotes', '23:10'),
  (10, 8, 'Puente', '23:30');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'cubierta'], about: 'Quién va a bordo y en qué cubierta está su camarote.' },
      { name: 'accesos', columns: ['id', 'tripulante_id', 'puerta', 'hora'], about: 'Cada puerta abierta: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.' },
    ],
    starter: 'SELECT *\nFROM tripulantes;',
    answer: 'Marta Olea',
    solution: `SELECT t.nombre, a.hora
FROM accesos AS a
JOIN tripulantes AS t ON t.id = a.tripulante_id
WHERE a.puerta = 'Comedor'
  AND a.hora >= '22:00'
  AND t.cubierta = 3
  AND t.nombre LIKE 'M%';`,
    epilogue: `La inicial se busca con \`LIKE 'M%'\`: el \`%\` vale por cualquier texto, incluso ninguno. La hora es texto, pero como siempre va con dos dígitos (\`HH:MM\`) se compara bien con \`>=\`. Miriam Castro calzaba en el nombre y la cubierta, y entró al comedor, solo que a las 19:30. Sin una cualquiera de las tres pistas quedaban dos personas. Y el motor 2, en efecto, tenía un perno suelto.`,
  },
  {
    id: 'mochila-olvidada',
    title: 'La mochila olvidada',
    difficulty: 1,
    story: `Apareció una mochila sin nombre junto al **Muelle**, y hay que devolverla. Lo que se sabe:

- Es **verde**.
- En la balanza marca **más de 8 kilos**.
- La encontraron a las 08:00: su dueño o dueña pasó por la puerta del Muelle **antes de esa hora**.

Cada mochila está registrada con su color y su peso, y hay quien trajo más de una. ¿De quién es?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Abel Cárdenas'),
  (2, 'Bárbara Donoso'),
  (3, 'Cristóbal Elgueta'),
  (4, 'Daniela Figueroa'),
  (5, 'Ernesto Gálvez'),
  (6, 'Florencia Ibarra'),
  (7, 'Gonzalo Jeria');
CREATE TABLE mochilas (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), color TEXT NOT NULL, kilos REAL NOT NULL);
INSERT INTO mochilas VALUES
  (1, 1, 'Verde', 5.5),
  (2, 1, 'Azul', 9.2),
  (3, 2, 'Verde', 9.4),
  (4, 3, 'Roja', 10.1),
  (5, 4, 'Verde', 11.3),
  (6, 5, 'Negra', 7.4),
  (7, 6, 'Verde', 6.2),
  (8, 7, 'Azul', 8.5);
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 1, 'Muelle', '07:10'),
  (2, 5, 'Puente', '07:15'),
  (3, 4, 'Muelle', '07:35'),
  (4, 6, 'Cocina', '07:40'),
  (5, 3, 'Muelle', '07:50'),
  (6, 4, 'Comedor', '09:00'),
  (7, 2, 'Muelle', '09:20'),
  (8, 7, 'Muelle', '10:05');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre'], about: 'Quién va a bordo.' },
      { name: 'mochilas', columns: ['id', 'tripulante_id', 'color', 'kilos'], about: 'Las mochilas registradas: de quién es cada una, su color y su peso. Alguien puede tener varias.' },
      { name: 'accesos', columns: ['id', 'tripulante_id', 'puerta', 'hora'], about: 'Cada puerta abierta: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.' },
    ],
    starter: 'SELECT *\nFROM mochilas;',
    answer: 'Daniela Figueroa',
    solution: `SELECT t.nombre, m.kilos, a.hora
FROM mochilas AS m
JOIN tripulantes AS t ON t.id = m.tripulante_id
JOIN accesos AS a ON a.tripulante_id = t.id
WHERE m.color = 'Verde'
  AND m.kilos > 8
  AND a.puerta = 'Muelle'
  AND a.hora < '08:00';`,
    epilogue: `Las mochilas y los accesos no se conocen entre sí: los une la persona, así que hacen falta dos \`JOIN\` por el mismo \`id\`. La trampa era Abel Cárdenas, que pasó temprano, tiene una mochila verde y también una de más de 8 kilos, pero son **dos mochilas distintas**. El \`WHERE\` mira cada fila por separado, y en ninguna de las suyas se cumplen las dos cosas a la vez.`,
  },
  {
    id: 'muestra-perdida',
    title: 'La muestra perdida',
    difficulty: 2,
    story: `Ayer desapareció la muestra de algas que el laboratorio guardaba en su congelador. Lo que se sabe:

- A las 13:00 la muestra estaba; a las 15:00 ya no. La puerta del **Laboratorio** anota cada tarjeta que la abre.
- El congelador tiene su propia cerradura: solo lo abre una tarjeta con el permiso **Congelador**. Los permisos de cada uno están en \`permisos\`, uno por fila.
- Un mecánico vio salir del laboratorio a alguien con el brazalete del turno de **Tarde**.

¿Quién entró al laboratorio en esa ventana, puede abrir el congelador y es del turno de Tarde?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, turno TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Andrea Molina', 'Mañana'),
  (2, 'Bastián Cortés', 'Tarde'),
  (3, 'Camila Herrera', 'Noche'),
  (4, 'Daniel Ibáñez', 'Tarde'),
  (5, 'Esteban Lagos', 'Mañana'),
  (6, 'Fernanda Ortiz', 'Tarde'),
  (7, 'Gabriel Paredes', 'Noche'),
  (8, 'Helena Quiroga', 'Tarde'),
  (9, 'Ignacio Reyes', 'Mañana'),
  (10, 'Josefina Sepúlveda', 'Tarde'),
  (11, 'Lucas Tapia', 'Noche'),
  (12, 'Martina Urrutia', 'Mañana');
CREATE TABLE permisos (tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), permiso TEXT NOT NULL, PRIMARY KEY (tripulante_id, permiso));
INSERT INTO permisos VALUES
  (1, 'Laboratorio'),
  (1, 'Congelador'),
  (2, 'Puente'),
  (3, 'Laboratorio'),
  (4, 'Laboratorio'),
  (4, 'Bodega'),
  (5, 'Laboratorio'),
  (5, 'Congelador'),
  (6, 'Laboratorio'),
  (6, 'Congelador'),
  (6, 'Bodega'),
  (7, 'Bodega'),
  (8, 'Laboratorio'),
  (8, 'Congelador'),
  (9, 'Puente'),
  (10, 'Bodega'),
  (11, 'Bodega'),
  (12, 'Enfermería');
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 1, 'Laboratorio', '09:10'),
  (2, 9, 'Puente', '10:00'),
  (3, 8, 'Laboratorio', '11:00'),
  (4, 5, 'Laboratorio', '13:20'),
  (5, 2, 'Puente', '13:30'),
  (6, 3, 'Laboratorio', '13:50'),
  (7, 6, 'Laboratorio', '14:05'),
  (8, 10, 'Bodega', '14:10'),
  (9, 4, 'Laboratorio', '14:40'),
  (10, 12, 'Enfermería', '14:55'),
  (11, 6, 'Bodega', '15:10'),
  (12, 8, 'Laboratorio', '15:30'),
  (13, 7, 'Bodega', '16:00'),
  (14, 11, 'Comedor', '17:20');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'turno'], about: 'Quién va a bordo y en qué turno trabaja.' },
      {
        name: 'permisos',
        columns: ['tripulante_id', 'permiso'],
        about: 'Qué puede abrir la tarjeta de cada uno: una fila por permiso, así que alguien puede tener varias.',
      },
      {
        name: 'accesos',
        columns: ['id', 'tripulante_id', 'puerta', 'hora'],
        about: 'Cada puerta abierta ese día: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.',
      },
    ],
    starter: 'SELECT *\nFROM permisos\nLIMIT 10;',
    answer: 'Fernanda Ortiz',
    solution: `SELECT t.nombre, a.hora
FROM accesos AS a
JOIN tripulantes AS t ON t.id = a.tripulante_id
JOIN permisos AS p ON p.tripulante_id = t.id
WHERE a.puerta = 'Laboratorio'
  AND a.hora BETWEEN '13:00' AND '15:00'
  AND p.permiso = 'Congelador'
  AND t.turno = 'Tarde';`,
    epilogue: `Esta vez la verdad estaba repartida en tres tablas: \`accesos\` dice quién abrió el laboratorio y cuándo, \`tripulantes\` de qué turno es y \`permisos\` qué puede abrir. Dos \`JOIN\` las ponen en la misma fila, y como \`permisos\` tiene una fila por permiso, cada acceso aparece una vez por cada permiso de su dueño: el \`WHERE\` se queda con la del congelador. Ojo con el permiso **Laboratorio**: abre la puerta, no el congelador, y Daniel Ibáñez lo tenía. Con dos de las tres pistas siempre quedaban dos personas.`,
  },
  {
    id: 'raciones-de-mas',
    title: 'Raciones de más',
    difficulty: 2,
    story: `Falta chocolate en la bodega, y todavía quedan tres meses de viaje. Lo que se sabe:

- Alguien se llevó **más de 10 barras** en total esta semana, de a pocas, para que no se notara. Cada retiro está anotado.
- Abrió la **Bodega** de madrugada, **entre las 00:00 y las 05:00**.
- Dejó envoltorios sobre las cartas estelares: es de **Navegación**.

¿Quién se está comiendo el chocolate?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, area TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Amparo Lillo', 'Navegación'),
  (2, 'Boris Muñoz', 'Cocina'),
  (3, 'Cecilia Neira', 'Navegación'),
  (4, 'Dante Olguín', 'Navegación'),
  (5, 'Eva Pizarro', 'Medicina'),
  (6, 'Fabián Quezada', 'Mando');
CREATE TABLE retiros (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), producto TEXT NOT NULL, cantidad INTEGER NOT NULL);
INSERT INTO retiros VALUES
  (1, 1, 'Chocolate', 4),
  (2, 2, 'Chocolate', 6),
  (3, 3, 'Chocolate', 5),
  (4, 4, 'Chocolate', 7),
  (5, 5, 'Chocolate', 2),
  (6, 1, 'Café', 1),
  (7, 3, 'Café', 4),
  (8, 1, 'Chocolate', 3),
  (9, 6, 'Chocolate', 3),
  (10, 4, 'Chocolate', 6),
  (11, 3, 'Chocolate', 5),
  (12, 2, 'Chocolate', 6),
  (13, 5, 'Café', 2),
  (14, 1, 'Chocolate', 5);
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 3, 'Bodega', '01:40'),
  (2, 1, 'Bodega', '02:15'),
  (3, 6, 'Puente', '02:50'),
  (4, 2, 'Bodega', '03:30'),
  (5, 5, 'Bodega', '04:10'),
  (6, 4, 'Puente', '04:30'),
  (7, 2, 'Cocina', '06:00'),
  (8, 4, 'Bodega', '14:00'),
  (9, 1, 'Puente', '15:20');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'area'], about: 'Quién va a bordo y en qué área trabaja.' },
      { name: 'retiros', columns: ['id', 'tripulante_id', 'producto', 'cantidad'], about: 'Lo que cada uno sacó de la bodega esta semana: una fila por retiro, con el producto y cuántas unidades.' },
      { name: 'accesos', columns: ['id', 'tripulante_id', 'puerta', 'hora'], about: 'Cada puerta abierta: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.' },
    ],
    starter: 'SELECT *\nFROM retiros;',
    answer: 'Amparo Lillo',
    solution: `SELECT t.nombre, sum(r.cantidad) AS barras
FROM tripulantes AS t
JOIN retiros AS r ON r.tripulante_id = t.id
WHERE r.producto = 'Chocolate'
  AND t.area = 'Navegación'
  AND t.id IN (
    SELECT tripulante_id
    FROM accesos
    WHERE puerta = 'Bodega' AND hora BETWEEN '00:00' AND '05:00'
  )
GROUP BY t.id, t.nombre
HAVING sum(r.cantidad) > 10;`,
    epilogue: `Ningún retiro pasa de 10 barras: el total aparece al sumar por persona, con \`sum(cantidad)\` y \`GROUP BY\`. Como la condición es sobre la suma, va en \`HAVING\` y no en \`WHERE\`, que filtra filas antes de agrupar. Ahí mismo está la trampa: Cecilia Neira sacó 10 barras justas, que no son **más** de 10, y si no filtras el producto se le suma el café y parece culpable. La madrugada se revisa con una subconsulta: unir también \`accesos\` repetiría cada retiro por cada puerta abierta e inflaría la suma.`,
  },
  {
    id: 'apagon-general',
    title: 'El apagón general',
    difficulty: 2,
    story: `Anoche se cortó la luz de toda la nave: alguien bajó la palanca del generador. A las 21:15 se pasó lista en las zonas de reunión. Lo que se sabe:

- Para llegar a la palanca hay que abrir la puerta del **Generador**, y el corte fue **entre las 20:00 y las 21:00**.
- La palanca tiene un seguro que solo sabe soltar la gente de **Ingeniería**.
- Quien lo hizo **no se presentó** cuando pasaron lista: no está en \`asistencias\`.

¿Quién bajó la palanca?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, area TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Aldo Riquelme', 'Ingeniería'),
  (2, 'Berta Silva', 'Ingeniería'),
  (3, 'Ciro Toledo', 'Cocina'),
  (4, 'Dora Ulloa', 'Ingeniería'),
  (5, 'Elías Varas', 'Mando'),
  (6, 'Fanny Yáñez', 'Medicina'),
  (7, 'Gaspar Zamora', 'Navegación');
CREATE TABLE asistencias (id INTEGER PRIMARY KEY, tripulante_id INTEGER REFERENCES tripulantes (id), zona TEXT NOT NULL);
INSERT INTO asistencias VALUES
  (1, 5, 'Puente'),
  (2, 1, 'Comedor'),
  (3, NULL, 'Comedor'),
  (4, 6, 'Enfermería'),
  (5, 7, 'Puente');
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 4, 'Generador', '18:30'),
  (2, 6, 'Enfermería', '19:45'),
  (3, 3, 'Generador', '20:10'),
  (4, 1, 'Generador', '20:25'),
  (5, 2, 'Generador', '20:40'),
  (6, 7, 'Puente', '20:50'),
  (7, 5, 'Puente', '20:55'),
  (8, 1, 'Comedor', '21:12');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'area'], about: 'Quién va a bordo y en qué área trabaja.' },
      { name: 'asistencias', columns: ['id', 'tripulante_id', 'zona'], about: 'Quién se presentó cuando pasaron lista, y en qué zona. Una visita sin tarjeta quedó anotada con `NULL`.' },
      { name: 'accesos', columns: ['id', 'tripulante_id', 'puerta', 'hora'], about: 'Cada puerta abierta: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.' },
    ],
    starter: 'SELECT *\nFROM asistencias;',
    answer: 'Berta Silva',
    solution: `SELECT t.nombre, a.hora
FROM tripulantes AS t
JOIN accesos AS a ON a.tripulante_id = t.id
LEFT JOIN asistencias AS s ON s.tripulante_id = t.id
WHERE a.puerta = 'Generador'
  AND a.hora BETWEEN '20:00' AND '21:00'
  AND t.area = 'Ingeniería'
  AND s.id IS NULL;`,
    epilogue: `Había que encontrar una fila que **no** está. \`LEFT JOIN\` conserva a cada tripulante aunque no tenga asistencia y rellena esas columnas con \`NULL\`; \`s.id IS NULL\` se queda justo con quienes faltaron. \`NOT EXISTS\` también sirve. Con \`NOT IN (SELECT tripulante_id FROM asistencias)\` no salía nadie: la visita sin tarjeta dejó un \`NULL\` en la lista, y compararse con \`NULL\` nunca da verdadero. Para usarlo hay que sacar antes ese \`NULL\`.`,
  },
  {
    id: 'registro-borrado',
    title: 'El registro borrado',
    difficulty: 3,
    story: `Anoche, a las **21:40**, alguien borró el registro de mensajes desde la consola **C2** de Comunicaciones. El respaldo de la noche alcanzó a guardar una copia: está en \`mensajes\`. Lo que se sabe:

- La consola C2 anota cada sesión con su hora de inicio y de fin. A las 21:40, quien borró el registro tenía una sesión **abierta** en ella.
- Todos declararon dónde estuvieron **entre las 21:00 y las 22:00**. Quien lo hizo mintió: la puerta del lugar que dijo no registra su tarjeta en esa hora.
- La cuota es de **4 mensajes** al día por persona. El registro borrado mostraba quién se había pasado, y quien lo borró se pasó.

¿Quién tenía la sesión abierta, mintió sobre dónde estaba y mandó más de 4 mensajes?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, area TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Alma Contreras', 'Comunicaciones'),
  (2, 'Benito Díaz', 'Ingeniería'),
  (3, 'Clara Espinoza', 'Navegación'),
  (4, 'Damián Farías', 'Comunicaciones'),
  (5, 'Emilia Gallardo', 'Medicina'),
  (6, 'Franco Henríquez', 'Cocina'),
  (7, 'Gabriela Jara', 'Comunicaciones'),
  (8, 'Héctor Leiva', 'Mando'),
  (9, 'Irene Mora', 'Ingeniería'),
  (10, 'Joaquín Núñez', 'Navegación'),
  (11, 'Karina Olivares', 'Medicina'),
  (12, 'Leonel Pizarro', 'Comunicaciones');
CREATE TABLE sesiones (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), consola TEXT NOT NULL, inicio TEXT NOT NULL, fin TEXT NOT NULL);
INSERT INTO sesiones VALUES
  (1, 1, 'C1', '19:00', '19:30'),
  (2, 2, 'C1', '20:10', '20:40'),
  (3, 1, 'C2', '21:00', '22:00'),
  (4, 10, 'C2', '21:05', '21:35'),
  (5, 4, 'C2', '21:20', '21:50'),
  (6, 7, 'C1', '21:30', '22:00'),
  (7, 9, 'C2', '21:25', '21:55'),
  (8, 12, 'C2', '21:45', '22:15');
CREATE TABLE declaraciones (tripulante_id INTEGER PRIMARY KEY REFERENCES tripulantes (id), lugar TEXT NOT NULL);
INSERT INTO declaraciones VALUES
  (1, 'Comedor'),
  (2, 'Gimnasio'),
  (3, 'Biblioteca'),
  (4, 'Gimnasio'),
  (5, 'Enfermería'),
  (6, 'Comedor'),
  (7, 'Comunicaciones'),
  (8, 'Biblioteca'),
  (9, 'Gimnasio'),
  (10, 'Comedor'),
  (11, 'Enfermería'),
  (12, 'Camarotes');
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 8, 'Biblioteca', '20:50'),
  (2, 3, 'Biblioteca', '21:05'),
  (3, 1, 'Comedor', '21:10'),
  (4, 2, 'Gimnasio', '21:15'),
  (5, 12, 'Camarotes', '21:15'),
  (6, 9, 'Sala de máquinas', '21:20'),
  (7, 5, 'Enfermería', '21:25'),
  (8, 7, 'Comunicaciones', '21:28'),
  (9, 6, 'Comedor', '21:30'),
  (10, 11, 'Enfermería', '21:40'),
  (11, 4, 'Camarotes', '21:50'),
  (12, 9, 'Gimnasio', '22:05'),
  (13, 10, 'Comedor', '22:20');
CREATE TABLE mensajes (id INTEGER PRIMARY KEY, remitente_id INTEGER NOT NULL REFERENCES tripulantes (id), destino TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO mensajes VALUES
  (1, 1, 'Puente', '08:05'),
  (2, 9, 'Ingeniería', '08:40'),
  (3, 3, 'Navegación', '09:00'),
  (4, 10, 'Puente', '09:15'),
  (5, 1, 'Cocina', '09:30'),
  (6, 12, 'Puente', '10:10'),
  (7, 4, 'Medicina', '10:45'),
  (8, 9, 'Puente', '11:20'),
  (9, 2, 'Ingeniería', '11:50'),
  (10, 1, 'Medicina', '12:15'),
  (11, 3, 'Puente', '12:40'),
  (12, 10, 'Navegación', '13:05'),
  (13, 7, 'Puente', '13:30'),
  (14, 12, 'Cocina', '13:55'),
  (15, 9, 'Mando', '14:20'),
  (16, 1, 'Ingeniería', '14:45'),
  (17, 5, 'Puente', '15:10'),
  (18, 10, 'Mando', '15:35'),
  (19, 3, 'Cocina', '16:00'),
  (20, 4, 'Puente', '16:25'),
  (21, 12, 'Navegación', '16:50'),
  (22, 9, 'Medicina', '17:15'),
  (23, 1, 'Mando', '17:40'),
  (24, 8, 'Puente', '18:05'),
  (25, 10, 'Ingeniería', '18:30'),
  (26, 6, 'Mando', '18:55'),
  (27, 3, 'Mando', '19:20'),
  (28, 12, 'Mando', '19:45'),
  (29, 7, 'Navegación', '20:10'),
  (30, 2, 'Puente', '20:35'),
  (31, 9, 'Puente', '20:50'),
  (32, 1, 'Navegación', '21:00'),
  (33, 4, 'Ingeniería', '21:12'),
  (34, 10, 'Cocina', '21:25'),
  (35, 4, 'Puente', '21:33');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'area'], about: 'Quién va a bordo y en qué área trabaja.' },
      {
        name: 'sesiones',
        columns: ['id', 'tripulante_id', 'consola', 'inicio', 'fin'],
        about: 'Cada sesión en las consolas de Comunicaciones: de quién, en cuál, y cuándo empezó y terminó (`HH:MM`).',
      },
      { name: 'declaraciones', columns: ['tripulante_id', 'lugar'], about: 'Dónde dijo cada uno que estuvo entre las 21:00 y las 22:00.' },
      {
        name: 'accesos',
        columns: ['id', 'tripulante_id', 'puerta', 'hora'],
        about: 'Cada puerta abierta esa noche: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.',
      },
      {
        name: 'mensajes',
        columns: ['id', 'remitente_id', 'destino', 'hora'],
        about: 'La copia del registro borrado: cada mensaje del día, quién lo mandó (`remitente_id`), a qué área y a qué hora.',
      },
    ],
    starter: 'SELECT *\nFROM sesiones;',
    answer: 'Irene Mora',
    solution: `WITH enviados AS (
  SELECT remitente_id, count(*) AS n
  FROM mensajes
  GROUP BY remitente_id
)
SELECT t.nombre, s.inicio, s.fin, e.n AS mensajes
FROM tripulantes AS t
JOIN sesiones AS s ON s.tripulante_id = t.id
JOIN declaraciones AS d ON d.tripulante_id = t.id
JOIN enviados AS e ON e.remitente_id = t.id
WHERE s.consola = 'C2'
  AND s.inicio <= '21:40' AND s.fin >= '21:40'
  AND e.n > 4
  AND NOT EXISTS (
    SELECT 1
    FROM accesos AS a
    WHERE a.tripulante_id = t.id
      AND a.puerta = d.lugar
      AND a.hora BETWEEN '21:00' AND '22:00'
  );`,
    epilogue: `Cada pista pedía algo distinto de SQL. La sesión abierta es un intervalo: empezó a las 21:40 o antes **y** terminó a las 21:40 o después (con solo el inicio entraba Joaquín Núñez, que cerró a las 21:35). La cuota se cuenta con \`count(*)\` y \`GROUP BY\`, aquí en un \`WITH\` que se une como si fuera una tabla; «más de 4» deja fuera a Damián Farías, que mandó justo 4 (con \`>= 4\` quedaban dos). Y la mentira es una fila que **no** está: \`NOT EXISTS\` busca un acceso a la puerta declarada dentro de la hora y se queda con quien no lo tiene (también sirve \`t.id NOT IN (…)\` con los que sí lo tienen). Irene Mora abrió el Gimnasio, pero a las 22:05. Con dos de las tres pistas quedaban dos personas.`,
  },
  {
    id: 'tarjeta-clonada',
    title: 'La tarjeta clonada',
    difficulty: 3,
    story: `Una tarjeta no puede estar en dos lugares a la vez, y anoche una lo estuvo: alguien prestó la suya para que la copiaran. Lo que se sabe:

- La tarjeta clonada abrió **dos puertas distintas en el mismo minuto**.
- La copia sirve para todo: el nivel **vigente** de esa tarjeta es **Maestra**. Los niveles cambian, y vale el más reciente de \`niveles\`.
- A quien le roban la tarjeta la reporta como **Perdida**. Quien la prestó **no** hizo ese reporte.

¿Quién prestó su tarjeta?`,
    setup: `CREATE TABLE tripulantes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, area TEXT NOT NULL);
INSERT INTO tripulantes VALUES
  (1, 'Agustín Bello', 'Mando'),
  (2, 'Blanca Cuevas', 'Medicina'),
  (3, 'Celeste Durán', 'Navegación'),
  (4, 'Dionisio Erazo', 'Ingeniería'),
  (5, 'Emma Flores', 'Cocina'),
  (6, 'Fermín Guerra', 'Ingeniería');
CREATE TABLE niveles (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), nivel TEXT NOT NULL, desde TEXT NOT NULL);
INSERT INTO niveles VALUES
  (1, 1, 'Maestra', '2026-01-10'),
  (2, 2, 'Común', '2026-01-10'),
  (3, 3, 'Común', '2026-01-12'),
  (4, 4, 'Técnica', '2026-01-15'),
  (5, 5, 'Común', '2026-01-15'),
  (6, 6, 'Técnica', '2026-01-20'),
  (7, 2, 'Maestra', '2026-03-02'),
  (8, 1, 'Común', '2026-05-18'),
  (9, 4, 'Maestra', '2026-06-01'),
  (10, 3, 'Maestra', '2026-07-21');
CREATE TABLE reportes (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), motivo TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO reportes VALUES
  (1, 6, 'Dañada', '09:15'),
  (2, 3, 'Dañada', '11:40'),
  (3, 2, 'Perdida', '17:55');
CREATE TABLE accesos (id INTEGER PRIMARY KEY, tripulante_id INTEGER NOT NULL REFERENCES tripulantes (id), puerta TEXT NOT NULL, hora TEXT NOT NULL);
INSERT INTO accesos VALUES
  (1, 2, 'Puente', '18:20'),
  (2, 2, 'Enfermería', '18:20'),
  (3, 6, 'Sala de máquinas', '18:45'),
  (4, 1, 'Comedor', '19:05'),
  (5, 1, 'Bodega', '19:05'),
  (6, 5, 'Comedor', '19:30'),
  (7, 3, 'Puente', '19:42'),
  (8, 3, 'Bodega', '19:42'),
  (9, 4, 'Puente', '20:10'),
  (10, 4, 'Puente', '20:10'),
  (11, 4, 'Bodega', '20:11'),
  (12, 5, 'Cocina', '20:30');`,
    tables: [
      { name: 'tripulantes', columns: ['id', 'nombre', 'area'], about: 'Quién va a bordo y en qué área trabaja.' },
      { name: 'niveles', columns: ['id', 'tripulante_id', 'nivel', 'desde'], about: 'La historia de cada tarjeta: qué nivel tuvo y desde qué fecha (`AAAA-MM-DD`). El vigente es el último.' },
      { name: 'reportes', columns: ['id', 'tripulante_id', 'motivo', 'hora'], about: 'Los avisos del día sobre tarjetas: de quién, por qué y a qué hora.' },
      { name: 'accesos', columns: ['id', 'tripulante_id', 'puerta', 'hora'], about: 'Cada puerta abierta: la tarjeta de quién (`tripulante_id`) y la hora, como texto `HH:MM`.' },
    ],
    starter: 'SELECT *\nFROM niveles\nORDER BY tripulante_id, desde;',
    answer: 'Celeste Durán',
    solution: `WITH ordenados AS (
  SELECT tripulante_id, nivel,
         row_number() OVER (PARTITION BY tripulante_id ORDER BY desde DESC) AS n
  FROM niveles
)
SELECT DISTINCT t.nombre, a.hora, o.nivel
FROM tripulantes AS t
JOIN accesos AS a ON a.tripulante_id = t.id
JOIN accesos AS b ON b.tripulante_id = a.tripulante_id
  AND b.hora = a.hora
  AND b.puerta <> a.puerta
JOIN ordenados AS o ON o.tripulante_id = t.id AND o.n = 1
WHERE o.nivel = 'Maestra'
  AND NOT EXISTS (
    SELECT 1
    FROM reportes AS r
    WHERE r.tripulante_id = t.id AND r.motivo = 'Perdida'
  );`,
    epilogue: `Para comparar filas de una misma tabla, la tabla se une **consigo misma**: \`accesos\` aparece dos veces, como \`a\` y como \`b\`, y calzan si son de la misma persona, a la misma hora y en puertas distintas. Sin \`b.puerta <> a.puerta\` cada fila calza consigo misma, y entra Dionisio Erazo. El nivel vigente sale de \`row_number()\`: numera los niveles de cada persona del más nuevo al más viejo, y el 1 es el que vale. Agustín Bello tuvo la Maestra, pero la perdió en mayo. Y Celeste Durán sí hizo un reporte, solo que por **Dañada**.`,
  },
];
