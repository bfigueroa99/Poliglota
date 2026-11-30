import type { Track, World } from '../core/types';

// La pista de Rust: siete mundos, de `fn main` a traits y lifetimes. Cada programa de los ejercicios compila (o
// deja de compilar, si la consigna lo dice) con Rust estable, edición 2021 o 2024: las salidas son las reales y los
// errores, los que da `rustc`. Los nombres del código van en inglés, como se escribe Rust de verdad; los textos que
// imprime, en español.

/** Parte un bloque de código en líneas, para los ejercicios `bug` y `order`. */
const lines = (code: string): string[] => code.split('\n');

const primerosPasos: World = {
  id: 'primeros-pasos',
  title: 'Primeros pasos',
  description: '`fn main`, `println!`, variables, tipos y funciones: lo mínimo para escribir un programa en Rust.',
  levels: [
    {
      id: 'hola-mundo',
      title: 'Hola, mundo',
      lesson: `Todo programa de Rust empieza en la función \`main\`. Para escribir en la consola se usa \`println!\`: el \`!\` indica que es una **macro**, no una función. Recibe un texto con huecos y los valores que van en ellos.

\`\`\`rust
fn main() {
    let language = "Rust";
    let year = 2015;
    println!("Hola, {}!", language);      // Hola, Rust!
    println!("{language} nació en {year}"); // Rust nació en 2015
    println!("{:?}", language);           // "Rust"
    println!("{a} y {b}", a = 1, b = 2);  // 1 y 2
}
\`\`\`

- \`{}\` muestra el valor para una persona (formato *Display*).
- \`{:?}\` lo muestra para depurar (formato *Debug*): un texto sale entre comillas, tal como se escribe en el código.
- \`{language}\` usa directamente la variable con ese nombre.
- \`a = 1\` dentro de la llamada es un argumento con nombre, que se usa con \`{a}\`.

Cada \`{}\` sin nombre toma el siguiente argumento, en orden. Si sobran o faltan argumentos, el programa **no compila**: Rust revisa el formato al compilar, no al ejecutar.

> \`print!\` hace lo mismo que \`println!\`, pero sin el salto de línea final.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let name = "Ana";
    println!("Hola, {}!", name);
}`,
          options: ['Hola, Ana!', 'Hola, {}!', 'Hola, name!', 'Hola, "Ana"!'],
          answer: 0,
          explain:
            'El `{}` se reemplaza por el primer argumento, `name`, con el formato *Display*: un texto se muestra tal cual, sin comillas.',
        },
        {
          kind: 'input',
          prompt: 'Completa el nombre de la función por la que empieza todo programa de Rust.',
          code: `fn ___() {
    println!("Arranco aquí");
}`,
          answers: ['main'],
          explain:
            'La ejecución empieza siempre en `main`. Si un programa no la tiene, no compila: el error E0601 dice *`main` function not found*.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let word = "hola";
    println!("{:?}", word);
}`,
          options: ['"hola"', 'hola', "'hola'", '{:?}'],
          answer: 0,
          explain:
            'Con `{:?}` el texto se muestra en formato *Debug*, entre comillas dobles, como se escribiría en el código. Es útil para ver si un texto tiene espacios al principio o al final.',
        },
        {
          kind: 'input',
          prompt: 'Escribe exactamente lo que imprime.',
          code: `fn main() {
    let x = 7;
    let y = 3;
    println!("{x} + {y} = {}", x + y);
}`,
          answers: ['7 + 3 = 10'],
          explain:
            '`{x}` y `{y}` toman las variables por su nombre, y el `{}` toma el único argumento de la lista: `x + y`, que vale 10.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let a = 1;
    let b = 2;
    println!("{} y {} y {}", a, b);
}`),
          answer: 3,
          explain:
            'El formato tiene tres `{}` pero solo hay dos argumentos. Rust lo revisa al compilar y se queja: *3 positional arguments in format string, but there are 2 arguments*. En otros lenguajes, este error no aparecería hasta ejecutar el programa.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que imprima `Edad: 30`.',
          code: `fn main() {
    println!("Edad: {___}", age = 30);
}`,
          answers: ['age'],
          explain:
            '`age = 30` es un argumento con nombre, y `{age}` lo usa. Un argumento con nombre se puede usar varias veces en el mismo formato.',
        },
        {
          kind: 'order',
          prompt: 'Ordena las líneas para que el programa imprima `Hola, mundo`.',
          lines: lines(`fn main() {
    let greeting = "Hola";
    println!("{greeting}, mundo");
}`),
          explain:
            'Todo va dentro de `main`, y una variable tiene que existir antes de usarla: primero el `let`, después el `println!`.',
        },
      ],
    },
    {
      id: 'variables',
      title: 'Variables y tipos',
      lesson: `\`let\` crea una variable, y en Rust las variables son **inmutables** por defecto: una vez que tienen un valor, no cambia. Si quieres poder cambiarla, lo declaras con \`mut\`.

\`\`\`rust
let x = 5;              // i32, el entero por defecto
let mut lives: u8 = 3;  // mut: puede cambiar
lives -= 1;
let x = x * 2;          // sombreado: una x nueva, que vale 10
let price: f64 = 9.99;
let done = true;        // bool
let letter = 'R';       // char, entre comillas simples
\`\`\`

El **sombreado** (*shadowing*) declara otra variable con el mismo nombre, que tapa a la anterior. A diferencia de \`mut\`, la nueva puede tener **otro tipo**.

Los tipos escalares más usados:

- Enteros: \`i32\` (con signo) y \`u8\` (sin signo, de 0 a 255), entre otros tamaños.
- \`f64\`: número con decimales.
- \`bool\`: \`true\` o \`false\`.
- \`char\`: un carácter Unicode, como \`'ñ'\`.

Los enteros tienen tamaño fijo. Si una operación se pasa del máximo hay **desbordamiento** (*overflow*): en modo depuración el programa entra en pánico, y si el compilador lo ve venir, ni siquiera compila.

> Rust deduce el tipo casi siempre. Lo escribes (\`: u8\`) cuando quieres uno distinto del que deduciría.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let lives = 3;
    println!("Vidas: {lives}");
    lives = 2;
    println!("Vidas: {lives}");
}`),
          answer: 3,
          explain:
            '`lives` es inmutable, así que no se le puede asignar otro valor: error E0384, *cannot assign twice to immutable variable*. Se arregla con `let mut lives = 3;`. Que lo inmutable sea lo normal evita cambios por accidente.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que `counter` pueda cambiar.',
          code: `fn main() {
    let ___ counter = 0;
    counter += 1;
    println!("{counter}");
}`,
          answers: ['mut'],
          explain: '`let mut` declara una variable mutable. Sin `mut`, la línea `counter += 1` daría el error E0384.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let x = 5;
    let x = x + 1;
    {
        let x = x * 2;
        println!("{x}");
    }
    println!("{x}");
}`,
          options: ['12, luego 6', '12, luego 12', '6, luego 6', 'No compila: x no es mut'],
          answer: 0,
          hint: 'Cada `let` crea una variable nueva, y las llaves crean un bloque con sus propias variables.',
          explain:
            'Cada `let` crea una `x` nueva que tapa a la anterior: 5, luego 6. Dentro de las llaves, otra `x` vale 12, pero solo vive en ese bloque; al salir, vuelve a verse la `x` que vale 6. No hace falta `mut` porque nunca se modifica una variable: se crean otras.',
        },
        {
          kind: 'choice',
          prompt: '¿De qué tipo es `letter`?',
          code: `let letter = 'ñ';`,
          options: ['char', '&str', 'String', 'u8'],
          answer: 0,
          explain:
            'Las comillas simples crean un `char`: un carácter Unicode que ocupa 4 bytes, por eso `ñ` cabe sin problema. Con comillas dobles, `"ñ"` sería un texto (`&str`).',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let a: u8 = 200;
    let b: u8 = 100;
    let total = a + b;
    println!("{total}");
}`),
          answer: 3,
          explain:
            'Un `u8` llega hasta 255, y 200 + 100 = 300. El compilador ve que los valores son fijos y rechaza la suma: *this arithmetic operation will overflow*. Si los valores llegaran al ejecutar, el programa entraría en pánico en modo depuración.',
        },
        {
          kind: 'choice',
          prompt: 'Quieres reutilizar el nombre `spaces` para guardar el largo del texto. ¿Qué versión compila?',
          code: `// A
let spaces = "   ";
let spaces = spaces.len();

// B
let mut spaces = "   ";
spaces = spaces.len();`,
          options: ['Solo A', 'Solo B', 'Las dos', 'Ninguna'],
          answer: 0,
          explain:
            'A usa sombreado: el segundo `let` crea una variable nueva, que puede ser de otro tipo (`usize`). B falla con E0308, *mismatched types*: `mut` deja cambiar el valor, pero no el tipo, y `spaces` es un `&str`.',
        },
        {
          kind: 'input',
          prompt: '¿Cuál es el número más grande que cabe en un `u8`?',
          answers: ['255'],
          explain:
            'Un `u8` tiene 8 bits y no tiene signo: va de 0 a 2⁸ − 1 = 255. Su primo con signo, `i8`, va de −128 a 127.',
        },
      ],
    },
    {
      id: 'funciones',
      title: 'Funciones',
      lesson: `Las funciones se declaran con \`fn\`. Cada parámetro lleva su tipo y, si la función devuelve algo, el tipo va después de \`->\`.

\`\`\`rust
fn area(width: u32, height: u32) -> u32 {
    width * height
}

fn main() {
    let a = area(3, 4);
    println!("{a}"); // 12
}
\`\`\`

¿Y el \`return\`? En Rust casi todo es una **expresión**, algo que produce un valor. Un bloque \`{ … }\` vale lo que vale su última expresión, y el cuerpo de una función es un bloque: por eso \`width * height\`, **sin punto y coma**, es lo que la función devuelve.

El punto y coma convierte una expresión en una **sentencia**, que no produce valor (o, más exacto, produce \`()\`, el tipo vacío). Si escribes \`width * height;\`, la función ya no devuelve un \`u32\` y no compila.

- \`return x;\` existe y se usa para salir antes de tiempo.
- Al final de la función, lo idiomático es dejar la expresión sola.

> Los tipos de los parámetros son obligatorios: Rust deduce los tipos dentro de una función, pero nunca en su firma.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea hay que corregir para que compile?',
          code: lines(`fn double(n: i32) -> i32 {
    n * 2;
}

fn main() {
    println!("{}", double(4));
}`),
          answer: 1,
          explain:
            'El `;` convierte `n * 2` en una sentencia, así que el cuerpo termina sin valor y vale `()`. La firma promete un `i32`: error E0308, *mismatched types*, y el compilador sugiere *remove this semicolon to return this value*.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo que devuelve la función.',
          code: `fn is_even(n: i32) -> ___ {
    n % 2 == 0
}`,
          answers: ['bool'],
          explain: 'Una comparación con `==` produce un `bool`, y como es la última expresión sin `;`, es lo que se devuelve.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let y = {
        let x = 3;
        x * x + 1
    };
    println!("{y}");
}`,
          options: ['10', '9', '()', 'No compila'],
          answer: 0,
          explain:
            'Un bloque es una expresión: vale lo que vale su última línea sin `;`. Aquí `x * x + 1` es 10, y ese valor queda en `y`. El `;` después de la llave cierra el `let`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn greet(name) {
    println!("Hola, {name}");
}

fn main() {
    greet("Ada");
}`),
          answer: 0,
          explain:
            'En la firma de una función, cada parámetro lleva su tipo: `fn greet(name: &str)`. Rust no lo deduce ahí, porque la firma es el contrato que usan quienes llaman a la función.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn square(n: i32) -> i32 {
    n * n
}

fn add_one(n: i32) -> i32 {
    n + 1
}

fn main() {
    println!("{}", square(add_one(2)));
}`,
          answers: ['9'],
          explain: 'Primero se evalúa el argumento: `add_one(2)` vale 3. Después `square(3)` vale 9.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué devuelve una función que no tiene `->` en la firma?',
          options: ['`()`, el tipo vacío', 'Nada: no compila si no hay `return`', 'El valor de su última línea', '`0`'],
          answer: 0,
          explain:
            'Sin `->`, la función devuelve `()` (se lee *unit*), el valor que no lleva información. Por eso `fn main()` no necesita devolver nada.',
        },
        {
          kind: 'order',
          prompt: 'Ordena la función para que devuelva el precio con el 21 % de impuesto.',
          lines: lines(`fn final_price(price: f64, quantity: f64) -> f64 {
    let subtotal = price * quantity;
    let tax = subtotal * 0.21;
    subtotal + tax
}`),
          explain:
            'Cada línea usa la anterior: `tax` necesita `subtotal`. La última es la expresión sin `;`, que es lo que devuelve la función.',
        },
      ],
    },
    {
      id: 'jefe-primeros-pasos',
      title: 'Jefe: primeros pasos',
      boss: true,
      lesson: `### Repaso

Antes de seguir, junta todo lo del mundo:

- \`println!\` con \`{}\`, \`{:?}\`, \`{nombre}\` y argumentos con nombre. El formato se revisa al compilar.
- \`let\` es inmutable; \`let mut\`, mutable. El sombreado crea una variable nueva, incluso de otro tipo.
- Tipos escalares: \`i32\`, \`u8\`, \`f64\`, \`bool\`, \`char\`. Rust **no** convierte entre tipos numéricos por su cuenta: para mezclarlos hay que pedirlo con \`as\`.
- Las funciones devuelven su última expresión, sin \`;\`.

\`\`\`rust
fn average(a: i32, b: i32) -> f64 {
    (a + b) as f64 / 2.0
}
\`\`\`

> Ojo con la división entre enteros: \`7 / 2\` vale \`3\`, no \`3.5\`. Se descarta la parte decimal.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let a = 10;
    let a = a / 3;
    println!("{a:?} {}", a % 2);
}`,
          options: ['3 1', '3.3333333333333335 1', '3 0', 'No compila: a no es mut'],
          answer: 0,
          explain:
            'Entre enteros, `/` descarta los decimales: 10 / 3 vale 3. Después 3 % 2 (el resto) vale 1. No hace falta `mut`: el segundo `let` sombrea al primero.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let x: f64 = 7.0;
    println!("{}", x / 2.0);
}`,
          answers: ['3.5'],
          explain: 'Con `f64` la división conserva los decimales: 7.0 / 2.0 = 3.5.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let items: i32 = 10;
    let price: f64 = 2.5;
    let total = items * price;
    println!("{total}");
}`),
          answer: 3,
          explain:
            'Rust no mezcla tipos numéricos por su cuenta: E0277, *cannot multiply `i32` by `f64`*. Hay que convertir a mano, por ejemplo `items as f64 * price`. Así ninguna conversión con pérdida pasa inadvertida.',
        },
        {
          kind: 'input',
          prompt: 'Completa la firma: la función recibe un `f64` y devuelve otro.',
          code: `fn half(n: f64) ___ f64 {
    n / 2.0
}`,
          answers: ['->'],
          explain: 'El tipo de retorno va después de una flecha `->`. Sin ella, la función devolvería `()`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let initial = 'R';
    let active = true;
    println!("{:?} {}", initial, active);
}`,
          options: ["'R' true", 'R true', '"R" true', "'R' 1"],
          answer: 0,
          explain:
            'El formato *Debug* (`{:?}`) muestra un `char` entre comillas simples, como se escribe en el código. Un `bool` se imprime como `true` o `false`, nunca como número.',
        },
        {
          kind: 'order',
          prompt: 'Ordena las líneas para que el programa imprima `Nivel 20`.',
          lines: lines(`fn main() {
    let mut level = 1;
    level += 1;
    let level = level * 10;
    println!("Nivel {level}");
}`),
          explain:
            'Primero se crea `level` mutable y se incrementa a 2. Después un `let` nuevo la sombrea con 2 × 10. Si el sombreado fuera antes del `+= 1`, no compilaría: la variable nueva no es `mut`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let age: u8 = 300;
    println!("{age}");
}`),
          answer: 1,
          explain:
            'El literal 300 no cabe en un `u8`, que llega hasta 255: *literal out of range for `u8`*. Con `u16` o `i32` compilaría.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuánto vale `f(2)`?',
          code: `fn f(x: i32) -> i32 {
    let y = {
        let z = x * 3;
        z + 1
    };
    y - x
}`,
          options: ['5', '7', '6', '()'],
          answer: 0,
          explain: 'Con `x = 2`: `z` vale 6, el bloque vale `z + 1` = 7, que queda en `y`. La función devuelve `y - x` = 5.',
        },
        {
          kind: 'input',
          prompt: 'Completa el formato para que imprima `"hola"`, con las comillas.',
          code: `fn main() {
    let s = "hola";
    println!("___", s);
}`,
          answers: ['{:?}', '{0:?}', '{:#?}'],
          explain:
            '`{:?}` usa el formato *Debug*, que muestra los textos entre comillas. Con `{}` saldría `hola`, sin comillas.',
        },
      ],
    },
  ],
};

