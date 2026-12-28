// El taller y el lab de TypeScript. Lo que se pide es un tipo, así que las pruebas miran los tipos: cada paso trae
// fragmentos (`inspect.types`) que tienen que calzar, o dar error, con lo que escribió el jugador. Así vale cualquier
// forma de escribirlo (`interface` o `type`, `Cargo[]` o `Array<Cargo>`). Los ids son claves del progreso guardado: no se
// renombran.

import { exactly, logged, rejected, returned, same, typed, valueOf } from '../grade';
import type { WorkshopDef } from '../types';

// ── Taller: Manifiesto de carga ──────────────────────────────────────────────

const MANIFIESTO_0 = `// El manifiesto de carga
`;
const MANIFIESTO_1 = `${MANIFIESTO_0}const shipName: string = "Aurora";
const capacity: number = 40;
console.log(\`\${shipName}: hasta \${capacity} t\`);
`;
const MANIFIESTO_2 = `${MANIFIESTO_1}
function label(item: string, tons: number): string {
  return \`\${item}: \${tons} t\`;
}
`;
const MANIFIESTO_3 = `${MANIFIESTO_2}
interface Cargo {
  item: string;
  tons: number;
}

const water: Cargo = { item: "Agua", tons: 12 };
console.log(label(water.item, water.tons));
`;
const MANIFIESTO_4 = `${MANIFIESTO_3}
const manifest: Cargo[] = [water, { item: "Repuestos", tons: 5 }, { item: "Semillas", tons: 2 }];

function totalTons(list: Cargo[]): number {
  let total = 0;
  for (const cargo of list) total += cargo.tons;
  return total;
}
console.log(\`Carga: \${totalTons(manifest)} t\`);
`;
const MANIFIESTO_5 = `${MANIFIESTO_4.replace('  tons: number;\n}', '  tons: number;\n  note?: string;\n}')}
function withNote(cargo: Cargo): string {
  return cargo.note === undefined ? cargo.item : \`\${cargo.item} (\${cargo.note})\`;
}
`;
const MANIFIESTO_6 = `${MANIFIESTO_5}
type Status = "pendiente" | "a bordo" | "rechazada";

function canLoad(status: Status): boolean {
  return status === "pendiente";
}
`;
const MANIFIESTO_7 = `${MANIFIESTO_6}
function parseTons(value: string | number): number {
  if (typeof value === "number") return value;
  return parseFloat(value);
}
`;
const MANIFIESTO_8 = `${MANIFIESTO_7}
function tonsOf(list: Cargo[], item: string): number {
  const found = list.find((cargo) => cargo.item === item);
  if (found === undefined) return 0;
  return found.tons;
}
`;
const MANIFIESTO_9 = `${MANIFIESTO_8}
type Decision = { kind: "acepta"; tons: number } | { kind: "rechaza"; reason: string };

function explain(decision: Decision): string {
  if (decision.kind === "acepta") return \`Suben \${decision.tons} t\`;
  return \`No sube: \${decision.reason}\`;
}
`;
const MANIFIESTO_10 = `${MANIFIESTO_9}
function decide(cargo: Cargo, free: number): Decision {
  if (cargo.tons > free) return { kind: "rechaza", reason: "no cabe" };
  return { kind: "acepta", tons: cargo.tons };
}

const free = capacity - totalTons(manifest);
console.log(explain(decide({ item: "Antena", tons: 3 }, free)));
console.log(explain(decide({ item: "Motor", tons: 30 }, free)));
`;

