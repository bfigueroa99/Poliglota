// Los casos del Misterio SQL, de fácil a difícil. Historias y datos propios. En cada uno, la respuesta sale solo de
// combinar tablas: una prueba (cases.test.ts) corre la solución en SQLite y comprueba que con una pista menos quedan
// sospechosos de más.

import type { MisterioDef } from './types';

export const HOW_TO = `Cada caso trae una historia y una base de datos de verdad: SQLite, corriendo en tu navegador. Escribe consultas SQL, córrelas con **Ejecutar** (o \`Ctrl+Enter\`) y mira sus filas. Cuando sepas quién fue, escribe su nombre y acúsalo.

- Consultar no cuesta nada: prueba todas las que quieras. Cada consulta corre sobre la base intacta, así que un \`DELETE\` no borra la verdad.
- Cada acusación equivocada quita una estrella.
- La respuesta nunca está en una sola tabla: hay que unirlas con \`JOIN\`.

\`\`\`sql
SELECT nombre, area
FROM tripulantes
WHERE area = 'Cocina';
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
];