const controlDeFlujo: World = {
  id: 'control-de-flujo',
  title: 'Control de flujo',
  description: '`if`, `loop`, `while`, `for` y `match`: decidir y repetir, y por qué casi todo devuelve un valor.',
  levels: [
    {
      id: 'if-expresion',
      title: 'if es una expresión',
      lesson: `\`if\` decide qué camino seguir. La condición va sin paréntesis y tiene que ser un \`bool\`: Rust no trata un número como verdadero o falso.

\`\`\`rust
let temperature = 28;
if temperature > 30 {
    println!("Calor");
} else if temperature > 20 {
    println!("Agradable");
} else {
    println!("Frío");
}
\`\`\`

Como casi todo en Rust, \`if\` es una **expresión**: produce un valor, así que puedes usarlo a la derecha de un \`let\`.

\`\`\`rust
let season = if temperature > 25 { "verano" } else { "invierno" };
\`\`\`

Eso reemplaza al operador ternario \`?:\` de otros lenguajes, que Rust no tiene. Para que funcione, **las dos ramas tienen que dar el mismo tipo**: el compilador necesita saber el tipo de \`season\` antes de ejecutar nada. Y si usas el valor, hace falta el \`else\`: sin él, ¿qué valdría \`season\` cuando la condición es falsa?

> Fíjate en el \`;\`: va al final del \`let\`, después de la última llave, no dentro de las ramas.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let n = 15;
    if n % 3 == 0 {
        println!("A");
    } else if n % 5 == 0 {
        println!("B");
    } else {
        println!("C");
    }
}`,
          options: ['A', 'B', 'A y B', 'C'],
          answer: 0,
          explain:
            '15 es múltiplo de 3 y de 5, pero las ramas se prueban en orden y solo se ejecuta la primera que se cumple. El resto de la cadena `else if` ni se evalúa.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let lives = 3;
    if lives {
        println!("Sigues en juego");
    }
}`),
          answer: 2,
          explain:
            'La condición de un `if` tiene que ser un `bool`: E0308, *expected `bool`, found integer*. En C o JavaScript un 3 contaría como verdadero; en Rust hay que decir qué se quiere: `if lives > 0`.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que `kind` valga `"menor"` cuando la edad es menor que 18.',
          code: `fn main() {
    let age = 20;
    let kind = if age >= 18 { "adulto" } ___ { "menor" };
    println!("{kind}");
}`,
          answers: ['else'],
          explain:
            'Usado como valor, el `if` necesita su `else`: el resultado tiene que existir en los dos casos. Así se escribe en Rust lo que en otros lenguajes sería `age >= 18 ? "adulto" : "menor"`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let points = 80;
    let grade = if points >= 60 {
        "aprobado"
    } else {
        0
    };
    println!("{grade}");
}`),
          answer: 5,
          explain:
            'Una rama da un texto y la otra un número: E0308, *`if` and `else` have incompatible types*. Una variable tiene un solo tipo, decidido al compilar, así que las dos ramas tienen que coincidir.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let x = 7;
    let y = if x > 5 { x * 2 } else { x - 1 };
    println!("{y}");
}`,
          answers: ['14'],
          explain: 'Como 7 > 5, el `if` vale lo de la primera rama: 7 × 2 = 14.',
        },
        {
          kind: 'choice',
          prompt: '¿Por qué no compila `let v = if ready { 1 };`?',
          options: [
            'Falta el `else`: si la condición es falsa, `v` no tendría valor',
            'Porque `if` no puede usarse con `let`',
            'Porque falta un punto y coma dentro de las llaves',
            'Porque `1` no es un `bool`',
          ],
          answer: 0,
          explain:
            'Un `if` sin `else` vale `()` cuando la condición es falsa, y eso no es un entero. El compilador lo explica con E0317: *`if` may be missing an `else` clause*.',
        },
      ],
    },
    {
      id: 'bucles',
      title: 'Bucles',
      lesson: `Rust tiene tres bucles:

- \`loop\` repite para siempre, hasta que un \`break\` lo corta.
- \`while\` repite mientras una condición sea verdadera.
- \`for\` recorre una secuencia, como un rango.

\`\`\`rust
for i in 0..3 {
    println!("{i}"); // 0, 1, 2
}
for i in (1..=3).rev() {
    println!("{i}"); // 3, 2, 1
}

let mut tries = 0;
let result = loop {
    tries += 1;
    if tries == 4 {
        break tries * 10;
    }
};
println!("{result}"); // 40
\`\`\`

El rango \`0..3\` **no incluye** el final; \`0..=3\` sí. \`.rev()\` lo recorre al revés.

\`loop\` también es una expresión: \`break valor\` sale del bucle y entrega ese valor. Es la forma natural de "reintentar hasta que salga bien" y quedarse con el resultado. \`continue\` salta directo a la vuelta siguiente.

> Si vas a recorrer números o elementos, prefiere \`for\`: no hay contador que olvidar incrementar ni índice que se pase del final.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Cuántas veces se imprime `hola`?',
          code: `fn main() {
    for _ in 0..5 {
        println!("hola");
    }
}`,
          answers: ['5', 'cinco'],
          explain:
            '`0..5` va de 0 a 4: cinco vueltas. El `_` dice que no te interesa el número de la vuelta, y así el compilador no avisa de una variable sin usar.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut total = 0;
    for i in 1..=4 {
        total += i;
    }
    println!("{total}");
}`,
          options: ['10', '6', '15', '4'],
          answer: 0,
          explain: '`1..=4` incluye el 4: 1 + 2 + 3 + 4 = 10. Con `1..4` sería 1 + 2 + 3 = 6.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que el bucle termine y entregue `n` cuando pase de 100.',
          code: `fn main() {
    let mut n = 1;
    let power = loop {
        n *= 2;
        if n > 100 {
            ___ n;
        }
    };
    println!("{power}");
}`,
          answers: ['break'],
          explain:
            '`break n` corta el `loop` y lo hace valer `n`, que queda en `power`. Aquí imprime 128, la primera potencia de 2 mayor que 100.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut n = 1;
    let mut steps = 0;
    while n < 50 {
        n *= 3;
        steps += 1;
    }
    println!("{steps} {n}");
}`,
          answers: ['4 81'],
          explain:
            '`n` pasa por 3, 9, 27 y 81: cuatro vueltas. Con 81 la condición `n < 50` ya es falsa y el bucle termina.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let count = 0;
    while count < 3 {
        println!("{count}");
        count += 1;
    }
}`),
          answer: 4,
          explain:
            '`count` no es `mut`, así que `count += 1` falla con E0384, *cannot assign twice to immutable variable*. Un contador de `while` siempre necesita `let mut`; con `for i in 0..3` no te haría falta ningún contador.',
        },
        {
          kind: 'order',
          prompt: 'Ordena para que imprima `3...`, `2...`, `1...` y al final `¡Despegue!`.',
          lines: lines(`fn main() {
    for i in (1..=3).rev() {
        println!("{i}...");
    }
    println!("¡Despegue!");
}`),
          explain:
            '`(1..=3).rev()` recorre 3, 2, 1. El `¡Despegue!` va fuera del `for`, después de cerrarlo, para que se imprima una sola vez.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    for i in 1..=6 {
        if i % 2 == 0 {
            continue;
        }
        print!("{i} ");
    }
}`,
          options: ['1 3 5', '2 4 6', '1 2 3 4 5 6', '1'],
          answer: 0,
          explain:
            'Con los pares, `continue` salta a la vuelta siguiente sin llegar al `print!`. Solo se imprimen los impares. (`continue` no termina el bucle; eso sería `break`.)',
        },
      ],
    },
    {
      id: 'match-numeros',
      title: 'match',
      lesson: `\`match\` compara un valor con una lista de **patrones**, de arriba abajo, y ejecuta el brazo del primero que encaja. Como \`if\`, es una expresión.

\`\`\`rust
let die = 4;
let text = match die {
    1 => "uno",
    2 | 3 => "dos o tres",
    4..=6 => "de cuatro a seis",
    _ => "eso no es un dado",
};
\`\`\`

- \`2 | 3\` encaja con cualquiera de los dos.
- \`4..=6\` es un rango inclusivo.
- \`_\` encaja con todo: es el "en cualquier otro caso".

La regla importante: un \`match\` tiene que ser **exhaustivo**. Un \`i32\` puede valer cualquier cosa entre −2147483648 y 2147483647; si algún valor queda sin brazo, el programa no compila (E0004). Por eso, con números, casi siempre hay un \`_\` al final.

El orden importa: si pones \`_\` primero, los brazos de abajo nunca se alcanzan (y el compilador te avisa).

> Si un brazo necesita varias líneas, usa un bloque: \`7 => { … }\`.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let grade = 7;
    let text = match grade {
        0..=4 => "insuficiente",
        5 | 6 => "aprobado",
        7..=9 => "notable",
        _ => "sobresaliente",
    };
    println!("{text}");
}`,
          options: ['notable', 'aprobado', 'sobresaliente', 'No compila'],
          answer: 0,
          explain: 'El 7 no encaja en `0..=4` ni en `5 | 6`, y sí en `7..=9`. El `match` vale lo que da ese brazo.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`fn main() {
    let n: u8 = 3;
    let name = match n {
        0 => "cero",
        1 => "uno",
        2 => "dos",
    };
    println!("{name}");
}`),
          answer: 2,
          explain:
            'El `match` no cubre del 3 al 255: E0004, *non-exhaustive patterns: `3_u8..=u8::MAX` not covered*. Hace falta un brazo `_ => …`. Que el `n` de este programa valga 3 no importa: el compilador revisa todos los valores posibles del tipo.',
        },
        {
          kind: 'input',
          prompt: 'Completa el patrón que atrapa cualquier otro valor.',
          code: `fn main() {
    let month = 13;
    match month {
        1..=12 => println!("mes válido"),
        ___ => println!("mes inválido"),
    }
}`,
          answers: ['_'],
          explain:
            '`_` encaja con todo y no guarda el valor. También valdría un nombre, como `other`, que encaja con todo y además deja usar el valor dentro del brazo.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let x = 5;
    let r = match x {
        1..=3 => x * 10,
        4 | 5 => x * 100,
        _ => 0,
    };
    println!("{r}");
}`,
          answers: ['500'],
          explain: 'El 5 encaja en `4 | 5`, así que `r` vale 5 × 100 = 500.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa con este programa?',
          code: `fn main() {
    let n = 2;
    match n {
        _ => println!("otro"),
        2 => println!("dos"),
    }
}`,
          options: [
            'Compila con un aviso e imprime `otro`',
            'Imprime `dos`',
            'No compila: el `_` tiene que ir al final',
            'Imprime `otro` y después `dos`',
          ],
          answer: 0,
          explain:
            'Los brazos se prueban en orden y `_` encaja con todo, así que gana siempre. No es un error, pero el compilador avisa: *unreachable pattern*, porque el brazo del `2` nunca se va a ejecutar.',
        },
        {
          kind: 'input',
          prompt: 'Completa el patrón para que encaje con los números del 1 al 5, ambos incluidos.',
          code: `match n {
    ___ => println!("bajo"),
    _ => println!("alto"),
}`,
          answers: ['1..=5', '1..6', '1 | 2 | 3 | 4 | 5'],
          explain:
            'Un rango inclusivo `1..=5` cubre del 1 al 5. También valen `1..6` (el final no se incluye) y `1 | 2 | 3 | 4 | 5`, que es más largo.',
        },
      ],
    },
    {
      id: 'jefe-control-de-flujo',
      title: 'Jefe: control de flujo',
      boss: true,
      lesson: `### Repaso

- \`if\` es una expresión: sus ramas tienen que dar el mismo tipo, y si usas su valor, necesita \`else\`.
- \`loop\` repite hasta un \`break\`, que puede entregar un valor. \`while\` repite mientras se cumpla una condición. \`for\` recorre rangos: \`0..n\` excluye el final y \`0..=n\` lo incluye.
- \`continue\` salta a la vuelta siguiente; \`break\` sale del bucle.
- \`match\` prueba patrones en orden (\`3\`, \`1 | 2\`, \`4..=9\`, \`_\`) y tiene que cubrir todos los valores posibles.

\`\`\`rust
for n in 1..=15 {
    let label = match n % 15 {
        0 => "FizzBuzz",
        5 | 10 => "Buzz",
        3 | 6 | 9 | 12 => "Fizz",
        _ => continue,
    };
    println!("{n}: {label}");
}
\`\`\`

> \`continue\` y \`break\` también son expresiones: su tipo es "nunca" (\`!\`), y por eso encajan en cualquier brazo.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Cuántas líneas imprime?',
          code: `fn main() {
    for i in 1..=15 {
        let s = if i % 15 == 0 {
            "FizzBuzz"
        } else if i % 5 == 0 {
            "Buzz"
        } else if i % 3 == 0 {
            "Fizz"
        } else {
            continue;
        };
        println!("{i}: {s}");
    }
}`,
          answers: ['7', 'siete'],
          hint: 'Solo llegan al `println!` los números que no caen en el `else`.',
          explain:
            'Solo llegan al `println!` los múltiplos de 3 o de 5 entre 1 y 15: 3, 5, 6, 9, 10, 12 y 15. Los demás caen en el `else`, donde `continue` pasa a la vuelta siguiente antes de imprimir.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut n = 6;
    let mut steps = 0;
    while n != 1 {
        n = if n % 2 == 0 { n / 2 } else { 3 * n + 1 };
        steps += 1;
    }
    println!("{steps}");
}`,
          answers: ['8', 'ocho'],
          explain:
            '`n` recorre 6 → 3 → 10 → 5 → 16 → 8 → 4 → 2 → 1: ocho pasos. Fíjate en el `if` usado como valor a la derecha de la asignación.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let mut i = 0;
    let found = while i < 10 {
        i += 1;
        if i * i > 20 {
            break i;
        }
    };
    println!("{found:?}");
}`),
          answer: 5,
          explain:
            'Solo `loop` puede entregar un valor con `break`: E0571, *`break` with value from a `while` loop*. Un `while` puede terminar porque su condición se vuelve falsa, sin pasar por ningún `break`, y entonces no habría valor. Con `loop` compila.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuál de estos `for` recorre 1, 2, 3, 4, 5?',
          options: ['`for i in 1..=5`', '`for i in 1..5`', '`for i in 0..5`', '`for i in (1..6).rev()`'],
          answer: 0,
          explain:
            '`1..=5` incluye el 5. `1..5` se queda en el 4, `0..5` empieza en 0, y `(1..6).rev()` tiene los números correctos, pero al revés.',
        },
        {
          kind: 'input',
          prompt: 'Completa el patrón para que la función reconozca las cinco vocales.',
          code: `fn is_vowel(c: char) -> bool {
    match c {
        'a' ___ 'e' | 'i' | 'o' | 'u' => true,
        _ => false,
    }
}`,
          answers: ['|'],
          explain: '`|` une patrones: el brazo encaja si encaja cualquiera de ellos. `match` funciona igual con `char` que con números.',
        },
        {
          kind: 'order',
          prompt: 'Ordena para que imprima `81`, la primera potencia de 3 mayor o igual que 50.',
          lines: lines(`fn main() {
    let base = 3;
    let mut total = base;
    while total < 50 {
        total *= base;
    }
    println!("{total}");
}`),
          explain:
            '`total` necesita a `base`, así que va después. El `while` multiplica hasta pasar de 50 (3, 9, 27, 81) y el `println!` va fuera del bucle para imprimir solo el resultado final.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`fn main() {
    let raining = true;
    let plan = match raining {
        true => "cine",
    };
    println!("{plan}");
}`),
          answer: 2,
          explain:
            'Un `bool` tiene dos valores y el `match` solo cubre uno: E0004, *non-exhaustive patterns: `false` not covered*. Con `false => "parque"` compila, sin necesidad de `_`: los dos casos posibles ya están.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut count = 0;
    for i in 0..10 {
        if i == 6 {
            break;
        }
        if i % 2 == 1 {
            continue;
        }
        count += 1;
    }
    println!("{count}");
}`,
          options: ['3', '5', '6', '4'],
          answer: 0,
          explain:
            'Cuentan el 0, el 2 y el 4. Los impares saltan con `continue`, y al llegar al 6 el `break` corta el bucle antes de contarlo.',
        },
        {
          kind: 'input',
          prompt: 'Completa el rango para que el bucle incluya el 10.',
          code: `fn main() {
    for i in 1___10 {
        println!("{i}");
    }
}`,
          answers: ['..='],
          explain: '`1..=10` es un rango inclusivo: llega hasta el 10. Con `1..10` el último sería el 9.',
        },
      ],
    },
  ],
};

