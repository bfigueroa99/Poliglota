// Los talleres y labs de JavaScript, en el orden en que se hacen: un taller enseña paso a paso y el lab que le sigue
// pide lo mismo sin guía. Los ids son parte de la clave del progreso guardado: no se renombran. Cada paso tiene que
// fallar con su código de partida y pasar con su solución (content.test.ts lo comprueba).

import { codeOnly, defined, isFunction, logged, printed, returned, same, valueOf } from '../grade';
import type { StepRun, WorkshopDef } from '../types';

const js = (code: string) => codeOnly(code, 'javascript');
/** Una plantilla (comillas invertidas) que usa `${nombre}`. */
const templateUses = (code: string, name: string) => new RegExp(`\`[^\`]*\\$\\{\\s*${name}\\s*\\}[^\`]*\``).test(js(code));
const declaredWith = (code: string, keyword: 'const' | 'let', name: string) => new RegExp(`\\b${keyword}\\s+${name}\\b`).test(js(code));
const isText = (run: StepRun, name: string) => {
  const v = valueOf(run, name);
  return typeof v === 'string' && v.trim().length > 0;
};

// ── Taller: Bitácora de a bordo ──────────────────────────────────────────────

const BITACORA_0 = `// La bitácora de a bordo
`;
const BITACORA_1 = `${BITACORA_0}console.log("Bitácora abierta");
`;
const BITACORA_2 = `${BITACORA_1}const shipName = "Aurora";
`;
const BITACORA_3 = `${BITACORA_2}let day = 1;
`;
const BITACORA_4 = `${BITACORA_3}console.log(\`Nave: \${shipName}\`);
`;
const BITACORA_5 = `${BITACORA_4}const crew = 4;
console.log(\`Día \${day} · \${crew} tripulantes\`);
`;
const BITACORA_6 = `${BITACORA_5}day = day + 1;
console.log(\`Día \${day}\`);
`;
const BITACORA_7 = `${BITACORA_6}const fuel = 80;
const lowFuel = fuel < 25;
console.log(\`¿Combustible bajo? \${lowFuel}\`);
`;
const BITACORA_8 = `${BITACORA_7}console.log(\`Fin de la bitácora del día \${day}\`);
`;

