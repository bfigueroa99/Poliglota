import type { Track } from '../core/types';

/** Une las líneas de una lección: así el markdown, con sus comillas invertidas, se escribe sin escapar. */
const md = (...lines: string[]): string => lines.join('\n');

export const typescript: Track = {
  id: 'typescript',
  name: 'TypeScript',
  glyph: 'TS',
  color: '#3178c6',
  tagline: 'JavaScript con tipos que atrapan errores antes de correr.',
  syntax: 'typescript',
  worlds: [
    // ── Mundo 1 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'tipos-basicos',
      title: 'Tipos básicos',
      description: 'Anotaciones e inferencia, arrays, tuplas y objetos, uniones y tipos literales.',
      levels: [
        {
          id: 'anotaciones-e-inferencia',
          title: 'Anotaciones e inferencia',
          lesson: md(
            '### Tipos que se escriben (y los que no)',
            '',
            'TypeScript revisa tu código *antes* de que corra. Puedes anotar un tipo con `: tipo`, pero casi siempre lo **infiere** solo:',
            '',
            '```typescript',
            'let count = 0;                // inferido: number',
            "const city: string = 'Lima';  // anotado (aquí sobra)",
            '',
            'function area(width: number, height: number): number {',
            '  return width * height;',
            '}',
            '',
            'const scores: number[] = [7, 9];',
            "const pair: [string, number] = ['Ada', 36];  // tupla",
            "const user: { name: string; age?: number } = { name: 'Ada' };",
            '',
            "count = 'diez';  // error: string no es asignable a number",
            '```',
            '',
            'Anota los **parámetros** de las funciones, que TypeScript no puede adivinar, y deja que infiera el resto. Una **tupla** es un array de largo fijo con un tipo por posición. En un tipo de objeto, `?` marca una propiedad opcional.',
            '',
            'Los tipos desaparecen al compilar: no existen mientras el programa corre. Sirven para atrapar errores mientras escribes.',
            '',
            '> Con `strict`, un parámetro sin anotar es un error (*implicitly has an \'any\' type*), no un `any` silencioso. La excepción son los callbacks: en `nums.map((n) => n * 2)`, TypeScript deduce `n` del contexto.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué tipo infiere TypeScript para `prices`?',
              code: `const prices = [10, 20, 30];`,
              options: ['[number, number, number]', 'number[]', 'any[]', '(10 | 20 | 30)[]'],
              answer: 1,
              explain:
                'Un array literal se infiere como array del tipo general de sus elementos: `number[]`. TypeScript no asume una tupla porque el array podría crecer con `push`. Si quieres una tupla, anótala.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['let count = 0;', 'count += 1;', "count = '2';", 'console.log(count);'],
              answer: 2,
              explain:
                '`count` se infirió como `number` en su declaración, y ese tipo no cambia después: `Type \'string\' is not assignable to type \'number\'`. La inferencia es tan estricta como una anotación.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tipo para que `entry` sea una tupla de un `string` y un `number`.',
              code: `const entry: ___ = ['manzanas', 3];`,
              answers: ['[string, number]'],
              explain:
                'Una tupla se escribe con corchetes y un tipo por posición: `[string, number]`. Con `(string | number)[]` también compilaría, pero perderías el orden: cualquier posición podría ser cualquiera de los dos.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `u.age`?',
              code: `type User = { name: string; age?: number };
const u: User = { name: 'Ada' };`,
              options: ['number', 'number | undefined', 'undefined', 'any'],
              answer: 1,
              explain:
                'Una propiedad opcional puede no estar, y leer una que no está da `undefined`. Por eso su tipo es `number | undefined`, y TypeScript te pedirá comprobarla antes de, por ejemplo, sumarle algo.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila con `strict`?',
              code: ['function greet(name) {', "  return 'Hola, ' + name;", '}', "greet('Ada');"],
              answer: 0,
              explain:
                'TypeScript no infiere el tipo de un parámetro a partir de cómo se llama la función. Sin anotación sería `any`, y `strict` (con `noImplicitAny`) lo prohíbe: `Parameter \'name\' implicitly has an \'any\' type`. Arreglo: `function greet(name: string)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `const point: [number, number] = [3, 4];
const z = point[2];`,
              options: [
                'Nada: z es undefined',
                'Nada: z es number',
                'Error: la tupla tiene largo 2 y no hay nada en el índice 2',
                'Error: point debería ser number[]',
              ],
              answer: 2,
              explain:
                'Una tupla conoce su largo, así que TypeScript sabe que el índice 2 no existe: `Tuple type \'[number, number]\' of length \'2\' has no element at index \'2\'`. Con un `number[]` no podría saberlo y lo dejaría pasar.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `6 manzanas`.',
              lines: [
                "const entry: [string, number] = ['manzanas', 3];",
                'const [fruit, qty] = entry;',
                'const total: number = qty * 2;',
                'console.log(`${total} ${fruit}`);',
              ],
              explain:
                'Al desestructurar una tupla, cada variable recibe el tipo de su posición: `fruit` es `string` y `qty` es `number`. Por eso `qty * 2` compila. Si la tupla fuera `(string | number)[]`, multiplicar `qty` sería un error.',
            },
          ],
        },
        {
          id: 'uniones-y-literales',
          title: 'Uniones y literales',
          lesson: md(
            '### Un valor, varias posibilidades',
            '',
            'Una **unión** `A | B` acepta cualquiera de los dos tipos. Un **tipo literal** es un valor exacto usado como tipo: `\'asc\'` solo acepta el string `\'asc\'`. Juntos describen opciones cerradas:',
            '',
            '```typescript',
            "type Direction = 'asc' | 'desc';",
            'type Id = number | string;',
            '',
            'function sortBy(field: string, dir: Direction) {',
            '  // ...',
            '}',
            "sortBy('name', 'desc');  // bien",
            "sortBy('name', 'up');    // error: 'up' no es asignable a Direction",
            '',
            "let mode = 'dark';       // tipo: string (puede cambiar)",
            "const theme = 'dark';    // tipo: 'dark' (nunca cambia)",
            '```',
            '',
            'Con una unión solo puedes usar lo que tienen **todos** sus miembros: si `id` es `number | string`, `id.toUpperCase()` es un error, porque un `number` no tiene ese método. Primero hay que averiguar cuál es; eso lo verás en el mundo 2.',
            '',
            'Fíjate en la inferencia: con `let`, el literal se ensancha al tipo general; con `const`, se conserva. `as const` hace lo mismo con objetos y arrays: todo queda literal y de solo lectura.',
            '',
            '> Prefiere una unión de literales a un `string` suelto: el editor te autocompleta las opciones y atrapa los errores de tipeo.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuál de estas llamadas no compila?',
              code: `type Size = 's' | 'm' | 'l';

function price(size: Size): number {
  return size === 's' ? 5 : 8;
}`,
              options: ["price('s')", "price('m')", "price('xl')", "price('l')"],
              answer: 2,
              explain:
                '`Size` solo admite tres strings exactos, y `\'xl\'` no es uno de ellos: `Argument of type \'"xl"\' is not assignable to parameter of type \'Size\'`. El error de tipeo se atrapa antes de correr el programa.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipos infiere TypeScript?',
              code: `let a = 'hola';
const b = 'hola';`,
              options: ['a: string, b: string', "a: string, b: 'hola'", "a: 'hola', b: 'hola'", "a: 'hola', b: string"],
              answer: 1,
              explain:
                '`a` es `let`, así que más adelante podría recibir otro string: TypeScript ensancha el literal a `string`. `b` es `const` y nunca va a cambiar, así que su tipo es exactamente `\'hola\'`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['function format(id: number | string): string {', '  const upper = id.toUpperCase();', "  return 'ID-' + upper;", '}'],
              answer: 1,
              explain:
                'Con una unión, solo vale lo que tienen todos sus miembros. `toUpperCase` existe en `string` pero no en `number`: `Property \'toUpperCase\' does not exist on type \'string | number\'`. Primero hay que comprobar qué es `id`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `Status` solo acepte `\'ok\'` o `\'error\'`.',
              code: `type Status = 'ok' ___ 'error';`,
              answers: ['|'],
              explain:
                'La barra `|` une tipos: un valor de tipo `Status` puede ser cualquiera de los dos literales, y nada más. Es la forma idiomática de un "enum" en TypeScript.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `const config = { mode: 'dark', retries: 3 } as const;
config.retries = 4;`,
              options: [
                'Nada: const solo impide reasignar config',
                'Error: 4 no es asignable al tipo 3',
                'Error: retries es de solo lectura',
                'Nada: retries es number',
              ],
              answer: 2,
              explain:
                'Sin `as const`, compilaría: `const` solo protege la variable, no las propiedades del objeto. Con `as const`, cada propiedad queda `readonly` y con su tipo literal: `Cannot assign to \'retries\' because it is a read-only property`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué tipo infiere TypeScript para `dir`? Escríbelo como lo mostraría el editor.',
              code: `const dirs = ['asc', 'desc'] as const;
const dir = dirs[0];`,
              answers: ['"asc"', "'asc'", 'asc'],
              explain:
                'Con `as const`, `dirs` es la tupla de solo lectura `readonly ["asc", "desc"]`, y su posición 0 tiene el tipo literal `"asc"`. Sin `as const` sería `string[]` y `dir` sería un `string` cualquiera.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `a-42`.',
              lines: ['let id: number | string = 42;', "id = 'A-42';", 'const label: string = id.toLowerCase();', 'console.log(label);'],
              explain:
                'TypeScript recuerda la última asignación: después de `id = \'A-42\'` sabe que `id` es un `string`, así que `toLowerCase` compila. Si la llamada fuera antes de esa asignación, `id` sería el 42, un `number`, y no compilaría.',
            },
          ],
        },
        {
          id: 'jefe-tipos-basicos',
          title: 'Jefe: Tipos básicos',
          boss: true,
          lesson: md(
            '### Repaso: los tipos básicos',
            '',
            '- Anota los parámetros; deja que TypeScript infiera variables y retornos.',
            '- `T[]` es un array de `T`; `[A, B]` es una tupla de largo fijo.',
            '- `prop?: T` es opcional, y su tipo es `T | undefined`.',
            '- `A | B` acepta cualquiera de los dos, pero solo deja usar lo que ambos comparten.',
            '- `const` y `as const` conservan los literales; `let` los ensancha.',
            '',
            '```typescript',
            "type Role = 'admin' | 'editor';",
            'type Member = { name: string; role: Role; tags?: string[] };',
            '',
            'const team: Member[] = [',
            "  { name: 'Ada', role: 'admin' },",
            "  { name: 'Alan', role: 'editor', tags: ['docs'] },",
            '];',
            '```',
            '',
            '> Un objeto literal asignado a un tipo se revisa con lupa: una propiedad que el tipo no declara es un error (*excess property check*), porque casi siempre es un error de tipeo.',
          ),
          exercises: [
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['type Point = { x: number; y: number };', 'const a: Point = { x: 1, y: 2 };', 'const b: Point = { x: 1, y: 2, z: 3 };'],
              answer: 2,
              explain:
                '`Point` no declara `z`, y en un objeto literal eso es un error: `Object literal may only specify known properties`. TypeScript asume que una propiedad que nadie va a leer es un error de tipeo.',
            },
            {
              kind: 'choice',
              prompt: '¿Compila la última línea?',
              code: `type Role = 'admin' | 'editor';
const user = { name: 'Ada', role: 'admin' };
const r: Role = user.role;`,
              options: [
                "Sí: 'admin' está en Role",
                "No: user.role se infiere como string, no como 'admin'",
                'No: falta anotar name',
                'Sí, porque user es const',
              ],
              answer: 1,
              explain:
                '`const` protege la variable `user`, no sus propiedades: `user.role` podría cambiar, así que se infiere como `string`, y un `string` cualquiera no cabe en `Role`. Arreglos: `const user: { name: string; role: Role } = …`, o `as const`.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tipo: un array de tuplas `[string, number]`.',
              code: `const pairs: ___ = [['a', 1], ['b', 2]];`,
              answers: ['[string, number][]', 'Array<[string, number]>'],
              explain:
                '`T[]` es un array de `T`, y aquí `T` es la tupla `[string, number]`: `[string, number][]`. También se escribe `Array<[string, number]>`; las dos formas son equivalentes.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué asignación no compila?',
              code: `const a = [1, 'uno'];
const b: [number, string] = [1, 'uno'];
a[0] = 'dos';
b[0] = 'dos';`,
              options: ["a[0] = 'dos'", "b[0] = 'dos'", 'Las dos', 'Ninguna'],
              answer: 1,
              explain:
                '`a` se infiere como `(string | number)[]`: cualquier posición acepta cualquiera de los dos tipos. `b` es una tupla: su posición 0 es `number`, y un string no cabe ahí.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `36`.',
              lines: [
                'const parsePair = (text: string): [string, number] => {',
                "  const [key, raw] = text.split('=');",
                '  return [key, Number(raw)];',
                '};',
                "console.log(parsePair('edad=36')[1]);",
              ],
              explain:
                '`split` devuelve `string[]`, así que `raw` es un `string` y hay que convertirlo con `Number` para cumplir la tupla `[string, number]`. Como `parsePair` es una `const`, la llamada tiene que ir después de definirla.',
            },
            {
              kind: 'input',
              prompt: 'Con `type Member = { name: string; tags?: string[] }`, ¿qué tipo tiene `m.tags`?',
              answers: ['string[] | undefined', 'undefined | string[]'],
              explain:
                'La propiedad es opcional, así que puede faltar: `string[] | undefined`. Antes de recorrerla, compruébala: `m.tags?.length` o `if (m.tags)`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'function average(nums: number[]): number {',
                "  if (nums.length === 0) return 'sin datos';",
                '  const sum = nums.reduce((a, b) => a + b, 0);',
                '  return sum / nums.length;',
                '}',
              ],
              answer: 1,
              explain:
                'La función promete devolver `number`, y `\'sin datos\'` es un `string`. TypeScript revisa cada `return` contra el tipo anotado. Si de verdad quieres devolver las dos cosas, el tipo de retorno tiene que decirlo: `number | string`.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál de estas llamadas no compila?',
              code: `function greet(name: string, title?: string): string {
  return title ? title + ' ' + name : name;
}`,
              options: ["greet('Ada')", "greet('Ada', 'Dra.')", 'greet()', "greet('Ada', undefined)"],
              answer: 2,
              explain:
                '`title?` es opcional y se puede omitir (o pasar `undefined`), pero `name` es obligatorio: `Expected 1-2 arguments, but got 0`. Un parámetro opcional tiene que ir después de los obligatorios.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `email` sea opcional y `{ name: \'Ada\' }` sea un `User` válido.',
              code: `type User = { name: string; email___: string };
const u: User = { name: 'Ada' };`,
              answers: ['?'],
              explain:
                'El `?` después del nombre marca la propiedad como opcional: puede faltar, y si falta, leerla da `undefined`. Sin él, `tsc` se queja de que falta `email`.',
            },
          ],
        },
      ],
    },

    // ── Mundo 2 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'modelando',
      title: 'Modelando',
      description: 'interface y type, genéricos y narrowing: describe tus datos y deja que el compilador te cuide.',
      levels: [
        {
          id: 'interfaces-y-genericos',
          title: 'interface, type y genéricos',
          lesson: md(
            '### Formas con nombre y formas con hueco',
            '',
            '`interface` y `type` sirven para nombrar la forma de un objeto, y en eso son casi intercambiables:',
            '',
            '```typescript',
            'interface User {',
            '  id: number;',
            '  name: string;',
            '}',
            'interface Admin extends User {',
            '  permissions: string[];',
            '}',
            'type Point = { x: number; y: number };',
            'type Id = number | string;  // esto, solo con type',
            '```',
            '',
            '`type` puede nombrar cualquier tipo (uniones, tuplas, primitivos); `interface` solo objetos, pero se puede **extender** y **reabrir**: dos declaraciones con el mismo nombre se fusionan.',
            '',
            'Un **genérico** es un tipo con un hueco que se llena al usarlo. Así una función sirve para cualquier tipo sin perder información:',
            '',
            '```typescript',
            'function first<T>(items: T[]): T | undefined {',
            '  return items[0];',
            '}',
            'const n = first([3, 1]);      // number | undefined',
            "const s = first(['a', 'b']);  // string | undefined",
            '```',
            '',
            '> Si una función recibe `any[]` y devuelve `any`, pierdes el tipo en el camino. Con `<T>`, lo que entra es lo que sale.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuál de estas declaraciones **no** se puede escribir como `interface`?',
              options: [
                'type User = { name: string };',
                "type Status = 'on' | 'off';",
                'type Point = { x: number; y: number };',
                'type Fn = { run(): void };',
              ],
              answer: 1,
              explain:
                'Una `interface` describe siempre la forma de un objeto. Una unión de literales no es un objeto, así que solo se puede nombrar con `type`. Las otras tres son objetos y quedarían igual como `interface`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `w.value`?',
              code: `function wrap<T>(value: T): { value: T } {
  return { value };
}
const w = wrap(42);`,
              options: ['T', '42', 'number', 'any'],
              answer: 2,
              explain:
                'TypeScript infiere `T` a partir del argumento: con 42, `T` es `number` (el literal se ensancha). Entonces el retorno es `{ value: number }`. No hace falta escribir `wrap<number>(42)`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['interface Product {', '  name: string;', '  price: number;', '}', "const p: Product = { name: 'Té' };"],
              answer: 4,
              explain:
                '`price` no es opcional, así que el objeto tiene que tenerla: `Property \'price\' is missing`. Si a veces falta, decláralo así: `price?: number`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `Dog` tenga todo lo de `Animal` más `breed`.',
              code: `interface Animal {
  name: string;
}
interface Dog ___ Animal {
  breed: string;
}`,
              answers: ['extends'],
              explain:
                '`extends` copia los miembros de otra interfaz: un `Dog` tiene `name` y `breed`, y además se puede usar donde se pida un `Animal`. Con `type`, lo mismo se escribe con una intersección: `type Dog = Animal & { breed: string }`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `interface Settings {
  theme: string;
}
interface Settings {
  fontSize: number;
}
const s: Settings = { theme: 'dark' };`,
              options: [
                'Error: Settings está declarada dos veces',
                'Error: falta fontSize',
                'Nada: la segunda declaración reemplaza a la primera',
                'Nada: fontSize es opcional',
              ],
              answer: 1,
              explain:
                'Dos `interface` con el mismo nombre se **fusionan**: `Settings` tiene `theme` y `fontSize`, y al objeto le falta la segunda. Con `type`, declarar dos veces el mismo nombre sí sería un error (*Duplicate identifier*).',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'function longest<T extends { length: number }>(a: T, b: T): T {',
                '  return a.length >= b.length ? a : b;',
                '}',
                "longest('hola', 'chau');",
                'longest([1, 2], [3]);',
                'longest(10, 20);',
              ],
              answer: 5,
              explain:
                '`T extends { length: number }` pone una condición al genérico: sirve cualquier tipo que tenga `length`. Los strings y los arrays la tienen; los números, no: `Argument of type \'number\' is not assignable to parameter of type \'{ length: number; }\'`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `vacío`.',
              lines: [
                'const lastOr = <T>(items: T[], fallback: T): T => {',
                '  if (items.length === 0) return fallback;',
                '  return items[items.length - 1];',
                '};',
                "console.log(lastOr([], 'vacío'));",
              ],
              explain:
                'El caso del array vacío se resuelve primero; si el `return` del último elemento fuera antes, devolvería `undefined` y nunca llegaría al respaldo. `T` se infiere de los argumentos: aquí, `string`.',
            },
          ],
        },
        {
          id: 'narrowing',
          title: 'Narrowing',
          lesson: md(
            '### Averiguar qué tienes en la mano',
            '',
            'Con una unión, TypeScript solo te deja usar lo común. Para usar lo específico, **estrechas** el tipo (*narrowing*) con una comprobación que el compilador entiende:',
            '',
            '```typescript',
            'function format(value: number | string): string {',
            "  if (typeof value === 'number') {",
            '    return value.toFixed(2);  // aquí value es number',
            '  }',
            '  return value.trim();        // aquí solo puede ser string',
            '}',
            '',
            'type Shape =',
            "  | { kind: 'circle'; radius: number }",
            "  | { kind: 'square'; side: number };",
            '',
            'function area(s: Shape): number {',
            '  switch (s.kind) {',
            "    case 'circle':",
            '      return Math.PI * s.radius ** 2;',
            "    case 'square':",
            '      return s.side ** 2;',
            '  }',
            '}',
            '```',
            '',
            '`typeof` sirve para los primitivos; `\'prop\' in obj` distingue objetos por una propiedad, e `instanceof`, por su clase. Una **unión discriminada** tiene un campo literal común (aquí, `kind`) que identifica cada variante: al revisarlo, TypeScript sabe cuál es.',
            '',
            '> Después de un `return` dentro de un `if`, el resto de la función ya sabe que ese caso quedó descartado.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `x` en la última línea de la función?',
              code: `function show(x: string | number | boolean) {
  if (typeof x === 'string' || typeof x === 'number') {
    return;
  }
  x;
}`,
              options: ['string | number | boolean', 'boolean', 'never', 'string | number'],
              answer: 1,
              explain:
                'Si `x` fuera `string` o `number`, la función habría salido en el `return`. Lo único que puede llegar a la última línea es un `boolean`, y TypeScript lo sabe.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['type Cat = { meow(): void };', 'type Dog = { bark(): void };', 'function speak(pet: Cat | Dog) {', '  pet.bark();', '}'],
              answer: 3,
              explain:
                '`pet` puede ser un `Cat`, y los gatos no tienen `bark`: `Property \'bark\' does not exist on type \'Cat | Dog\'`. Antes hay que estrechar, por ejemplo con `if (\'bark\' in pet)`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el operador que pregunta si el objeto tiene esa propiedad.',
              code: `type Cat = { meow(): void };
type Dog = { bark(): void };

function speak(pet: Cat | Dog) {
  if ('bark' ___ pet) {
    pet.bark();
  } else {
    pet.meow();
  }
}`,
              answers: ['in'],
              explain:
                '`\'bark\' in pet` es JavaScript normal, pero TypeScript lo entiende: dentro del `if`, `pet` es `Dog`; en el `else`, solo puede ser `Cat`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `r` dentro del `if`?',
              code: `type Result =
  | { ok: true; value: number }
  | { ok: false; error: string };

function show(r: Result): string {
  if (r.ok) {
    return 'valor: ' + r.value;
  }
  return 'error: ' + r.error;
}`,
              options: [
                'Result',
                '{ ok: false; error: string }',
                '{ ok: true; value: number }',
                '{ ok: boolean; value?: number; error?: string }',
              ],
              answer: 2,
              explain:
                '`ok` es el discriminante: vale `true` en una variante y `false` en la otra. Al comprobarlo, TypeScript descarta la variante que no encaja, y por eso `r.value` compila dentro del `if` y `r.error`, después.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['function len(x: string[] | null): number {', "  if (typeof x === 'object') {", '    return x.length;', '  }', '  return 0;', '}'],
              answer: 2,
              explain:
                '`typeof null` es `"object"`, así que esa comprobación deja pasar tanto el array como el `null`: `\'x\' is possibly \'null\'`. TypeScript conoce la rareza de JavaScript. La comprobación correcta es `if (x !== null)`.',
            },
            {
              kind: 'choice',
              prompt: '`value` es de tipo `Date | string`. ¿Qué comprobación estrecha el tipo a `Date`?',
              options: ["typeof value === 'date'", 'value instanceof Date', "'Date' in value", "value.kind === 'date'"],
              answer: 1,
              explain:
                '`instanceof` estrecha a una clase. `typeof` de un `Date` es `"object"`, nunca `"date"`; `in` no se puede usar con un string; y ninguno de los dos tipos tiene una propiedad `kind`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función para que compile.',
              lines: [
                'function label(r: { ok: true; value: number } | { ok: false; error: string }): string {',
                '  if (!r.ok) {',
                "    return 'error: ' + r.error;",
                '  }',
                "  return 'valor: ' + r.value;",
                '}',
              ],
              explain:
                'Dentro de `if (!r.ok)` solo puede estar la variante con `error`. Después del `if`, ese caso ya salió con su `return`, y lo que queda es la variante con `value`. Al revés, ninguna de las dos líneas compilaría.',
            },
          ],
        },
        {
          id: 'jefe-modelando',
          title: 'Jefe: Modelando',
          boss: true,
          lesson: md(
            '### Repaso: modelar con tipos',
            '',
            '- `interface` para objetos que se extienden; `type` para todo lo demás (uniones, tuplas, alias).',
            '- `A & B` (intersección) exige las dos formas a la vez: es el `extends` de los `type`.',
            '- Un genérico `<T>` conecta lo que entra con lo que sale, y `extends` le pone condiciones.',
            '- `typeof`, `in`, `instanceof` y los discriminantes estrechan uniones.',
            '',
            '```typescript',
            'type Action =',
            "  | { type: 'add'; amount: number }",
            "  | { type: 'reset' };",
            '',
            'function reduce(total: number, action: Action): number {',
            '  switch (action.type) {',
            "    case 'add':",
            '      return total + action.amount;',
            "    case 'reset':",
            '      return 0;',
            '  }',
            '}',
            '```',
            '',
            '> En una unión discriminada, el `switch` sobre el campo literal es la herramienta natural: en cada `case`, TypeScript sabe qué variante tienes.',
          ),
          exercises: [
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                "type Action = { type: 'add'; amount: number } | { type: 'reset' };",
                'function reduce(total: number, action: Action): number {',
                "  if (action.type === 'reset') {",
                '    return action.amount;',
                '  }',
                '  return total + action.amount;',
                '}',
              ],
              answer: 3,
              explain:
                'Dentro del `if`, `action` es la variante `{ type: \'reset\' }`, que no tiene `amount`. Después del `if` solo queda `\'add\'`, así que la última línea sí compila.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `p`?',
              code: `function pair<A, B>(a: A, b: B): [A, B] {
  return [a, b];
}
const p = pair('x', true);`,
              options: ['[A, B]', "['x', true]", '[string, boolean]', '(string | boolean)[]'],
              answer: 2,
              explain:
                'Cada parámetro de tipo se infiere de su argumento: `A` es `string` y `B` es `boolean` (los literales se ensanchan). El retorno `[A, B]` queda como la tupla `[string, boolean]`, con el orden intacto.',
            },
            {
              kind: 'input',
              prompt: 'Completa para estrechar `x` a `string`.',
              code: `function double(x: number | string) {
  if (___ x === 'string') {
    return x.repeat(2);
  }
  return x * 2;
}`,
              answers: ['typeof'],
              explain:
                '`typeof x === \'string\'` estrecha `x` a `string` dentro del `if`. Después del `return`, TypeScript sabe que solo queda `number`, por eso `x * 2` compila.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `type Named = { name: string };
type Aged = { age: number };
type Person = Named & Aged;
const p: Person = { name: 'Ada' };`,
              options: [
                "Nada: & significa 'uno o el otro'",
                'Error: falta age',
                'Error: no se puede combinar type con &',
                'Nada: las propiedades de una intersección son opcionales',
              ],
              answer: 1,
              explain:
                '`&` es una intersección: un `Person` tiene que cumplir las dos formas a la vez, así que necesita `name` y `age`. "Uno o el otro" es la unión, `|`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función para que compile.',
              lines: [
                'function countWords(input: string | string[]): number {',
                "  if (typeof input === 'string') {",
                "    return input.split(' ').length;",
                '  }',
                '  return input.length;',
                '}',
              ],
              explain:
                '`split` solo existe en `string`, así que va dentro del `if` que lo comprueba. Fuera del `if`, `input` ya solo puede ser `string[]`, y su `length` es la cantidad de palabras.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué llamada no compila?',
              code: `function getId<T extends { id: number }>(item: T): number {
  return item.id;
}
getId({ id: 1, name: 'Ada' });
getId({ name: 'Alan' });`,
              options: ["getId({ id: 1, name: 'Ada' })", "getId({ name: 'Alan' })", 'Las dos', 'Ninguna'],
              answer: 1,
              explain:
                'La restricción pide al menos un `id` numérico. El primer objeto lo tiene, y le sobra `name`, lo que está bien: `T` se infiere con esa forma completa. El segundo no tiene `id`, así que no cumple la restricción; `tsc` lo reporta comparándolo con `{ id: number }`, donde `name` sobra.',
            },
            {
              kind: 'input',
              prompt: 'En la última línea de `f`, además de `kind`, ¿qué propiedad de `s` puedes leer?',
              code: `type Shape = { kind: 'circle'; r: number } | { kind: 'square'; side: number };

function f(s: Shape) {
  if (s.kind === 'square') return;
  s;
}`,
              answers: ['r', 's.r'],
              explain:
                'Los cuadrados salen en el `return`, así que en la última línea `s` solo puede ser un círculo: `{ kind: \'circle\'; r: number }`. Su otra propiedad es `r`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué tipo tiene `lengths`?',
              code: `function mapAll<T, U>(items: T[], fn: (item: T) => U): U[] {
  return items.map(fn);
}
const lengths = mapAll(['hola', 'chau'], (w) => w.length);`,
              options: ['string[]', 'U[]', 'number[]', 'any[]'],
              answer: 2,
              explain:
                '`T` sale del array: `string`. Con eso, TypeScript sabe que `w` es `string` sin que lo anotes, y que `w.length` es `number`, así que `U` es `number` y el resultado, `number[]`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'function size(x: string | string[]): number {',
                "  if (typeof x === 'array') {",
                '    return x.length;',
                '  }',
                '  return x.length;',
                '}',
              ],
              answer: 1,
              explain:
                '`typeof` nunca devuelve `"array"` (para un array da `"object"`), y TypeScript lo sabe: *This comparison appears to be unintentional because the types … have no overlap*. Para arrays se usa `Array.isArray(x)`.',
            },
          ],
        },
      ],
    },

    // ── Mundo 3 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'avanzado',
      title: 'Avanzado',
      description: 'Utility types, keyof y typeof, strictNullChecks, unknown frente a any, y never.',
      levels: [
        {
          id: 'utility-types',
          title: 'Utility types, keyof y typeof',
          lesson: md(
            '### Tipos hechos de otros tipos',
            '',
            'TypeScript trae **utility types** que transforman un tipo en otro, para que no repitas campos:',
            '',
            '```typescript',
            'interface User {',
            '  id: number;',
            '  name: string;',
            '  email: string;',
            '}',
            'type UserPatch = Partial<User>;                // todo opcional',
            "type UserCard = Pick<User, 'name' | 'email'>;  // solo esas",
            "type NewUser = Omit<User, 'id'>;              // todo menos id",
            'type UsersById = Record<number, User>;        // number → User',
            '',
            "type UserKey = keyof User;                    // 'id' | 'name' | 'email'",
            '',
            "const defaults = { theme: 'dark', size: 14 };",
            'type Prefs = typeof defaults;  // { theme: string; size: number }',
            '```',
            '',
            '`keyof T` es la unión de las claves de `T`. En una posición de tipo, `typeof valor` toma el tipo de un valor que ya existe: así el valor es la fuente de verdad y el tipo lo sigue.',
            '',
            'Juntos permiten funciones seguras para cualquier clave:',
            '',
            '```typescript',
            'function get<T, K extends keyof T>(obj: T, key: K): T[K] {',
            '  return obj[key];',
            '}',
            '```',
            '',
            '> `T[K]` es un *tipo indexado*: el tipo de la propiedad `K` de `T`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '`t` es un `Todo`. ¿Cuál de estas llamadas no compila?',
              code: `interface Todo {
  title: string;
  done: boolean;
}
function update(todo: Todo, patch: Partial<Todo>): Todo {
  return { ...todo, ...patch };
}`,
              options: ['update(t, {})', 'update(t, { done: true })', "update(t, { done: 'sí' })", "update(t, { title: 'Leer' })"],
              answer: 2,
              explain:
                '`Partial` vuelve opcionales todas las propiedades, pero no cambia sus tipos: `done` sigue siendo `boolean`. Por eso vale omitir cualquiera, incluso todas, pero no pasar un string donde va un booleano.',
            },
            {
              kind: 'input',
              prompt: '¿A qué unión equivale `K`?',
              code: `type Point = { x: number; y: number };
type K = keyof Point;`,
              answers: ["'x' | 'y'", '"x" | "y"', "'y' | 'x'", '"y" | "x"'],
              explain:
                '`keyof` toma las claves del tipo y las devuelve como una unión de literales: `\'x\' | \'y\'`. Los tipos de los valores (`number`) no entran.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'interface User { id: number; name: string; email: string }',
                "type PublicUser = Omit<User, 'email'>;",
                'function show(u: PublicUser): string {',
                "  return u.name + ' <' + u.email + '>';",
                '}',
              ],
              answer: 3,
              explain:
                '`Omit<User, \'email\'>` es `User` sin `email`, así que `u.email` no existe: `Property \'email\' does not exist on type \'PublicUser\'`. Es justo lo que querías: el tipo impide mostrar el email por accidente.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué es `Color`?',
              code: `const palette = { primary: '#3178c6', accent: '#f7df1e' };
type Color = keyof typeof palette;`,
              options: ["'#3178c6' | '#f7df1e'", "'primary' | 'accent'", 'string', '{ primary: string; accent: string }'],
              answer: 1,
              explain:
                'Se lee de adentro hacia afuera: `typeof palette` es `{ primary: string; accent: string }`, y `keyof` de eso son sus claves. Si mañana agregas un color al objeto, el tipo se actualiza solo.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `stock` sea un objeto con claves `string` y valores `number`.',
              code: `const stock: ___<string, number> = { pan: 3, leche: 0 };`,
              answers: ['Record'],
              explain:
                '`Record<K, V>` describe un objeto cuyas claves son de tipo `K` y sus valores, de tipo `V`. Es más legible que la firma de índice equivalente, `{ [key: string]: number }`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa?',
              code: `function get<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
const user = { name: 'Ada', age: 36 };
const a = get(user, 'age');
const b = get(user, 'email');`,
              options: [
                'a es number | string y todo compila',
                'a es number y la última línea no compila',
                'a es any y b es undefined',
                'Las dos líneas compilan y b es undefined',
              ],
              answer: 1,
              explain:
                '`K` tiene que ser una clave de `T`, es decir, `\'name\' | \'age\'`; `\'email\'` no lo es y no compila. Y como el retorno es `T[K]`, con `\'age\'` TypeScript sabe que `a` es `number`, no una mezcla de todos los valores.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `18`.',
              lines: [
                "const defaults = { lang: 'es', fontSize: 14 };",
                'const custom: Partial<typeof defaults> = { fontSize: 18 };',
                'const settings = { ...defaults, ...custom };',
                'console.log(settings.fontSize);',
              ],
              explain:
                '`Partial<typeof defaults>` acepta cualquier subconjunto de las opciones, con sus tipos. El spread pone primero lo general y después lo particular, que pisa a lo anterior: `fontSize` queda en 18.',
            },
          ],
        },
        {
          id: 'null-unknown-never',
          title: 'null, unknown y never',
          lesson: md(
            '### Los tipos de los bordes',
            '',
            'Con `strictNullChecks` (que viene con `strict`), `null` y `undefined` no caben en cualquier tipo: si algo puede faltar, el tipo lo dice y tienes que comprobarlo.',
            '',
            '```typescript',
            'const user = users.find((u) => u.id === 7);  // User | undefined',
            'console.log(user.name);   // error: user is possibly undefined',
            'console.log(user?.name);  // bien: string | undefined',
            '```',
            '',
            '`any` apaga el compilador: todo vale, y los errores llegan cuando el programa ya está corriendo. `unknown` es su versión segura: acepta cualquier valor, pero no te deja usarlo hasta que lo estreches.',
            '',
            '```typescript',
            'const data: unknown = JSON.parse(text);',
            'data.items;  // error: data is of type unknown',
            "if (typeof data === 'object' && data !== null && 'items' in data) {",
            '  console.log(data.items);  // bien',
            '}',
            '```',
            '',
            '`never` es el tipo sin valores: el de una función que siempre lanza, o el de lo que queda cuando descartaste todos los casos de una unión.',
            '',
            '> El `!` al final (`user!.name`) le dice al compilador "confía en mí". Úsalo solo cuando de verdad lo sabes: si te equivocas, el error vuelve en tiempo de ejecución.',
          ),
          exercises: [
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ["const names = ['Ada', 'Alan'];", "const found = names.find((n) => n.startsWith('G'));", 'console.log(found.toUpperCase());'],
              answer: 2,
              explain:
                '`find` devuelve `undefined` si no encuentra nada, así que `found` es `string | undefined`: `\'found\' is possibly \'undefined\'`. Y aquí de verdad no encuentra nada. Opciones: `found?.toUpperCase()` o un `if (found)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué líneas no compilan?',
              code: `const a: any = JSON.parse('"hola"');
const u: unknown = JSON.parse('"hola"');
a.toUpperCase();
u.toUpperCase();`,
              options: ['Solo a.toUpperCase()', 'Las dos', 'Solo u.toUpperCase()', 'Ninguna'],
              answer: 2,
              explain:
                'Con `any`, TypeScript deja pasar cualquier cosa (también `a.noExiste()`). Con `unknown` no deja hacer nada hasta que compruebes qué es: `if (typeof u === \'string\') u.toUpperCase();` sí compila.',
            },
            {
              kind: 'input',
              prompt: 'Completa para leer `city` sin error, aunque `address` pueda faltar.',
              code: `type User = { address?: { city: string } };

function city(u: User): string | undefined {
  return u.address___city;
}`,
              answers: ['?.'],
              explain:
                '`?.` (*optional chaining*) corta la cadena y devuelve `undefined` si lo de la izquierda es `null` o `undefined`. Con un punto normal, TypeScript te avisaría que `u.address` puede ser `undefined`.',
            },
            {
              kind: 'choice',
              prompt: '¿Por qué el tipo de retorno es `never` y no `void`?',
              code: `function fail(message: string): never {
  throw new Error(message);
}`,
              options: [
                'Porque no devuelve nada, igual que void',
                'Porque la función nunca termina normalmente: siempre lanza',
                'Porque never es el tipo de undefined',
                'Porque Error no es un tipo de retorno válido',
              ],
              answer: 1,
              explain:
                '`void` es "termina sin devolver nada útil"; `never` es "nunca termina". Gracias a eso, después de `fail(…)` TypeScript sabe que el código no sigue, y puede estrechar tipos como si hubiera un `return`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `type Coin = 'peso' | 'dolar' | 'euro';

function symbol(c: Coin): string {
  switch (c) {
    case 'peso':
      return '$';
    case 'dolar':
      return 'US$';
    default: {
      const check: never = c;
      return check;
    }
  }
}`,
              options: [
                "Nada: el default atrapa 'euro'",
                'Error: falta un return',
                "Error: 'euro' no es asignable a never",
                'Nada: never acepta cualquier valor',
              ],
              answer: 2,
              explain:
                'En el `default`, `c` es lo que sobra de la unión: `\'euro\'`. Asignarlo a `never` falla, y ese error es lo que buscas: te avisa del caso olvidado. Cuando agregues `case \'euro\'`, sobrará `never` y compilará.',
            },
            {
              kind: 'choice',
              prompt: 'Con `strict` y la configuración por defecto, ¿qué tipo infiere TypeScript para lo que devuelve `first`?',
              code: `function first(xs: string[]) {
  return xs[0];
}`,
              options: ['string | undefined', 'string', 'any', 'never'],
              answer: 1,
              explain:
                'Aunque `xs` puede estar vacío, TypeScript asume que los índices de un array son válidos y dice `string`. Para que diga `string | undefined`, hay que activar `noUncheckedIndexedAccess`, que no viene en `strict`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función para que compile.',
              lines: [
                'function parsePort(raw: unknown): number {',
                "  if (typeof raw !== 'string') {",
                "    throw new Error('se esperaba un string');",
                '  }',
                '  const port = Number.parseInt(raw, 10);',
                '  return port;',
                '}',
              ],
              explain:
                'Mientras `raw` es `unknown`, no se puede pasar a `parseInt`, que pide un `string`. El `if` con `throw` descarta todo lo que no es string, y desde ahí `raw` queda estrechado.',
            },
          ],
        },
        {
          id: 'jefe-avanzado',
          title: 'Jefe: Avanzado',
          boss: true,
          lesson: md(
            '### Repaso: tipos avanzados',
            '',
            '- `Partial`, `Pick`, `Omit` y `Record` derivan tipos nuevos sin repetir campos.',
            '- `keyof T` da las claves; `typeof valor`, el tipo de un valor; `T[K]`, el de una propiedad.',
            '- Con `strictNullChecks`, lo que puede faltar se comprueba antes de usarse (`?.`, `??`, un `if`).',
            '- `unknown` obliga a estrechar; `any` deja pasar todo.',
            '- `never` marca lo imposible y sirve para comprobar que un `switch` cubre todos los casos.',
            '',
            '```typescript',
            "const ROUTES = { home: '/', profile: '/me' } as const;",
            "type Route = keyof typeof ROUTES;  // 'home' | 'profile'",
            '',
            'function go(route: Route): string {',
            '  return ROUTES[route];',
            '}',
            '```',
            '',
            '> Si un tipo se puede derivar de otro, derívalo: dos definiciones escritas a mano terminan desincronizadas.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué dice `tsc`?',
              code: `interface Post {
  id: number;
  title: string;
  body: string;
  draft: boolean;
}
type Preview = Pick<Post, 'id' | 'title'>;
const p: Preview = { id: 1, title: 'Hola', draft: false };`,
              options: ['Nada', 'Error: falta body', 'Error: draft no existe en Preview', 'Error: Pick no acepta uniones'],
              answer: 2,
              explain:
                '`Preview` tiene solo `id` y `title`. `body` no hace falta, pero `draft` sobra, y en un objeto literal eso es un error (*Object literal may only specify known properties*).',
            },
            {
              kind: 'input',
              prompt: '¿Cuántas propiedades obligatorias tiene `Flags`? Escribe el número.',
              code: `type Flags = Record<'dark' | 'beta', boolean>;`,
              answers: ['2', 'dos'],
              explain:
                'Con una unión de literales como claves, `Record` crea una propiedad obligatoria por cada una: `{ dark: boolean; beta: boolean }`. Si te olvidas una, no compila.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'async function load(url: string) {',
                '  const res = await fetch(url);',
                '  const data: unknown = await res.json();',
                '  return data.items.length;',
                '}',
              ],
              answer: 3,
              explain:
                '`data` es `unknown`, así que TypeScript no te deja leerle nada: `\'data\' is of type \'unknown\'`. Lo que llega de la red es justo el caso para `unknown`: valídalo antes de confiar en su forma.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `function port(env: { PORT?: string }): number {
  return Number(env.PORT ?? '3000');
}
console.log(port({}), port({ PORT: '' }));`,
              options: ['3000 3000', 'NaN 0', '3000 0', '3000 NaN'],
              answer: 2,
              explain:
                'Sin `PORT`, la propiedad es `undefined` y `??` usa `\'3000\'`. Con `PORT: \'\'`, el string vacío no es `null` ni `undefined`, así que pasa tal cual, y `Number(\'\')` es 0. Los tipos compilan; el valor sorprende.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que compile e imprima `5.5`.',
              lines: [
                "const prices = { cafe: 2, te: 1.5 };",
                "const order: (keyof typeof prices)[] = ['cafe', 'te', 'cafe'];",
                'const total = order.reduce((sum, item) => sum + prices[item], 0);',
                'console.log(total);',
              ],
              explain:
                'El tipo del pedido sale del objeto de precios: solo acepta `\'cafe\'` o `\'te\'`. Por eso `prices[item]` compila sin dudas. 2 + 1.5 + 2 = 5.5.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué llamada no compila?',
              code: `interface User {
  id: number;
  name: string;
}
function create(data: Omit<User, 'id'>): User {
  return { id: Date.now(), ...data };
}
create({ name: 'Ada' });
create({ id: 1, name: 'Ada' });`,
              options: ["create({ name: 'Ada' })", "create({ id: 1, name: 'Ada' })", 'Las dos', 'Ninguna'],
              answer: 1,
              explain:
                '`Omit<User, \'id\'>` es `{ name: string }`. Pasar `id` en un objeto literal es una propiedad de más, y TypeScript lo marca: el `id` lo pone `create`, no quien llama.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tipo del parámetro: esta función solo debería poder llamarse con lo imposible.',
              code: `function assertNever(x: ___): never {
  throw new Error('caso no manejado: ' + x);
}`,
              answers: ['never'],
              explain:
                'Si `x` es `never`, solo compila una llamada a la que llegue un valor ya descartado del todo: `assertNever(c)` en el `default` de un `switch` exhaustivo. Si queda un caso sin manejar, la llamada no compila.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa?',
              code: `const raw: any = { count: '3' };
const n: number = raw.count;
console.log(n + 1);`,
              options: ['No compila: count es string', 'Compila e imprime 4', 'Compila e imprime 31', 'No compila: raw es any'],
              answer: 2,
              explain:
                '`any` se puede asignar a cualquier cosa, así que `n` se anota como `number` sin quejas, aunque en realidad guarda `\'3\'`. En ejecución, `\'3\' + 1` concatena: `31`. Con `unknown`, el compilador te habría obligado a comprobarlo.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                "const input = document.getElementById('email');",
                "input.addEventListener('input', () => {",
                "  console.log('cambió');",
                '});',
              ],
              answer: 1,
              explain:
                '`getElementById` devuelve `HTMLElement | null`, porque el elemento puede no existir. Usarlo sin comprobar es `\'input\' is possibly \'null\'`. Con `input?.addEventListener(…)` o un `if (input)`, compila.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué es `Role`?',
              code: `const ROLES = ['admin', 'editor', 'viewer'] as const;
type Role = (typeof ROLES)[number];`,
              options: ['string', "'admin' | 'editor' | 'viewer'", '0 | 1 | 2', 'readonly string[]'],
              answer: 1,
              explain:
                '`typeof ROLES` es la tupla `readonly [\'admin\', \'editor\', \'viewer\']`, y indexarla con `number` da el tipo de cualquiera de sus elementos: la unión de los tres literales. Una sola lista sirve como valor y como tipo.',
            },
          ],
        },
      ],
    },
  ],
};