const manifiesto: WorkshopDef = {
  id: 'manifiesto-de-carga',
  kind: 'taller',
  lang: 'typescript',
  trackId: 'typescript',
  title: 'Manifiesto de carga',
  tagline: 'La lista de lo que sube a la nave, con tipos que no dejan anotar mal una carga.',
  topics: ['anotaciones', 'interface', 'opcionales', 'uniones', 'narrowing'],
  intro:
    'El **manifiesto** dice qué va en la bodega y cuánto pesa. Un dato mal anotado y la nave despega con sobrepeso. Vas a ' +
    'armarlo en TypeScript: al comprobar, primero se revisan los **tipos**, y si no calzan el programa ni siquiera corre.',
  start: MANIFIESTO_0,
  steps: [
    {
      instructions: [
        'En TypeScript, un nombre puede decir de qué **tipo** es: dos puntos y el tipo, antes del `=`.',
        '',
        '```typescript',
        'const planet: string = "Marte";',
        'const moons: number = 2;',
        '```',
        '',
        'Declara `shipName`, de tipo `string`, con `"Aurora"`, y `capacity`, de tipo `number`, con `40`. Después imprime ' +
          '`Aurora: hasta 40 t` con una plantilla que use los dos.',
        '',
        'Prueba también a poner `"40"` entre comillas: verás un error de tipos antes de que corra nada.',
      ].join('\n'),
      tests: [
        {
          text: '`shipName` vale `"Aurora"` y es de tipo `string`.',
          hint: 'Con el tipo escrito: `const shipName: string = "Aurora";`.',
          check: (run) => valueOf(run, 'shipName') === 'Aurora' && typed(run, 0),
        },
        {
          text: '`capacity` vale `40` y es de tipo `number`.',
          hint: 'Con el tipo escrito, y el número sin comillas: `const capacity: number = 40;`.',
          check: (run) => valueOf(run, 'capacity') === 40 && typed(run, 1),
        },
        { text: 'Imprimes `Aurora: hasta 40 t`.', hint: 'Una plantilla con `${shipName}` y `${capacity}`.', check: (run) => logged(run, 'Aurora: hasta 40 t') },
      ],
      solution: MANIFIESTO_1,
      inspect: { vars: ['shipName', 'capacity'], types: [exactly('shipName', 'string'), exactly('capacity', 'number')] },
    },
    {
      instructions: [
        'Los parámetros de una función también llevan su tipo, y lo que devuelve va después del paréntesis:',
        '',
        '```typescript',
        'function twice(n: number): number {',
        '  return n * 2;',
        '}',
        '```',
        '',
        'Escribe `label(item, tons)`: recibe un `string` y un `number`, y devuelve un `string` como `Agua: 12 t`.',
      ].join('\n'),
      tests: [
        {
          text: '`label` recibe un `string` y un `number`, y devuelve un `string`.',
          hint: 'La primera línea es `function label(item: string, tons: number): string {`.',
          check: (run) => typed(run, 0),
        },
        { text: '`label("Agua", 12)` devuelve `"Agua: 12 t"`.', hint: 'Devuelve el texto con `return`; no lo imprimas.', check: (run) => returned(run, 0) === 'Agua: 12 t' },
      ],
      solution: MANIFIESTO_2,
      inspect: { calls: [{ fn: 'label', args: ['Agua', 12] }], types: [exactly('label', '(item: string, tons: number) => string')] },
    },
    {
      instructions: [
        'Una carga tiene un nombre y un peso, y siempre los dos. Una **interface** describe esa forma:',
        '',
        '```typescript',
        'interface Planet {',
        '  name: string;',
        '  moons: number;',
        '}',
        'const mars: Planet = { name: "Marte", moons: 2 };',
        '```',
        '',
        'Declara la interface `Cargo`, con `item` (un `string`) y `tons` (un `number`). Después declara `water`, de tipo ' +
          '`Cargo`, con `"Agua"` y `12`, e imprime `Agua: 12 t` con `label`.',
      ].join('\n'),
      tests: [
        { text: '`{ item: "Pan", tons: 1 }` es un `Cargo`.', hint: 'Los nombres son `item` y `tons`, con esos tipos.', check: (run) => typed(run, 0) },
        { text: '`item` solo admite texto, y `tons`, solo números.', hint: 'Cada propiedad con su tipo: `any` deja pasar cualquier cosa.', check: (run) => rejected(run, 3) && rejected(run, 4) },
        { text: 'A un `Cargo` no le puede faltar `tons`.', hint: 'Escribe `tons: number;`, sin `?`.', check: (run) => rejected(run, 1) },
        {
          text: '`water` es un `Cargo` con `"Agua"` y `12`.',
          hint: 'Empieza con `const water: Cargo = {`.',
          check: (run) => same(valueOf(run, 'water'), { item: 'Agua', tons: 12 }) && typed(run, 2),
        },
        { text: 'Imprimes `Agua: 12 t`.', hint: 'Llama a `label(water.item, water.tons)` dentro de `console.log`.', check: (run) => logged(run, 'Agua: 12 t') },
      ],
      solution: MANIFIESTO_3,
      inspect: { vars: ['water'], types: ['const c: Cargo = { item: "Pan", tons: 1 };', 'const c: Cargo = { item: "Pan" };', exactly('water', 'Cargo'), 'const c: Cargo = { item: 1, tons: 1 };', 'const c: Cargo = { item: "Pan", tons: "1" };'] },
    },
    {
      instructions: [
        'Una lista de cargas es de tipo `Cargo[]`: solo entran cargas.',
        '',
        '1. Declara `manifest`, de tipo `Cargo[]`, con `water`, una carga `"Repuestos"` de `5` y otra `"Semillas"` de `2`.',
        '2. Escribe `totalTons(list)`, que recibe un `Cargo[]` y devuelve la suma de sus toneladas.',
        '3. Imprime `Carga: 19 t` usando `totalTons(manifest)`.',
      ].join('\n'),
      tests: [
        {
          text: '`manifest` es un `Cargo[]` con las tres cargas.',
          hint: 'Empieza con `const manifest: Cargo[] = [water,` y agrega dos objetos.',
          check: (run) => same(valueOf(run, 'manifest'), [{ item: 'Agua', tons: 12 }, { item: 'Repuestos', tons: 5 }, { item: 'Semillas', tons: 2 }]) && typed(run, 0),
        },
        { text: '`totalTons` recibe un `Cargo[]` y devuelve un `number`.', hint: 'La primera línea es `function totalTons(list: Cargo[]): number {`.', check: (run) => typed(run, 1) },
        {
          text: '`totalTons` suma las toneladas de cualquier lista, también de una vacía.',
          hint: 'Parte de 0 y suma `cargo.tons` en un `for (const cargo of list)`.',
          check: (run) => returned(run, 0) === 7 && returned(run, 1) === 0,
        },
        { text: 'Imprimes `Carga: 19 t`.', hint: 'Una plantilla con `${totalTons(manifest)}`.', check: (run) => logged(run, 'Carga: 19 t') },
      ],
      solution: MANIFIESTO_4,
      inspect: {
        vars: ['manifest'],
        calls: [{ fn: 'totalTons', args: [[{ item: 'A', tons: 3 }, { item: 'B', tons: 4 }]] }, { fn: 'totalTons', args: [[]] }],
        types: [exactly('manifest', 'Cargo[]'), exactly('totalTons', '(list: Cargo[]) => number')],
      },
    },
    {
      instructions: [
        'Algunas cargas llevan una nota («frágil», «frío»), pero no todas. Una propiedad **opcional** se escribe con `?`:',
        '',
        '```typescript',
        'interface Planet {',
        '  name: string;',
        '  ring?: string;',
        '}',
        '```',
        '',
        'Agrega `note`, un `string` opcional, a `Cargo`. Después escribe `withNote(cargo)`, que devuelve el nombre y, si hay ' +
          'nota, la nota entre paréntesis: `Vidrio (frágil)`. Sin nota, solo `Agua`.',
      ].join('\n'),
      tests: [
        { text: 'Un `Cargo` puede llevar `note`.', hint: 'Agrega `note?: string;` dentro de la interface, no una interface nueva.', check: (run) => typed(run, 0) },
        { text: 'Un `Cargo` sin `note` sigue siendo válido.', hint: 'El `?` va pegado al nombre: `note?: string;`.', check: (run) => typed(run, 1) },
        { text: 'La nota es un `string`.', hint: 'Ni `any` ni `number`: `string`.', check: (run) => rejected(run, 2) },
        { text: '`withNote` pone la nota entre paréntesis.', hint: 'Una plantilla: `${cargo.item} (${cargo.note})`.', check: (run) => returned(run, 0) === 'Vidrio (frágil)' },
        { text: 'Sin nota, `withNote` devuelve solo el nombre.', hint: 'Pregunta antes si `cargo.note === undefined`: si no, saldría `Agua (undefined)`.', check: (run) => returned(run, 1) === 'Agua' },
      ],
      solution: MANIFIESTO_5,
      inspect: {
        calls: [{ fn: 'withNote', args: [{ item: 'Vidrio', tons: 1, note: 'frágil' }] }, { fn: 'withNote', args: [{ item: 'Agua', tons: 12 }] }],
        types: ['const c: Cargo = { item: "Vidrio", tons: 1, note: "frágil" }; withNote(c);', 'const c: Cargo = { item: "Agua", tons: 12 }; withNote(c);', 'const c: Cargo = { item: "Agua", tons: 12, note: 3 };'],
      },
    },
    {
      instructions: [
        'El estado de una carga es uno de tres textos, y ningún otro. Eso se escribe con una **unión** de textos, y así un ' +
          '`"abordo"` mal escrito es un error de tipos:',
        '',
        '```typescript',
        'type Light = "verde" | "roja";',
        '```',
        '',
        'Declara el tipo `Status` con `"pendiente"`, `"a bordo"` y `"rechazada"`. Después escribe `canLoad(status)`, que ' +
          'devuelve `true` solo si está `"pendiente"`.',
      ].join('\n'),
      tests: [
        { text: '`Status` son esos tres textos.', hint: '`type Status = "pendiente" | "a bordo" | "rechazada";`, con el espacio en `"a bordo"`.', check: (run) => typed(run, 0) },
        { text: 'Ningún otro texto es un `Status`.', hint: 'No pongas `string` en la unión: dejaría pasar cualquier texto.', check: (run) => rejected(run, 1) },
        { text: '`canLoad` recibe un `Status` y devuelve un `boolean`.', hint: 'La primera línea es `function canLoad(status: Status): boolean {`.', check: (run) => typed(run, 2) },
        {
          text: 'Solo se puede subir lo que está `"pendiente"`.',
          hint: 'La comparación misma es la respuesta: `return status === "pendiente";`.',
          check: (run) => returned(run, 0) === true && returned(run, 1) === false && returned(run, 2) === false,
        },
      ],
      solution: MANIFIESTO_6,
      inspect: {
        calls: ['pendiente', 'a bordo', 'rechazada'].map((s) => ({ fn: 'canLoad', args: [s] })),
        types: ['const all: Status[] = ["pendiente", "a bordo", "rechazada"];', 'const s: Status = "abordo";', exactly('canLoad', '(status: Status) => boolean')],
      },
    },
    {
      instructions: [
        'La balanza vieja manda el peso como texto (`"5.5 t"`) y la nueva, como número. El parámetro es de tipo ' +
          '`string | number`, y antes de usarlo hay que preguntar cuál llegó. Dentro del `if`, TypeScript ya sabe cuál es: eso ' +
          'es el **narrowing**.',
        '',
        '```typescript',
        'function size(x: string | string[]): number {',
        '  if (typeof x === "string") return 1;',
        '  return x.length; // aquí es una lista',
        '}',
        '```',
        '',
        'Escribe `parseTons(value)`: un número lo devuelve igual; un texto lo convierte con `parseFloat`, que lee el número ' +
          'del comienzo.',
      ].join('\n'),
      tests: [
        { text: '`parseTons` recibe `string | number` y devuelve `number`.', hint: 'La primera línea es `function parseTons(value: string | number): number {`.', check: (run) => typed(run, 0) },
        { text: '`parseTons(7)` devuelve `7`.', hint: 'Con `typeof value === "number"`, devuelve `value`.', check: (run) => returned(run, 0) === 7 },
        { text: '`parseTons("5.5 t")` devuelve el número `5.5`.', hint: '`parseFloat(value)` ignora lo que sigue al número; `Number(value)` daría `NaN`.', check: (run) => returned(run, 1) === 5.5 },
      ],
      solution: MANIFIESTO_7,
      inspect: { calls: [{ fn: 'parseTons', args: [7] }, { fn: 'parseTons', args: ['5.5 t'] }], types: [exactly('parseTons', '(value: string | number) => number')] },
    },
    {
      instructions: [
        '`find` busca en una lista, y puede no encontrar nada: devuelve `Cargo | undefined`. TypeScript no te deja leer ' +
          '`.tons` hasta que descartes el `undefined`.',
        '',
        '```typescript',
        'const big = manifest.find((cargo) => cargo.tons > 10);',
        'big.tons; // error: `big` es posiblemente "undefined"',
        '```',
        '',
        'Escribe `tonsOf(list, item)`: devuelve las toneladas de la carga con ese nombre, o `0` si no está.',
      ].join('\n'),
      tests: [
        { text: '`tonsOf` recibe un `Cargo[]` y un `string`, y devuelve un `number`.', hint: 'La primera línea es `function tonsOf(list: Cargo[], item: string): number {`.', check: (run) => typed(run, 0) },
        { text: 'Devuelve las toneladas de la carga que se pide.', hint: 'Compara `cargo.item === item` dentro de `find`.', check: (run) => returned(run, 0) === 5 },
        { text: 'Si no está, devuelve `0`.', hint: 'Antes de leer `.tons`: `if (found === undefined) return 0;`.', check: (run) => returned(run, 1) === 0 },
      ],
      solution: MANIFIESTO_8,
      inspect: {
        calls: ['Repuestos', 'Oro'].map((item) => ({ fn: 'tonsOf', args: [[{ item: 'Agua', tons: 12 }, { item: 'Repuestos', tons: 5 }], item] })),
        types: [exactly('tonsOf', '(list: Cargo[], item: string) => number')],
      },
    },
    {
      instructions: [
        'La bodega acepta una carga o la rechaza, y cada respuesta trae datos distintos. Eso se escribe como una unión de ' +
          'objetos con un campo en común, aquí `kind`. Al mirar ese campo, TypeScript sabe cuál de los dos llegó:',
        '',
        '```typescript',
        'type Signal = { kind: "texto"; words: string } | { kind: "ruido"; level: number };',
        '```',
        '',
        '1. Declara el tipo `Decision`: `{ kind: "acepta"; tons: number }` o `{ kind: "rechaza"; reason: string }`.',
        '2. Escribe `explain(decision)`: devuelve `Suben 3 t` si acepta, o `No sube: no cabe`, con su motivo, si rechaza.',
      ].join('\n'),
      tests: [
        { text: '`Decision` acepta las dos formas.', hint: 'Dos tipos de objeto unidos con `|`.', check: (run) => typed(run, 0) },
        { text: '`tons` es un número y `reason`, un texto.', hint: 'Cada campo con su tipo: `any` deja pasar cualquier cosa.', check: (run) => rejected(run, 3) && rejected(run, 4) },
        { text: 'Un rechazo sin motivo no es una `Decision`.', hint: '`reason: string;` no lleva `?`, y va solo en el rechazo.', check: (run) => rejected(run, 1) },
        { text: '`explain` recibe una `Decision` y devuelve un `string`.', hint: 'La primera línea es `function explain(decision: Decision): string {`.', check: (run) => typed(run, 2) },
        { text: 'Si acepta, dice cuántas toneladas suben.', hint: 'Dentro de `if (decision.kind === "acepta")` ya puedes leer `decision.tons`.', check: (run) => returned(run, 0) === 'Suben 3 t' },
        { text: 'Si rechaza, dice el motivo.', hint: 'Fuera del `if`, `decision` es un rechazo: usa `decision.reason`.', check: (run) => returned(run, 1) === 'No sube: no cabe' },
      ],
      solution: MANIFIESTO_9,
      inspect: {
        calls: [{ fn: 'explain', args: [{ kind: 'acepta', tons: 3 }] }, { fn: 'explain', args: [{ kind: 'rechaza', reason: 'no cabe' }] }],
        types: [
          'const all: Decision[] = [{ kind: "acepta", tons: 1 }, { kind: "rechaza", reason: "pesa" }];',
          'const d: Decision = { kind: "rechaza" };',
          exactly('explain', '(decision: Decision) => string'),
          'const d: Decision = { kind: "acepta", tons: "1" };',
          'const d: Decision = { kind: "rechaza", reason: 1 };',
        ],
      },
    },
    {
      instructions: [
        'Falta quien decide. Escribe `decide(cargo, free)`: recibe una carga y las toneladas libres, y devuelve una ' +
          '`Decision`. Si la carga pesa más que lo libre, la rechaza con el motivo `"no cabe"`; si no, la acepta con sus toneladas.',
        '',
        'Después declara `free` como `capacity` menos `totalTons(manifest)`: son 21. Con `explain` y `decide`, imprime la ' +
          'respuesta para una `"Antena"` de `3` y para un `"Motor"` de `30`: `Suben 3 t` y `No sube: no cabe`.',
      ].join('\n'),
      tests: [
        { text: '`decide` recibe un `Cargo` y un `number`, y devuelve una `Decision`.', hint: 'Escribe el tipo de lo que devuelve: `function decide(cargo: Cargo, free: number): Decision {`.', check: (run) => typed(run, 0) },
        { text: 'Lo que pesa justo lo libre, cabe.', hint: 'Se rechaza solo si `cargo.tons > free`.', check: (run) => same(returned(run, 0), { kind: 'acepta', tons: 5 }) },
        { text: 'Lo que pesa más, no.', hint: 'Devuelve `{ kind: "rechaza", reason: "no cabe" }`.', check: (run) => same(returned(run, 1), { kind: 'rechaza', reason: 'no cabe' }) },
        { text: '`free` vale `21`.', hint: '`const free = capacity - totalTons(manifest);`', check: (run) => valueOf(run, 'free') === 21 },
        { text: 'Imprimes `Suben 3 t` y `No sube: no cabe`.', hint: 'Por ejemplo, `console.log(explain(decide({ item: "Antena", tons: 3 }, free)));`.', check: (run) => logged(run, 'Suben 3 t') && logged(run, 'No sube: no cabe') },
      ],
      solution: MANIFIESTO_10,
      inspect: {
        vars: ['free'],
        calls: [5, 6].map((tons) => ({ fn: 'decide', args: [{ item: 'Caja', tons }, 5] })),
        types: [exactly('decide', '(cargo: Cargo, free: number) => Decision')],
      },
    },
  ],
};