const bitacora: WorkshopDef = {
  id: 'bitacora-de-a-bordo',
  kind: 'taller',
  lang: 'javascript',
  trackId: 'javascript',
  title: 'Bitácora de a bordo',
  tagline: 'El programa que escribe en la consola el estado de la nave cada mañana.',
  topics: ['console.log', 'const y let', 'plantillas', 'reasignar', 'comparaciones'],
  intro:
    'Cada mañana, Peuco escribe la **bitácora de a bordo**: el nombre de la nave, el día del viaje, cuántos van a ' +
    'bordo y si queda combustible. Vas a armar el programa que la escribe, de a una o dos líneas por paso.',
  start: BITACORA_0,
  steps: [
    {
      instructions: [
        'Todo programa de la nave empieza diciendo que está vivo. En JavaScript, `console.log` escribe una línea en la ' +
          'consola:',
        '',
        '```javascript',
        'console.log("Hola, nave");',
        '```',
        '',
        'Debajo del comentario, escribe una línea que imprima el texto `Bitácora abierta`.',
      ].join('\n'),
      tests: [
        {
          text: 'Imprimes `Bitácora abierta`.',
          hint: 'Usa `console.log("Bitácora abierta");`, con el texto entre comillas y la tilde en «Bitácora».',
          check: (run) => logged(run, 'Bitácora abierta'),
        },
      ],
      solution: BITACORA_1,
    },
    {
      instructions: [
        'Un dato que no cambia va en una **constante**: `const`, el nombre, `=` y el valor.',
        '',
        '```javascript',
        'const planet = "Marte";',
        '```',
        '',
        'Declara una constante `shipName` con el texto `"Aurora"`.',
      ].join('\n'),
      tests: [
        {
          text: 'Hay una constante `shipName`.',
          hint: 'Escríbela con `const shipName = …;`, con la N mayúscula: JavaScript distingue mayúsculas.',
          check: (run, code) => defined(run, 'shipName') && declaredWith(code, 'const', 'shipName'),
        },
        {
          text: '`shipName` vale `"Aurora"`.',
          hint: 'El valor es un texto: va entre comillas, `"Aurora"`.',
          check: (run) => valueOf(run, 'shipName') === 'Aurora',
        },
      ],
      solution: BITACORA_2,
      inspect: { vars: ['shipName'] },
    },
    {
      instructions: [
        'El día del viaje sí va a cambiar. Lo que cambia se declara con `let`:',
        '',
        '```javascript',
        'let speed = 10;',
        '```',
        '',
        'Declara con `let` una variable `day` que valga `1` (un número, sin comillas).',
      ].join('\n'),
      tests: [
        {
          text: 'Declaras `day` con `let`.',
          hint: 'Empieza la línea con `let day = `.',
          check: (run, code) => defined(run, 'day') && declaredWith(code, 'let', 'day'),
        },
        {
          text: '`day` vale el número `1`.',
          hint: 'Sin comillas: `"1"` es un texto, no un número.',
          check: (run) => valueOf(run, 'day') === 1,
        },
      ],
      solution: BITACORA_3,
      inspect: { vars: ['day'] },
    },
    {
      instructions: [
        'Para meter el valor de una variable dentro de un texto se usa una **plantilla**: el texto va entre comillas ' +
          'invertidas (las del ejemplo, no las dobles) y la variable, entre `${` y `}`.',
        '',
        '```javascript',
        'const planet = "Marte";',
        'console.log(`Destino: ${planet}`); // Destino: Marte',
        '```',
        '',
        'Imprime `Nave: Aurora` con una plantilla que use `shipName`.',
      ].join('\n'),
      tests: [
        {
          text: 'Imprimes `Nave: Aurora`.',
          hint: 'Fíjate en el espacio después de los dos puntos.',
          check: (run) => logged(run, 'Nave: Aurora'),
        },
        {
          text: 'El texto sale de una plantilla con `${shipName}`.',
          hint: 'Escribe el texto entre comillas invertidas, como en el ejemplo, con `${shipName}` adentro.',
          check: (_run, code) => templateUses(code, 'shipName'),
        },
      ],
      solution: BITACORA_4,
    },
    {
      instructions: [
        'Una plantilla puede llevar varias variables. Declara una constante `crew` que valga `4` y, debajo, imprime ' +
          '`Día 1 · 4 tripulantes` con una plantilla que use `day` y `crew`.',
        '',
        'El punto del medio es `·`: cópialo de aquí.',
      ].join('\n'),
      tests: [
        { text: '`crew` vale `4`.', hint: 'Una constante con un número: `const crew = 4;`.', check: (run) => valueOf(run, 'crew') === 4 },
        {
          text: 'Imprimes `Día 1 · 4 tripulantes`.',
          hint: 'Revisa los espacios a los dos lados del `·`.',
          check: (run) => logged(run, 'Día 1 · 4 tripulantes'),
        },
        {
          text: 'La plantilla usa `${day}` y `${crew}`.',
          hint: 'Los números salen de las variables, no escritos a mano.',
          check: (_run, code) => templateUses(code, 'day') && templateUses(code, 'crew'),
        },
      ],
      solution: BITACORA_5,
      inspect: { vars: ['crew'] },
    },
    {
      instructions: [
        'Pasó un día. Una variable de `let` se **reasigna** sin volver a declararla:',
        '',
        '```javascript',
        'speed = speed + 5; // o speed += 5',
        '```',
        '',
        'Suma 1 a `day` y después imprime `Día 2` con una plantilla que use `day`.',
      ].join('\n'),
      tests: [
        {
          text: 'Al final del programa, `day` vale `2`.',
          hint: 'No escribas `let` otra vez: eso declara una variable nueva. Escribe `day = day + 1;`.',
          check: (run) => valueOf(run, 'day') === 2,
        },
        {
          text: 'Reasignas `day` sumándole 1.',
          hint: 'Usa `day = day + 1;`, `day += 1;` o `day++;`.',
          check: (_run, code) => /\bday\s*(?:\+\+|\+=\s*1\b|=\s*day\s*\+\s*1\b)/.test(js(code)),
        },
        {
          text: 'Imprimes `Día 2` con una plantilla que usa `${day}`.',
          hint: 'La línea va después de sumar: si la escribes antes, imprime `Día 1`.',
          check: (run, code) => logged(run, 'Día 2') && templateUses(code, 'day'),
        },
      ],
      solution: BITACORA_6,
      inspect: { vars: ['day'] },
    },
    {
      instructions: [
        'Una **comparación** da `true` o `false`:',
        '',
        '```javascript',
        'const late = 7 > 5; // true',
        '```',
        '',
        'Declara `const fuel = 80;`, después una constante `lowFuel` que diga si `fuel` es menor que `25`, e imprime ' +
          '`¿Combustible bajo? false` con una plantilla que use `lowFuel`.',
      ].join('\n'),
      tests: [
        { text: '`fuel` vale `80`.', hint: 'Una constante con un número.', check: (run) => valueOf(run, 'fuel') === 80 },
        {
          text: '`lowFuel` es el resultado de comparar `fuel < 25`.',
          hint: 'Escribe `const lowFuel = fuel < 25;`: la comparación misma es el valor.',
          check: (run, code) => valueOf(run, 'lowFuel') === false && /\bfuel\s*<\s*25\b/.test(js(code)),
        },
        {
          text: 'Imprimes `¿Combustible bajo? false`.',
          hint: 'En una plantilla, `${lowFuel}` se escribe como `false`.',
          check: (run, code) => logged(run, '¿Combustible bajo? false') && templateUses(code, 'lowFuel'),
        },
      ],
      solution: BITACORA_7,
      inspect: { vars: ['fuel', 'lowFuel'] },
    },
    {
      instructions: 'Cierra la bitácora: como **última** línea, imprime `Fin de la bitácora del día 2` con una plantilla que use `day`.',
      tests: [
        {
          text: 'La última línea es `Fin de la bitácora del día 2`.',
          hint: 'Escribe el `console.log` al final de todo el programa.',
          check: (run) => printed(run).at(-1) === 'Fin de la bitácora del día 2',
        },
        {
          text: 'El día sale de `${day}`.',
          hint: 'Si mañana el viaje sigue, la línea tiene que cambiar sola.',
          check: (_run, code) => /`Fin de la bitácora del día \$\{\s*day\s*\}`/.test(js(code)),
        },
      ],
      solution: BITACORA_8,
    },
  ],
};