const propiedad: World = {
  id: 'propiedad',
  title: 'Propiedad',
  description: 'El corazón de Rust: quién es dueño de cada valor, cuándo se mueve y cómo prestarlo sin copiarlo.',
  levels: [
    {
      id: 'mover-y-clonar',
      title: 'Mover y clonar',
      lesson: `Cada valor en Rust tiene **un dueño**: la variable que lo guarda. Cuando el dueño sale de su bloque, el valor se libera. No hay recolector de basura: el compilador sabe, al compilar, cuándo liberar cada cosa.

\`\`\`rust
let a = String::from("hola");
let b = a;            // el String se MUEVE a b
// println!("{a}");   // error E0382: a ya no es dueña de nada
let c = b.clone();    // copia completa: ahora hay dos String
println!("{b} {c}");
\`\`\`

¿Por qué \`let b = a\` no copia? Un \`String\` guarda su texto en el *heap*, y la variable solo tiene un puntero a ese texto. Si \`a\` y \`b\` apuntaran al mismo texto y las dos lo liberaran al final, se liberaría dos veces. Rust lo evita así: la asignación **traspasa** la propiedad y \`a\` queda inválida. Lo mismo pasa al pasar un \`String\` a una función.

Si de verdad quieres dos copias, las pides con \`.clone()\`. Es explícito a propósito: copiar un texto largo cuesta.

Los tipos simples, que caben enteros en la pila (\`i32\`, \`f64\`, \`bool\`, \`char\`…), son \`Copy\`: asignarlos copia los bits, y la variable original sigue valiendo.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let s1 = String::from("Rust");
    let s2 = s1;
    println!("{s1} {s2}");
}`),
          answer: 3,
          explain:
            '`let s2 = s1` mueve el `String`: ahora el dueño es `s2` y `s1` ya no se puede usar. Error E0382, *borrow of moved value: `s1`*. Si los dos fueran dueños del mismo texto, al final se liberaría dos veces.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let a = 5;
    let b = a;
    println!("{a} {b}");
}`,
          options: ['5 5', 'No compila: a se movió a b', '5 0', '0 5'],
          answer: 0,
          explain:
            '`i32` es `Copy`: asignarlo copia el número y las dos variables siguen valiendo. Copiar 4 bytes de la pila es tan barato que no tiene sentido moverlos.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn show(text: String) {
    println!("{text}");
}

fn main() {
    let greeting = String::from("hola");
    show(greeting);
    show(greeting);
}`),
          answer: 7,
          explain:
            'Pasar un `String` a una función que recibe `String` también lo mueve: después de la primera llamada, el dueño es el parámetro `text`, que se libera al terminar `show`. La segunda llamada usa un valor movido: E0382. Si `show` recibiera `&str`, solo lo tomaría prestado.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que `original` y `copy` sean dos `String` independientes.',
          code: `fn main() {
    let original = String::from("datos");
    let copy = original.___();
    println!("{original} y {copy}");
}`,
          answers: ['clone'],
          explain:
            '`.clone()` copia el texto completo en un lugar nuevo del heap: cada variable es dueña de su propio `String`, y `original` sigue valiendo.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuál de estos tipos **no** es `Copy`?',
          options: ['String', 'i32', 'bool', 'char'],
          answer: 0,
          explain:
            '`String` es dueño de memoria en el heap: copiarlo bit a bit dejaría dos dueños del mismo texto. Por eso se mueve y, si quieres una copia, la pides con `clone`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasó con el texto `"temporal"` al llegar a `// aquí`?',
          code: `fn main() {
    let x = String::from("temporal");
    {
        let y = x;
        println!("{y}");
    }
    // aquí
}`,
          options: [
            'Ya se liberó: su dueño era `y`, que salió de su bloque',
            'Sigue vivo: `x` todavía es su dueña',
            'Se liberará cuando pase el recolector de basura',
            'Se liberó dos veces, una por `x` y otra por `y`',
          ],
          answer: 0,
          explain:
            'El `String` se movió de `x` a `y`, y `y` deja de existir en la `}` del bloque interno: ahí se libera, una sola vez. Rust decide el momento al compilar; no hay recolector de basura.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn add_bang(mut s: String) -> String {
    s.push('!');
    s
}

fn main() {
    let a = String::from("hola");
    let b = add_bang(a);
    println!("{b}");
}`,
          answers: ['hola!'],
          explain:
            'La función recibe la propiedad del `String`, lo modifica (por eso el parámetro es `mut s`) y la devuelve. `a` ya no vale, pero `b` es la nueva dueña del texto `hola!`.',
        },
      ],
    },
    {
      id: 'prestamos',
      title: 'Préstamos',
      lesson: `Mover un valor a cada función sería incómodo: tendrías que devolverlo siempre. Para eso están los **préstamos**: una referencia \`&\` deja usar un valor sin quedarse con él.

\`\`\`rust
fn length(s: &String) -> usize {
    s.len()
}

fn add_world(s: &mut String) {
    s.push_str(" mundo");
}

fn main() {
    let mut text = String::from("hola");
    add_world(&mut text);
    println!("{} {}", text, length(&text)); // hola mundo 10
}
\`\`\`

\`&text\` presta para leer; \`&mut text\` presta para modificar, y exige que \`text\` sea \`mut\`. Para cambiar un número a través de una referencia se usa \`*\`: \`*n += 1\`.

La regla de oro del *borrow checker*: en cada momento, un valor puede tener

- **muchas** referencias compartidas \`&\`, **o**
- **una sola** referencia mutable \`&mut\`.

Nunca las dos cosas a la vez. Así es imposible que alguien lea un valor mientras otro lo cambia por debajo, que es lo que en otros lenguajes produce *data races* o iteradores invalidados.

Un préstamo dura hasta el **último uso** de la referencia, no hasta el final del bloque. Por eso, a veces, basta con reordenar dos líneas para que compile.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut s = String::from("hola");
    let r1 = &mut s;
    let r2 = &mut s;
    r1.push('!');
    r2.push('?');
}`),
          answer: 3,
          explain:
            '`r1` sigue en uso (se usa en la línea siguiente) cuando se pide `r2`: dos préstamos mutables a la vez. Error E0499, *cannot borrow `s` as mutable more than once at a time*. Con dos escritores simultáneos, ninguno podría confiar en lo que ve.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo del parámetro para que la función pueda modificar el número.',
          code: `fn double(v: ___) {
    *v *= 2;
}

fn main() {
    let mut n = 21;
    double(&mut n);
    println!("{n}");
}`,
          answers: ['&mut i32'],
          explain:
            'Para modificar el valor de otro hace falta una referencia mutable, `&mut i32`. Dentro, `*v` llega al número al que apunta la referencia. El programa imprime 42.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut x = 5;
    let r = &mut x;
    *r += 10;
    println!("{x}");
}`,
          options: ['15', '5', 'No compila: x está prestada a r', '10'],
          answer: 0,
          hint: 'Un préstamo dura hasta el último uso de la referencia, no hasta el final del bloque.',
          explain:
            'El préstamo de `r` termina en su último uso, `*r += 10`. Cuando el `println!` lee `x`, ya no hay ninguna referencia mutable viva, así que compila e imprime 15.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut names = String::from("Ana");
    let first = &names;
    names.push_str(", Luis");
    println!("{first}");
}`),
          answer: 3,
          explain:
            '`first` es un préstamo compartido que se usa después, en el `println!`. Mientras vive, nadie puede modificar `names`: E0502, *cannot borrow `names` as mutable because it is also borrowed as immutable*. `push_str` podría mover el texto a otro lugar de la memoria y dejar a `first` apuntando a la nada.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué permite el *borrow checker* sobre un mismo valor y al mismo tiempo?',
          options: [
            'Tres referencias `&`',
            'Una referencia `&` y una `&mut`',
            'Dos referencias `&mut`',
            'Una `&mut` mientras el dueño lee el valor directamente',
          ],
          answer: 0,
          explain:
            'Muchos lectores **o** un solo escritor. Tres `&` son tres lectores: no hay conflicto. Todas las demás opciones mezclan una escritura con otro acceso.',
        },
        {
          kind: 'order',
          prompt: 'Ordena las líneas para que compile e imprima `hola!`.',
          lines: lines(`fn main() {
    let mut s = String::from("hola");
    let r = &mut s;
    r.push('!');
    println!("{s}");
}`),
          explain:
            'El `println!` tiene que ir después del último uso de `r`. Si leyeras `s` mientras `r` todavía se va a usar, habría un préstamo compartido y uno mutable a la vez (E0502).',
        },
      ],
    },
    {
      id: 'string-y-slices',
      title: 'String, &str y slices',
      lesson: `Rust tiene dos tipos principales para texto:

- \`String\`: texto **propio**, en el heap, que puede crecer (\`push_str\`, \`push\`).
- \`&str\`: una **vista prestada** de un texto que es de otro. Los literales como \`"hola"\` son \`&str\`.

Un **slice** es una referencia a una parte de algo: \`&s[0..4]\` presta los bytes del 0 al 3 de \`s\`, sin copiarlos.

\`\`\`rust
fn main() {
    let phrase = String::from("hola mundo");
    let hello: &str = &phrase[0..4];
    let world = &phrase[5..];
    println!("{world}, {hello}"); // mundo, hola

    let numbers = [10, 20, 30, 40];
    let middle = &numbers[1..3];
    println!("{middle:?}"); // [20, 30]
}
\`\`\`

Un parámetro \`&str\` acepta las dos cosas: un literal y un \`&String\`, que se convierte solo. Por eso es lo idiomático en funciones que solo leen texto.

Un slice es un préstamo: mientras exista, el texto original no se puede modificar.

> Los índices de un slice de texto son **bytes**, no letras. \`"ñandú"\` ocupa 7 bytes, porque \`ñ\` y \`ú\` ocupan dos cada una. Cortar por la mitad de una letra hace que el programa entre en pánico.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿De qué tipo es `s`?',
          code: `let s = "hola";`,
          options: ['&str', 'String', 'char', '&String'],
          answer: 0,
          explain:
            'Un literal entre comillas dobles es un `&str`: una referencia a un texto que vive dentro del propio programa compilado. Para tener un `String` hay que crearlo, por ejemplo con `String::from("hola")`.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let s = String::from("programar");
    println!("{}", &s[0..3]);
}`,
          answers: ['pro'],
          explain: '`0..3` toma los bytes 0, 1 y 2 (el 3 no se incluye): `pro`. Sin copiar nada, es una vista de los tres primeros.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`fn greet(name: String) {
    println!("Hola, {name}");
}

fn main() {
    greet("Ada");
}`),
          answer: 5,
          explain:
            '`"Ada"` es un `&str` y la función pide un `String`: E0308, *expected `String`, found `&str`*. Se arregla con `greet(String::from("Ada"))`, pero lo idiomático es cambiar el parámetro a `name: &str`: la función solo lee el nombre.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut s = String::from("hola mundo");
    let word = &s[0..4];
    s.clear();
    println!("{word}");
}`),
          answer: 3,
          explain:
            '`word` es un préstamo de `s` que se usa después, y `clear` necesita un préstamo mutable: E0502. Es justo el error que Rust previene: `word` apuntaría a un texto ya borrado.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo del parámetro para que la función acepte tanto `&a` como `"sol"`.',
          code: `fn count_letters(text: ___) -> usize {
    text.chars().count()
}

fn main() {
    let a = String::from("hola");
    println!("{}", count_letters(&a) + count_letters("sol"));
}`,
          answers: ['&str'],
          explain:
            'Con `&str` sirven los dos: el literal ya es `&str`, y `&a` (un `&String`) se convierte solo. Con `&String`, la llamada con `"sol"` no compilaría. El programa imprime 7.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut s = String::from("Hola");
    s.push_str(", ");
    s.push_str("Rust");
    s.push('!');
    println!("{} {}", s, s.len());
}`,
          options: ['Hola, Rust! 11', 'Hola, Rust! 10', 'Hola, Rust! 4', 'No compila: push_str necesita un String nuevo'],
          answer: 0,
          explain:
            'Un `String` mutable crece en su lugar: `push_str` agrega un texto y `push` un solo `char`. Queda `Hola, Rust!`: 4 + 2 + 4 + 1 = 11 bytes, todos ASCII.',
        },
        {
          kind: 'input',
          prompt: '¿Cuánto vale `"ñu".len()`?',
          answers: ['3'],
          explain:
            '`len()` cuenta **bytes**, no letras. En UTF-8, la `ñ` ocupa 2 bytes y la `u`, 1. Para contar caracteres se usa `.chars().count()`, que daría 2.',
        },
      ],
    },
    {
      id: 'jefe-propiedad',
      title: 'Jefe: propiedad',
      boss: true,
      lesson: `### Repaso

- Cada valor tiene un dueño. Asignar o pasar a una función un tipo como \`String\` lo **mueve**: el dueño anterior queda inválido (E0382).
- \`.clone()\` hace una copia completa. Los tipos \`Copy\` (\`i32\`, \`bool\`, \`char\`…) se copian solos.
- \`&\` presta para leer y \`&mut\`, para modificar. Muchos \`&\` **o** un solo \`&mut\`, nunca a la vez.
- Un préstamo dura hasta el último uso de la referencia.
- \`String\` es texto propio; \`&str\`, una vista prestada. Los slices (\`&s[1..3]\`) también son préstamos.

\`\`\`rust
fn shout(s: &str) -> String {
    let mut loud = s.to_uppercase();
    loud.push('!');
    loud
}
\`\`\`

> Cuando dudes entre \`String\` y \`&str\` en un parámetro, pregúntate si la función necesita **quedarse** con el texto. Si solo lo lee, \`&str\`.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn consume(s: String) -> usize {
    s.len()
}

fn main() {
    let text = String::from("eco");
    for _ in 0..2 {
        println!("{}", consume(text));
    }
}`),
          answer: 7,
          explain:
            'En la primera vuelta, `text` se mueve a `consume`. En la segunda ya no hay nada que mover: E0382, *value moved here, in previous iteration of loop*. Con `fn consume(s: &str)` y `consume(&text)` compilaría.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let a = String::from("uno");
    let b = a.clone();
    let c = b;
    println!("{a} {c}");
}`,
          options: ['uno uno', 'No compila: b se movió a c', 'No compila: a se movió', 'uno'],
          answer: 0,
          explain:
            '`a` se clonó, así que sigue siendo dueña de su texto. `b` se movió a `c`, pero el `println!` no usa `b`: usa `a` y `c`, las dos válidas.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo del parámetro.',
          code: `fn add_question(s: ___) {
    s.push_str(", ¿qué tal?");
}