// ── Lab: Control de acoplamiento ─────────────────────────────────────────────

const ACOPLE_START = `// El control de acoplamiento: cumple las historias de usuario.
`;
const ACOPLE_SOLUTION = `${ACOPLE_START}type Dock = "norte" | "sur";

interface Ship {
  name: string;
  tons: number;
  captain?: string;
}

type Order = { kind: "entrada"; ship: Ship } | { kind: "salida"; dock: Dock };

function assignDock(ship: Ship): Dock {
  return ship.tons > 50 ? "norte" : "sur";
}

function greet(ship: Ship): string {
  if (ship.captain === undefined) return \`\${ship.name}, sin nadie al mando\`;
  return \`\${ship.name}, al mando de \${ship.captain}\`;
}

function handle(order: Order): string {
  if (order.kind === "entrada") return \`\${order.ship.name} entra por \${assignDock(order.ship)}\`;
  return \`Se libera \${order.dock}\`;
}

function countByDock(ships: Ship[]): Record<Dock, number> {
  const count: Record<Dock, number> = { norte: 0, sur: 0 };
  for (const ship of ships) count[assignDock(ship)] += 1;
  return count;
}
`;

const AURORA = { name: 'Aurora', tons: 51, captain: 'Ada' };
const CONDOR = { name: 'Cóndor', tons: 50 };