// ── Lab: Ficha de tripulante ─────────────────────────────────────────────────

const FICHA_START = `// La ficha de un tripulante: cumple las historias de usuario.
`;
const FICHA_SOLUTION = `${FICHA_START}console.log("Ficha de tripulante");
const crewName = "Ada";
const role = "piloto";
const age = 41;
console.log(\`Nombre: \${crewName}\`);
console.log(\`Rol: \${role}\`);
let missions = 6;
console.log(\`Misiones: \${missions}\`);
missions += 1;
console.log(\`Misiones: \${missions}\`);
const veteran = age >= 40;
console.log(\`Veterano: \${veteran}\`);
`;

/** «Misiones: n» y, más abajo, «Misiones: n + 1», con n + 1 el valor final de `missions`. */
function missionsGrew(run: StepRun): boolean {
  const m = valueOf(run, 'missions');
  if (typeof m !== 'number') return false;
  const lines = printed(run);
  const before = lines.indexOf(`Misiones: ${m - 1}`);
  return before >= 0 && lines.indexOf(`Misiones: ${m}`, before + 1) > before;
}

const ficha: WorkshopDef = {
  id: 'ficha-de-tripulante',
  kind: 'lab',
  lang: 'javascript',
  trackId: 'javascript',
  title: 'Ficha de tripulante',
  tagline: 'La ficha que imprime la nave de cada persona a bordo. Sin guía: solo las historias y sus pruebas.',
  topics: ['console.log', 'const y let', 'plantillas', 'comparaciones'],
  intro: 'Lo mismo que la bitácora, pero esta vez sin pasos: lee las historias de usuario y escribe el programa que las cumpla. Los datos los eliges tú.',
  start: FICHA_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. La primera línea que imprime el programa es `Ficha de tripulante`.',
        '2. Hay tres constantes: `crewName` y `role` (textos) y `age` (un número).',
        '3. Imprime `Nombre: ` y el nombre, con una plantilla que use `crewName`.',
        '4. Imprime `Rol: ` y el rol.',
        '5. Hay una variable `missions`, declarada con `let`, con la cantidad de misiones.',
        '6. Imprime `Misiones: ` y la cantidad.',
        '7. Suma una misión a `missions` e imprime de nuevo `Misiones: ` con la cantidad nueva.',
        '8. Hay una constante `veteran` que dice si `age` es 40 o más, y se imprime `Veterano: ` con su valor (`true` o `false`).',
      ].join('\n'),
      tests: [
        {
          text: 'La primera línea es `Ficha de tripulante`.',
          hint: 'Nada se imprime antes de esa línea.',
          check: (run) => printed(run)[0] === 'Ficha de tripulante',
        },
        {
          text: '`crewName` es una constante con un texto.',
          hint: 'Declárala con `const` y dale un nombre entre comillas.',
          check: (run, code) => isText(run, 'crewName') && declaredWith(code, 'const', 'crewName'),
        },
        { text: '`role` es una constante con un texto.', hint: 'Por ejemplo, `"piloto"` o `"mecánica"`.', check: (run, code) => isText(run, 'role') && declaredWith(code, 'const', 'role') },
        {
          text: '`age` es una constante con un número.',
          hint: 'Sin comillas: un número.',
          check: (run, code) => typeof valueOf(run, 'age') === 'number' && declaredWith(code, 'const', 'age'),
        },
        {
          text: 'Imprimes `Nombre: ` y el valor de `crewName`, con una plantilla.',
          hint: 'Una plantilla con `${crewName}`.',
          check: (run, code) => logged(run, `Nombre: ${valueOf(run, 'crewName')}`) && templateUses(code, 'crewName'),
        },
        { text: 'Imprimes `Rol: ` y el valor de `role`.', hint: 'Igual que el nombre.', check: (run) => logged(run, `Rol: ${valueOf(run, 'role')}`) },
        {
          text: '`missions` se declara con `let` y es un número.',
          hint: 'Va a cambiar: `let`, no `const`.',
          check: (run, code) => typeof valueOf(run, 'missions') === 'number' && declaredWith(code, 'let', 'missions'),
        },
        {
          text: 'Imprimes `Misiones: ` con la cantidad, sumas una e imprimes la cantidad nueva.',
          hint: 'Dos líneas `Misiones: …`: la primera con el valor de antes y la segunda con uno más.',
          check: missionsGrew,
        },
        {
          text: '`veteran` es `age >= 40` y se imprime como `Veterano: true` o `Veterano: false`.',
          hint: 'La comparación misma es el valor: `const veteran = age >= 40;`.',
          check: (run) => {
            const age = valueOf(run, 'age');
            return typeof age === 'number' && valueOf(run, 'veteran') === age >= 40 && logged(run, `Veterano: ${age >= 40}`);
          },
        },
      ],
      solution: FICHA_SOLUTION,
      inspect: { vars: ['crewName', 'role', 'age', 'missions', 'veteran'] },
    },
  ],
};