fn main() {
    let mut s = String::from("Hola");
    add_question(&mut s);
    println!("{s}");
}`,
          answers: ['&mut String'],
          explain:
            'La función agrega texto, así que necesita un préstamo mutable de un `String`. Con `&str` o `&String` no podría modificarlo.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut score = 10;
    let r = &score;
    score += 5;
    println!("{r}");
}`),
          answer: 3,
          explain:
            '`r` presta `score` y se usa después, así que no se puede cambiar el valor mientras tanto: E0506, *cannot assign to `score` because it is borrowed*. Pasa aunque sea un simple `i32`.',
        },
        {
          kind: 'order',
          prompt: 'Ordena para que compile e imprima `ana maría (3)`.',
          lines: lines(`fn main() {
    let mut name = String::from("ana");
    let len = name.len();
    name.push_str(" maría");
    let r = &name;
    println!("{r} ({len})");
}`),
          explain:
            '`len` se toma antes de agregar texto, cuando todavía vale 3. El préstamo `r` va después del `push_str`: si existiera antes y se usara después, chocaría con el préstamo mutable que pide `push_str`.',
        },
        {
          kind: 'choice',
          prompt: 'Una función solo **lee** un texto para contar sus vocales. ¿Qué firma es la más idiomática?',
          options: [
            '`fn vowels(s: &str) -> usize`',
            '`fn vowels(s: String) -> usize`',
            '`fn vowels(s: &mut String) -> usize`',
            '`fn vowels(s: &String) -> usize`',
          ],
          answer: 0,
          explain:
            '`&str` presta sin quedarse con el texto y acepta tanto literales como `String`. `String` se lo quedaría (quien llama lo pierde), `&mut` pediría permiso de escritura sin necesidad, y `&String` no acepta literales.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let data = [3, 1, 4, 1, 5, 9];
    let part = &data[2..5];
    println!("{}", part.len());
}`,
          answers: ['3'],
          explain: '`2..5` toma los índices 2, 3 y 4 (los valores 4, 1 y 5): tres elementos.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let x = 10;
    let mut y = x;
    y += 1;
    let s = String::from("a");
    let t = s.clone() + "b";
    println!("{x} {y} {s} {t}");
}`,
          options: ['10 11 a ab', '11 11 a ab', '10 11 ab ab', 'No compila: s se movió'],
          answer: 0,
          explain:
            '`x` es `Copy`: `y` es una copia aparte, y cambiarla no toca a `x`. El `+` de `String` se queda con el operando izquierdo; como ese es el clon, `s` sigue valiendo `a`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let s = String::from("hola");
    let r = &mut s;
    r.push('!');
    println!("{r}");
}`),
          answer: 2,
          explain:
            'Para prestar algo como mutable, el dueño tiene que ser mutable: E0596, *cannot borrow `s` as mutable, as it is not declared as mutable*. Se arregla con `let mut s`.',
        },
      ],
    },
  ],
};

const structsYEnums: World = {
  id: 'structs-y-enums',
  title: 'Structs y enums',
  description: 'Tus propios tipos: structs con métodos, enums con datos, `Option` y un `match` que no olvida ningún caso.',
  levels: [
    {
      id: 'structs',
      title: 'Structs y métodos',
      lesson: `Un \`struct\` agrupa datos con nombre. Con un bloque \`impl\` le agregas funciones:

\`\`\`rust
struct Rectangle {
    width: u32,
    height: u32,
}

impl Rectangle {
    fn new(width: u32, height: u32) -> Self {
        Self { width, height }
    }

    fn area(&self) -> u32 {
        self.width * self.height
    }

    fn scale(&mut self, factor: u32) {
        self.width *= factor;
        self.height *= factor;
    }
}

fn main() {
    let mut r = Rectangle::new(2, 3);
    r.scale(2);
    println!("{}", r.area()); // 24
}
\`\`\`

- Un **método** recibe \`self\` como primer parámetro: \`&self\` para leer, \`&mut self\` para modificar. Se llama con punto: \`r.area()\`.
- Una **función asociada** no recibe \`self\` y se llama con \`::\`, como \`Rectangle::new\`. \`new\` es una convención, no una palabra reservada.
- \`Self\` es otro nombre del tipo que estás implementando.
- \`Self { width, height }\` es la forma corta de \`Self { width: width, height: height }\`.

> Las reglas de préstamo valen igual: para llamar a \`r.scale(2)\`, \`r\` tiene que ser \`mut\`.`,
      exercises: [
        {
          kind: 'input',
          prompt: 'Completa para que el método pueda modificar el contador.',
          code: `struct Counter {
    count: u32,
}

impl Counter {
    fn increment(___ self) {
        self.count += 1;
    }
}`,
          answers: ['&mut'],
          explain:
            'Para cambiar un campo, el método necesita un préstamo mutable de la instancia: `&mut self`. Con `&self` solo podría leer.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `struct Player {
    name: String,
    score: u32,
}

fn main() {
    let mut p = Player { name: String::from("Ana"), score: 10 };
    p.score += 5;
    println!("{} tiene {} puntos", p.name, p.score);
}`,
          options: ['Ana tiene 15 puntos', 'Ana tiene 10 puntos', 'No compila: los campos no se pueden cambiar', 'Player tiene 15 puntos'],
          answer: 0,
          explain:
            'Los campos se leen y se escriben con punto. Como `p` es `mut`, todos sus campos se pueden cambiar: Rust no marca la mutabilidad campo por campo, sino en la variable entera.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea hay que cambiar para que compile?',
          code: lines(`struct Lamp {
    on: bool,
}

impl Lamp {
    fn toggle(&mut self) {
        self.on = !self.on;
    }
}

fn main() {
    let lamp = Lamp { on: false };
    lamp.toggle();
}`),
          answer: 11,
          explain:
            '`toggle` pide `&mut self`, y no se puede prestar como mutable algo que no es `mut`. El compilador marca la llamada con E0596 (*cannot borrow `lamp` as mutable*) y sugiere el arreglo en la declaración: `let mut lamp`.',
        },
        {
          kind: 'input',
          prompt: 'Completa la llamada a la función asociada.',
          code: `struct Point {
    x: i32,
    y: i32,
}

impl Point {
    fn origin() -> Self {
        Self { x: 0, y: 0 }
    }
}

fn main() {
    let p = Point___origin();
    println!("{} {}", p.x, p.y);
}`,
          answers: ['::'],
          explain:
            '`origin` no recibe `self`: es una función asociada al tipo, no a una instancia. Se llama con `Tipo::función()`, igual que `String::from`.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `struct Rectangle {
    width: u32,
    height: u32,
}

impl Rectangle {
    fn square(size: u32) -> Self {
        Self { width: size, height: size }
    }

    fn perimeter(&self) -> u32 {
        2 * (self.width + self.height)
    }
}

fn main() {
    let s = Rectangle::square(5);
    println!("{}", s.perimeter());
}`,
          answers: ['20'],
          explain:
            '`Rectangle::square(5)` crea un rectángulo de 5 × 5, y el perímetro es 2 × (5 + 5) = 20. Un tipo puede tener varias funciones asociadas que construyen instancias de formas distintas.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`struct User {
    name: String,
    age: u32,
}

fn main() {
    let u = User { name: String::from("Leo") };
    println!("{}", u.name);
}`),
          answer: 6,
          explain:
            'Al crear un struct hay que dar **todos** sus campos: E0063, *missing field `age` in initializer of `User`*. Rust no tiene valores por defecto implícitos ni `null`: un `User` sin edad no puede existir.',
        },
        {
          kind: 'choice',
          prompt: 'En un `impl`, ¿qué diferencia a `fn area(&self)` de `fn new(w: u32) -> Self`?',
          options: [
            '`area` es un método y se llama con punto sobre un valor; `new` es una función asociada y se llama con `Tipo::new`',
            '`new` es obligatoria en todo struct',
            '`area` no puede leer los campos',
            'Ninguna: las dos se llaman con punto',
          ],
          answer: 0,
          explain:
            'Lo que decide es el `self`: si la función lo recibe, es un método y necesita una instancia (`r.area()`). Si no, pertenece al tipo (`Rectangle::new(…)`). Por eso los constructores no reciben `self`: todavía no hay instancia.',
        },
      ],
    },
    {
      id: 'enums',
      title: 'Enums y match',
      lesson: `Un \`enum\` es un tipo que puede ser **una de varias variantes**. A diferencia de otros lenguajes, cada variante puede llevar sus propios datos:

\`\`\`rust
enum Shape {
    Circle(f64),
    Rect { width: f64, height: f64 },
    Point,
}

fn area(s: &Shape) -> f64 {
    match s {
        Shape::Circle(r) => 3.14 * r * r,
        Shape::Rect { width, height } => width * height,
        Shape::Point => 0.0,
    }
}
\`\`\`

\`match\` es la forma natural de usar un enum: cada brazo describe una variante y **desarma** sus datos en variables (\`r\`, \`width\`, \`height\`). Las variantes se nombran con el enum delante: \`Shape::Point\`.

Aquí la exhaustividad brilla. Si mañana agregas \`Shape::Triangle\`, cada \`match\` que no la contemple deja de compilar, y el compilador te lleva de la mano a todos los lugares que tienes que actualizar. Por eso, con enums propios, conviene evitar el comodín \`_\`: te quitaría ese aviso.

> Un enum ocupa lo que su variante más grande, más un poco para saber cuál es. Una \`Shape\` es un solo valor, sea la variante que sea.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `enum Coin {
    Penny,
    Nickel,
    Dime,
    Quarter,
}

fn cents(c: Coin) -> u32 {
    match c {
        Coin::Penny => 1,
        Coin::Nickel => 5,
        Coin::Dime => 10,
        Coin::Quarter => 25,
    }
}

fn main() {
    println!("{}", cents(Coin::Dime) + cents(Coin::Quarter));
}`,
          answers: ['35'],
          explain: 'Cada variante se convierte en su valor con un brazo del `match`: 10 + 25 = 35.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`enum Light {
    Red,
    Yellow,
    Green,
}

fn act(l: Light) {
    match l {
        Light::Red => println!("frena"),
        Light::Green => println!("avanza"),
    }
}`),
          answer: 7,
          explain:
            'Falta la variante `Yellow`: E0004, *non-exhaustive patterns: `Light::Yellow` not covered*. Es el compilador cuidándote: un caso olvidado no llega a ejecutarse.',
        },
        {
          kind: 'input',
          prompt: 'Completa el patrón para que el texto de la variante quede en `text`.',
          code: `enum Message {
    Quit,
    Write(String),
}

fn show(m: Message) {
    match m {
        Message::Quit => println!("adiós"),
        Message::Write(___) => println!("{text}"),
    }
}`,
          answers: ['text'],
          explain:
            'El patrón `Message::Write(text)` encaja con esa variante y, a la vez, saca su `String` a una variable nueva llamada `text`, que solo existe dentro del brazo.',
        },
        {
          kind: 'choice',
          prompt: '¿Por qué conviene evitar el `_` en un `match` sobre un enum propio?',
          options: [
            'Porque si agregas una variante, el compilador ya no te avisa de los `match` que no la tratan',
            'Porque `_` no funciona con enums',
            'Porque `_` hace el programa más lento',
            'Porque `_` solo sirve con números',
          ],
          answer: 0,
          explain:
            '`_` funciona, pero atrapa también las variantes que agregues en el futuro, en silencio. Nombrando cada variante, el error E0004 te señala cada `match` que hay que actualizar.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `enum Shape {
    Circle(f64),
    Rect { w: f64, h: f64 },
}

fn measure(s: Shape) -> f64 {
    match s {
        Shape::Circle(r) => r * 2.0,
        Shape::Rect { w, h } => w + h,
    }
}

fn main() {
    let a = measure(Shape::Rect { w: 2.0, h: 3.5 });
    println!("{a}");
}`,
          answers: ['5.5'],
          explain: 'El valor es la variante `Rect`, así que gana el segundo brazo, que desarma `w` y `h`: 2.0 + 3.5 = 5.5.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`enum Size {
    Small,
    Large,
}

fn price(s: Size) -> u32 {
    match s {
        Size::Small => 3,
        Size::Large => 5,
    }
}

fn main() {
    println!("{}", price(Large));
}`),
          answer: 13,
          explain:
            'Las variantes viven dentro del enum: hay que escribir `Size::Large`. Sola, `Large` no existe en ese ámbito: E0425, *cannot find value `Large` in this scope*.',
        },
      ],
    },
    {
      id: 'option',
      title: 'Option e if let',
      lesson: `Rust no tiene \`null\`. Cuando un valor puede faltar, se usa el enum \`Option<T>\` de la biblioteca estándar:

\`\`\`rust
enum Option<T> {
    Some(T),
    None,
}
\`\`\`

\`Some\` y \`None\` se usan sin prefijo porque vienen importados. Un \`Option<i32>\` **no es** un \`i32\`: no puedes sumarlo ni usarlo como número hasta comprobar qué variante es. Así el compilador te obliga a pensar en el caso vacío, justo el que se olvida con \`null\`.

\`\`\`rust
fn divide(a: i32, b: i32) -> Option<i32> {
    if b == 0 { None } else { Some(a / b) }
}

fn main() {
    match divide(10, 2) {
        Some(n) => println!("resultado: {n}"),
        None => println!("no se puede dividir por cero"),
    }
    if let Some(n) = divide(7, 0) {
        println!("{n}"); // no se ejecuta
    }
}
\`\`\`

\`if let\` es un \`match\` de un solo brazo: ejecuta el bloque solo si el patrón encaja, y admite un \`else\`. Úsalo cuando solo te interesa un caso.

> \`opt.unwrap_or(0)\` devuelve el valor de dentro o, si es \`None\`, el que le pasas.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn first_even(a: i32, b: i32) -> Option<i32> {
    if a % 2 == 0 {
        Some(a)
    } else if b % 2 == 0 {
        Some(b)
    } else {
        None
    }
}

fn main() {
    match first_even(3, 8) {
        Some(n) => println!("par: {n}"),
        None => println!("ninguno"),
    }
}`,
          options: ['par: 8', 'par: 3', 'ninguno', 'par: Some(8)'],
          answer: 0,
          explain:
            '3 es impar y 8 es par, así que la función devuelve `Some(8)`. El patrón `Some(n)` saca el 8 de dentro: por eso se imprime `8` y no `Some(8)`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let maybe: Option<i32> = Some(5);
    let total = maybe + 1;
    println!("{total}");
}`),
          answer: 2,
          explain:
            '`Option<i32>` y `i32` son tipos distintos: E0369, *cannot add `{integer}` to `Option<i32>`*. Primero hay que sacar el número (con `match`, `if let` o `unwrap_or`) y decidir qué hacer si es `None`.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que solo salude si hay un nombre.',
          code: `fn main() {
    let name: Option<&str> = Some("Ada");
    ___ Some(n) = name {
        println!("Hola, {n}");
    }
}`,
          answers: ['if let'],
          explain:
            '`if let Some(n) = name` ejecuta el bloque solo cuando `name` es `Some`, y deja el valor en `n`. Es más corto que un `match` cuando el caso `None` no hace nada.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let a: Option<u32> = None;
    let b = Some(4);
    println!("{}", a.unwrap_or(10) + b.unwrap_or(10));
}`,
          answers: ['14'],
          explain: '`a` es `None`, así que `unwrap_or` da el valor de reserva, 10. `b` es `Some(4)` y da 4. Total: 14.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`fn main() {
    let x: Option<u8> = Some(3);
    match x {
        Some(v) => println!("{v}"),
    }
}`),
          answer: 2,
          explain:
            'Falta el caso vacío: E0004, *non-exhaustive patterns: `None` not covered*. Aunque aquí `x` sea `Some`, el tipo admite `None`, y el `match` tiene que contemplarlo.',
        },
        {
          kind: 'choice',
          prompt: 'Una función busca un usuario por su id, y puede no encontrarlo. ¿Qué debería devolver?',
          options: ['`Option<User>`', '`User`, o `null` si no está', '`User`, con todos los campos vacíos', '`bool`'],
          answer: 0,
          explain:
            '`Option<User>` deja escrito en la firma que el resultado puede faltar, y quien llama no puede usar el usuario sin mirar antes si es `Some`. En Rust no existe `null`, y un `User` vacío sería una mentira que nadie revisa.',
        },
        {
          kind: 'order',
          prompt: 'Ordena para que el programa compile e imprima `No llegó nada`.',
          lines: lines(`fn main() {
    let input: Option<i32> = None;
    if let Some(n) = input {
        println!("Recibí {n}");
    } else {
        println!("No llegó nada");
    }
}`),
          explain:
            '`if let … else` funciona como un `match` de dos brazos. `n` solo existe dentro del primer bloque, por eso el mensaje que la usa va ahí y el otro, en el `else`.',
        },
      ],
    },
    {
      id: 'jefe-structs-y-enums',
      title: 'Jefe: structs y enums',
      boss: true,
      lesson: `### Repaso

- \`struct\` agrupa campos con nombre. Al crearlo hay que dar todos.
- En un \`impl\`: \`&self\` lee, \`&mut self\` modifica, y \`self\` (sin \`&\`) **consume** la instancia. Sin \`self\`, es una función asociada: \`Tipo::new()\`.
- \`enum\`: una de varias variantes, cada una con sus datos. \`match\` las desarma y no deja olvidar ninguna.
- \`Option<T>\` es \`Some(valor)\` o \`None\`, y no se usa como si fuera el valor. \`if let\` atiende un solo caso.

\`\`\`rust
impl Ticket {
    fn redeem(self) -> String { // consume el ticket
        self.code
    }
}
\`\`\`

> Elegir entre \`&self\`, \`&mut self\` y \`self\` es decidir qué le pasa a la instancia después de la llamada: sigue igual, cambia o deja de existir.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `struct Counter {
    value: i32,
}

impl Counter {
    fn new() -> Self {
        Counter { value: 0 }
    }

    fn add(&mut self, n: i32) {
        self.value += n;
    }

    fn get(&self) -> i32 {
        self.value
    }
}

fn main() {
    let mut c = Counter::new();
    c.add(5);
    c.add(-2);
    println!("{}", c.get());
}`,
          answers: ['3'],
          explain: 'Empieza en 0, suma 5 y luego −2: queda en 3. `add` necesita `&mut self` porque cambia el campo; `get` solo lo lee.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `enum Pet {
    Dog(String),
    Cat(String),
    Fish,
}

fn name(p: &Pet) -> Option<&String> {
    match p {
        Pet::Dog(n) | Pet::Cat(n) => Some(n),
        Pet::Fish => None,
    }
}

fn main() {
    let a = Pet::Fish;
    let b = Pet::Cat(String::from("Michi"));
    println!("{:?} {:?}", name(&a), name(&b));
}`,
          options: ['None Some("Michi")', 'None Michi', '"" Some("Michi")', 'No compila: Option no se puede imprimir'],
          answer: 0,
          hint: '`{:?}` muestra la variante de `Option` y, dentro, el texto con comillas.',
          explain:
            'Un pez no tiene nombre: `None`. El gato encaja en `Pet::Dog(n) | Pet::Cat(n)` y da `Some(&"Michi")`. `Option` se imprime con `{:?}`, y el formato *Debug* muestra el texto entre comillas.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`struct Ticket {
    code: String,
}

impl Ticket {
    fn redeem(self) -> String {
        self.code
    }
}