const acople: WorkshopDef = {
  id: 'control-de-acoplamiento',
  kind: 'lab',
  lang: 'typescript',
  trackId: 'typescript',
  title: 'Control de acoplamiento',
  tagline: 'Qué nave entra por qué muelle, con tipos que no dejan pasar una orden mal hecha. Sin guía.',
  topics: ['interface', 'opcionales', 'uniones', 'narrowing', 'Record'],
  intro: 'La estación tiene dos muelles y muchas naves. Lee las historias de usuario y escribe los tipos y las funciones que las cumplan: aquí también se revisan los tipos antes de correr.',
  start: ACOPLE_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. `Dock` es un tipo con dos textos: `"norte"` y `"sur"`.',
        '2. `Ship` es una nave: `name` (un `string`), `tons` (un `number`) y `captain`, un `string` opcional.',
        '3. `assignDock(ship)` devuelve un `Dock`: `"norte"` si la nave pesa más de 50 toneladas y `"sur"` si no.',
        '4. `greet(ship)` devuelve `Aurora, al mando de Ada`, o `Cóndor, sin nadie al mando` si no tiene `captain`.',
        '5. `Order` es una orden: `{ kind: "entrada"; ship: Ship }` o `{ kind: "salida"; dock: Dock }`.',
        '6. `handle(order)` devuelve `Aurora entra por norte` (con el muelle que le toca) o `Se libera sur`.',
        '7. `countByDock(ships)` devuelve cuántas naves van a cada muelle, en un `Record<Dock, number>`: `{ norte: 1, sur: 2 }`. Un muelle sin naves lleva `0`.',
      ].join('\n'),
      tests: [
        { text: '`Dock` es `"norte"` o `"sur"`.', hint: 'Una unión de dos textos.', check: (run) => typed(run, 0) },
        { text: 'Ningún otro texto es un `Dock`.', hint: 'Sin `string` en la unión.', check: (run) => rejected(run, 1) },
        { text: 'Una `Ship` puede ir con o sin `captain`.', hint: 'Una propiedad opcional lleva `?`.', check: (run) => typed(run, 2) },
        { text: '`name` y `captain` son textos, y `tons`, un número.', hint: 'Cada propiedad con su tipo: `any` deja pasar cualquier cosa.', check: (run) => [8, 9, 10].every((i) => rejected(run, i)) },
        { text: 'A una `Ship` no le puede faltar `tons`.', hint: 'Solo `captain` es opcional.', check: (run) => rejected(run, 3) },
        { text: '`assignDock` recibe una `Ship` y devuelve un `Dock`.', hint: 'Escribe el tipo de lo que devuelve: sin él, puede quedar más ancho.', check: (run) => typed(run, 4) },
        { text: 'Con 51 toneladas va al `"norte"`; con 50, al `"sur"`.', hint: '«Más de 50» no incluye a 50.', check: (run) => returned(run, 0) === 'norte' && returned(run, 1) === 'sur' },
        { text: '`greet` nombra a quien está al mando.', hint: '`Aurora, al mando de Ada`, con la coma.', check: (run) => returned(run, 2) === 'Aurora, al mando de Ada' },
        { text: 'Sin `captain`, `greet` dice `sin nadie al mando`.', hint: 'Compara con `undefined` antes de armar el texto.', check: (run) => returned(run, 3) === 'Cóndor, sin nadie al mando' },
        { text: '`Order` acepta una entrada con su nave y una salida con su muelle.', hint: 'Dos objetos unidos con `|`, cada uno con su `kind`.', check: (run) => typed(run, 5) },
        { text: 'Una salida sin muelle no es una `Order`, ni una entrada con algo que no es una `Ship`.', hint: '`dock` es obligatorio en la salida, y `ship` es de tipo `Ship`.', check: (run) => rejected(run, 6) && rejected(run, 11) && rejected(run, 12) },
        { text: '`handle` dice por dónde entra una nave.', hint: 'Dentro de `if (order.kind === "entrada")`, usa `assignDock(order.ship)`.', check: (run) => returned(run, 4) === 'Aurora entra por norte' && returned(run, 5) === 'Cóndor entra por sur' },
        { text: '`handle` dice qué muelle se libera.', hint: 'Lo que queda después del `if` es una salida: tiene `dock`.', check: (run) => returned(run, 6) === 'Se libera sur' },
        { text: '`countByDock` recibe una lista de naves y devuelve un `Record<Dock, number>`.', hint: 'La primera línea es `function countByDock(ships: Ship[]): Record<Dock, number> {`.', check: (run) => typed(run, 7) },
        {
          text: '`countByDock` cuenta cada muelle, y uno sin naves lleva `0`.',
          hint: 'Parte de `{ norte: 0, sur: 0 }` y suma uno en el muelle de cada nave.',
          check: (run) => same(returned(run, 7), { norte: 1, sur: 2 }) && same(returned(run, 8), { norte: 0, sur: 0 }),
        },
      ],
      solution: ACOPLE_SOLUTION,
      inspect: {
        calls: [
          { fn: 'assignDock', args: [AURORA] },
          { fn: 'assignDock', args: [CONDOR] },
          { fn: 'greet', args: [AURORA] },
          { fn: 'greet', args: [CONDOR] },
          { fn: 'handle', args: [{ kind: 'entrada', ship: AURORA }] },
          { fn: 'handle', args: [{ kind: 'entrada', ship: CONDOR }] },
          { fn: 'handle', args: [{ kind: 'salida', dock: 'sur' }] },
          { fn: 'countByDock', args: [[AURORA, CONDOR, CONDOR]] },
          { fn: 'countByDock', args: [[]] },
        ],
        types: [
          'const all: Dock[] = ["norte", "sur"];',
          'const d: Dock = "este";',
          'const all: Ship[] = [{ name: "A", tons: 1 }, { name: "B", tons: 2, captain: "Ada" }];',
          'const s: Ship = { name: "A" };',
          exactly('assignDock', '(ship: Ship) => Dock'),
          'const all: Order[] = [{ kind: "entrada", ship: { name: "A", tons: 1 } }, { kind: "salida", dock: "sur" }];',
          'const o: Order = { kind: "salida" };',
          exactly('countByDock', '(ships: Ship[]) => Record<Dock, number>'),
          'const s: Ship = { name: 1, tons: 1 };',
          'const s: Ship = { name: "A", tons: "1" };',
          'const s: Ship = { name: "A", tons: 1, captain: 1 };',
          'const o: Order = { kind: "entrada", ship: "A" };',
          'const o: Order = { kind: "salida", dock: "este" };',
        ],
      },
    },
  ],
};

export const TYPESCRIPT_WORKSHOPS: readonly WorkshopDef[] = [manifiesto, acople];