// ── Taller: Inventario de la bodega ──────────────────────────────────────────

const BODEGA_0 = `// El inventario de la bodega
`;
const BODEGA_1 = `${BODEGA_0}const cargo = ["agua", "semillas", "baterías"];
`;
const BODEGA_2 = `${BODEGA_1}console.log(\`Cajas en la bodega: \${cargo.length}\`);
`;
const BODEGA_3 = `${BODEGA_2}cargo.push("herramientas");
`;
const BODEGA_4 = `${BODEGA_3}for (const item of cargo) {
  console.log(\`- \${item}\`);
}
`;
const BODEGA_5 = `${BODEGA_4}
function labelFor(item) {
  return \`Caja de \${item}\`;
}
`;
const BODEGA_6 = `${BODEGA_5}
const stock = { agua: 12, semillas: 30 };
`;
const BODEGA_7 = `${BODEGA_6}stock.baterias = 5;
`;
const BODEGA_8 = `${BODEGA_7}
function total(counts) {
  let sum = 0;
  for (const n of Object.values(counts)) {
    sum += n;
  }
  return sum;
}
`;
const BODEGA_9 = `${BODEGA_8}console.log(\`Unidades en stock: \${total(stock)}\`);
`;
const BODEGA_10 = `${BODEGA_9}
function lowItems(counts, limit) {
  return Object.entries(counts)
    .filter(([, n]) => n < limit)
    .map(([item]) => item);
}
`;