fn main() {
    let t = Ticket { code: String::from("A1") };
    let c = t.redeem();
    println!("{c} {}", t.code);
}`),
          hint: '¿Qué recibe `redeem`: `&self` o `self`?',
          answer: 13,
          explain:
            '`redeem` recibe `self` sin `&`: se queda con el ticket entero, que es lo que se busca (un ticket canjeado no debería poder volver a usarse). Después, `t` ya no vale: E0382, *borrow of moved value: `t`*.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo que devuelve la función asociada.',
          code: `struct Temp {
    celsius: f64,
}

impl Temp {
    fn from_fahrenheit(f: f64) -> ___ {
        Temp { celsius: (f - 32.0) * 5.0 / 9.0 }
    }
}`,
          answers: ['Self', 'Temp'],
          caseSensitive: true,
          explain:
            'Devuelve una instancia nueva: `Self` (o `Temp`, que dentro del `impl` es lo mismo). Ojo con las mayúsculas: `Self` es el tipo, `self` es la instancia.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let scores = [Some(7), None, Some(3)];
    let mut total = 0;
    for s in scores {
        if let Some(v) = s {
            total += v;
        } else {
            total -= 1;
        }
    }
    println!("{total}");
}`,
          options: ['9', '10', '11', 'No compila: None no es un número'],
          answer: 0,
          explain: 'Suma 7, resta 1 por el `None` y suma 3: 7 − 1 + 3 = 9. El `else` de `if let` atiende todo lo que no encajó.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`enum Event {
    Click { x: i32, y: i32 },
    Key(char),
}

fn main() {
    let e = Event::Key("a");
    if let Event::Key(c) = e {
        println!("{c}");
    }
}`),
          answer: 6,
          explain:
            '`Key` lleva un `char`, y `"a"` (comillas dobles) es un `&str`: E0308, *mismatched types*. Con comillas simples, `\'a\'`, compila.',
        },
        {
          kind: 'order',
          prompt: 'Ordena el método: si no alcanza el saldo, devuelve `false` sin tocar nada.',
          lines: lines(`impl Wallet {
    fn spend(&mut self, amount: u32) -> bool {
        if amount > self.balance {
            return false;
        }
        self.balance -= amount;
        true
    }
}`),
          explain:
            'Primero se comprueba y se sale temprano con `return false`. Solo después se descuenta: si restaras antes, un `u32` que baja de cero entraría en pánico. `true`, sin `;`, es lo que devuelve el camino feliz.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué firma permite llamar a `c.reset()` dejando el contador en 0, y seguir usando `c` después?',
          options: ['`fn reset(&mut self)`', '`fn reset(&self)`', '`fn reset(self)`', '`fn reset()`'],
          answer: 0,
          explain:
            'Para modificar hace falta `&mut self`. Con `&self` no podría cambiar el campo; con `self` consumiría `c` y ya no podrías usarla; y sin `self` sería una función asociada, sin instancia que reiniciar.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `enum Op {
    Add(i32),
    Mul(i32),
    Reset,
}

fn apply(value: i32, op: Op) -> i32 {
    match op {
        Op::Add(n) => value + n,
        Op::Mul(n) => value * n,
        Op::Reset => 0,
    }
}

fn main() {
    let v = apply(apply(apply(2, Op::Mul(5)), Op::Reset), Op::Add(4));
    println!("{v}");
}`,
          answers: ['4'],
          explain: 'De dentro hacia fuera: 2 × 5 = 10, `Reset` lo deja en 0, y sumar 4 da 4.',
        },
      ],
    },
  ],
};

const errores: World = {
  id: 'errores',
  title: 'Errores',
  description: '`panic!`, `Result`, `unwrap`, el operador `?` y tus propios tipos de error: fallar con elegancia.',
  levels: [
    {
      id: 'panic-y-result',
      title: 'panic! y Result',
      lesson: `Rust separa dos clases de errores:

- **Irrecuperables**: un bug, algo que nunca debería pasar. \`panic!("mensaje")\` detiene el programa. Leer fuera de rango o dividir un entero por cero también provocan un pánico.
- **Recuperables**: algo que puede salir mal y es normal, como un archivo que no existe o un texto que no es un número. Para eso está \`Result<T, E>\`.

\`\`\`rust
enum Result<T, E> {
    Ok(T),
    Err(E),
}
\`\`\`

\`Ok\` lleva el valor bueno; \`Err\`, la descripción del error. Como con \`Option\`, no puedes usar el valor sin mirar antes qué variante es:

\`\`\`rust
fn main() {
    match "42".parse::<i32>() {
        Ok(n) => println!("doble: {}", n * 2),
        Err(e) => println!("no es un número: {e}"),
    }
}
\`\`\`

(El \`::<i32>\` le dice a \`parse\` a qué tipo convertir.)

Para prototipos hay atajos: \`.unwrap()\` devuelve el valor de \`Ok\` o entra en pánico si es \`Err\`, y \`.expect("mensaje")\` hace lo mismo con un mensaje tuyo. Son cómodos, pero cada uno es un pánico esperando su momento.

> Si vas a usar uno, prefiere \`expect\`: cuando falle, el mensaje dirá *qué* esperabas.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let r: Result<i32, String> = Err(String::from("sin conexión"));
    match r {
        Ok(v) => println!("valor {v}"),
        Err(e) => println!("error: {e}"),
    }
}`,
          options: ['error: sin conexión', 'valor 0', 'Entra en pánico: sin conexión', 'error: Err("sin conexión")'],
          answer: 0,
          explain:
            '`r` es la variante `Err`, así que encaja el segundo brazo, y el patrón `Err(e)` saca el texto de dentro. Un `Err` no entra en pánico por sí solo: es un valor más, que decides cómo tratar.',
        },
        {
          kind: 'input',
          prompt: 'Completa para devolver el resultado bueno.',
          code: `fn half(n: i32) -> Result<i32, String> {
    if n % 2 != 0 {
        return Err(format!("{n} es impar"));
    }
    ___(n / 2)
}`,
          answers: ['Ok'],
          caseSensitive: true,
          explain:
            'La función promete un `Result`, así que el valor bueno va envuelto en `Ok`. Devolver `n / 2` solo sería un `i32` y no compilaría.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa con este programa?',
          code: `fn main() {
    let n: i32 = "doce".parse().unwrap();
    println!("{n}");
}`,
          options: [
            'Compila, pero al ejecutar entra en pánico: "doce" no es un número',
            'No compila',
            'Imprime 12',
            'Imprime 0',
          ],
          answer: 0,
          explain:
            '`parse` devuelve `Err` porque `"doce"` no son dígitos, y `unwrap` sobre un `Err` entra en pánico: *called `Result::unwrap()` on an `Err` value: ParseIntError { kind: InvalidDigit }*. El compilador no puede saberlo de antemano: el texto se revisa al ejecutar.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let a: i32 = "7".parse().unwrap();
    let b = "x".parse::<i32>().unwrap_or(0);
    println!("{}", a + b);
}`,
          answers: ['7'],
          explain:
            '`"7"` se convierte bien. `"x"` falla, pero `unwrap_or(0)` cambia el `Err` por 0 en lugar de entrar en pánico. 7 + 0 = 7.',
        },
        {
          kind: 'choice',
          prompt: 'Tu función lee la edad que escribe una persona. Si escribe letras, ¿qué conviene hacer?',
          options: [
            'Devolver un `Err`: es un error esperable',
            'Llamar a `panic!`: los datos son inválidos',
            'Devolver 0',
            'Usar `unwrap` y confiar en la persona',
          ],
          answer: 0,
          explain:
            'Que alguien escriba mal es normal, no un bug: se devuelve un `Result` y quien llama decide (volver a preguntar, mostrar un aviso). `panic!` es para lo que no debería pasar nunca, y 0 sería una edad inventada.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let n = "5".parse::<i32>();
    println!("{}", n * 2);
}`),
          answer: 2,
          explain:
            '`n` es un `Result<i32, ParseIntError>`, no un número: E0369, *cannot multiply `Result<i32, ParseIntError>` by `{integer}`*. Hay que sacar el valor primero, con `match`, `unwrap` o `?`.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que, si falla, el pánico diga `falta el puerto`.',
          code: `let port: u16 = "8080".parse().___("falta el puerto");`,
          answers: ['expect'],
          explain:
            '`expect` es un `unwrap` con mensaje propio. Si algún día falla, el mensaje explica qué se esperaba, en vez de un error genérico.',
        },
      ],
    },
    {
      id: 'operador-interrogacion',
      title: 'El operador ?',
      lesson: `Cuando una función llama a varias cosas que pueden fallar, escribir un \`match\` para cada una cansa. El operador \`?\` lo resume: si el \`Result\` es \`Ok\`, saca el valor y sigue; si es \`Err\`, **devuelve ese error** de la función en ese mismo momento.

\`\`\`rust
use std::num::ParseIntError;

fn sum(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let x: i32 = a.parse()?;
    let y: i32 = b.parse()?;
    Ok(x + y)
}
\`\`\`

Por eso \`?\` solo se puede usar dentro de una función que devuelve \`Result\` (o \`Option\`): tiene que haber adónde devolver el error. Y el error tiene que poder convertirse al tipo de error de la función.

\`main\` también puede devolver un \`Result\`. Si devuelve \`Err\`, el programa muestra el error y termina con un código de fallo:

\`\`\`rust
fn main() -> Result<(), ParseIntError> {
    let total = sum("4", "5")?;
    println!("{total}");
    Ok(())
}
\`\`\`

\`Ok(())\` quiere decir "terminó bien y no hay nada que devolver": \`()\` es el valor vacío.

> \`?\` también sirve con \`Option\`: en una función que devuelve \`Option\`, un \`None\` sale de la función al instante.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `use std::num::ParseIntError;

fn sum(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let x: i32 = a.parse()?;
    let y: i32 = b.parse()?;
    Ok(x + y)
}

fn main() {
    println!("{:?}", sum("3", "4"));
}`,
          answers: ['Ok(7)'],
          explain:
            'Los dos textos se convierten bien, así que cada `?` deja pasar su número y la función devuelve `Ok(7)`. Con `{:?}` se ve la variante, no solo el número.',
        },
        {
          kind: 'choice',
          prompt: 'Con la misma función `sum`, ¿qué devuelve `sum("3", "cuatro")`?',
          code: `fn sum(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let x: i32 = a.parse()?;
    let y: i32 = b.parse()?;
    Ok(x + y)
}`,
          options: [
            'Un `Err` con el error de `"cuatro"`: el segundo `?` sale de la función',
            '`Ok(3)`: ignora lo que no puede leer',
            'Entra en pánico en el segundo `parse`',
            '`Ok(0)`',
          ],
          answer: 0,
          explain:
            'El primer `parse` da `Ok(3)` y sigue. El segundo da `Err`, y el `?` devuelve ese error en el acto: la línea `Ok(x + y)` no llega a ejecutarse. `?` nunca entra en pánico: pasa el problema a quien llamó.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let n: i32 = "10".parse()?;
    println!("{n}");
}`),
          answer: 1,
          explain:
            'Este `main` devuelve `()`, así que el `?` no tiene adónde devolver un error: E0277, *the `?` operator can only be used in a function that returns `Result` or `Option`*. Se arregla haciendo que `main` devuelva un `Result`.',
        },
        {
          kind: 'input',
          prompt: 'Completa la última línea de `main`.',
          code: `use std::num::ParseIntError;

fn main() -> Result<(), ParseIntError> {
    let n: i32 = "10".parse()?;
    println!("{n}");
    ___
}`,
          answers: ['Ok(())', 'return Ok(());', 'return Ok(())'],
          caseSensitive: true,
          explain:
            '`main` promete un `Result<(), …>`, así que al terminar bien devuelve `Ok(())`: la variante buena con el valor vacío dentro. Sin esa línea, el cuerpo valdría `()` y no compilaría.',
        },
        {
          kind: 'choice',
          prompt: 'Dentro de una función que devuelve `Result`, ¿a qué equivale `let x = f()?;`?',
          options: [
            '`let x = match f() { Ok(v) => v, Err(e) => return Err(e.into()) };`',
            '`let x = f().unwrap();`',
            '`let x = match f() { Ok(v) => v, Err(_) => 0 };`',
            '`let x = match f() { Ok(v) => v, Err(e) => panic!("{e}") };`',
          ],
          answer: 0,
          explain:
            '`?` saca el valor de `Ok` o hace un `return` temprano con el error. Antes de devolverlo lo convierte con `into()` (el trait `From`), por eso puede pasar un error de un tipo a otro compatible. No entra en pánico ni inventa un valor.',
        },
        {
          kind: 'order',
          prompt: 'Ordena el programa para que imprima `42`.',
          lines: lines(`fn main() -> Result<(), std::num::ParseIntError> {
    let text = "21";
    let n: i32 = text.parse()?;
    let double = n * 2;
    println!("{double}");
    Ok(())
}`),
          explain:
            'Cada línea usa la anterior: el texto, el número, el doble. `Ok(())` va al final porque es el valor que devuelve `main` cuando todo salió bien.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn first_upper(s: &str) -> Option<char> {
    let c = s.chars().next()?;
    Some(c.to_ascii_uppercase())
}

