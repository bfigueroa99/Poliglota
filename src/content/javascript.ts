import type { Track } from '../core/types';

/** Une las líneas de una lección: así el markdown, con sus comillas invertidas, se escribe sin escapar. */
const md = (...lines: string[]): string => lines.join('\n');

export const javascript: Track = {
  id: 'javascript',
  name: 'JavaScript',
  glyph: 'JS',
  color: '#f7df1e',
  tagline: 'El lenguaje de la web, del navegador al servidor.',
  syntax: 'javascript',
  worlds: [
    // ── Mundo 1 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'fundamentos',
      title: 'Fundamentos',
      description: 'let y const, los tipos, la famosa coerción y el control de flujo.',
      levels: [
        {
          id: 'variables-y-tipos',
          title: 'let, const y tipos',
          lesson: md(
            '### Tres formas de declarar',
            '',
            'Hoy se usa `const` para todo lo que no se reasigna y `let` para lo que sí. `var` es la forma antigua: su alcance es la función entera (no el bloque) y la variable existe desde antes de su declaración, con valor `undefined`.',
            '',
            '```javascript',
            "const name = 'Ada';",
            'let visits = 1;',
            'visits += 1;',
            '',
            "const langs = ['js'];",
            "langs.push('ts');   // vale: const no congela el array",
            '// langs = [];      // TypeError: no se puede reasignar',
            '',
            'console.log(typeof name, typeof visits);  // string number',
            'console.log(typeof null, typeof []);      // object object',
            '```',
            '',
            'Los tipos primitivos son `string`, `number`, `boolean`, `undefined`, `null`, `bigint` y `symbol`; todo lo demás es un objeto. Hay un solo tipo de número: `7 / 2` es `3.5`, y `0.1 + 0.2` no da exactamente `0.3`.',
            '',
            '> `typeof null` es `"object"` por un error histórico que ya no se puede corregir. Para saber si algo es `null`, compáralo: `x === null`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const items = [1, 2];
items.push(3);
console.log(items.length);`,
              options: ['2', '3', 'TypeError', 'undefined'],
              answer: 1,
              explain:
                '`const` impide *reasignar* la variable (`items = []`), no modificar el array al que apunta. `push` cambia el array, y la variable sigue apuntando al mismo: ahora tiene 3 elementos.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime `console.log(typeof null)`?',
              answers: ['object', '"object"', "'object'"],
              explain:
                '`typeof null` devuelve `"object"`, un error de la primera versión de JavaScript que nunca se corrigió para no romper la web. Por eso, para detectar `null`, se compara directamente: `x === null`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `console.log(a);
console.log(b);
var a = 1;
let b = 2;`,
              options: [
                'ReferenceError en la primera línea',
                'Imprime undefined y luego lanza ReferenceError',
                'Imprime undefined dos veces',
                'Imprime 1 y 2',
              ],
              answer: 1,
              explain:
                'Las dos declaraciones se "elevan" al inicio, pero distinto: `var a` existe desde el principio con valor `undefined`; `let b` existe, pero no se puede tocar hasta su línea (la *zona muerta temporal*), y leerla antes lanza `ReferenceError`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['const total = 10;', 'let discount = 2;', 'discount = 3;', 'total = total - discount;', 'console.log(total);'],
              answer: 3,
              explain:
                '`total` es `const`: reasignarla lanza `TypeError: Assignment to constant variable`. `discount` se declaró con `let`, así que cambiarla está bien. Si un valor va a cambiar, decláralo con `let`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `for (var i = 0; i < 3; i++) {}
console.log(i);`,
              options: ['2', 'ReferenceError', '3', 'undefined'],
              answer: 2,
              explain:
                '`var` no respeta el bloque del `for`: `i` sigue viva después del bucle, con el valor que la hizo salir, 3. Con `let i`, la variable solo existiría dentro del bucle y la última línea lanzaría `ReferenceError`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `console.log(0.1 + 0.2 === 0.3);`,
              answers: ['false'],
              explain:
                'Los números son de coma flotante binaria y ni 0.1 ni 0.2 se pueden guardar exactos: la suma da `0.30000000000000004`. Para comparar decimales, mira si la diferencia es diminuta, o trabaja en enteros (centavos en vez de pesos).',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `80`.',
              lines: ['let price = 100;', 'const discount = price * 0.2;', 'price = price - discount;', 'console.log(price);'],
              explain:
                '`discount` se calcula con el precio original (20), y después `price` se reasigna; por eso es `let` y `discount`, que no cambia, es `const`. 100 − 20 = 80.',
            },
          ],
        },
        {
          id: 'coercion-y-control',
          title: 'Coerción y control de flujo',
          lesson: md(
            '### Cuando JavaScript convierte por su cuenta',
            '',
            '`==` compara *después* de convertir los tipos; `===` compara sin convertir. Por eso se usa siempre `===` (y `!==`).',
            '',
            '```javascript',
            "console.log(1 == '1', 1 === '1');  // true false",
            "console.log('5' + 2, '5' - 2);     // 52 3",
            '',
            'const qty = 0;',
            'if (qty) {',
            "  console.log('hay stock');",
            '} else {',
            "  console.log('agotado');           // se imprime esto",
            '}',
            '```',
            '',
            '`+` con un string concatena; `-`, `*` y `/` convierten a número. En un `if`, todo valor es *truthy* o *falsy*. Los falsy son pocos: `false`, `0`, `\'\'`, `null`, `undefined` y `NaN` (más los raros `-0` y `0n`). Todo lo demás es truthy, incluso `\'0\'`, `[]` y `{}`.',
            '',
            'Para repetir tienes `for`, `while` y `for...of`, que recorre los valores de un array. `switch` compara sus casos con `===`.',
            '',
            '> `??` da un valor por defecto solo si lo de la izquierda es `null` o `undefined`; `||` también lo hace con `0` y `\'\'`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `console.log(1 + 2 + '3', '1' + 2 + 3);`,
              options: ['123 123', '33 123', '33 6', '6 123'],
              answer: 1,
              explain:
                '`+` se evalúa de izquierda a derecha. En el primero, `1 + 2` es 3 y recién entonces aparece el string: `"33"`. En el segundo, `"1" + 2` ya es `"12"`, y desde ahí todo se concatena: `"123"`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `const input = '0';
if (input) {
  console.log('sí');
} else {
  console.log('no');
}`,
              answers: ['sí', 'si'],
              explain:
                'El único string falsy es el vacío, `\'\'`. `\'0\'` tiene un carácter, así que es truthy, aunque ese carácter sea un cero. Ojo con lo que llega de un formulario: siempre es string.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const volume = 0;
console.log(volume || 50, volume ?? 50);`,
              options: ['0 0', '50 50', '50 0', '0 50'],
              answer: 2,
              explain:
                '`||` usa el valor de la derecha cuando el de la izquierda es falsy, y 0 lo es: da 50, aunque 0 fuera un volumen válido. `??` solo reemplaza `null` y `undefined`, así que respeta el 0.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál de estas comparaciones da `true`?',
              options: ['null === undefined', "'' === 0", 'null == undefined', 'NaN === NaN'],
              answer: 2,
              explain:
                '`==` tiene una regla especial: `null` y `undefined` son iguales entre sí (y a nada más). Con `===` son distintos porque son de tipos distintos. `NaN` no es igual a nada, ni a sí mismo: para detectarlo, `Number.isNaN(x)`.',
            },
            {
              kind: 'bug',
              prompt: 'El programa dice que la tarea terminó, aunque estaba pendiente. ¿Qué línea tiene el error?',
              code: ["let status = 'pending';", "if (status = 'done') {", "  console.log('Tarea terminada');", '}', 'console.log(status);'],
              answer: 1,
              explain:
                'Un solo `=` *asigna*: la condición guarda `\'done\'` en `status` y el `if` evalúa ese string, que es truthy. Para comparar va `===`. Por eso, además, el último `console.log` imprime `done`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el operador que compara sin convertir tipos.',
              code: `const userId = 42;
console.log(userId ___ '42'); // false`,
              answers: ['==='],
              explain:
                '`===` exige el mismo tipo y el mismo valor: un `number` nunca es igual a un `string`. Con `==`, JavaScript convertiría `\'42\'` en 42 y daría `true`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `18: templado`, `25: templado` y `31: calor`.',
              lines: [
                'const temps = [18, 25, 31];',
                'for (const t of temps) {',
                '  if (t > 30) {',
                "    console.log(t + ': calor');",
                '  } else {',
                "    console.log(t + ': templado');",
                '  }',
                '}',
              ],
              explain:
                '`for...of` entrega cada valor del array (no su índice). Dentro, el `if` decide: solo 31 pasa de 30. Las llaves cierran primero el `if`/`else` y después el `for`.',
            },
          ],
        },
        {
          id: 'jefe-fundamentos',
          title: 'Jefe: Fundamentos',
          boss: true,
          lesson: md(
            '### Repaso: las reglas del juego',
            '',
            '- `const` por defecto, `let` si vas a reasignar y `var` nunca.',
            '- `const` impide reasignar, no modificar: un array `const` acepta `push`.',
            '- Usa `===`: `==` convierte tipos con reglas difíciles de recordar.',
            '- `+` con un string concatena; los otros operadores aritméticos convierten a número.',
            '- Falsy: `false`, `0`, `\'\'`, `null`, `undefined` y `NaN`. Todo lo demás es truthy.',
            '',
            '```javascript',
            'const stock = 3;',
            'let label;',
            'if (stock === 0) {',
            "  label = 'agotado';",
            '} else if (stock < 5) {',
            "  label = 'quedan pocos';",
            '} else {',
            "  label = 'disponible';",
            '}',
            'console.log(label);  // quedan pocos',
            '```',
            '',
            '> Cuando dudes de qué hace una coerción, no la adivines: convierte tú, con `Number(x)` o `String(x)`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `console.log('10' - '4' + '2');`,
              options: ['8', '62', '6', '1042'],
              answer: 1,
              explain:
                '`-` siempre convierte a número: `\'10\' - \'4\'` es 6. Después, `6 + \'2\'` tiene un string, así que `+` concatena: `"62"`. El mismo símbolo hace dos cosas según los tipos.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const results = [];
if (results) {
  console.log('hay resultados');
} else {
  console.log('sin resultados');
}`,
              options: ['sin resultados', 'hay resultados', 'Nada', 'TypeError'],
              answer: 1,
              explain:
                'Todo objeto es truthy, y un array vacío es un objeto. Para saber si tiene elementos, pregunta por su largo: `if (results.length > 0)`. Esta trampa cuesta caro a quien viene de Python, donde una lista vacía es falsa.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const age = Number('treinta');
console.log(age, typeof age);`,
              options: ['undefined undefined', 'NaN undefined', 'NaN number', '0 number'],
              answer: 2,
              explain:
                'Convertir un texto que no es un número da `NaN` ("Not a Number"), que paradójicamente es de tipo `number`. Compruébalo con `Number.isNaN(age)`; `age === NaN` siempre da `false`.',
            },
            {
              kind: 'bug',
              prompt: 'Imprime `Ana` y luego lanza un error. ¿Qué línea hay que corregir?',
              code: ["const names = ['Ana', 'Beto'];", 'for (const i = 0; i < names.length; i++) {', '  console.log(names[i]);', '}'],
              answer: 1,
              explain:
                'En un `for` clásico, `i++` reasigna la variable, y con `const` eso lanza `TypeError` al terminar la primera vuelta. El contador tiene que ser `let`. En `for...of`, en cambio, `const` está bien: cada vuelta crea una variable nueva.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `name` valga `\'anónimo\'` solo si `input` es `null` o `undefined` (no si es `\'\'`).',
              code: `const name = input ___ 'anónimo';`,
              answers: ['??'],
              explain:
                '`??` (*nullish coalescing*) solo reemplaza `null` y `undefined`. Con `||`, un string vacío también se reemplazaría, porque es falsy.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `if (true) {
  var a = 1;
  let b = 2;
}
console.log(a);
console.log(b);`,
              options: [
                'Imprime 1 y 2',
                'Imprime 1 y luego lanza ReferenceError',
                'ReferenceError en el primer console.log',
                'Imprime 1 y luego undefined',
              ],
              answer: 1,
              explain:
                '`var` ignora las llaves del `if`: `a` sigue existiendo afuera. `let` vive solo dentro de su bloque, así que afuera `b` no está declarada y leerla lanza `ReferenceError`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima la cuenta regresiva 3, 2, 1.',
              lines: ['let n = 3;', 'while (n > 0) {', '  console.log(n);', '  n--;', '}'],
              explain:
                '`n` es `let` porque cambia. Dentro del `while` se imprime y *después* se resta: al revés, verías 2, 1, 0. Cuando `n` llega a 0, la condición falla y el bucle termina.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const code = '200';
switch (code) {
  case 200:
    console.log('ok');
    break;
  default:
    console.log('desconocido');
}`,
              options: ['ok', 'ok y después desconocido', 'desconocido', 'Nada'],
              answer: 2,
              explain:
                '`switch` compara con `===`, sin convertir: el string `\'200\'` no es el número `200`. Ningún `case` coincide y se ejecuta `default`. Con `case \'200\':` sí habría entrado.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `console.log(5 + '5' - 5);`,
              answers: ['50'],
              explain:
                'De izquierda a derecha: `5 + \'5\'` concatena y da `\'55\'`; después, `\'55\' - 5` convierte a número y resta: 50. Un número, no un string.',
            },
          ],
        },
      ],
    },

    // ── Mundo 2 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'funciones-y-objetos',
      title: 'Funciones y objetos',
      description: 'Funciones, flechas y closures; objetos y arrays con desestructuración, spread y map/filter/reduce.',
      levels: [
        {
          id: 'funciones-y-closures',
          title: 'Funciones, flechas y closures',
          lesson: md(
            '### Funciones que recuerdan',
            '',
            'En JavaScript las funciones son valores: se guardan en variables, se pasan como argumento y se devuelven. Hay dos formas comunes de escribirlas:',
            '',
            '```javascript',
            'function add(a, b) {',
            '  return a + b;',
            '}',
            'const double = (n) => n * 2;  // flecha: sin llaves, devuelve la expresión',
            '',
            'function makeCounter() {',
            '  let count = 0;',
            '  return () => {',
            '    count += 1;',
            '    return count;',
            '  };',
            '}',
            'const next = makeCounter();',
            'next();',
            'console.log(next());          // 2',
            '```',
            '',
            'Una **closure** es una función que recuerda las variables del lugar donde se creó, aunque ese lugar ya haya terminado. `count` sigue vivo dentro de `next`, y nadie más puede tocarlo.',
            '',
            'Una flecha con llaves necesita `return`: `(n) => { n * 2 }` devuelve `undefined`. Para devolver un objeto literal, envuélvelo en paréntesis: `() => ({ ok: true })`.',
            '',
            '> Cada llamada a `makeCounter()` crea un `count` nuevo: dos contadores no se pisan.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const square = (n) => { n * n };
console.log(square(4));`,
              options: ['16', 'undefined', 'NaN', 'SyntaxError'],
              answer: 1,
              explain:
                'Con llaves, el cuerpo de la flecha es un bloque normal: calcula `n * n` y lo descarta. Sin `return`, la función devuelve `undefined`. Arreglos: `(n) => n * n` o `(n) => { return n * n; }`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `function makeCounter() {
  let count = 0;
  return () => ++count;
}
const a = makeCounter();
const b = makeCounter();
a();
a();
console.log(a(), b());`,
              answers: ['3 1'],
              explain:
                'Cada llamada a `makeCounter` crea su propio `count`. `a` ya se llamó dos veces, así que la tercera da 3; `b` tiene su contador aparte y empieza en 1.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `function greet(name = 'invitado') {
  return 'Hola, ' + name;
}
console.log(greet(undefined), greet(null));`,
              options: [
                'Hola, invitado Hola, invitado',
                'Hola, invitado Hola, null',
                'Hola, undefined Hola, null',
                'Hola, invitado Hola, undefined',
              ],
              answer: 1,
              explain:
                'Un parámetro por defecto se usa solo cuando el argumento es `undefined` (o falta). `null` es un valor que alguien pasó a propósito, así que se respeta y se concatena como `"null"`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const fns = [];
for (let i = 0; i < 3; i++) {
  fns.push(() => i);
}
console.log(fns[0](), fns[2]());`,
              options: ['3 3', '0 2', '2 2', '0 0'],
              answer: 1,
              hint: '¿Cuántas variables `i` hay: una o una por vuelta?',
              explain:
                'Con `let`, cada vuelta del `for` crea una `i` nueva, y cada flecha recuerda la suya: 0, 1 y 2. Con `var` habría una sola `i` compartida, que al final vale 3, y verías `3 3`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea tiene un error de sintaxis?',
              code: ["const toUser = (name) => { name: name, active: true };", "const user = toUser('Ada');", 'console.log(user.name);'],
              answer: 0,
              explain:
                'Tras `=>`, una llave abre un *bloque*, no un objeto: JavaScript lee `name:` como una etiqueta y la coma lo confunde. Para devolver un objeto literal, envuélvelo en paréntesis: `(name) => ({ name, active: true })`.',
            },
            {
              kind: 'input',
              prompt: 'Completa la función flecha para que devuelva el triple.',
              code: `const triple = (n) ___ n * 3;`,
              answers: ['=>'],
              explain:
                'La flecha `=>` separa los parámetros del cuerpo. Si el cuerpo es una sola expresión sin llaves, se devuelve sola, sin `return`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para crear un saludador que recuerde el saludo e imprima `Buenas, Ada`.',
              lines: [
                'const makeGreeter = (greeting) => {',
                "  return (name) => greeting + ', ' + name;",
                '};',
                "const greet = makeGreeter('Buenas');",
                "console.log(greet('Ada'));",
              ],
              explain:
                '`makeGreeter` devuelve una flecha que recuerda `greeting` (una closure). `greet` es esa flecha, y al llamarla con `\'Ada\'` usa el saludo que quedó guardado. Como `makeGreeter` es una `const`, tiene que estar definida antes de usarse.',
            },
          ],
        },
        {
          id: 'objetos-y-arrays',
          title: 'Objetos, arrays y map/filter/reduce',
          lesson: md(
            '### Datos con forma',
            '',
            'Los objetos agrupan valores con nombre; los arrays, en orden. La **desestructuración** los abre en variables y el **spread** (`...`) los copia o los combina.',
            '',
            '```javascript',
            "const user = { name: 'Ada', role: 'admin', age: 36 };",
            'const { name, ...rest } = user;       // rest = { role, age }',
            'const older = { ...user, age: 37 };   // copia con un cambio',
            'const [first, second] = [10, 20, 30];  // 10 y 20',
            '',
            'const total = [100, 250, 40]',
            '  .filter((p) => p > 50)               // [100, 250]',
            '  .map((p) => p * 2)                   // [200, 500]',
            '  .reduce((sum, p) => sum + p, 0);     // 700',
            '```',
            '',
            '`map` transforma cada elemento, `filter` se queda con los que cumplen una condición y `reduce` los combina en un solo valor, empezando por el valor inicial (aquí, `0`). Ninguno modifica el array original: devuelven uno nuevo.',
            '',
            'En `{ ...a, ...b }`, si una clave se repite, gana la que viene después.',
            '',
            '> El spread copia solo el primer nivel. Si el objeto tiene otro objeto o un array adentro, la copia y el original lo comparten.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const config = { port: 8080 };
const { port, host = 'localhost' } = config;
console.log(host, port);`,
              options: ['undefined 8080', 'localhost 8080', '8080 localhost', 'ReferenceError'],
              answer: 1,
              explain:
                'Al desestructurar puedes dar un valor por defecto con `=`, que se usa si la propiedad no existe (o es `undefined`). `config` no tiene `host`, así que queda `\'localhost\'`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `const nums = [1, 2, 3, 4];
const result = nums.filter((n) => n % 2 === 0).map((n) => n * 10);
console.log(result.length, result[1]);`,
              answers: ['2 40'],
              explain:
                '`filter` se queda con los pares, `[2, 4]`, y `map` multiplica cada uno: `[20, 40]`. Son 2 elementos y el segundo, `result[1]`, es 40.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const defaults = { theme: 'claro', lang: 'es' };
const prefs = { theme: 'oscuro' };
const settings = { ...prefs, ...defaults };
console.log(settings.theme);`,
              options: ['oscuro', 'claro', 'undefined', 'oscuro, claro'],
              answer: 1,
              explain:
                'Con claves repetidas gana el último spread, y aquí el último es `defaults`: pisa la preferencia del usuario. El orden correcto es `{ ...defaults, ...prefs }`: primero lo general, después lo particular.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el método que combina todo el array en un solo valor.',
              code: `const cart = [{ price: 5 }, { price: 15 }];
const total = cart.___((sum, item) => sum + item.price, 0);
console.log(total); // 20`,
              answers: ['reduce'],
              explain:
                '`reduce` recorre el array pasando un acumulador: empieza en 0 (el segundo argumento), suma 5 y después 15. Lo que devuelve la función en cada vuelta es el acumulador de la siguiente.',
            },
            {
              kind: 'bug',
              prompt: 'Imprime `,` en vez de `Ada, Alan`. ¿Qué línea tiene el error?',
              code: ["const users = [{ name: 'Ada' }, { name: 'Alan' }];", 'const names = users.map((u) => { u.name });', "console.log(names.join(', '));"],
              answer: 1,
              explain:
                'Con llaves y sin `return`, la flecha devuelve `undefined`, así que `names` queda `[undefined, undefined]`, y `join` convierte cada `undefined` en un texto vacío. Arreglo: `users.map((u) => u.name)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const original = { name: 'Ada', tags: ['math'] };
const copy = { ...original };
copy.name = 'Grace';
copy.tags.push('code');
console.log(original.name, original.tags.length);`,
              options: ['Grace 2', 'Ada 1', 'Ada 2', 'Grace 1'],
              answer: 2,
              explain:
                'El spread copia el primer nivel: `name` es un string y queda independiente. Pero `tags` es un array, y lo que se copia es la referencia: `copy.tags` y `original.tags` son el mismo array. Para una copia profunda existe `structuredClone(original)`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima la distancia del punto al origen (`5`).',
              lines: ['const point = { x: 3, y: 4 };', 'const { x, y } = point;', 'const distance = Math.sqrt(x * x + y * y);', 'console.log(distance);'],
              explain:
                'Primero el objeto, después la desestructuración que saca `x` e `y`, el cálculo que las usa y, al final, la salida. La raíz de 9 + 16 es 5.',
            },
          ],
        },
        {
          id: 'jefe-funciones',
          title: 'Jefe: Funciones y objetos',
          boss: true,
          lesson: md(
            '### Repaso: funciones y datos',
            '',
            '- Una flecha sin llaves devuelve su expresión; con llaves necesita `return`.',
            '- Una closure recuerda las variables del lugar donde nació.',
            '- `const { a, ...rest } = obj` saca `a` y junta lo demás en `rest`.',
            '- En `{ ...a, ...b }`, si una clave se repite, gana la de `b`.',
            '- `map`, `filter` y `reduce` devuelven valores nuevos y no tocan el array original.',
            '',
            '```javascript',
            'const byRole = (users) =>',
            '  users.reduce((acc, { name, role }) => {',
            '    acc[role] = [...(acc[role] ?? []), name];',
            '    return acc;',
            '  }, {});',
            '',
            'const groups = byRole([',
            "  { name: 'Ada', role: 'admin' },",
            "  { name: 'Alan', role: 'dev' },",
            "  { name: 'Grace', role: 'admin' },",
            ']);',
            'console.log(groups.admin.length);  // 2',
            '```',
            '',
            '> `reduce` sin valor inicial usa el primer elemento como acumulador, y falla con un array vacío. Pásale siempre el inicial.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const scores = [8, 4, 10, 6];
const best = scores.reduce((max, s) => Math.max(max, s), 0);
console.log(best);`,
              options: ['28', '8', '10', '6'],
              answer: 2,
              explain:
                'El acumulador va guardando el mayor visto: 0 → 8 → 8 → 10 → 10. `reduce` no tiene por qué sumar: combina los elementos como diga tu función.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `const [a, , b = 5, c = 9] = [1, 2, undefined, null];
console.log(a + b, c);`,
              answers: ['6 null'],
              hint: 'El hueco entre comas salta un elemento. ¿Cuándo se usa un valor por defecto?',
              explain:
                '`a` es 1, el hueco salta el 2, `b` recibe `undefined` y usa su defecto, 5, y `c` recibe `null`. Los valores por defecto solo reemplazan `undefined`, así que `c` queda `null`. 1 + 5 = 6.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `function createWallet(initial) {
  let balance = initial;
  return {
    deposit: (n) => { balance += n; },
    getBalance: () => balance,
  };
}
const w = createWallet(10);
w.deposit(5);
w.balance = 1000;
console.log(w.getBalance());`,
              options: ['1000', '15', '10', 'undefined'],
              answer: 1,
              explain:
                '`balance` es una variable de la closure, no una propiedad del objeto. `w.balance = 1000` crea una propiedad nueva que nadie lee; `getBalance` sigue devolviendo la variable privada: 10 + 5.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['const items = [];', 'const total = items.reduce((sum, n) => sum + n);', 'console.log(total);'],
              answer: 1,
              explain:
                'Sin valor inicial, `reduce` usa el primer elemento como acumulador; con un array vacío no hay primer elemento y lanza `TypeError: Reduce of empty array with no initial value`. Con `, 0` al final, `total` sería 0.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `more` sea un array nuevo con los elementos de `base` y un 3 al final.',
              code: `const base = [1, 2];
const more = [___base, 3];
// more es [1, 2, 3]; base no cambia`,
              answers: ['...'],
              explain:
                'El spread `...base` despliega los elementos dentro del array nuevo. Sin él tendrías `[[1, 2], 3]`, un array dentro de otro.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const response = { status: 200, data: { user: 'ada' } };
const { status: code, data: { user } } = response;
console.log(code, user);`,
              options: ['undefined ada', '200 ada', '200 undefined', 'ReferenceError'],
              answer: 1,
              explain:
                'En la desestructuración, `status: code` significa "toma `status` y guárdalo en una variable llamada `code`". `data: { user }` entra en el objeto anidado y saca `user`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `once`, que deja correr una función solo la primera vez.',
              lines: [
                'function once(fn) {',
                '  let called = false;',
                '  return (...args) => {',
                '    if (called) return undefined;',
                '    called = true;',
                '    return fn(...args);',
                '  };',
                '}',
              ],
              explain:
                '`called` vive en la closure y es compartida por todas las llamadas a la flecha. La primera vez pasa el `if`, marca `called` y llama a `fn`; las siguientes salen en el `if`. `...args` junta los argumentos y `fn(...args)` los vuelve a desplegar.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `console.log(sum(2, 3));
console.log(mult(2, 3));

function sum(a, b) {
  return a + b;
}
const mult = (a, b) => a * b;`,
              options: [
                'Imprime 5 y 6',
                'ReferenceError en la primera línea',
                'Imprime 5 y luego lanza ReferenceError',
                'Imprime 5 y luego undefined',
              ],
              answer: 2,
              explain:
                'Una declaración `function` se eleva completa, con su cuerpo: se puede llamar antes de su línea. `mult` es una variable `const`, y antes de su línea está en la zona muerta temporal: leerla lanza `ReferenceError`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `const words = ['sol', 'estrella', 'mar', 'cometa'];
const result = words.filter((w) => w.length > 3).map((w) => w[0]).join('');
console.log(result);`,
              answers: ['ec'],
              explain:
                '`filter` deja `[\'estrella\', \'cometa\']`, `map` toma la primera letra de cada una, `[\'e\', \'c\']`, y `join(\'\')` las une sin separador.',
            },
          ],
        },
      ],
    },

    // ── Mundo 3 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'asincronia-y-mas',
      title: 'Asincronía y más',
      description: 'Promesas, async/await y el bucle de eventos; clases, this, módulos y manejo de errores.',
      levels: [
        {
          id: 'promesas-y-async',
          title: 'Promesas y el bucle de eventos',
          lesson: md(
            '### Lo que pasa después',
            '',
            'JavaScript corre en un solo hilo. Cuando algo tarda (una petición de red, un temporizador), no se queda esperando: lo agenda para después. Una **promesa** representa ese valor futuro, y `async`/`await` permite escribirlo como si fuera secuencial.',
            '',
            '```javascript',
            'const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));',
            '',
            'async function main() {',
            "  console.log('A');",
            '  await wait(100);',
            "  console.log('C');",
            '}',
            'main();',
            "console.log('B');  // A, B, C",
            '```',
            '',
            'El orden lo decide el **bucle de eventos**: primero termina todo el código síncrono; después corren las **microtareas** (los `.then` y lo que sigue a un `await`); y recién entonces las **tareas**, como `setTimeout`, aunque su espera sea 0.',
            '',
            '```javascript',
            "setTimeout(() => console.log('timeout'), 0);",
            "Promise.resolve().then(() => console.log('then'));",
            "console.log('sync');  // sync, then, timeout",
            '```',
            '',
            '> Una función `async` siempre devuelve una promesa. Si te olvidas el `await`, tienes la promesa, no el valor.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿En qué orden se imprimen los números?',
              code: `console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
console.log('4');`,
              options: ['1, 2, 3, 4', '1, 4, 2, 3', '1, 4, 3, 2', '1, 3, 4, 2'],
              answer: 2,
              explain:
                'Primero todo lo síncrono: 1 y 4. Después las microtareas, como el `.then`: 3. Al final las tareas, como `setTimeout`: 2. Un `setTimeout` de 0 ms no significa "ya", sino "en la próxima tarea".',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `async function getAnswer() {
  return 42;
}
const value = getAnswer();
console.log(value instanceof Promise);`,
              answers: ['true'],
              explain:
                'Una función `async` siempre devuelve una promesa, aunque adentro devuelvas un número: el 42 queda envuelto. Para sacarlo, `await getAnswer()` o `getAnswer().then(...)`.',
            },
            {
              kind: 'choice',
              prompt: '¿En qué orden se imprimen las letras?',
              code: `async function run() {
  console.log('B');
  await null;
  console.log('D');
}
console.log('A');
run();
console.log('C');`,
              options: ['A, C, B, D', 'A, B, C, D', 'A, B, D, C', 'A, C, D, B'],
              answer: 1,
              explain:
                'Una función `async` corre de forma síncrona hasta su primer `await`: por eso B sale enseguida, antes que C. El `await` pausa `run` y lo que sigue queda como microtarea, que corre cuando termina el código síncrono: D al final.',
            },
            {
              kind: 'bug',
              prompt: '`getPrice` es `async`. `total([1, 2])` devuelve `"0[object Promise][object Promise]"`. ¿Qué línea tiene el error?',
              code: [
                'async function total(ids) {',
                '  let sum = 0;',
                '  for (const id of ids) {',
                '    const price = getPrice(id);',
                '    sum += price;',
                '  }',
                '  return sum;',
                '}',
              ],
              answer: 3,
              explain:
                'Sin `await`, `price` es una promesa, no un número, y `+` con un objeto lo convierte a string: `"[object Promise]"`. La línea correcta es `const price = await getPrice(id);`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `async function main() {
  try {
    await Promise.reject(new Error('falló'));
    console.log('ok');
  } catch (e) {
    console.log('error:', e.message);
  }
}
main();`,
              options: ['ok', 'ok y luego error: falló', 'error: falló', 'Un rechazo sin atrapar'],
              answer: 2,
              explain:
                '`await` sobre una promesa rechazada lanza el error en esa línea, como un `throw`. Por eso el `try`/`catch` de siempre lo atrapa, y `console.log(\'ok\')` nunca corre.',
            },
            {
              kind: 'input',
              prompt: 'Completa para esperar la respuesta antes de leerla.',
              code: `async function getUser() {
  const res = ___ fetch('/api/user');
  return res.json();
}`,
              answers: ['await'],
              explain:
                '`fetch` devuelve una promesa de la respuesta. `await` pausa `getUser` hasta que llega y te da la respuesta en sí, que tiene el método `json()`. Sin `await`, `res` sería la promesa y `res.json` no existiría.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `delay`, que devuelve una promesa que se cumple con `value` tras `ms` milisegundos, y su uso.',
              lines: [
                'const delay = (ms, value) => {',
                '  return new Promise((resolve) => {',
                '    setTimeout(() => resolve(value), ms);',
                '  });',
                '};',
                "delay(100, 'listo').then((v) => console.log(v));",
              ],
              explain:
                '`new Promise` recibe una función con `resolve`; llamar a `resolve(value)` cumple la promesa. Aquí se llama dentro del `setTimeout`, así que la promesa se cumple a los 100 ms y el `.then` imprime `listo`.',
            },
          ],
        },
        {
          id: 'clases-modulos-y-errores',
          title: 'Clases, this, módulos y errores',
          lesson: md(
            '### Organizar el código',
            '',
            'Una **clase** es una plantilla para crear objetos con `new`. Dentro de un método, `this` es el objeto sobre el que se llamó... siempre que lo llames *con el punto*.',
            '',
            '```javascript',
            'class Timer {',
            '  constructor(label) {',
            '    this.label = label;',
            '  }',
            '  report() {',
            '    return `${this.label} listo`;',
            '  }',
            '}',
            "const t = new Timer('descarga');",
            't.report();          // "descarga listo"',
            'const fn = t.report;',
            'fn();                // TypeError: this es undefined',
            '```',
            '',
            'Al sacar el método del objeto se pierde `this`. Las flechas no tienen `this` propio: usan el del lugar donde se escribieron, por eso sirven como callbacks dentro de un método.',
            '',
            'Los errores se lanzan con `throw` y se atrapan con `try`/`catch`; una clase que extiende `Error` permite distinguirlos. Los **módulos** comparten código con `export` e `import`:',
            '',
            '```javascript',
            '// money.js',
            'export class PaymentError extends Error {}',
            'export default function charge(amount) {',
            "  if (amount <= 0) throw new PaymentError('monto inválido');",
            '}',
            '// app.js',
            "import charge, { PaymentError } from './money.js';",
            '```',
            '',
            '> Lanza siempre objetos `Error` (o subclases), no strings: traen el *stack* para depurar.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué pasa en la última línea?',
              code: `class Counter {
  constructor() {
    this.count = 0;
  }
  increment() {
    this.count++;
  }
}
const c = new Counter();
const inc = c.increment;
inc();`,
              options: [
                'c.count pasa a 1',
                'TypeError: no se puede leer count de undefined',
                'Se crea una variable global count',
                'No pasa nada',
              ],
              answer: 1,
              explain:
                '`this` se decide al llamar, no al definir: `inc()` se llama sin objeto delante, y como el código de una clase siempre está en modo estricto, `this` es `undefined`. Soluciones: llamar `c.increment()`, o fijarlo con `c.increment.bind(c)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Team {
  constructor(name, members) {
    this.name = name;
    this.members = members;
  }
  list() {
    return this.members.map((m) => m + ' (' + this.name + ')');
  }
}
console.log(new Team('core', ['ana']).list()[0]);`,
              options: ['ana (undefined)', 'TypeError', 'ana (core)', 'ana ()'],
              answer: 2,
              explain:
                'La flecha no tiene `this` propio: usa el de `list`, que es el equipo. Con `function (m) { … }` en su lugar, `this` dentro del callback sería `undefined` y verías un `TypeError`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `NotFoundError` sea un tipo de `Error`.',
              code: `class NotFoundError ___ Error {}`,
              answers: ['extends'],
              explain:
                '`extends` hace que la clase herede de otra: un `NotFoundError` es también un `Error`, con su `message` y su `stack`, y se puede distinguir con `instanceof NotFoundError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class ValidationError extends Error {}

function check(age) {
  if (age < 0) throw new ValidationError('edad negativa');
  return age;
}

try {
  check(-1);
} catch (e) {
  console.log(e instanceof ValidationError, e instanceof Error, e.message);
}`,
              options: [
                'true false edad negativa',
                'false true edad negativa',
                'true true undefined',
                'true true edad negativa',
              ],
              answer: 3,
              explain:
                'Un `ValidationError` es a la vez un `ValidationError` y un `Error`, porque hereda. El mensaje que pasaste al constructor queda en `message`. Así un `catch` puede tratar distinto cada tipo de error.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['class Point {', '  constructor(x, y) {', '    this.x = x;', '    this.y = y;', '  }', '}', 'const p = Point(1, 2);', 'console.log(p.x);'],
              answer: 6,
              explain:
                'Una clase solo se puede usar con `new`: `TypeError: Class constructor Point cannot be invoked without \'new\'`. `new` crea el objeto vacío que el constructor llena a través de `this`.',
            },
            {
              kind: 'choice',
              prompt: '`math.js` tiene `export default function sum() {}` y `export const PI = 3.14;`. ¿Qué línea importa los dos?',
              options: [
                "import { sum, PI } from './math.js';",
                "import sum, PI from './math.js';",
                "import sum, { PI } from './math.js';",
                "import * from './math.js';",
              ],
              answer: 2,
              explain:
                'El export por defecto se importa sin llaves, con el nombre que quieras; los exports con nombre, entre llaves y con su nombre exacto. Se pueden combinar en una línea: `import sum, { PI } from …`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `JSON inválido: SyntaxError` y después `fin`.',
              lines: [
                'try {',
                "  const data = JSON.parse('{ roto');",
                '  console.log(data);',
                '} catch (err) {',
                "  console.log('JSON inválido:', err.name);",
                '} finally {',
                "  console.log('fin');",
                '}',
              ],
              explain:
                '`JSON.parse` lanza un `SyntaxError` con un texto mal formado, así que `console.log(data)` no llega a correr y se salta al `catch`. El `finally` corre siempre al final, haya habido error o no.',
            },
          ],
        },
        {
          id: 'jefe-asincronia',
          title: 'Jefe: Asincronía y más',
          boss: true,
          lesson: md(
            '### Repaso: asincronía, clases y errores',
            '',
            '- Orden: código síncrono → microtareas (`then`, lo que sigue a un `await`) → tareas (`setTimeout`).',
            '- Una función `async` corre de forma síncrona hasta su primer `await` y siempre devuelve una promesa.',
            '- Un `await` dentro de un `try` convierte un rechazo en una excepción que `catch` atrapa.',
            '- `this` depende de cómo llamas al método; las flechas usan el `this` de afuera.',
            '- `export default` se importa sin llaves; los exports con nombre, con llaves.',
            '',
            '```javascript',
            'const [user, posts] = await Promise.all([getUser(id), getPosts(id)]);',
            '```',
            '',
            '`Promise.all` espera varias promesas a la vez y falla en cuanto una falla. `Promise.allSettled` espera todas y te dice cuáles salieron bien.',
            '',
            '> Dos `await` seguidos esperan uno después del otro. Si las operaciones no dependen entre sí, lánzalas juntas con `Promise.all`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿En qué orden se imprimen las letras?',
              code: `console.log('A');
setTimeout(() => console.log('B'), 0);
(async () => {
  console.log('C');
  await null;
  console.log('D');
})();
Promise.resolve().then(() => console.log('E'));
console.log('F');`,
              options: ['A, C, F, E, D, B', 'A, F, C, D, E, B', 'A, C, F, D, E, B', 'A, C, D, F, E, B'],
              answer: 2,
              hint: 'Las microtareas se atienden en el orden en que se agendaron.',
              explain:
                'Síncrono: A, C (la función `async` corre hasta su `await`) y F. Microtareas, en orden de llegada: primero la continuación del `await` (D), que se agendó antes que el `.then` (E). Al final, la tarea del `setTimeout`: B.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `const ok = Promise.resolve(1);
const bad = Promise.reject(new Error('x'));
Promise.all([ok, bad])
  .then((values) => console.log('valores', values.length))
  .catch((e) => console.log('falló', e.message));`,
              options: ['valores 2', 'falló x', 'valores 1', 'falló undefined'],
              answer: 1,
              explain:
                '`Promise.all` es todo o nada: si una promesa se rechaza, la combinada se rechaza con ese mismo error y el `.then` no corre. Si quieres los resultados de todas, sin importar los fallos, usa `Promise.allSettled`.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuánto tarda `main` en terminar, aproximadamente?',
              code: `const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await wait(1000);
  await wait(1000);
  await Promise.all([wait(1000), wait(1000)]);
}`,
              options: ['Unos 2 segundos', 'Unos 4 segundos', 'Unos 3 segundos', 'Unos 1 segundo'],
              answer: 2,
              explain:
                'Los dos primeros `await` van uno tras otro: 2 segundos. `Promise.all` arranca las dos esperas a la vez y termina cuando acaba la más lenta: 1 segundo más. Total, unos 3.',
            },
            {
              kind: 'bug',
              prompt: '`ticks` nunca sube. ¿Qué línea hay que cambiar?',
              code: [
                'class Clock {',
                '  constructor() {',
                '    this.ticks = 0;',
                '  }',
                '  start() {',
                '    setInterval(function () {',
                '      this.ticks++;',
                '    }, 1000);',
                '  }',
                '}',
              ],
              answer: 5,
              explain:
                'Una `function` tiene su propio `this`, que decide quien la llama: aquí el temporizador, no el reloj. `this.ticks++` incrementa algo que no es el reloj. Con una flecha, `setInterval(() => { this.ticks++; }, 1000)`, `this` es el de `start`: el reloj.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime la *segunda* línea de la salida?',
              code: `async function f() {
  return 1;
}
f().then((v) => console.log(v + 1));
console.log('primero');`,
              answers: ['2'],
              explain:
                'El `.then` corre como microtarea, después del código síncrono, así que `primero` sale antes. Después, el `.then` recibe el 1 desenvuelto de la promesa e imprime 2.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa?',
              code: `async function save() {
  throw new Error('disco lleno');
}
try {
  save();
  console.log('guardado');
} catch (e) {
  console.log('error');
}`,
              options: [
                'Imprime error',
                'Imprime guardado y después error',
                'Imprime guardado, y el error queda como un rechazo sin atrapar',
                'No imprime nada',
              ],
              answer: 2,
              explain:
                'Un `throw` dentro de una función `async` no sale como excepción: rechaza la promesa que devuelve. Sin `await`, el `try` no se entera, se imprime `guardado` y el rechazo queda sin atrapar. Con `await save()`, el `catch` lo habría atrapado.',
            },
            {
              kind: 'input',
              prompt: 'Completa para importar solo `formatDate`, un export con nombre de `./utils.js`.',
              code: `import ___ from './utils.js';`,
              answers: ['{ formatDate }', '{formatDate}'],
              explain:
                'Los exports con nombre se importan entre llaves y con su nombre exacto. Sin llaves estarías pidiendo el export por defecto, que puede no existir.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `loadConfig` para que devuelva `{}` si la carga falla.',
              lines: [
                'async function loadConfig(url) {',
                '  try {',
                '    const res = await fetch(url);',
                '    return await res.json();',
                '  } catch {',
                '    return {};',
                '  }',
                '}',
              ],
              explain:
                'Lo que puede fallar (la red o un JSON roto) va dentro del `try`, y el `catch` devuelve el valor de respaldo. El `return await` importa: sin `await`, una promesa rechazada saldría del `try` sin pasar por el `catch`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Button {
  label = 'Enviar';
  handleClick = () => {
    return 'clic en ' + this.label;
  };
}
const { handleClick } = new Button();
console.log(handleClick());`,
              options: ['TypeError', 'clic en undefined', 'clic en Enviar', 'clic en '],
              answer: 2,
              explain:
                '`handleClick` es un campo cuyo valor es una flecha creada dentro de cada objeto, así que su `this` queda fijo en ese objeto. Por eso sobrevive a la desestructuración. Con un método normal, `handleClick()` perdería `this` y daría `TypeError`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea falla al cargar el módulo?',
              code: [
                '// greet.js',
                'export function greet(name) {',
                "  return 'Hola, ' + name;",
                '}',
                '// main.js',
                "import greet from './greet.js';",
                "console.log(greet('Ada'));",
              ],
              answer: 5,
              explain:
                '`greet.js` tiene un export *con nombre* y ningún `export default`. Importar sin llaves pide el export por defecto, que no existe, y la carga falla con un `SyntaxError` (*does not provide an export named \'default\'*). Arreglo: `import { greet } from \'./greet.js\';`.',
            },
          ],
        },
      ],
    },
  ],
};