const STOCK = { agua: 12, semillas: 30, baterias: 5 };

const bodega: WorkshopDef = {
  id: 'inventario-de-la-bodega',
  kind: 'taller',
  lang: 'javascript',
  trackId: 'javascript',
  title: 'Inventario de la bodega',
  tagline: 'Listas, objetos y funciones para saber qué hay en la bodega y qué se está acabando.',
  topics: ['arrays', 'for…of', 'funciones', 'objetos', 'filter y map'],
  intro:
    'La bodega de la nave está llena de cajas y nadie sabe cuántas quedan de cada cosa. Vas a armar el programa del ' +
    '**inventario**: una lista de cajas, un recorrido, funciones que cuentan y una que avisa lo que se está acabando.',
  start: BODEGA_0,
  steps: [
    {
      instructions: [
        'Una lista de cosas va en un **array**: entre corchetes, separadas por comas.',
        '',
        '```javascript',
        'const planets = ["Marte", "Venus"];',
        '```',
        '',
        'Declara una constante `cargo` con tres textos, en este orden: `"agua"`, `"semillas"` y `"baterías"`.',
      ].join('\n'),
      tests: [
        {
          text: '`cargo` es `["agua", "semillas", "baterías"]`.',
          hint: 'Tres textos entre comillas, separados por comas, dentro de corchetes. «baterías» lleva tilde.',
          check: (run) => same(valueOf(run, 'cargo'), ['agua', 'semillas', 'baterías']),
        },
      ],
      solution: BODEGA_1,
      inspect: { vars: ['cargo'] },
    },
    {
      instructions: [
        'Todo array sabe su largo: `planets.length` vale `2`.',
        '',
        'Imprime `Cajas en la bodega: 3` con una plantilla que use `cargo.length`.',
      ].join('\n'),
      tests: [
        { text: 'Imprimes `Cajas en la bodega: 3`.', hint: 'Fíjate en los dos puntos y el espacio.', check: (run) => logged(run, 'Cajas en la bodega: 3') },
        {
          text: 'El número sale de `cargo.length`.',
          hint: 'Dentro de la plantilla: `${cargo.length}`.',
          check: (_run, code) => /\$\{\s*cargo\.length\s*\}/.test(js(code)),
        },
      ],
      solution: BODEGA_2,
    },
    {
      instructions: [
        'Llegó otra caja. `push` agrega al final de un array (aunque la constante sea `const`: lo que no cambia es a qué ' +
          'array apunta, no lo que tiene adentro).',
        '',
        '```javascript',
        'planets.push("Júpiter");',
        '```',
        '',
        'Agrega `"herramientas"` al final de `cargo`, debajo de lo que ya hay.',
      ].join('\n'),
      tests: [
        {
          text: '`cargo` termina con `"herramientas"` y tiene cuatro cajas.',
          hint: 'Usa `cargo.push("herramientas");`.',
          check: (run) => same(valueOf(run, 'cargo'), ['agua', 'semillas', 'baterías', 'herramientas']),
        },
        { text: 'Usas `push`.', hint: 'No declares el array de nuevo: agrégale.', check: (_run, code) => /\bcargo\.push\s*\(/.test(js(code)) },
      ],
      solution: BODEGA_3,
      inspect: { vars: ['cargo'] },
    },
    {
      instructions: [
        'Para hacer algo con cada elemento, se **recorre** el array con `for…of`:',
        '',
        '```javascript',
        'for (const planet of planets) {',
        '  console.log(planet);',
        '}',
        '```',
        '',
        'Recorre `cargo` e imprime cada caja con un guion y un espacio delante: `- agua`, `- semillas`…',
      ].join('\n'),
      tests: [
        {
          text: 'Imprimes `- agua`, `- semillas`, `- baterías` y `- herramientas`, en ese orden.',
          hint: 'El recorrido va después del `push`: si no, falta la última.',
          check: (run) => {
            const lines = printed(run);
            const i = lines.indexOf('- agua');
            return i >= 0 && same(lines.slice(i, i + 4), ['- agua', '- semillas', '- baterías', '- herramientas']);
          },
        },
        {
          text: 'Usas `for (const … of cargo)`.',
          hint: 'Una línea por caja escrita a mano no cuenta: si llega otra caja, el programa no la vería.',
          check: (_run, code) => /for\s*\(\s*(?:const|let)\s+\w+\s+of\s+cargo\s*\)/.test(js(code)),
        },
      ],
      solution: BODEGA_4,
    },
    {
      instructions: [
        'Una **función** guarda un cálculo con nombre. Recibe parámetros y devuelve un valor con `return`:',
        '',
        '```javascript',
        'function greet(person) {',
        '  return `Hola, ${person}`;',
        '}',
        'greet("Lin"); // "Hola, Lin"',
        '```',
        '',
        'Escribe una función `labelFor` que reciba una caja y devuelva la etiqueta `Caja de ` y la caja: `labelFor("agua")` devuelve `"Caja de agua"`.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `labelFor` con un parámetro.', hint: '`function labelFor(item) { … }`', check: (run) => isFunction(run, 'labelFor', 1) },
        {
          text: '`labelFor("agua")` devuelve `"Caja de agua"`.',
          hint: 'Devuelve el texto con `return`: imprimirlo no basta.',
          check: (run) => returned(run, 0) === 'Caja de agua',
        },
        { text: '`labelFor("oxígeno")` devuelve `"Caja de oxígeno"`.', hint: 'Usa el parámetro, no un texto fijo.', check: (run) => returned(run, 1) === 'Caja de oxígeno' },
      ],
      solution: BODEGA_5,
      inspect: { vars: ['labelFor'], calls: [{ fn: 'labelFor', args: ['agua'] }, { fn: 'labelFor', args: ['oxígeno'] }] },
    },
    {
      instructions: [
        'Para saber **cuántas** unidades hay de cada cosa, un **objeto**: pares de clave y valor entre llaves.',
        '',
        '```javascript',
        'const distances = { luna: 384, marte: 2250 };',
        'distances.luna; // 384',
        '```',
        '',
        'Declara una constante `stock` con `agua: 12` y `semillas: 30`.',
      ].join('\n'),
      tests: [
        {
          text: '`stock` es `{ agua: 12, semillas: 30 }`.',
          hint: 'Las claves van sin comillas y los valores son números.',
          check: (run) => same(valueOf(run, 'stock'), { agua: 12, semillas: 30 }),
        },
      ],
      solution: BODEGA_6,
      inspect: { vars: ['stock'] },
    },
    {
      instructions: [
        'A un objeto se le agrega una clave asignándola:',
        '',
        '```javascript',
        'distances.venus = 261;',
        '```',
        '',
        'Agrega a `stock` la clave `baterias` (sin tilde: es un nombre) con `5`.',
      ].join('\n'),
      tests: [
        {
          text: '`stock` tiene `baterias: 5`, además de lo que tenía.',
          hint: 'Escribe `stock.baterias = 5;` debajo de la declaración.',
          check: (run) => same(valueOf(run, 'stock'), STOCK),
        },
      ],
      solution: BODEGA_7,
      inspect: { vars: ['stock'] },
    },
    {
      instructions: [
        '`Object.values(objeto)` devuelve un array con los valores: `Object.values({ a: 1, b: 2 })` es `[1, 2]`.',
        '',
        'Escribe una función `total` que reciba un objeto de cantidades y devuelva la suma de sus valores. Con un objeto vacío, devuelve `0`.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `total` con un parámetro.', hint: '`function total(counts) { … }`', check: (run) => isFunction(run, 'total', 1) },
        { text: '`total({ agua: 12, semillas: 30, baterias: 5 })` devuelve `47`.', hint: 'Recorre `Object.values(counts)` y ve sumando.', check: (run) => returned(run, 0) === 47 },
        { text: '`total({})` devuelve `0`.', hint: 'Empieza la suma en `0`.', check: (run) => returned(run, 1) === 0 },
        { text: '`total({ x: 1 })` devuelve `1`.', hint: 'Suma lo que recibe, no lo que hay en `stock`.', check: (run) => returned(run, 2) === 1 },
      ],
      solution: BODEGA_8,
      inspect: {
        vars: ['total'],
        calls: [
          { fn: 'total', args: [STOCK] },
          { fn: 'total', args: [{}] },
          { fn: 'total', args: [{ x: 1 }] },
        ],
      },
    },
    {
      instructions: 'Imprime `Unidades en stock: 47` con una plantilla que llame a `total(stock)`.',
      tests: [
        { text: 'Imprimes `Unidades en stock: 47`.', hint: 'La línea va después de agregar las baterías.', check: (run) => logged(run, 'Unidades en stock: 47') },
        {
          text: 'El número sale de `total(stock)`.',
          hint: 'Dentro de una plantilla se puede llamar a una función: `${total(stock)}`.',
          check: (_run, code) => /\$\{\s*total\(\s*stock\s*\)\s*\}/.test(js(code)),
        },
      ],
      solution: BODEGA_9,
    },
    {
      instructions: [
        'Lo último: avisar lo que se acaba. `Object.entries` da los pares `[clave, valor]`, y con `filter` y `map` se ' +
          'queda uno con lo que sirve:',
        '',
        '```javascript',
        'Object.entries({ a: 1, b: 9 }); // [["a", 1], ["b", 9]]',
        '[1, 5, 9].filter((n) => n > 3); // [5, 9]',
        '[1, 2].map((n) => n * 10);      // [10, 20]',
        '```',
        '',
        'Escribe `lowItems(counts, limit)`, que devuelva un array con las claves que tienen **menos** de `limit` unidades, en el orden del objeto.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `lowItems` con dos parámetros.', hint: '`function lowItems(counts, limit) { … }`', check: (run) => isFunction(run, 'lowItems', 2) },
        {
          text: '`lowItems({ agua: 12, semillas: 30, baterias: 5 }, 10)` devuelve `["baterias"]`.',
          hint: 'Devuelve las **claves**, no los números.',
          check: (run) => same(returned(run, 0), ['baterias']),
        },
        {
          text: '`lowItems({ a: 1, b: 2, c: 3 }, 3)` devuelve `["a", "b"]`.',
          hint: '«Menos de 3» no incluye al 3: usa `<`, no `<=`.',
          check: (run) => same(returned(run, 1), ['a', 'b']),
        },
        { text: '`lowItems({}, 5)` devuelve `[]`.', hint: 'Sin claves, un array vacío.', check: (run) => same(returned(run, 2), []) },
      ],
      solution: BODEGA_10,
      inspect: {
        vars: ['lowItems'],
        calls: [
          { fn: 'lowItems', args: [STOCK, 10] },
          { fn: 'lowItems', args: [{ a: 1, b: 2, c: 3 }, 3] },
          { fn: 'lowItems', args: [{}, 5] },
        ],
      },
    },
  ],
};