fn main() {
    println!("{:?} {:?}", first_upper("rust"), first_upper(""));
}`,
          options: ["Some('R') None", "'R' None", "Some('R') Some(' ')", 'Entra en pánico con el texto vacío'],
          answer: 0,
          explain:
            '`next()` devuelve un `Option<char>`. Con `"rust"` es `Some(\'r\')`, y la función sigue. Con `""` es `None`, y el `?` sale de la función devolviendo `None`.',
        },
      ],
    },
    {
      id: 'errores-propios',
      title: 'Tus propios errores',
      lesson: `Un \`String\` como error sirve para empezar, pero quien llama a tu función no puede distinguir *qué* falló sin leer el texto. Lo idiomático es un enum con una variante por cada cosa que puede salir mal:

\`\`\`rust
#[derive(Debug)]
enum WithdrawError {
    InsufficientFunds { missing: u32 },
    AccountLocked,
}

fn withdraw(balance: u32, amount: u32, locked: bool) -> Result<u32, WithdrawError> {
    if locked {
        return Err(WithdrawError::AccountLocked);
    }
    if amount > balance {
        return Err(WithdrawError::InsufficientFunds { missing: amount - balance });
    }
    Ok(balance - amount)
}
\`\`\`

Quien llama decide qué hacer con cada caso usando \`match\`, y el compilador le avisa si olvida alguno.

\`#[derive(Debug)]\` le da al enum un formato \`{:?}\` automático (lo verás a fondo en el último mundo). Hace falta, por ejemplo, para que \`unwrap\` pueda mostrar el error o para devolverlo desde \`main\`.

Para convertir un error ajeno en uno tuyo está \`.map_err(…)\`: transforma el \`Err\` y deja pasar el \`Ok\`.

\`\`\`rust
let n: u32 = text.parse().map_err(|_| MyError::NotANumber)?;
\`\`\`

\`|_| …\` es una función anónima (una *closure*) que ignora el error original. Las verás en el mundo de colecciones.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `#[derive(Debug)]
enum WithdrawError {
    InsufficientFunds { missing: u32 },
    AccountLocked,
}

fn withdraw(balance: u32, amount: u32) -> Result<u32, WithdrawError> {
    if amount > balance {
        return Err(WithdrawError::InsufficientFunds { missing: amount - balance });
    }
    Ok(balance - amount)
}

fn main() {
    println!("{:?}", withdraw(50, 80));
}`,
          options: [
            'Err(InsufficientFunds { missing: 30 })',
            'Err(WithdrawError::InsufficientFunds { missing: 30 })',
            'Err(30)',
            'Ok(-30)',
          ],
          answer: 0,
          explain:
            'Faltan 30, así que la función devuelve ese `Err`. El *Debug* derivado muestra la variante con sus campos, sin el nombre del enum delante. Y `Ok(-30)` es imposible: un `u32` no tiene negativos.',
        },
        {
          kind: 'choice',
          prompt: '¿Por qué no compila?',
          code: `enum AppError {
    NotFound,
}

fn main() -> Result<(), AppError> {
    Err(AppError::NotFound)
}`,
          options: [
            'A `AppError` le falta `#[derive(Debug)]`: `main` tiene que poder mostrar el error',
            '`main` no puede devolver un `Result`',
            'Falta un `Ok(())` al final',
            'Un enum de error tiene que llamarse `Error`',
          ],
          answer: 0,
          explain:
            'Cuando `main` devuelve `Err`, Rust imprime el error con su formato *Debug*, así que el tipo tiene que implementarlo: E0277, *`AppError` doesn\'t implement `Debug`*. Con `#[derive(Debug)]` encima del enum, compila.',
        },
        {
          kind: 'input',
          prompt: 'Completa para convertir el error de `parse` en `InputError::NotANumber`.',
          code: `#[derive(Debug)]
enum InputError {
    NotANumber,
    TooBig,
}

fn read_level(text: &str) -> Result<u8, InputError> {
    let n: u8 = text.parse().___(|_| InputError::NotANumber)?;
    if n > 10 {
        return Err(InputError::TooBig);
    }
    Ok(n)
}`,
          answers: ['map_err'],
          explain:
            '`map_err` cambia el error de `parse` (un `ParseIntError`) por tu variante, y así el `?` devuelve un `InputError`, que es lo que promete la firma.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `#[derive(Debug)]
enum LoginError {
    WrongPassword,
    UnknownUser(String),
}

fn login(user: &str, pass: &str) -> Result<String, LoginError> {
    if user != "ana" {
        return Err(LoginError::UnknownUser(user.to_string()));
    }
    if pass != "1234" {
        return Err(LoginError::WrongPassword);
    }
    Ok(format!("Hola, {user}"))
}

fn main() {
    match login("leo", "1234") {
        Ok(msg) => println!("{msg}"),
        Err(LoginError::WrongPassword) => println!("Contraseña incorrecta"),
        Err(LoginError::UnknownUser(u)) => println!("No existe {u}"),
    }
}`,
          answers: ['No existe leo'],
          explain:
            '`leo` no es `ana`, así que la función devuelve `UnknownUser("leo")`. Los patrones se anidan: `Err(LoginError::UnknownUser(u))` mira el `Err`, la variante y saca el nombre, todo en un brazo.',
        },
        {
          kind: 'choice',
          prompt: '¿Por qué un enum de error es mejor que un `String`?',
          options: [
            'Quien llama puede hacer `match` sobre cada caso, y el compilador revisa que no falte ninguno',
            'Siempre ocupa menos memoria',
            'Un `String` no puede ir dentro de `Err`',
            'Porque `?` solo funciona con enums',
          ],
          answer: 0,
          explain:
            'Con un `String`, distinguir los errores obliga a comparar textos, y un cambio de redacción rompe el programa sin aviso. Con un enum, cada caso es un tipo que el compilador conoce y revisa.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`#[derive(Debug)]
enum ConfigError {
    Missing(String),
    Invalid,
}

fn load(key: &str) -> Result<String, ConfigError> {
    if key.is_empty() {
        return Err(ConfigError::Invalid);
    }
    Err(ConfigError::Missing)
}`),
          answer: 10,
          explain:
            '`Missing` lleva un `String`, y sin él no es un valor del enum: es una función que todavía espera su argumento. E0308, *mismatched types*. Se arregla con `ConfigError::Missing(key.to_string())`.',
        },
      ],
    },
    {
      id: 'jefe-errores',
      title: 'Jefe: errores',
      boss: true,
      lesson: `### Repaso

- \`panic!\` es para bugs: lo que no debería pasar nunca. \`Result<T, E>\` es para lo que puede salir mal.
- \`unwrap\` y \`expect\` sacan el valor o entran en pánico. \`unwrap_or(x)\` da un valor de reserva.
- \`?\` saca el valor de \`Ok\` (o de \`Some\`) y, si no, devuelve el error a quien llamó. Solo se usa en funciones que devuelven \`Result\` u \`Option\`.
- \`main\` puede devolver \`Result<(), E>\` y terminar con \`Ok(())\`.
- Un enum de error con \`#[derive(Debug)]\` y \`map_err\` para traducir errores ajenos.

\`\`\`rust
fn parse_age(s: &str) -> Result<u8, String> {
    let n: u8 = s.parse().map_err(|_| format!("'{s}' no es una edad"))?;
    Ok(n)
}
\`\`\`

> Una regla práctica: en una biblioteca, devuelve \`Result\` y deja decidir a quien llama. \`unwrap\` queda para pruebas y para lo que sabes que no puede fallar.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn check_age(age: i32) -> Result<i32, String> {
    if age < 0 {
        Err(String::from("edad negativa"))
    } else {
        Ok(age)
    }
}

fn main() {
    for a in [30, -1] {
        match check_age(a) {
            Ok(v) => println!("ok {v}"),
            Err(e) => println!("{e}"),
        }
    }
}`,
          options: [
            '`ok 30` y luego `edad negativa`',
            '`ok 30` y luego entra en pánico',
            '`ok 30` y luego `ok -1`',
            'No compila: faltan los `return`',
          ],
          answer: 0,
          explain:
            'El `if`/`else` es la última expresión de la función, así que sus ramas son lo que devuelve: no hace falta `return`. Con 30 da `Ok`; con −1, `Err`, que el `match` imprime sin pánico.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que, si el primer texto no es un número, la función devuelva ese error.',
          code: `fn total(a: &str, b: &str) -> Result<u32, std::num::ParseIntError> {
    let x: u32 = a.parse()___;
    let y: u32 = b.parse()?;
    Ok(x + y)
}`,
          answers: ['?'],
          explain: 'El `?` saca el número del `Ok` o, si hay `Err`, sale de la función devolviéndolo. Así `x` es un `u32` y no un `Result`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn read(text: &str) -> Result<i32, String> {
    let n: i32 = text.parse()?;
    Ok(n * 2)
}`),
          answer: 1,
          explain:
            '`parse` falla con un `ParseIntError`, pero la función promete errores de tipo `String`, y `?` no sabe convertir uno en otro: E0277, *`?` couldn\'t convert the error to `String`*. Se arregla con `text.parse().map_err(|e| e.to_string())?`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa al ejecutarlo?',
          code: `fn main() {
    let v: Option<i32> = None;
    println!("antes");
    let x = v.unwrap();
    println!("después {x}");
}`,
          options: [
            'Imprime `antes` y entra en pánico en el `unwrap`',
            'No compila: `unwrap` no existe en `Option`',
            'Imprime `antes` y `después 0`',
            'Entra en pánico antes de imprimir nada',
          ],
          answer: 0,
          explain:
            'El programa compila: el compilador no sigue los valores al ejecutar. La primera línea se imprime y, al llegar al `unwrap` sobre `None`, entra en pánico: *called `Option::unwrap()` on a `None` value*.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn last_digit(s: &str) -> Option<u32> {
    let c = s.chars().last()?;
    c.to_digit(10)
}

fn main() {
    let a = last_digit("abc7").unwrap_or(0);
    let b = last_digit("").unwrap_or(1);
    let c = last_digit("12x").unwrap_or(2);
    println!("{a}{b}{c}");
}`,
          answers: ['712'],
          hint: '`to_digit(10)` devuelve `None` si el carácter no es un dígito.',
          explain:
            '`"abc7"` termina en el dígito 7. `""` no tiene último carácter: el `?` devuelve `None` y queda el 1. `"12x"` termina en `x`, que no es dígito: `to_digit` da `None` y queda el 2.',
        },
        {
          kind: 'order',
          prompt: 'Ordena la función para que no divida nunca por cero.',
          lines: lines(`fn divide(a: i32, b: i32) -> Result<i32, String> {
    if b == 0 {
        return Err(String::from("división por cero"));
    }
    Ok(a / b)
}`),
          explain:
            'Primero el caso de error, con un `return` temprano; después, el camino feliz como última expresión. Dividir un entero por cero entraría en pánico, así que se comprueba antes.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuál es la diferencia entre `unwrap` y `?`?',
          options: [
            '`unwrap` entra en pánico si hay error; `?` devuelve el error a quien llamó',
            'Ninguna: `?` es una forma corta de `unwrap`',
            '`?` entra en pánico; `unwrap` devuelve el error',
            '`unwrap` solo existe en `Option` y `?` solo en `Result`',
          ],
          answer: 0,
          explain:
            'Los dos sacan el valor bueno, pero ante un error `unwrap` detiene el programa y `?` pasa el problema hacia arriba. Los dos funcionan con `Option` y con `Result`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn add(a: &str, b: &str) -> Result<i32, std::num::ParseIntError> {
    let x: i32 = a.parse()?;
    let y: i32 = b.parse()?;
    x + y
}`),
          answer: 3,
          explain:
            'La función promete un `Result`, y `x + y` es un `i32`: E0308, *mismatched types*. El compilador sugiere envolverlo: `Ok(x + y)`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `#[derive(Debug)]
enum ParseError {
    Empty,
    BadNumber,
}

fn parse(s: &str) -> Result<i32, ParseError> {
    if s.is_empty() {
        return Err(ParseError::Empty);
    }
    s.parse().map_err(|_| ParseError::BadNumber)
}

fn main() {
    println!("{:?} {:?} {:?}", parse("8"), parse(""), parse("ocho"));
}`,
          options: [
            'Ok(8) Err(Empty) Err(BadNumber)',
            'Ok(8) Err(ParseError::Empty) Err(ParseError::BadNumber)',
            '8 Empty BadNumber',
            'Ok(8) Err(Empty) y luego entra en pánico',
          ],
          answer: 0,
          explain:
            '`"8"` se convierte bien. `""` sale temprano con `Empty`. `"ocho"` falla en `parse`, y `map_err` cambia ese error por `BadNumber`. Ninguno entra en pánico: todos son valores `Result`.',
        },
      ],
    },
  ],
};

const colecciones: World = {
  id: 'colecciones',
  title: 'Colecciones e iteradores',
  description: '`Vec`, `HashMap` y la cadena de iteradores: `map`, `filter`, `sum`, `collect` y las closures que los mueven.',
  levels: [
    {
      id: 'vec',
      title: 'Vec',
      lesson: `\`Vec<T>\` es una lista que crece: guarda valores de un mismo tipo, uno detrás de otro.

\`\`\`rust
let mut scores: Vec<i32> = Vec::new();
scores.push(10);
scores.push(25);
let more = vec![1, 2, 3]; // la macro vec! lo crea con valores

println!("{}", scores[1]);            // 25
println!("{:?}", scores.get(5));      // None
println!("{} {:?}", more.len(), more); // 3 [1, 2, 3]

for s in &scores {
    println!("{s}");
}
\`\`\`

Hay dos formas de leer un elemento:

- \`v[i]\` devuelve el elemento, y **entra en pánico** si \`i\` está fuera de rango.
- \`v.get(i)\` devuelve un \`Option<&T>\`: \`Some(&valor)\` o \`None\`. No falla nunca: te obliga a pensar en el caso vacío.

Usa \`[i]\` cuando sabes que el índice existe, y \`get\` cuando viene de fuera (de una persona, de un cálculo).

Recorre con \`for x in &v\` para **prestar** el vector. Con \`for x in v\`, sin \`&\`, el bucle se queda con él y después ya no puedes usarlo.

> Los índices son de tipo \`usize\`, no \`i32\`: un índice nunca es negativo.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let mut v = Vec::new();
    v.push(3);
    v.push(5);
    v.push(8);
    println!("{}", v[0] + v[2]);
}`,
          answers: ['11'],
          explain:
            'Los índices empiezan en 0: `v[0]` es 3 y `v[2]` es 8. Fíjate en que `Vec::new()` no dice el tipo: Rust lo deduce del primer `push`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let v = vec![10, 20, 30];
    println!("{:?}", v.get(3));
}`,
          options: ['None', 'Some(30)', 'Entra en pánico: índice fuera de rango', '0'],
          answer: 0,
          explain:
            'Los índices válidos son 0, 1 y 2. `get(3)` no falla: devuelve `None`. Con `v[3]`, en cambio, el programa entraría en pánico.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa con este programa?',
          code: `fn main() {
    let v = vec![10, 20, 30];
    println!("{}", v[3]);
}`,
          options: [
            'Compila, pero al ejecutar entra en pánico: índice fuera de rango',
            'Imprime `None`',
            'No compila',
            'Imprime 30',
          ],
          answer: 0,
          explain:
            'El largo de un `Vec` se conoce al ejecutar, no al compilar. Al leer `v[3]`, Rust comprueba el índice y entra en pánico: *index out of bounds: the len is 3 but the index is 3*. Nunca lee memoria que no es suya.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let names = vec![String::from("Ana"), String::from("Leo")];
    for n in names {
        println!("{n}");
    }
    println!("{}", names.len());
}`),
          answer: 5,
          explain:
            '`for n in names` mueve el vector al bucle, que lo consume elemento por elemento. Después, `names` ya no existe: E0382. Con `for n in &names` el bucle solo lo toma prestado.',
        },
        {
          kind: 'input',
          prompt: 'Completa para agregar `"leche"` al final de la lista.',
          code: `fn main() {
    let mut list = vec!["pan"];
    list.___("leche");
    println!("{list:?}");
}`,
          answers: ['push'],
          explain: '`push` agrega al final, y por eso la lista tiene que ser `mut`. El programa imprime `["pan", "leche"]`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut v = vec![1, 2, 3];
    for x in &v {
        if *x == 2 {
            v.push(4);
        }
    }
}`),
          answer: 4,
          explain:
            'El `for` tiene prestado `v` mientras lo recorre, y `push` pide un préstamo mutable: E0502. Es una protección real: `push` puede mover los elementos a otra zona de memoria y dejar al bucle leyendo memoria liberada, un error clásico en C++.',
        },
        {
          kind: 'order',
          prompt: 'Ordena para que imprima `18 2`.',
          lines: lines(`fn main() {
    let mut temps = Vec::new();
    temps.push(18);
    temps.push(22);
    let first = temps[0];
    println!("{first} {}", temps.len());
}`),
          explain:
            'El vector se crea vacío y se llena en orden: 18 queda en el índice 0. `first` se lee después de los `push`; como `i32` es `Copy`, es una copia y no un préstamo.',
        },
      ],
    },
    {
      id: 'hashmap',
      title: 'HashMap',
      lesson: `\`HashMap<K, V>\` guarda pares clave → valor. Hay que importarlo desde la biblioteca estándar:

\`\`\`rust
use std::collections::HashMap;

fn main() {
    let mut stock = HashMap::new();
    stock.insert("manzana", 3);
    stock.insert("pera", 5);
    stock.insert("manzana", 7); // reemplaza el 3

    match stock.get("pera") {
        Some(n) => println!("peras: {n}"),
        None => println!("no hay peras"),
    }

    let mut counts = HashMap::new();
    for word in "uno dos uno".split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }
    println!("{:?}", counts.get("uno")); // Some(2)
}
\`\`\`

- \`insert\` agrega una clave o **reemplaza** su valor.
- \`get\` devuelve un \`Option<&V>\`, porque la clave puede no estar.
- \`entry(clave).or_insert(inicial)\` devuelve una referencia mutable al valor, y lo crea si no existía. Con \`*\` modificas ese valor: es la forma idiomática de contar.

Un \`HashMap\` **no guarda orden**: si lo recorres o lo imprimes entero, el orden puede cambiar de una ejecución a otra.

> Si la clave es un \`String\`, al insertarla el mapa se queda con ella: se mueve.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `use std::collections::HashMap;

fn main() {
    let mut ages = HashMap::new();
    ages.insert("Ana", 30);
    ages.insert("Leo", 25);
    ages.insert("Ana", 31);
    println!("{} {}", ages["Ana"], ages.len());
}`,
          answers: ['31 2'],
          explain:
            'El segundo `insert` con `"Ana"` reemplaza el valor: queda 31. Las claves no se repiten, así que hay 2 entradas. `ages["Ana"]` entra en pánico si la clave no existe; `get` no.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `use std::collections::HashMap;

fn main() {
    let mut prices = HashMap::new();
    prices.insert("café", 2);
    println!("{:?}", prices.get("té"));
}`,
          options: ['None', 'Entra en pánico: la clave no existe', '0', 'Some(0)'],
          answer: 0,
          explain: '`get` devuelve un `Option`: `None` si la clave no está. No inventa un valor ni entra en pánico.',
        },
        {
          kind: 'input',
          prompt: 'Completa para contar cuántas veces aparece cada letra.',
          code: `use std::collections::HashMap;

fn main() {
    let mut counts = HashMap::new();
    for c in "banana".chars() {
        *counts.___(c).or_insert(0) += 1;
    }
    println!("{:?}", counts.get(&'a'));
}`,
          answers: ['entry'],
          explain:
            '`entry(c)` busca la letra; `or_insert(0)` la crea con 0 si no estaba y devuelve una referencia mutable al contador, que `*… += 1` incrementa. Imprime `Some(3)`.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `use std::collections::HashMap;

fn main() {
    let text = "el gato y el perro y el pez";
    let mut counts = HashMap::new();
    for w in text.split_whitespace() {
        *counts.entry(w).or_insert(0) += 1;
    }
    println!("{} {}", counts["el"], counts["y"]);
}`,
          answers: ['3 2'],
          explain: '`el` aparece tres veces y `y`, dos. Cada palabra nueva entra con 0 y cada aparición le suma 1.',
        },
        {
          kind: 'choice',
          prompt: '¿En qué orden imprime las claves?',
          code: `use std::collections::HashMap;

fn main() {
    let mut m = HashMap::new();
    m.insert("a", 1);
    m.insert("b", 2);
    m.insert("c", 3);
    for (k, v) in &m {
        println!("{k}={v}");
    }
}`,
          options: [
            'En cualquier orden: `HashMap` no guarda el orden',
            'a, b, c: el orden en que se insertaron',
            'c, b, a: el último primero',
            'Siempre en orden alfabético',
          ],
          answer: 0,
          explain:
            'Un `HashMap` reparte las claves según su *hash*, y Rust además usa una semilla al azar en cada ejecución. Si necesitas las claves ordenadas, usa `BTreeMap`. (El `(k, v)` del `for` desarma cada par en clave y valor.)',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`use std::collections::HashMap;

fn main() {
    let mut owners = HashMap::new();
    let car = String::from("Fiat");
    owners.insert(car, String::from("Ana"));
    println!("{car}");
}`),
          answer: 6,
          explain:
            '`insert` se queda con la clave: el `String` de `car` se mueve al mapa, que pasa a ser su dueño. Usarlo después es E0382. Si lo necesitas, inserta `car.clone()`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué hace `*m.entry(k).or_insert(0) += 1` cuando `k` no está en el mapa?',
          options: [
            'Inserta `k` con 0 y le suma 1: queda en 1',
            'Entra en pánico porque la clave no existe',
            'No hace nada',
            'Inserta `k` con 1 y le suma 1: queda en 2',
          ],
          answer: 0,
          explain:
            '`or_insert(0)` crea la entrada con el valor inicial y devuelve una referencia a él; el `+= 1` se aplica después. Si `k` ya estaba, solo suma.',
        },
      ],
    },
    {
      id: 'iteradores',
      title: 'Iteradores y closures',
      lesson: `Un **iterador** produce valores de a uno. \`v.iter()\` recorre un vector prestándolo, y sobre él puedes encadenar adaptadores:

\`\`\`rust
let nums = vec![1, 2, 3, 4, 5, 6];
let total: i32 = nums
    .iter()
    .filter(|n| *n % 2 == 0) // 2, 4, 6
    .map(|n| n * 10)         // 20, 40, 60
    .sum();                  // 120

let factor = 3;
let scaled: Vec<i32> = nums.iter().map(|n| n * factor).collect();
\`\`\`

- \`map\` transforma cada elemento; \`filter\` deja pasar los que cumplen la condición.
- \`sum\` y \`collect\` **consumen** el iterador y producen el resultado. \`collect\` necesita saber qué construir: por eso la anotación \`Vec<i32>\`.
- Los adaptadores son **perezosos**: un \`map\` solo no hace nada hasta que algo consume el iterador.
- \`iter()\` presta los elementos; \`into_iter()\` consume el vector y entrega los elementos mismos.

Lo que va entre barras, \`|n| n * factor\`, es una **closure**: una función anónima. A diferencia de una \`fn\`, puede usar las variables de alrededor, como \`factor\`: las **captura**. Por defecto las captura prestadas, de la forma más ligera que le baste; con \`move |n| …\` se queda con ellas.

> \`filter\` recibe una referencia a cada elemento, por eso aparece el \`*\` en \`*n % 2\`.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let v = vec![1, 2, 3, 4];
    let total: i32 = v.iter().map(|x| x * 2).sum();
    println!("{total}");
}`,
          answers: ['20'],
          explain: '`map` dobla cada número (2, 4, 6, 8) y `sum` los suma: 20. El vector original queda intacto porque `iter()` solo lo presta.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let words = vec!["sol", "luna", "mar", "estrella"];
    let long: Vec<&str> = words.into_iter().filter(|w| w.len() > 3).collect();
    println!("{long:?}");
}`,
          options: ['["luna", "estrella"]', '["sol", "mar"]', '[4, 8]', '["luna", "mar", "estrella"]'],
          answer: 0,
          explain:
            '`filter` deja pasar las palabras de más de 3 letras: `luna` (4) y `estrella` (8). No cambia los elementos, solo elige cuáles siguen; `collect` los junta en un `Vec` nuevo.',
        },
        {
          kind: 'input',
          prompt: 'Completa para juntar los resultados en un vector.',
          code: `fn main() {
    let nums = vec![1, 2, 3];
    let doubled: Vec<i32> = nums.iter().map(|n| n * 2).___();
    println!("{doubled:?}");
}`,
          answers: ['collect', 'collect::<Vec<i32>>', 'collect::<Vec<_>>'],
          explain:
            '`collect` consume el iterador y arma una colección. Qué colección arma lo decide el tipo de `doubled`, `Vec<i32>`. Imprime `[2, 4, 6]`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let v = vec![1, 2, 3];
    v.iter().map(|x| {
        println!("{x}");
        x * 2
    });
}`,
          options: ['Nada: nadie consume el iterador', '1, 2 y 3', '2, 4 y 6', 'No compila'],
          answer: 0,
          hint: '¿Hay algo que pida los valores al iterador: un `sum`, un `collect`, un `for`?',
          explain:
            'Los iteradores son perezosos: `map` solo prepara el trabajo, y como nada lo consume (`sum`, `collect`, un `for`…), la closure nunca se ejecuta. El compilador avisa: *iterators are lazy and do nothing unless consumed*.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let factor = 3;
    let scale = |x: i32| x * factor;
    println!("{}", scale(4) + scale(1));
}`,
          answers: ['15'],
          explain:
            'La closure captura `factor` desde fuera: `scale(4)` es 12 y `scale(1)` es 3. Una `fn` no podría usar `factor` así; una closure sí.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea causa el error de préstamo?',
          code: lines(`fn main() {
    let mut count = 0;
    let mut inc = || count += 1;
    inc();
    println!("{count}");
    inc();
}`),
          answer: 4,
          explain:
            'La closure modifica `count`, así que lo captura con un préstamo mutable que dura mientras `inc` se siga usando. Leer `count` en medio choca con ese préstamo: E0502. Si quitas el último `inc()`, compila.',
        },
        {
          kind: 'order',
          prompt: 'Ordena la cadena para sumar el largo de las palabras de más de 3 letras (imprime `10`).',
          lines: lines(`fn main() {
    let words = vec!["hola", "sol", "camino"];
    let total: usize = words
        .iter()
        .map(|w| w.len())
        .filter(|n| *n > 3)
        .sum();
    println!("{total}");
}`),
          explain:
            'Primero `iter()` para recorrer, luego `map` convierte cada palabra en su largo, `filter` se queda con los mayores que 3 (4 y 6) y `sum` consume el iterador: 10. `filter` tiene que ir después del `map`, porque compara números.',
        },
      ],
    },
    {
      id: 'jefe-colecciones',
      title: 'Jefe: colecciones',
      boss: true,
      lesson: `### Repaso

- \`Vec\`: \`push\` agrega; \`v[i]\` entra en pánico fuera de rango y \`v.get(i)\` devuelve un \`Option\`. Los índices son \`usize\`.
- \`for x in &v\` presta; \`for x in v\` consume.
- \`HashMap\`: \`insert\` agrega o reemplaza, \`get\` devuelve \`Option\`, y \`entry(k).or_insert(v)\` crea si falta. No guarda orden.
- Iteradores: \`iter\`, \`map\`, \`filter\` y, para terminar, \`sum\`, \`count\` o \`collect\`. Sin un consumidor, no pasa nada.
- Las closures capturan su entorno, prestado o, con \`move\`, en propiedad.

\`\`\`rust
let evens: Vec<i32> = (1..=10).filter(|n| n % 2 == 0).collect();
\`\`\`

> Los rangos también son iteradores: \`(1..=10).sum::<i32>()\` vale 55.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let prices = vec![120, 80, 300, 45];
    let cheap: Vec<i32> = prices.iter().filter(|p| **p < 100).map(|p| p * 2).collect();
    println!("{cheap:?}");
}`,
          answers: ['[160, 90]'],
          explain:
            '`filter` deja 80 y 45, `map` los dobla y `collect` arma el vector: `[160, 90]`. El doble `*` aparece porque `filter` recibe una referencia a un elemento que ya era una referencia (`iter()` da `&i32`).',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `use std::collections::HashMap;

fn main() {
    let words = vec!["ala", "oso", "asa", "uva"];
    let mut by_letter: HashMap<char, Vec<&str>> = HashMap::new();
    for w in words {
        let first = w.chars().next().unwrap();
        by_letter.entry(first).or_insert(Vec::new()).push(w);
    }
    println!("{:?}", by_letter.get(&'a'));
}`,
          options: ['Some(["ala", "asa"])', '["ala", "asa"]', 'Some(["asa"])', 'None'],
          answer: 0,
          explain:
            'Cada palabra va al vector de su primera letra: `entry` crea uno vacío la primera vez y `push` agrega. `get` devuelve un `Option`, por eso sale envuelto en `Some`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let v = vec![1, 2, 3];
    let i: i32 = 1;
    println!("{}", v[i]);
}`),
          answer: 3,
          explain:
            'Un `Vec` se indexa con `usize`: E0277, *the type `[{integer}]` cannot be indexed by `i32`*. Con `let i: usize = 1` o `v[i as usize]` compila.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que, si el índice no existe, imprima `nada` en vez de entrar en pánico.',
          code: `fn main() {
    let v = vec![1, 2, 3];
    match v.___(10) {
        Some(x) => println!("{x}"),
        None => println!("nada"),
    }
}`,
          answers: ['get'],
          explain: '`get` devuelve `None` cuando el índice no existe, y el `match` atiende ese caso.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn main() {
    let name = String::from("Ana");
    let greet = move || println!("Hola, {name}");
    greet();
    println!("{name}");
}`),
          answer: 4,
          explain:
            '`move` hace que la closure se quede con `name`: el `String` se mueve dentro de ella. Después, `name` ya no vale: E0382. Sin `move`, la closure solo lo tomaría prestado y compilaría.',
        },
        {
          kind: 'order',
          prompt: 'Ordena el programa que cuenta palabras (imprime `2`).',
          lines: lines(`use std::collections::HashMap;
fn main() {
    let mut counts = HashMap::new();
    for word in "a b a".split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }
    println!("{}", counts["a"]);
}`),
          explain:
            'El `use` va arriba, fuera de `main`. El mapa se crea antes del bucle, el conteo va dentro del `for` y el `println!` después, cuando ya se contaron todas.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `fn main() {
    let limit = 10;
    let data = vec![4, 12, 7, 15, 10];
    let n = data.iter().filter(|x| **x >= limit).count();
    println!("{n}");
}`,
          answers: ['3'],
          explain: 'La closure captura `limit`. Pasan 12, 15 y 10 (que es `>=`), y `count` consume el iterador contando cuántos llegaron: 3.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa con este programa?',
          code: `fn main() {
    let v = vec![String::from("a"), String::from("b")];
    let loud: Vec<String> = v.into_iter().map(|s| s + "!").collect();
    println!("{:?} {}", loud, v.len());
}`,
          options: ['No compila: `into_iter()` consumió `v`', '["a!", "b!"] 2', '["a!", "b!"] 0', 'Entra en pánico'],
          answer: 0,
          explain:
            '`into_iter()` toma la propiedad del vector para entregar cada `String`. Después, `v` ya no existe: E0382, *borrow of moved value: `v`*. Con `iter()` y `s.to_string() + "!"`, `v` seguiría vivo.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `use std::collections::HashMap;

fn main() {
    let mut stock = HashMap::new();
    stock.insert("lápiz", 4);
    let pens = stock.get("bolígrafo").copied().unwrap_or(0);
    let pencils = stock.get("lápiz").copied().unwrap_or(0);
    println!("{}", pens + pencils);
}`,
          answers: ['4'],
          explain:
            '`get` da `Option<&i32>`; `copied()` lo convierte en `Option<i32>` y `unwrap_or(0)` pone 0 si falta. No hay bolígrafos (0) y hay 4 lápices: 4.',
        },
      ],
    },
  ],
};

const traitsYGenericos: World = {
  id: 'traits-y-genericos',
  title: 'Traits y genéricos',
  description: 'Comportamiento compartido con traits, `derive`, funciones genéricas con límites y una primera mirada a los lifetimes.',
  levels: [
    {
      id: 'traits',
      title: 'Traits',
      lesson: `Un **trait** describe un comportamiento que varios tipos pueden compartir: una lista de métodos que el tipo promete tener.

\`\`\`rust
trait Describe {
    fn name(&self) -> String;

    fn describe(&self) -> String { // método por defecto
        format!("Soy {}", self.name())
    }
}

struct Dog;

impl Describe for Dog {
    fn name(&self) -> String {
        String::from("un perro")
    }
}
// Dog.describe() devuelve "Soy un perro"
\`\`\`

\`impl Describe for Dog\` cumple la promesa: tiene que implementar **todos** los métodos que en el trait no tienen cuerpo. Los que sí lo tienen son **por defecto**: el tipo los recibe tal cual, o los reemplaza escribiendo los suyos.

Muchos traits de la biblioteca estándar no hace falta escribirlos a mano: el compilador los genera con \`derive\`.

\`\`\`rust
#[derive(Debug, Clone, PartialEq)]
struct Point {
    x: i32,
    y: i32,
}
\`\`\`

- \`Debug\` permite imprimir con \`{:?}\`.
- \`Clone\` agrega \`.clone()\`.
- \`PartialEq\` permite comparar con \`==\` y \`!=\`, campo por campo.

> \`derive\` solo funciona si todos los campos implementan ese trait: un struct con un campo sin \`Clone\` no puede derivar \`Clone\`.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `trait Greet {
    fn name(&self) -> String;

    fn hello(&self) -> String {
        format!("Hola, {}", self.name())
    }
}

struct Cat;

impl Greet for Cat {
    fn name(&self) -> String {
        String::from("Michi")
    }
}

fn main() {
    println!("{}", Cat.hello());
}`,
          answers: ['Hola, Michi'],
          explain:
            '`Cat` solo implementa `name`; `hello` viene del trait, por defecto, y llama al `name` de `Cat`. Así un trait puede dar mucho comportamiento a cambio de muy poco código.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea marca el compilador?',
          code: lines(`trait Area {
    fn area(&self) -> f64;
    fn perimeter(&self) -> f64;
}

struct Square {
    side: f64,
}

impl Area for Square {
    fn area(&self) -> f64 {
        self.side * self.side
    }
}`),
          answer: 9,
          explain:
            '`perimeter` no tiene cuerpo en el trait, así que todo tipo que lo implemente tiene que escribirlo: E0046, *not all trait items implemented, missing: `perimeter`*. La promesa del trait se cumple entera o no se cumple.',
        },
        {
          kind: 'input',
          prompt: 'Completa para implementar el trait para `Duck`.',
          code: `trait Speak {
    fn speak(&self) -> String;
}

struct Duck;

impl Speak ___ Duck {
    fn speak(&self) -> String {
        String::from("cuac")
    }
}`,
          answers: ['for'],
          explain: 'La forma es `impl Trait for Tipo`. Sin `for`, `impl Speak` intentaría implementar métodos propios de un tipo llamado `Speak`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `#[derive(Debug, PartialEq)]
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let a = Point { x: 1, y: 2 };
    let b = Point { x: 1, y: 2 };
    println!("{} {:?}", a == b, a);
}`,
          options: ['true Point { x: 1, y: 2 }', 'false Point { x: 1, y: 2 }', 'true (1, 2)', 'No compila: no se pueden comparar structs'],
          answer: 0,
          explain:
            '`PartialEq` derivado compara campo por campo: los dos puntos son iguales, aunque sean valores distintos. `Debug` derivado muestra el nombre del struct y sus campos.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`struct Color {
    r: u8,
    g: u8,
    b: u8,
}

fn main() {
    let c = Color { r: 255, g: 0, b: 0 };
    println!("{:?}", c);
}`),
          answer: 8,
          explain:
            '`{:?}` necesita que el tipo implemente `Debug`: E0277, *`Color` doesn\'t implement `Debug`*. El compilador sugiere agregar `#[derive(Debug)]` justo encima del `struct`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué hace `#[derive(Clone)]` sobre un struct?',
          options: [
            'Genera una implementación de `Clone` que clona campo por campo',
            'Hace que el tipo sea `Copy` y se copie al asignarlo',
            'Clona el valor automáticamente en cada asignación',
            'Permite comparar con `==`',
          ],
          answer: 0,
          explain:
            '`derive` escribe por ti el `impl Clone` obvio: un `.clone()` que llama a `.clone()` de cada campo. Clonar sigue siendo explícito; asignar sigue moviendo.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `trait Sound {
    fn sound(&self) -> String {
        String::from("...")
    }
}

struct Fish;
struct Cow;

impl Sound for Fish {}

impl Sound for Cow {
    fn sound(&self) -> String {
        String::from("muu")
    }
}