// ── Lab: Raciones del viaje ──────────────────────────────────────────────────

const RACIONES_START = `// Las raciones del viaje: cumple las historias de usuario.
`;
const RACIONES_SOLUTION = `${RACIONES_START}function rationsPerDay(crew) {
  return crew * 3;
}

function daysLeft(rations, crew) {
  return Math.floor(rations / rationsPerDay(crew));
}

function planTrip(days, crew, rations) {
  const needed = days * rationsPerDay(crew);
  return { needed, missing: Math.max(0, needed - rations) };
}

function shoppingList(items) {
  return items.filter((it) => it.have < it.need).map((it) => \`\${it.name}: faltan \${it.need - it.have}\`);
}

console.log("Plan de raciones listo");
`;

const raciones: WorkshopDef = {
  id: 'raciones-del-viaje',
  kind: 'lab',
  lang: 'javascript',
  trackId: 'javascript',
  title: 'Raciones del viaje',
  tagline: 'Cuatro funciones que dicen si alcanza la comida y qué hay que comprar. Sin guía.',
  topics: ['funciones', 'Math', 'objetos', 'filter y map'],
  intro: 'Antes de cada viaje, la nave calcula las raciones. Escribe las funciones que piden las historias: las pruebas las llaman con datos de verdad.',
  start: RACIONES_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. `rationsPerDay(crew)` devuelve las raciones de un día: 3 por tripulante.',
        '2. `daysLeft(rations, crew)` devuelve cuántos días **completos** alcanzan las raciones (`Math.floor` redondea hacia abajo). Hay siempre al menos un tripulante.',
        '3. `planTrip(days, crew, rations)` devuelve un objeto `{ needed, missing }`: las raciones que pide el viaje y las que faltan (`0` si sobran).',
        '4. `shoppingList(items)` recibe un array de objetos `{ name, have, need }` y devuelve un array de textos `"<name>: faltan <cuántas>"`, solo de los que tienen menos de lo que necesitan, en el mismo orden.',
        '5. El programa imprime `Plan de raciones listo`.',
      ].join('\n'),
      tests: [
        { text: '`rationsPerDay(4)` devuelve `12`.', hint: 'Tres raciones por persona.', check: (run) => returned(run, 0) === 12 },
        { text: '`rationsPerDay(1)` devuelve `3`.', hint: 'Usa el parámetro.', check: (run) => returned(run, 1) === 3 },
        { text: '`daysLeft(30, 2)` devuelve `5`.', hint: 'Dos personas comen 6 al día.', check: (run) => returned(run, 2) === 5 },
        { text: '`daysLeft(31, 2)` devuelve `5`.', hint: 'Solo días completos: `Math.floor`.', check: (run) => returned(run, 3) === 5 },
        { text: '`daysLeft(5, 2)` devuelve `0`.', hint: 'Si no alcanza ni para un día, son cero.', check: (run) => returned(run, 4) === 0 },
        {
          text: '`planTrip(10, 2, 50)` devuelve `{ needed: 60, missing: 10 }`.',
          hint: 'Un objeto con dos claves, `needed` y `missing`.',
          check: (run) => same(returned(run, 5), { needed: 60, missing: 10 }),
        },
        {
          text: '`planTrip(2, 1, 100)` devuelve `{ needed: 6, missing: 0 }`.',
          hint: 'Si sobra, no faltan negativas: `Math.max(0, …)`.',
          check: (run) => same(returned(run, 6), { needed: 6, missing: 0 }),
        },
        {
          text: '`shoppingList` devuelve `["agua: faltan 7"]` para agua (3 de 10) y pan (5 de 2).',
          hint: 'Filtra los que tienen menos de lo que necesitan y arma el texto con una plantilla.',
          check: (run) => same(returned(run, 7), ['agua: faltan 7']),
        },
        { text: '`shoppingList([])` devuelve `[]`.', hint: 'Sin cosas, nada que comprar.', check: (run) => same(returned(run, 8), []) },
        { text: 'Imprimes `Plan de raciones listo`.', hint: 'Un `console.log` fuera de las funciones.', check: (run) => logged(run, 'Plan de raciones listo') },
      ],
      solution: RACIONES_SOLUTION,
      inspect: {
        calls: [
          { fn: 'rationsPerDay', args: [4] },
          { fn: 'rationsPerDay', args: [1] },
          { fn: 'daysLeft', args: [30, 2] },
          { fn: 'daysLeft', args: [31, 2] },
          { fn: 'daysLeft', args: [5, 2] },
          { fn: 'planTrip', args: [10, 2, 50] },
          { fn: 'planTrip', args: [2, 1, 100] },
          {
            fn: 'shoppingList',
            args: [
              [
                { name: 'agua', have: 3, need: 10 },
                { name: 'pan', have: 5, need: 2 },
              ],
            ],
          },
          { fn: 'shoppingList', args: [[]] },
        ],
      },
    },
  ],
};

export const JAVASCRIPT_WORKSHOPS: WorkshopDef[] = [bitacora, ficha, bodega, raciones];