fn main() {
    println!("{} {}", Fish.sound(), Cow.sound());
}`,
          answers: ['... muu'],
          explain:
            '`Fish` implementa el trait sin escribir nada (`{}`) y se queda con el método por defecto. `Cow` lo reemplaza con el suyo.',
        },
      ],
    },
    {
      id: 'genericos',
      title: 'Genéricos',
      lesson: `Un **genérico** es un tipo comodín: escribes la función una vez y sirve para muchos tipos. Pero el compilador no te deja hacer nada con un \`T\` cualquiera; tienes que decir qué sabe hacer, con un **límite de trait** (*trait bound*):

\`\`\`rust
use std::fmt::Display;

fn largest<T: PartialOrd + Copy>(items: &[T]) -> T {
    let mut max = items[0];
    for &item in items {
        if item > max {
            max = item;
        }
    }
    max
}

fn show<T: Display>(label: &str, value: T) {
    println!("{label}: {value}");
}

fn main() {
    println!("{}", largest(&[3, 9, 2]));       // 9
    println!("{}", largest(&['a', 'z', 'q'])); // z
    show("total", 42);                         // total: 42
}
\`\`\`

- \`T: PartialOrd\` permite comparar con \`>\`, y \`+ Copy\` permite copiar los elementos fuera del slice.
- Si los límites crecen, se pueden mover a una cláusula \`where\`, después de la firma.

Para argumentos hay una forma corta: \`fn show(value: impl Display)\` significa "cualquier tipo que implemente \`Display\`". Es lo mismo que el genérico, sin ponerle nombre a \`T\`.

> Los genéricos no cuestan nada al ejecutar: el compilador genera una versión de la función para cada tipo con que la usas (*monomorfización*).`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn biggest<T>(a: T, b: T) -> T {
    if a > b {
        a
    } else {
        b
    }
}`),
          answer: 1,
          explain:
            'Un `T` sin límites podría ser cualquier tipo, incluso uno que no se puede comparar: E0369, *binary operation `>` cannot be applied to type `T`*. Con `T: PartialOrd` compila.',
        },
        {
          kind: 'input',
          prompt: 'Completa el límite para poder imprimir `item` con `{}`.',
          code: `use std::fmt::Display;

fn announce<T: ___>(item: T) {
    println!("Atención: {item}");
}`,
          answers: ['Display', 'std::fmt::Display'],
          explain:
            '`{}` usa el trait `Display`, así que `T` tiene que implementarlo. A cambio, la función acepta números, textos y cualquier tipo tuyo que implemente `Display`.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué firma es equivalente a `fn print_all(x: impl Debug)`?',
          options: ['`fn print_all<T: Debug>(x: T)`', '`fn print_all(x: Debug)`', '`fn print_all<T>(x: T)`', '`fn print_all(x: &dyn Clone)`'],
          answer: 0,
          explain:
            '`impl Debug` en un argumento es un genérico anónimo con el límite `Debug`. `<T>` sin límite no permitiría imprimir `x`, y un trait solo, sin `impl` ni `dyn`, no es un tipo.',
        },
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `trait Shape {
    fn area(&self) -> f64;
}

struct Square {
    side: f64,
}

struct Rect {
    w: f64,
    h: f64,
}

impl Shape for Square {
    fn area(&self) -> f64 {
        self.side * self.side
    }
}

impl Shape for Rect {
    fn area(&self) -> f64 {
        self.w * self.h
    }
}

fn total_area(a: impl Shape, b: impl Shape) -> f64 {
    a.area() + b.area()
}

fn main() {
    println!("{}", total_area(Square { side: 3.0 }, Rect { w: 3.0, h: 0.5 }));
}`,
          answers: ['10.5'],
          explain:
            '`total_area` acepta cualquier par de tipos que implementen `Shape`: 3 × 3 = 9 más 3 × 0.5 = 1.5 da 10.5. Cada `impl Shape` es un genérico distinto, así que `a` y `b` pueden ser de tipos diferentes.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`use std::fmt::Display;

fn show(x: impl Display) {
    println!("{x}");
}

struct Point {
    x: i32,
    y: i32,
}

fn main() {
    show(5);
    show("hola");
    show(Point { x: 1, y: 2 });
}`),
          answer: 14,
          explain:
            '`i32` y `&str` implementan `Display`, pero `Point` no: E0277, *`Point` doesn\'t implement `std::fmt::Display`*. El límite se comprueba en cada llamada, al compilar. (`Display` no se puede derivar: hay que escribir su `impl`.)',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `use std::fmt::Debug;

fn twice<T>(x: T) -> Vec<T>
where
    T: Clone + Debug,
{
    vec![x.clone(), x]
}

fn main() {
    println!("{:?} {:?}", twice(7), twice("ja"));
}`,
          options: ['[7, 7] ["ja", "ja"]', '[7, 7] [ja, ja]', '14 "jaja"', 'No compila: T no puede ser a la vez un número y un texto'],
          answer: 0,
          explain:
            'En cada llamada `T` es un tipo distinto (`i32` y `&str`): el compilador genera una versión de `twice` para cada uno. Los límites van en la cláusula `where`, más legible cuando son varios.',
        },
      ],
    },
    {
      id: 'lifetimes',
      title: 'Lifetimes',
      lesson: `Cada referencia tiene un **tiempo de vida** (*lifetime*): el tramo del programa durante el cual es válida. Casi siempre el compilador lo deduce solo, pero a veces necesita ayuda:

\`\`\`rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}
\`\`\`

Sin \`'a\`, la firma no dice si la referencia que devuelves viene de \`a\` o de \`b\`, y el compilador no puede comprobar que quien la llama use bien el resultado (E0106, *missing lifetime specifier*). \`'a\` es un parámetro genérico, como \`T\`, pero de duración. Se lee así: "el resultado vale mientras valgan **los dos** argumentos".

Las anotaciones **no cambian** cuánto vive nada; solo describen relaciones para que el compilador las verifique:

\`\`\`rust
let a = String::from("larguísimo");
let result;
{
    let b = String::from("corto");
    result = longest(&a, &b);
} // b se libera aquí
println!("{result}"); // error E0597: b no vive lo suficiente
\`\`\`

Puede que \`result\` apunte a \`b\`, que ya no existe: Rust lo rechaza antes de ejecutar.

> Si una función recibe **una sola** referencia y devuelve otra, no hace falta anotar nada: el compilador asume que salen de la misma. Es la *elisión* de lifetimes.`,
      exercises: [
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn longest(a: &str, b: &str) -> &str {
    if a.len() >= b.len() { a } else { b }
}`),
          answer: 0,
          explain:
            'Con dos referencias de entrada, el compilador no sabe de cuál sale la que devuelves: E0106, *missing lifetime specifier*. La firma tiene que decirlo: `fn longest<\'a>(a: &\'a str, b: &\'a str) -> &\'a str`.',
        },
        {
          kind: 'input',
          prompt: 'Completa el tipo de retorno.',
          code: `fn longest<'a>(a: &'a str, b: &'a str) -> ___ str {
    if a.len() >= b.len() { a } else { b }
}`,
          answers: ["&'a"],
          explain:
            'El resultado es una referencia con el mismo lifetime `\'a` que los argumentos: `&\'a str`. Así, quien llama sabe que no puede usarlo más allá de lo que viven los dos.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué préstamo marca el compilador porque no vive lo suficiente?',
          code: lines(`fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let a = String::from("larguísimo");
    let result;
    {
        let b = String::from("corto");
        result = longest(&a, &b);
    }
    println!("{result}");
}`),
          hint: 'Busca el préstamo de algo que se libera antes de que se use `result`.',
          answer: 9,
          explain:
            '`&b` tendría que durar tanto como `result`, que se usa después de la `}` donde `b` se libera: E0597, *`b` does not live long enough*. Da igual que aquí gane `a`: el compilador razona con la firma, no con los valores.',
        },
        {
          kind: 'choice',
          prompt: 'Con la misma `longest`, ¿qué imprime?',
          code: `fn main() {
    let a = String::from("sol");
    let b = String::from("montaña");
    let r = longest(&a, &b);
    println!("{r}");
}`,
          options: ['montaña', 'sol', 'No compila: a y b tienen tiempos de vida distintos', 'solmontaña'],
          answer: 0,
          explain:
            '`a` y `b` viven hasta el final de `main`, más que `r`, así que compila. `"montaña"` es más largo y es lo que se devuelve. `\'a` no exige vidas iguales: toma la parte en que las dos valen.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuál de estas firmas compila **sin** anotar lifetimes?',
          options: [
            '`fn first_word(s: &str) -> &str`',
            '`fn pick(a: &str, b: &str) -> &str`',
            '`fn longer(x: &String, y: &String) -> &String`',
            '`fn choose(a: &i32, b: &i32) -> &i32`',
          ],
          answer: 0,
          explain:
            'Con una sola referencia de entrada, el compilador asume que la de salida viene de ella (elisión). En las otras hay dos entradas y no sabría de cuál sale el resultado: piden E0106.',
        },
        {
          kind: 'choice',
          prompt: "¿Qué dice `'a` en `fn longest<'a>(a: &'a str, b: &'a str) -> &'a str`?",
          options: [
            'Que el resultado vale mientras sigan valiendo los dos argumentos',
            'Que los argumentos viven para siempre',
            'Que la función alarga la vida de `a` y de `b`',
            "Que `'a` es un tipo nuevo de texto",
          ],
          answer: 0,
          explain:
            'Un lifetime describe una relación entre referencias, no un tiempo concreto. Las anotaciones no alargan ni acortan nada: le dan al compilador lo que necesita para rechazar usos peligrosos.',
        },
        {
          kind: 'input',
          prompt: 'Los literales de texto viven durante todo el programa. Completa su tipo.',
          code: `let greeting: &'___ str = "hola";`,
          answers: ['static'],
          explain:
            "`'static` es el lifetime que dura todo el programa: el texto de un literal está guardado dentro del ejecutable. Por eso un `&'static str` se puede devolver desde cualquier función sin miedo.",
        },
      ],
    },
    {
      id: 'jefe-traits-y-genericos',
      title: 'Jefe: traits y genéricos',
      boss: true,
      lesson: `### Repaso

- Un \`trait\` es una lista de métodos que un tipo promete tener. \`impl Trait for Tipo\` los implementa; los métodos con cuerpo en el trait son por defecto.
- \`#[derive(Debug, Clone, PartialEq)]\` genera \`{:?}\`, \`.clone()\` y \`==\`.
- Un genérico \`T\` solo puede hacer lo que digan sus límites: \`T: PartialOrd + Copy\`, o una cláusula \`where\`.
- \`impl Trait\` en un argumento es un genérico sin nombre.
- Los lifetimes (\`'a\`) relacionan referencias para que ninguna apunte a algo que ya no existe.

\`\`\`rust
fn print_all<T: std::fmt::Debug>(items: &[T]) {
    for item in items {
        println!("{item:?}");
    }
}
\`\`\`

> Si el compilador se queja de un lifetime, muchas veces la respuesta más simple es devolver un valor propio (\`String\`) en vez de una referencia.`,
      exercises: [
        {
          kind: 'input',
          prompt: '¿Qué imprime?',
          code: `trait Scorer {
    fn score(&self) -> u32;

    fn bonus(&self) -> u32 {
        self.score() * 2
    }
}

struct Goal;
struct Penalty;

impl Scorer for Goal {
    fn score(&self) -> u32 {
        3
    }
}

impl Scorer for Penalty {
    fn score(&self) -> u32 {
        1
    }

    fn bonus(&self) -> u32 {
        0
    }
}

fn total(a: &impl Scorer, b: &impl Scorer) -> u32 {
    a.bonus() + b.bonus()
}

fn main() {
    println!("{}", total(&Goal, &Penalty));
}`,
          answers: ['6'],
          explain:
            '`Goal` usa el `bonus` por defecto: 3 × 2 = 6. `Penalty` lo reemplaza y devuelve 0. Total: 6. Cada tipo llama a su propia versión.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`#[derive(Debug)]
struct Config {
    debug: bool,
}

fn main() {
    let a = Config { debug: true };
    let b = a.clone();
    println!("{a:?} {b:?}");
}`),
          answer: 7,
          explain:
            '`Config` deriva `Debug`, pero no `Clone`: E0599, *no method named `clone` found for struct `Config`*. Con `#[derive(Debug, Clone)]` compila.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `#[derive(Debug, Clone, PartialEq)]
enum Status {
    Active,
    Banned { days: u32 },
}

fn main() {
    let a = Status::Banned { days: 3 };
    let b = a.clone();
    let c = Status::Banned { days: 7 };
    println!("{} {}", a == b, a == c);
}`,
          options: ['true false', 'true true', 'false false', 'No compila: no se pueden comparar enums con datos'],
          answer: 0,
          explain:
            '`PartialEq` derivado en un enum compara la variante y después sus datos. `b` es un clon de `a`: iguales. `c` tiene la misma variante, pero otros `days`: distintos.',
        },
        {
          kind: 'input',
          prompt: 'Completa para que `T` tenga que implementar los dos traits.',
          code: `fn print_twice<T: std::fmt::Display ___ Clone>(x: T) {
    let y = x.clone();
    println!("{x} {y}");
}`,
          answers: ['+'],
          explain: 'Los límites se suman con `+`: `T: Display + Clone` exige los dos. Hace falta `Clone` para `x.clone()` y `Display` para `{x}`.',
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`fn make_greeting(name: &str) -> &str {
    let s = format!("Hola, {name}");
    &s
}`),
          answer: 2,
          explain:
            '`s` es una variable local que se libera al terminar la función; una referencia a ella apuntaría a la nada: E0515, *cannot return reference to local variable `s`*. Ninguna anotación lo arregla: hay que devolver el `String` (`-> String` y `s`).',
        },
        {
          kind: 'choice',
          prompt: '¿Qué imprime?',
          code: `fn largest<T: PartialOrd + Copy>(items: &[T]) -> T {
    let mut max = items[0];
    for &item in items {
        if item > max {
            max = item;
        }
    }
    max
}

fn main() {
    println!("{} {}", largest(&[4, 10, 7]), largest(&[2.5, -1.0]));
}`,
          options: ['10 2.5', '10 -1', '7 2.5', 'No compila: T no puede ser i32 y f64 a la vez'],
          answer: 0,
          explain:
            'Cada llamada fija su propio `T`: `i32` en la primera y `f64` en la segunda. Las dos cumplen `PartialOrd + Copy`, así que el compilador genera dos versiones de `largest`.',
        },
        {
          kind: 'order',
          prompt: 'Ordena la función genérica que cuenta cuántas veces aparece `target`.',
          lines: lines(`fn count_matches<T: PartialEq>(items: &[T], target: &T) -> usize {
    let mut n = 0;
    for item in items {
        if item == target {
            n += 1;
        }
    }
    n
}`),
          explain:
            'El contador empieza antes del bucle, la comparación va dentro del `for` y `n` sin `;` al final es el resultado. `T: PartialEq` es lo que permite usar `==`.',
        },
        {
          kind: 'choice',
          prompt: '¿Por qué no compila?',
          code: `fn describe(x: impl std::fmt::Display) -> String {
    format!("<{x}>")
}

fn main() {
    let v = vec![1, 2];
    println!("{}", describe(v));
}`,
          options: [
            '`Vec<i32>` no implementa `Display`; con un límite `Debug` y `{x:?}` sí funcionaría',
            '`impl` no se puede usar en argumentos',
            '`format!` no acepta `{x}`',
            '`describe` devuelve `String` y `println!` espera `&str`',
          ],
          answer: 0,
          explain:
            'Un vector no tiene una forma "para personas" obvia, así que no implementa `Display`; sí implementa `Debug`. El error es E0277 en la llamada: el límite del argumento no se cumple.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué pasa con este programa?',
          code: `fn first<'a>(a: &'a str, _b: &str) -> &'a str {
    a
}

fn main() {
    let x = String::from("uno");
    let r;
    {
        let y = String::from("dos");
        r = first(&x, &y);
    }
    println!("{r}");
}`,
          options: ['Compila e imprime `uno`', 'Imprime `dos`', 'No compila: `y` no vive lo suficiente', 'Imprime `unodos`'],
          answer: 0,
          hint: "Fíjate en qué parámetros llevan `'a`: solo esos quedan atados al resultado.",
          explain:
            "La firma dice que el resultado solo depende de `a` (`'a`); `_b` no lleva ese lifetime. Así que a `r` solo le importa `x`, que vive hasta el final. Con `'a` también en `_b`, sería E0597.",
        },
        {
          kind: 'bug',
          prompt: '¿Qué línea no compila?',
          code: lines(`trait Named {
    fn name(&self) -> String;
}

struct Ship;

impl Named for Ship {
    fn name(&self) -> &str {
        "Nautilus"
    }
}`),
          answer: 7,
          explain:
            'La implementación tiene que respetar la firma del trait: el trait dice `-> String` y aquí devuelve `&str`. E0053, *method `name` has an incompatible type for trait*.',
        },
      ],
    },
  ],
};

export const rust: Track = {
  id: 'rust',
  name: 'Rust',
  glyph: 'Rs',
  color: '#f74c00',
  tagline: 'Rápido y seguro: propiedad, préstamos, tipos y errores sin miedo.',
  syntax: 'rust',
  worlds: [primerosPasos, controlDeFlujo, propiedad, structsYEnums, errores, colecciones, traitsYGenericos],
};
