import type { Track } from '../core/types';

// Go (1.23 o posterior): de un programa mínimo a la concurrencia con goroutines y canales.
// Las salidas siguen el formato de fmt.Println: slices como [1 2 3], maps como map[a:1] y structs como {1 2}.
export const go: Track = {
  id: 'go',
  name: 'Go',
  glyph: 'Go',
  color: '#00add8',
  tagline: 'Simple, concurrente y compilado: goroutines y canales.',
  syntax: 'go',
  worlds: [
    {
      id: 'fundamentos',
      title: 'Fundamentos',
      description: 'La forma de un programa en Go, sus variables y tipos, y cómo decide y repite.',
      levels: [
        {
          id: 'hola-go',
          title: 'Hola, Go',
          lesson: `### Un programa completo

Todo programa ejecutable en Go vive en el paquete \`main\` y arranca en la función \`main\`:

\`\`\`go
package main

import "fmt"

func main() {
    nombre := "Go"
    var version int = 22
    var listo bool
    fmt.Println("Hola,", nombre, version, listo)
}
\`\`\`

Imprime \`Hola, Go 22 false\`: \`fmt.Println\` separa sus argumentos con un espacio y termina la línea.

### Dos formas de declarar

- \`var x int = 5\` (o \`var x = 5\`): sirve en cualquier lugar, también fuera de las funciones.
- \`x := 5\`: la declaración corta. Solo existe dentro de una función, y el tipo se deduce del valor.

### Tipos y valores cero

Cada variable tiene un tipo fijo: \`int\`, \`float64\`, \`string\`, \`bool\`… Go no los mezcla por su cuenta: para sumar un \`int\` con un \`float64\` conviertes uno, como \`float64(n)\`.

Lo que declaras sin inicializar empieza en su **valor cero**: \`0\` en los números, \`""\` en los strings y \`false\` en los \`bool\`. Por eso \`listo\` vale \`false\`.

> El compilador rechaza las variables y los imports que no usas. Molesta al principio, pero casi siempre señala un error a medio escribir.`,
          exercises: [
            {
              kind: 'choice',
              prompt: 'Este programa no compila. ¿Qué le falta?',
              code: `package main

func main() {
    fmt.Println("hola")
}`,
              options: [
                'import "fmt" después de package main',
                'return 0 al final de main',
                'Un punto y coma después de Println(...)',
                'Cambiar package main por package fmt',
              ],
              answer: 0,
              explain: '`fmt` es un paquete de la biblioteca estándar y, como cualquier paquete, hay que importarlo antes de usarlo. `main` no devuelve nada en Go (no hay `return 0`), y los `;` los agrega el compilador al final de cada línea: no se escriben.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `var edad int
var precio float64
var listo bool
fmt.Println(edad, precio, listo)`,
              answers: ['0 0 false'],
              explain: 'Las tres variables tienen su valor cero: `0`, `0` y `false`. Un `float64` en cero se imprime `0`, no `0.0`: `Println` usa la forma más corta que representa el número.',
            },
            {
              kind: 'input',
              prompt: 'Completa con la declaración corta.',
              code: `func main() {
    mensaje ___ "listo"
    fmt.Println(mensaje)
}`,
              answers: [':='],
              explain: '`:=` declara `mensaje` y le asigna `"listo"` en un solo paso; el tipo, `string`, lo deduce Go. Con `=` a secas no compila: asignar exige que la variable ya exista.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'package main',
                '',
                'import "fmt"',
                '',
                'contador := 0',
                '',
                'func main() {',
                '    fmt.Println(contador)',
                '}',
              ],
              answer: 4,
              explain: '`:=` solo vale dentro de una función. Fuera de ellas, cada declaración empieza con una palabra clave (`var`, `func`, `type`…), así que se escribe `var contador = 0`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al compilar este programa?',
              code: `package main

import "fmt"

func main() {
    x := 10
    y := 20
    fmt.Println(x)
}`,
              options: [
                'Error: y se declara y no se usa',
                'Imprime 10',
                'Imprime 10 y muestra un aviso sobre y',
                'Imprime 10 20',
              ],
              answer: 0,
              explain: 'En Go, una variable local que nunca se lee es un error de compilación (`declared and not used: y`), no un aviso. Lo mismo pasa con un import que no usas. Se arregla usando `y` o borrándola.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime? (`%q` muestra el string entre comillas).',
              code: `var nombre string
fmt.Printf("%q\\n", nombre)`,
              options: ['""', 'nil', '" "', '<nil>'],
              answer: 0,
              explain: 'El valor cero de un `string` es el string vacío, `""`. Un string en Go nunca es `nil`, así que no hace falta preguntar por `nil` antes de usarlo.',
            },
            {
              kind: 'order',
              prompt: 'Ordena las líneas para tener un programa que compile e imprima `hola, mundo`.',
              lines: [
                'package main',
                'import "fmt"',
                'func main() {',
                '    saludo := "hola, mundo"',
                '    fmt.Println(saludo)',
                '}',
              ],
              explain: 'Primero va el paquete, después los imports y luego las funciones. Dentro de `main`, la variable tiene que existir antes de usarla.',
            },
          ],
        },
        {
          id: 'decidir-y-repetir',
          title: 'Decidir y repetir',
          lesson: `### Un solo bucle: \`for\`

Go no tiene \`while\`: \`for\` hace todos los papeles.

\`\`\`go
for i := 0; i < 3; i++ {
    fmt.Println(i)
}

n := 1
for n < 100 { // como un while
    n *= 2
}
\`\`\`

No lleva paréntesis alrededor de la condición, y las llaves son obligatorias aunque el cuerpo sea una línea. \`for { … }\` sin nada es un bucle infinito: sales con \`break\` o \`return\`.

### \`if\` con declaración

Un \`if\` puede declarar una variable que solo existe dentro del \`if\` y su \`else\`: \`if resto := n % 2; resto == 0 { … }\`.

### \`switch\` sin \`break\`

Cada \`case\` termina solo: la ejecución no sigue en el de abajo. Un \`case\` puede listar varios valores, y un \`switch\` sin expresión es un \`if\`/\`else if\` más ordenado.

\`\`\`go
switch dia {
case "sábado", "domingo":
    fmt.Println("descanso")
default:
    fmt.Println("trabajo")
}
\`\`\`

> \`continue\` salta a la siguiente vuelta del \`for\`; \`break\` sale del bucle.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `suma := 0
for i := 1; i <= 4; i++ {
    suma += i
}
fmt.Println(suma)`,
              answers: ['10'],
              explain: 'El bucle suma 1 + 2 + 3 + 4. La condición `i <= 4` incluye el 4; con `i < 4` el resultado sería 6.',
            },
            {
              kind: 'choice',
              prompt: '¿Cómo se escribe en Go un bucle que se repite mientras `x < 10`?',
              options: [
                'for x < 10 { ... }',
                'while x < 10 { ... }',
                'do { ... } while x < 10',
                'loop x < 10 { ... }',
              ],
              answer: 0,
              explain: 'Go tiene una sola palabra para repetir: `for`. Con tres partes es el `for` clásico; con solo la condición es lo que en otros lenguajes se llama `while`; sin nada, un bucle infinito.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que los días que no son fin de semana impriman `trabajo`.',
              code: `switch dia {
case "sábado", "domingo":
    fmt.Println("descanso")
___:
    fmt.Println("trabajo")
}`,
              answers: ['default'],
              explain: '`default` corre cuando ningún `case` coincide. Puede ir en cualquier lugar del `switch`, pero por costumbre se pone al final.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `nota := 7
switch {
case nota >= 9:
    fmt.Println("excelente")
case nota >= 6:
    fmt.Println("aprobado")
case nota >= 4:
    fmt.Println("casi")
default:
    fmt.Println("reprobado")
}`,
              options: ['aprobado', 'aprobado y casi', 'aprobado, casi y reprobado', 'excelente'],
              answer: 0,
              explain: 'Un `switch` sin expresión prueba cada `case` de arriba abajo y ejecuta el primero que es verdadero. `nota >= 4` también se cumple, pero en Go un `case` no sigue en el de abajo: no hace falta `break`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `n := 1
for n < 50 {
    n *= 3
}
fmt.Println(n)`,
              options: ['81', '27', '50', '243'],
              answer: 0,
              explain: '`n` pasa por 1, 3, 9, 27 y 81. Con 27 la condición todavía se cumple, así que hay una vuelta más; con 81 ya no, y el bucle termina. La condición se revisa antes de cada vuelta, no después.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func main() {',
                '    if n := 10; n > 5 {',
                '        fmt.Println("grande")',
                '    }',
                '    fmt.Println(n)',
                '}',
              ],
              answer: 4,
              explain: '`n` se declaró en el `if`, así que solo existe dentro del `if` (y de su `else`). Afuera es `undefined: n`. Si la necesitas después, declárala antes del `if`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena las líneas para imprimir solo los números pares del 1 al 10.',
              lines: [
                'for i := 1; i <= 10; i++ {',
                '    if i%2 != 0 {',
                '        continue',
                '    }',
                '    fmt.Println(i)',
                '}',
              ],
              explain: 'Si `i` es impar, `continue` salta a la siguiente vuelta y el `Println` no se ejecuta. Por eso el `Println` va después del `if`: si fuera antes, imprimiría todos los números.',
            },
          ],
        },
        {
          id: 'jefe-fundamentos',
          title: 'Jefe: Fundamentos',
          boss: true,
          lesson: `### Repaso del mundo

Un programa en Go tiene \`package main\`, sus \`import\` y \`func main()\`. Declaras con \`var\` (en cualquier lugar) o con \`:=\` (dentro de funciones), y lo que no inicializas vale cero.

\`\`\`go
for i := 1; i <= 3; i++ {
    switch {
    case i%2 == 0:
        fmt.Println(i, "par")
    default:
        fmt.Println(i, "impar")
    }
}
\`\`\`

- \`for\` es el único bucle: con tres partes, solo con condición o vacío.
- \`if\` y \`switch\` pueden declarar variables que viven solo dentro de ellos.
- Cada \`case\` termina solo; no hace falta \`break\`.
- Go no convierte tipos por su cuenta: \`int\` y \`float64\` no se mezclan sin una conversión.
- Dividir dos enteros da un entero: \`7 / 2\` es \`3\`.

> Lee cada código con calma: muchas trampas están en un tipo o en el alcance de una variable.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuál de estas líneas puede ir fuera de cualquier función?',
              options: ['var limite = 10', 'limite := 10', 'let limite = 10', 'limite = 10'],
              answer: 0,
              explain: 'Fuera de las funciones solo hay declaraciones que empiezan con palabra clave, como `var`. `:=` es exclusivo de las funciones, `let` no existe en Go y `limite = 10` asigna a una variable que no se declaró.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `var total float64
for i := 0; i < 3; i++ {
    total += 0.5
}
fmt.Println(total)`,
              answers: ['1.5'],
              explain: '`total` empieza en su valor cero, `0`, y suma 0.5 tres veces. `Println` muestra un `float64` en su forma más corta: `1.5`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'fmt.Println(7/2, 7.0/2)',
              options: ['3 3.5', '3.5 3.5', '3 3', 'No compila: mezcla enteros y decimales'],
              answer: 0,
              explain: '`7/2` divide dos enteros y descarta los decimales: `3`. En `7.0/2`, la constante `7.0` es decimal, el `2` se adapta y el resultado es `3.5`. Las constantes se adaptan; las variables de tipos distintos, no.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'package main',
                '',
                'import "fmt"',
                '',
                'func main() {',
                '    x := 5',
                '    x := x + 1',
                '    fmt.Println(x)',
                '}',
              ],
              answer: 6,
              explain: '`:=` declara, y `x` ya está declarada en ese bloque: el error es `no new variables on left side of :=`. Para cambiarla basta con asignar: `x = x + 1`, o `x++`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `conteo := 0
for i := 1; i <= 20; i++ {
    if i%2 == 0 && i%3 == 0 {
        conteo++
    }
}
fmt.Println(conteo)`,
              answers: ['3'],
              explain: 'Cuenta los números del 1 al 20 que son múltiplos de 2 y de 3 a la vez, o sea, de 6: el 6, el 12 y el 18.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa con este código?',
              code: `var a int = 3
var b float64 = 1.5
fmt.Println(a * b)`,
              options: [
                'No compila: no se puede multiplicar int por float64 sin convertir',
                'Imprime 4.5',
                'Imprime 4',
                'Imprime 3',
              ],
              answer: 0,
              explain: 'Go nunca convierte tipos de forma implícita entre variables: `invalid operation: a * b (mismatched types int and float64)`. Lo escribes explícito: `float64(a) * b` da `4.5`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que el bloque se repita mientras `intentos < 3`.',
              code: `intentos := 0
___ intentos < 3 {
    intentos++
}`,
              answers: ['for'],
              explain: 'En Go, el «while» se escribe `for condición { … }`. No existe la palabra `while`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var nombre string
if nombre == "" {
    nombre = "anónimo"
}
fmt.Println("Hola,", nombre)`,
              options: ['Hola, anónimo', 'Hola,', 'Hola, nil', 'Error: nombre no está inicializada'],
              answer: 0,
              explain: 'Las variables siempre tienen un valor: `nombre` empieza como `""`, así que la condición se cumple y pasa a valer `"anónimo"`. En Go no existe el error de «variable sin inicializar».',
            },
            {
              kind: 'order',
              prompt: 'Ordena el programa para que imprima 120, el producto de 1 × 2 × 3 × 4 × 5.',
              lines: [
                'package main',
                'import "fmt"',
                'func main() {',
                '    var producto int = 1',
                '    for i := 1; i <= 5; i++ {',
                '        producto *= i',
                '    }',
                '    fmt.Println(producto)',
                '}',
              ],
              explain: '`producto` tiene que existir antes del bucle y empezar en 1: si empezara en su valor cero, todo daría 0. El `Println` va después de cerrar el `for`, para imprimir una sola vez el resultado final.',
            },
          ],
        },
      ],
    },
    {
      id: 'datos',
      title: 'Datos',
      description: 'Slices, maps y structs con métodos: qué se copia y qué se comparte.',
      levels: [
        {
          id: 'slices-y-maps',
          title: 'Slices y maps',
          lesson: `### Arreglos y slices

Un **arreglo** tiene un largo fijo que es parte de su tipo: \`[3]int\` y \`[4]int\` son tipos distintos. Casi siempre usarás **slices**, que crecen:

\`\`\`go
nums := []int{1, 2}
nums = append(nums, 3)
fmt.Println(nums, len(nums)) // [1 2 3] 3
\`\`\`

\`append\` devuelve el slice nuevo: si no lo guardas, el elemento se pierde. Un slice tiene \`len\` (cuántos elementos hay) y \`cap\` (cuántos caben antes de tener que pedir memoria nueva). \`nums[1:3]\` toma desde el índice 1 hasta antes del 3, y **comparte** memoria con el original.

### Maps

Un map asocia claves con valores:

\`\`\`go
edades := map[string]int{"ana": 30}
edades["luis"] = 25
edad, ok := edades["eva"] // 0 false: no está
delete(edades, "ana")
\`\`\`

Pedir una clave que no existe no falla: devuelve el valor cero. Para distinguir «no está» de «vale 0», usa la forma con \`ok\`.

> \`fmt.Println\` muestra los maps con las claves ordenadas, pero recorrerlos con \`for … range\` da un orden distinto cada vez.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `s := []int{10, 20, 30, 40}
fmt.Println(s[1:3])`,
              answers: ['[20 30]'],
              explain: '`s[1:3]` va desde el índice 1 (incluido) hasta el 3 (excluido): los elementos 1 y 2, que valen 20 y 30. `Println` muestra un slice entre corchetes y separado por espacios.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `stock := map[string]int{"manzanas": 5}
fmt.Println(stock["peras"])`,
              options: ['0', 'nil', 'panic: la clave no existe', 'false'],
              answer: 0,
              explain: 'Leer una clave que no está devuelve el valor cero del tipo de los valores: `0` para `int`. Si necesitas saber si la clave existe, usa `n, ok := stock["peras"]`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: ['nums := []int{1, 2, 3}', 'append(nums, 4)', 'fmt.Println(nums)'],
              answer: 1,
              explain: '`append` no modifica el slice que recibe: devuelve uno nuevo, que puede estar en otra parte de la memoria. Go no deja descartar ese resultado. Se escribe `nums = append(nums, 4)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `s := make([]int, 0, 5)
s = append(s, 1, 2)
fmt.Println(len(s), cap(s))`,
              options: ['2 5', '5 5', '2 2', '7 5'],
              answer: 0,
              explain: '`make([]int, 0, 5)` crea un slice vacío (largo 0) con lugar para 5. Después de agregar dos elementos, el largo es 2 y la capacidad sigue en 5: todavía caben 3 más sin pedir memoria.',
            },
            {
              kind: 'input',
              prompt: 'Completa para saber si la clave existe.',
              code: `precio, ___ := precios["café"]
if !ok {
    fmt.Println("no tenemos café")
} else {
    fmt.Println("el café cuesta", precio)
}`,
              answers: ['ok'],
              explain: 'Con dos variables, el segundo valor es un `bool` que dice si la clave estaba. Se llama `ok` por costumbre. Así distingues un café que cuesta 0 de uno que no existe.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `a := [3]int{1, 2, 3}
b := a
b[0] = 99
fmt.Println(a[0], b[0])`,
              options: ['1 99', '99 99', '1 1', '99 1'],
              answer: 0,
              explain: '`a` es un **arreglo** (el largo va en el tipo), y asignar un arreglo lo copia entero. `b` es una copia independiente. Con un slice (`[]int{1, 2, 3}`) pasaría lo contrario: `b` compartiría la memoria de `a`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena las líneas para contar cuántas veces aparece cada palabra e imprimir la cuenta de `"go"`.',
              lines: [
                'palabras := []string{"go", "es", "go"}',
                'conteo := make(map[string]int, len(palabras))',
                'for _, p := range palabras {',
                '    conteo[p]++',
                '}',
                'fmt.Println(conteo["go"])',
              ],
              explain: 'El map tiene que existir antes del bucle (`len(palabras)` es solo una pista de tamaño, para no pedir memoria varias veces). `conteo[p]++` funciona aunque la clave no esté todavía, porque leerla da `0`. Imprime `2`.',
            },
          ],
        },
        {
          id: 'structs-y-metodos',
          title: 'Structs y métodos',
          lesson: `### Structs

Un struct agrupa campos con nombre:

\`\`\`go
type Cuenta struct {
    Titular string
    Saldo   int
}

c := Cuenta{Titular: "Ana", Saldo: 100}
fmt.Println(c) // {Ana 100}
\`\`\`

### Métodos y receptores

Un método es una función con un **receptor**. El tipo del receptor decide si el método trabaja sobre una copia o sobre el original:

\`\`\`go
func (c Cuenta) Resumen() string { // receptor valor: recibe una copia
    return fmt.Sprintf("%s: %d", c.Titular, c.Saldo)
}

func (c *Cuenta) Depositar(monto int) { // receptor puntero: cambia el original
    c.Saldo += monto
}
\`\`\`

Si \`Depositar\` tuviera receptor valor, sumaría sobre una copia que se descarta al terminar, y el saldo no cambiaría. Regla práctica: si el método modifica el struct (o el struct es grande), usa un receptor puntero.

> Go pone el \`&\` por ti: con \`c := Cuenta{}\` puedes escribir \`c.Depositar(50)\`, y Go lo traduce a \`(&c).Depositar(50)\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Punto struct {
    X, Y int
}

func main() {
    p := Punto{X: 1, Y: 2}
    fmt.Println(p)
}`,
              options: ['{1 2}', '{X:1 Y:2}', 'Punto{1, 2}', '(1, 2)'],
              answer: 0,
              explain: '`Println` muestra un struct con sus valores entre llaves, sin los nombres. Para ver los nombres de los campos usa `fmt.Printf("%+v\\n", p)`, que da `{X:1 Y:2}`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `type Punto struct {
    X, Y int
}

func main() {
    p := &Punto{1, 2}
    p.X = 10
    fmt.Println(*p)
}`,
              answers: ['{10 2}'],
              explain: '`p` es un puntero a un `Punto`. Para llegar a un campo no hace falta escribir `(*p).X`: Go acepta `p.X`. `*p` es el struct al que apunta, que ahora vale `{10 2}`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Contador struct{ n int }

func (c Contador) Sumar() { c.n++ }

func main() {
    c := Contador{}
    c.Sumar()
    c.Sumar()
    fmt.Println(c.n)
}`,
              options: ['0', '2', '1', 'No compila'],
              answer: 0,
              explain: '`Sumar` tiene receptor valor: cada llamada recibe una copia de `c`, suma en la copia y la copia se descarta. El original nunca cambia. Con `func (c *Contador) Sumar()` imprimiría 2.',
            },
            {
              kind: 'bug',
              prompt: '`Escalar` no cambia el rectángulo. ¿En qué línea está el error?',
              code: [
                'type Rect struct {',
                '    Ancho, Alto int',
                '}',
                '',
                'func (r Rect) Escalar(f int) {',
                '    r.Ancho *= f',
                '    r.Alto *= f',
                '}',
              ],
              answer: 4,
              explain: 'El receptor es un valor, así que `Escalar` multiplica los campos de una copia. Como el método modifica el struct, necesita un receptor puntero: `func (r *Rect) Escalar(f int)`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el método `Retirar`: si no alcanza el saldo devuelve `false`; si alcanza, descuenta y devuelve `true`.',
              lines: [
                'func (c *Cuenta) Retirar(monto int) bool {',
                '    if monto > c.Saldo {',
                '        return false',
                '    }',
                '    c.Saldo -= monto',
                '    return true',
                '}',
              ],
              explain: 'Primero se descarta el caso que falla y se sale temprano; después queda el camino normal, sin sangría extra. El receptor es puntero porque `Retirar` cambia el saldo.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuándo conviene un receptor puntero?',
              options: [
                'Cuando el método modifica el struct, o cuando el struct es grande',
                'Siempre que el método devuelva algo',
                'Solo si los campos empiezan con mayúscula',
                'Nunca: Go copia los structs igual',
              ],
              answer: 0,
              explain: 'Un receptor puntero evita la copia: el método ve y cambia el struct original. Por eso es obligatorio si el método modifica algo, y conviene si el struct es grande. Que el método devuelva un valor no tiene nada que ver.',
            },
          ],
        },
        {
          id: 'jefe-datos',
          title: 'Jefe: Datos',
          boss: true,
          lesson: `### Repaso del mundo

- Un **arreglo** (\`[3]int\`) tiene largo fijo y se copia entero al asignarlo.
- Un **slice** (\`[]int\`) es una vista sobre un arreglo: copiarlo comparte la memoria. \`append\` devuelve el slice nuevo, que tienes que guardar.
- Un **map** devuelve el valor cero para las claves que no tiene; \`v, ok := m[k]\` dice si estaba. Un map declarado con \`var\` vale \`nil\` y no acepta escrituras: créalo con \`make\` o con un literal.
- Los métodos con receptor **puntero** cambian el original; con receptor **valor** trabajan sobre una copia.

\`\`\`go
type Carrito struct {
    Items []string
}

func (c *Carrito) Agregar(item string) {
    c.Items = append(c.Items, item)
}
\`\`\`

> Cuando dudes de qué comparte memoria, pregúntate qué se copia: un arreglo y un struct se copian enteros; un slice y un map copian solo una referencia a los mismos datos.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `a := []int{1, 2, 3}
b := a
b[0] = 99
fmt.Println(a)`,
              answers: ['[99 2 3]'],
              explain: '`a` es un slice: `b := a` copia solo la referencia al arreglo de fondo, no los datos. Cambiar `b[0]` cambia lo que ve `a`. Con un arreglo, `[3]int`, `a` seguiría siendo `[1 2 3]`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `m := map[string]int{"b": 2, "a": 1}
m["c"] = 3
delete(m, "b")
fmt.Println(m, len(m))`,
              options: ['map[a:1 c:3] 2', 'map[c:3 a:1] 2', 'map[a:1 b:0 c:3] 3', '{a:1 c:3} 2'],
              answer: 0,
              explain: '`delete` saca la clave `"b"` del todo (no la deja en cero), así que quedan dos. `Println` muestra los maps como `map[clave:valor …]` con las claves ordenadas.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `var notas map[string]int
notas["ana"] = 9
fmt.Println(notas)`,
              options: ['panic: assignment to entry in nil map', 'Imprime map[ana:9]', 'No compila', 'Imprime map[]'],
              answer: 0,
              explain: '`var notas map[string]int` crea un map `nil`: se puede leer (todo da cero), pero escribir en él provoca un pánico. Créalo con `notas := map[string]int{}` o con `make(map[string]int)`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para crear un slice vacío con capacidad para 10 elementos.',
              code: 's := ___([]int, 0, 10)',
              answers: ['make'],
              explain: '`make` crea slices, maps y canales ya listos para usar. Para un slice recibe el tipo, el largo y, opcionalmente, la capacidad.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `s := []int{0, 1, 2, 3, 4}
t := s[1:3]
fmt.Println(len(t), cap(t))`,
              options: ['2 4', '2 5', '3 4', '2 2'],
              answer: 0,
              explain: '`t` tiene los elementos 1 y 2, así que su largo es 2. Su capacidad va desde donde empieza (el índice 1 de `s`) hasta el final del arreglo de fondo: 4 lugares. Por eso un `append` sobre `t` escribiría encima de `s[3]`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `type Cuenta struct{ Saldo int }

func (c *Cuenta) Depositar(m int) { c.Saldo += m }

func main() {
    c := Cuenta{Saldo: 10}
    c.Depositar(5)
    fmt.Println(c)
}`,
              answers: ['{15}'],
              explain: '`Depositar` tiene receptor puntero, y Go toma la dirección de `c` solo al llamarlo. El cambio queda en el original, que se imprime como `{15}`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime? Ojo con el receptor.',
              code: `type Inventario struct {
    items map[string]int
}

func (inv Inventario) Agregar(nombre string) {
    inv.items[nombre]++
}

func main() {
    inv := Inventario{items: map[string]int{}}
    inv.Agregar("lápiz")
    fmt.Println(inv.items["lápiz"])
}`,
              options: ['1', '0', 'No compila', 'panic: assignment to entry in nil map'],
              answer: 0,
              explain: 'El receptor es un valor, así que `Agregar` recibe una copia del struct. Pero el campo es un map, y copiar un map copia solo la referencia: la copia y el original apuntan a los mismos datos. Si el campo fuera un `int`, el cambio se perdería.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función que devuelve solo los números pares de un slice.',
              lines: [
                'func pares(nums []int) []int {',
                '    var res []int',
                '    for _, n := range nums {',
                '        if n%2 == 0 {',
                '            res = append(res, n)',
                '        }',
                '    }',
                '    return res',
                '}',
              ],
              explain: '`res` empieza como un slice `nil`, y `append` funciona igual sobre él. Fíjate en que el resultado de `append` se vuelve a guardar en `res`, y en que el `return` va fuera del bucle.',
            },
            {
              kind: 'bug',
              prompt: 'Después del bucle, los dos jugadores siguen con 0 puntos. ¿En qué línea está el problema?',
              code: [
                'type Jugador struct {',
                '    Nombre string',
                '    Puntos int',
                '}',
                '',
                'func (j *Jugador) Ganar() { j.Puntos += 10 }',
                '',
                'func main() {',
                '    jugadores := []Jugador{{"Ana", 0}, {"Luis", 0}}',
                '    for _, j := range jugadores {',
                '        j.Ganar()',
                '    }',
                '    fmt.Println(jugadores)',
                '}',
              ],
              answer: 9,
              hint: '¿Qué hay en `j` en cada vuelta: el elemento del slice o otra cosa?',
              explain: '`range` entrega en `j` una **copia** de cada elemento. `Ganar` recibe la dirección de esa copia y la modifica a ella, no al slice. Recorre por índice para tocar el original: `for i := range jugadores { jugadores[i].Ganar() }`.',
            },
          ],
        },
      ],
    },
    {
      id: 'idiomatico',
      title: 'Go idiomático',
      description: 'Errores como valores, interfaces que se cumplen solas y concurrencia con goroutines y canales.',
      levels: [
        {
          id: 'errores-e-interfaces',
          title: 'Errores e interfaces',
          lesson: `### Los errores son valores

En Go no hay excepciones para los errores de todos los días. Una función que puede fallar devuelve un \`error\` como último resultado, y quien la llama lo revisa en el momento:

\`\`\`go
n, err := strconv.Atoi("42x")
if err != nil {
    fmt.Println("no es un número:", err)
    return
}
fmt.Println(n * 2)
\`\`\`

\`nil\` significa «sin error». Creas los tuyos con \`errors.New("…")\` o con \`fmt.Errorf\`, que arma el mensaje como \`Printf\`.

### Interfaces implícitas

Una interfaz es una lista de métodos. Un tipo la cumple con solo tener esos métodos: no existe \`implements\`.

\`\`\`go
type Figura interface {
    Area() float64
}

type Cuadrado struct{ Lado float64 }

func (c Cuadrado) Area() float64 { return c.Lado * c.Lado }
\`\`\`

\`Cuadrado\` ya es una \`Figura\`. Y \`error\` es una interfaz más: cualquier tipo con un método \`Error() string\` es un error.

> Revisa el error justo después de cada llamada y sal temprano: así el camino normal queda a la izquierda, sin sangría.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué devuelve `strconv.Atoi("12a")`?',
              options: ['0 y un error distinto de nil', '12 y nil', 'Nada: entra en pánico', '12 y un error'],
              answer: 0,
              explain: '`Atoi` no adivina: si el texto no es un número entero completo, devuelve `0` y un error que explica qué falló. Que falle es normal, por eso se informa con un valor y no con un pánico.',
            },
            {
              kind: 'input',
              prompt: 'Completa la revisión del error.',
              code: `datos, err := os.ReadFile("config.json")
if err ___ nil {
    return err
}`,
              answers: ['!='],
              explain: 'Hay error cuando `err` **no** es `nil`. Es la línea que más vas a escribir en Go: `if err != nil { … }`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función que divide y avisa con un error si el divisor es cero.',
              lines: [
                'func dividir(a, b int) (int, error) {',
                '    if b == 0 {',
                '        return 0, errors.New("división por cero")',
                '    }',
                '    return a / b, nil',
                '}',
              ],
              explain: 'La función devuelve dos valores: el resultado y el error. En el caso que falla, el resultado es cero (nadie debería usarlo) y el error explica por qué. Si todo sale bien, el error es `nil`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué necesita el tipo `Circulo` para poder usarse como una `Figura`?',
              code: `type Figura interface {
    Area() float64
    Perimetro() float64
}

type Circulo struct{ Radio float64 }`,
              options: [
                'Tener los métodos Area() float64 y Perimetro() float64',
                'Declararlo como type Circulo struct implements Figura',
                'Registrarlo con una llamada a interface.Add',
                'Incluir un campo de tipo Figura',
              ],
              answer: 0,
              explain: 'En Go las interfaces se cumplen de forma implícita: si `Circulo` tiene los dos métodos con esas firmas exactas, ya es una `Figura`. No hay que declarar nada más, ni siquiera en el mismo paquete.',
            },
            {
              kind: 'bug',
              prompt: 'Esta función informa errores cuando todo sale bien, y calla cuando falla. ¿Qué línea está mal?',
              code: [
                'func guardar(ruta string, datos []byte) error {',
                '    err := os.WriteFile(ruta, datos, 0644)',
                '    if err == nil {',
                '        return fmt.Errorf("guardar %s: %v", ruta, err)',
                '    }',
                '    return nil',
                '}',
              ],
              answer: 2,
              explain: 'La condición está al revés: con `== nil` entra justo cuando **no** hubo error. Tiene que ser `if err != nil`. Agregar contexto al mensaje (`guardar config.json: …`) es buena costumbre.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type ErrSaldo struct{ Falta int }

func (e ErrSaldo) Error() string {
    return fmt.Sprintf("saldo insuficiente: faltan %d", e.Falta)
}

func main() {
    var err error = ErrSaldo{Falta: 30}
    fmt.Println(err)
}`,
              options: [
                'saldo insuficiente: faltan 30',
                '{30}',
                'ErrSaldo{Falta: 30}',
                'No compila: ErrSaldo no es un error',
              ],
              answer: 0,
              explain: '`ErrSaldo` tiene un método `Error() string`, así que cumple la interfaz `error` sin declararlo. `Println` usa ese método para mostrar un error, en vez de imprimir los campos.',
            },
          ],
        },
        {
          id: 'goroutines-y-canales',
          title: 'Goroutines y canales',
          lesson: `### Goroutines

Con \`go\` delante, una llamada corre de forma concurrente, en una **goroutine**, y la función que la lanzó sigue sin esperarla. Cuando \`main\` termina, termina el programa, aunque queden goroutines a medio camino.

### Esperar con \`sync.WaitGroup\`

\`\`\`go
var wg sync.WaitGroup
for i := 1; i <= 3; i++ {
    wg.Add(1)
    go func() {
        defer wg.Done()
        fmt.Println("tarea", i)
    }()
}
wg.Wait()
\`\`\`

\`Add\` suma tareas pendientes, \`Done\` resta una (con \`defer\`, al terminar la función) y \`Wait\` espera hasta llegar a cero. Las tres líneas salen en cualquier orden. Desde Go 1.22, cada vuelta del \`for\` tiene su propia \`i\`.

### Canales

Un canal comunica goroutines y las sincroniza: \`ch <- v\` envía y \`v := <-ch\` recibe. En un canal sin búfer, el que envía espera a que alguien reciba.

\`\`\`go
ch := make(chan int)
go func() { ch <- 42 }()
fmt.Println(<-ch) // 42
\`\`\`

> El lema de Go: «no comuniques compartiendo memoria; comparte memoria comunicando». Pasa los datos por canales en vez de tocar las mismas variables desde varias goroutines.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime casi siempre este programa?',
              code: `func main() {
    go fmt.Println("hola desde la goroutine")
}`,
              options: [
                'Nada: main termina sin esperar a la goroutine',
                'hola desde la goroutine',
                'Un error de compilación',
                'Nada, y se queda esperando para siempre',
              ],
              answer: 0,
              explain: '`go` lanza la llamada y sigue adelante sin esperarla. `main` termina enseguida, y con ella el programa, antes de que la goroutine llegue a imprimir. Para esperarla hace falta sincronizar: un `WaitGroup` o un canal.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `main` espere a todas las goroutines antes de seguir.',
              code: `var wg sync.WaitGroup
for _, url := range urls {
    wg.Add(1)
    go func() {
        defer wg.Done()
        descargar(url)
    }()
}
wg.___()
fmt.Println("todo descargado")`,
              answers: ['Wait'],
              explain: '`wg.Wait()` bloquea hasta que el contador vuelve a cero, es decir, hasta que cada `Add(1)` tuvo su `Done()`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que una goroutine envíe `listo` por un canal y `main` lo imprima.',
              lines: ['ch := make(chan string)', 'go func() {', '    ch <- "listo"', '}()', 'fmt.Println(<-ch)'],
              explain: 'El canal tiene que existir antes de la goroutine que lo usa. `<-ch` en `main` espera hasta que llega el valor, así que no hace falta un `WaitGroup`: recibir ya sincroniza.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `func main() {
    ch := make(chan int)
    ch <- 1
    fmt.Println(<-ch)
}`,
              options: ['fatal error: all goroutines are asleep - deadlock!', 'Imprime 1', 'Imprime 0', 'No compila'],
              answer: 0,
              explain: 'En un canal sin búfer, enviar espera a que otra goroutine reciba. Pero la única goroutine es `main`, que está bloqueada enviando y nunca llega a la línea que recibe. Go lo detecta y aborta con *deadlock*.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ch := make(chan int, 2)
ch <- 1
ch <- 2
fmt.Println(len(ch), cap(ch))`,
              options: ['2 2', 'Nada: se bloquea porque nadie recibe', '0 2', '1 2'],
              answer: 0,
              explain: '`make(chan int, 2)` crea un canal con búfer para 2 valores: enviar no espera mientras haya lugar. Ahora hay 2 valores guardados (`len`) en un búfer de 2 (`cap`). Un tercer envío sí se bloquearía.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa se queda colgado para siempre. ¿Qué línea está mal?',
              code: [
                'var wg sync.WaitGroup',
                'for _, url := range urls {',
                '    wg.Add(1)',
                '    go func() {',
                '        defer wg.Wait()',
                '        descargar(url)',
                '    }()',
                '}',
                'wg.Wait()',
              ],
              answer: 4,
              explain: 'Cada goroutine tiene que avisar que terminó con `wg.Done()`. Con `wg.Wait()` en su lugar, ninguna resta del contador: todas se quedan esperando a que llegue a cero, y `main` también.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `ch := make(chan int, 3)
ch <- 1
ch <- 2
ch <- 3
close(ch)

suma := 0
for v := range ch {
    suma += v
}
fmt.Println(suma)`,
              answers: ['6'],
              explain: '`for v := range ch` recibe valores hasta que el canal está cerrado y vacío. Por eso hace falta `close(ch)`: sin él, después del tercer valor el bucle esperaría para siempre.',
            },
          ],
        },
        {
          id: 'jefe-idiomatico',
          title: 'Jefe: Go idiomático',
          boss: true,
          lesson: `### Repaso del mundo

- Las funciones que pueden fallar devuelven \`(resultado, error)\`, y el error se revisa enseguida con \`if err != nil\`.
- \`fmt.Errorf("contexto: %w", err)\` agrega contexto y **envuelve** el error original; \`errors.Is(err, objetivo)\` lo encuentra aunque esté envuelto.
- Un tipo cumple una interfaz con solo tener sus métodos.
- \`go f()\` lanza una goroutine; \`sync.WaitGroup\` espera a un grupo; los canales comunican y sincronizan.

\`\`\`go
var ErrNoExiste = errors.New("no existe")

func buscar(id int) (string, error) {
    if id != 1 {
        return "", fmt.Errorf("buscar %d: %w", id, ErrNoExiste)
    }
    return "Ana", nil
}
\`\`\`

> Este jefe junta errores, interfaces y concurrencia. Varias preguntas tienen trampas de orden: piensa qué pasa si una goroutine va más rápido que otra.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuál es la firma idiomática de una función que lee un archivo y puede fallar?',
              options: [
                'func Leer(ruta string) ([]byte, error)',
                'func Leer(ruta string) (error, []byte)',
                'func Leer(ruta string) []byte',
                'func Leer(ruta string, err *error) []byte',
              ],
              answer: 0,
              explain: 'En Go el error va como **último** resultado. Devolver solo `[]byte` obliga a entrar en pánico si falla, y pasar un puntero a `error` es un estilo de otros lenguajes. Así lo hace la biblioteca estándar: `os.ReadFile(name string) ([]byte, error)`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `_, err := strconv.Atoi("diez")
fmt.Println(err == nil)`,
              answers: ['false'],
              explain: '`"diez"` no es un número en dígitos, así que `Atoi` devuelve un error, y `err == nil` es `false`. El `_` descarta el primer resultado, que sería `0`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var ErrNoExiste = errors.New("no existe")

func main() {
    err := fmt.Errorf("buscar usuario 7: %w", ErrNoExiste)
    fmt.Println(errors.Is(err, ErrNoExiste))
}`,
              options: ['true', 'false', 'No compila', 'buscar usuario 7: no existe'],
              answer: 0,
              explain: '`%w` envuelve el error original dentro del nuevo, y `errors.Is` recorre la cadena hasta encontrarlo. Con `%v` el mensaje sería el mismo, pero el original se perdería y daría `false`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para agregar contexto sin perder el error original.',
              code: `if err != nil {
    return fmt.Errorf("leer config: ___", err)
}`,
              answers: ['%w'],
              explain: '`%w` es como `%v` para el mensaje, pero además guarda el error original dentro del nuevo. Así, quien lo recibe puede preguntar con `errors.Is` o `errors.As` por la causa de fondo.',
            },
            {
              kind: 'bug',
              prompt: 'El compilador dice que `Email` no cumple `Notificador`. ¿Qué línea hay que corregir?',
              code: [
                'type Notificador interface {',
                '    Enviar(msg string) error',
                '}',
                '',
                'type Email struct{ Para string }',
                '',
                'func (e Email) Enviar(msg string) {',
                '    fmt.Println("a", e.Para+":", msg)',
                '}',
                '',
                'var n Notificador = Email{Para: "ana@ejemplo.com"}',
              ],
              answer: 6,
              explain: 'Para cumplir una interfaz, la firma del método tiene que coincidir exacta, resultados incluidos. A `Enviar` le falta devolver `error`: `func (e Email) Enviar(msg string) error { …; return nil }`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `type Figura interface{ Area() float64 }

type Cuadrado struct{ L float64 }
type Rect struct{ Ancho, Alto float64 }

func (c Cuadrado) Area() float64 { return c.L * c.L }
func (r Rect) Area() float64     { return r.Ancho * r.Alto }

func main() {
    figuras := []Figura{Cuadrado{2}, Rect{1, 3}}
    total := 0.0
    for _, f := range figuras {
        total += f.Area()
    }
    fmt.Println(total)
}`,
              answers: ['7'],
              explain: 'Los dos tipos cumplen `Figura`, así que caben en el mismo slice, y cada uno responde `Area` a su manera: 4 + 3. Un `float64` sin decimales se imprime como `7`, no como `7.0`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func main() {
    hecho := make(chan bool)
    go func() {
        fmt.Println("trabajando")
        hecho <- true
    }()
    <-hecho
    fmt.Println("listo")
}`,
              options: [
                'trabajando y después listo, siempre en ese orden',
                'listo y después trabajando',
                'Las dos líneas, en cualquier orden',
                'Solo listo',
              ],
              answer: 0,
              explain: '`<-hecho` bloquea a `main` hasta que la goroutine envía, y la goroutine envía después de imprimir. Un canal no solo pasa datos: también impone un orden entre goroutines.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para calcular los cuadrados en goroutines y cerrar el canal cuando todas terminaron.',
              lines: [
                'for _, n := range nums {',
                '    wg.Add(1)',
                '    go func() {',
                '        resultados <- n * n',
                '        wg.Done()',
                '    }()',
                '}',
                'wg.Wait()',
                'close(resultados)',
              ],
              explain: '`Add` va antes de lanzar la goroutine (si fuera adentro, `Wait` podría llegar primero). Cada goroutine envía y solo después avisa con `Done`. Y el canal se cierra solo cuando `Wait` confirma que nadie más va a enviar: enviar a un canal cerrado es un pánico.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué puede imprimir con Go 1.22 o posterior?',
              code: `var wg sync.WaitGroup
for i := 0; i < 3; i++ {
    wg.Add(1)
    go func() {
        defer wg.Done()
        fmt.Print(i)
    }()
}
wg.Wait()`,
              options: [
                '012, 201 o cualquier otro orden de 0, 1 y 2',
                '333',
                '012, siempre en ese orden',
                'Nada: main no espera',
              ],
              answer: 0,
              explain: 'Desde Go 1.22, cada vuelta del `for` tiene su propia `i`, así que cada goroutine imprime un número distinto. El orden depende de cómo se repartan las goroutines, así que no está garantizado. Antes de 1.22 todas compartían la misma `i`, y era común ver `333`.',
            },
          ],
        },
      ],
    },
    {
      id: 'funciones',
      title: 'Funciones a fondo',
      description: 'Funciones como valores, closures con estado, variádicas, retornos con nombre, y defer, panic y recover.',
      levels: [
        {
          id: 'closures',
          title: 'Funciones como valores',
          lesson: `### Funciones como valores

En Go, una función es un valor más: la guardas en una variable, la pasas como argumento o la devuelves desde otra función. Su tipo dice qué recibe y qué devuelve: \`func(int) int\`.

\`\`\`go
func contador() func() int {
    n := 0
    return func() int {
        n++
        return n
    }
}

siguiente := contador()
fmt.Println(siguiente(), siguiente()) // 1 2
\`\`\`

### Closures

La función anónima que devuelve \`contador\` usa \`n\`, una variable de afuera. Eso la vuelve un **closure**: se queda con la variable misma, no con una copia de su valor. Por eso \`n\` sigue viva entre llamadas, y cada llamada ve lo que dejó la anterior.

Cada llamada a \`contador()\` crea una \`n\` nueva: dos contadores no comparten la cuenta.

> El valor cero de un tipo función es \`nil\`, y llamar a una función \`nil\` es un pánico.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func aplicar(f func(int) int, x int) int {
    return f(x)
}

func main() {
    doble := func(n int) int { return n * 2 }
    fmt.Println(aplicar(doble, 5))
}`,
              options: ['10', '5', 'func(int) int', 'No compila: una función no se puede pasar como argumento'],
              answer: 0,
              explain: '`doble` es una variable cuyo valor es una función, y `aplicar` la recibe como cualquier otro argumento: su parámetro `f` tiene tipo `func(int) int`. `aplicar(doble, 5)` llama a `doble(5)`, que da 10.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func contador() func() int {
    n := 0
    return func() int {
        n++
        return n
    }
}

func main() {
    a := contador()
    b := contador()
    a()
    a()
    fmt.Println(a(), b())
}`,
              answers: ['3 1'],
              explain: 'Cada llamada a `contador()` crea su propia `n`, y el closure que devuelve se queda con esa. `a` ya se llamó dos veces, así que la tercera da 3; `b` tiene su propia cuenta, que recién empieza: 1.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tipo de `op`: una función que recibe dos `int` y devuelve un `int`.',
              code: `var op ___
op = func(a, b int) int { return a + b }
fmt.Println(op(2, 3))`,
              answers: ['func(int, int) int', 'func(a, b int) int', 'func(a int, b int) int', 'func(x, y int) int'],
              explain: 'El tipo de una función se escribe como su firma, sin el nombre ni el cuerpo: `func(int, int) int`. Los nombres de los parámetros son opcionales en el tipo y no lo cambian: `func(a, b int) int` es el mismo tipo.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `x := 1
mostrar := func() { fmt.Println(x) }
x = 5
mostrar()`,
              options: ['5', '1', '0', 'No compila: x cambia después de crear la función'],
              answer: 0,
              explain: 'Un closure no guarda una copia del valor que tenía `x` cuando se creó: usa la variable misma. Cuando `mostrar()` corre, `x` ya vale 5.',
            },
            {
              kind: 'bug',
              prompt: 'Este contador devuelve 1 en cada llamada. ¿Qué línea está mal?',
              code: [
                'func contador() func() int {',
                '    return func() int {',
                '        n := 0',
                '        n++',
                '        return n',
                '    }',
                '}',
              ],
              answer: 2,
              explain: '`n` se declara dentro de la función anónima, así que nace de nuevo, en 0, en cada llamada. Para que la cuenta sobreviva, `n := 0` tiene que ir en `contador`, antes del `return`: así el closure se queda con una sola `n` que comparten todas sus llamadas.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función `mapear`, que aplica `f` a cada número y devuelve los resultados.',
              lines: [
                'func mapear(nums []int, f func(int) int) []int {',
                '    res := make([]int, 0, len(nums))',
                '    for _, n := range nums {',
                '        res = append(res, f(n))',
                '    }',
                '    return res',
                '}',
              ],
              explain: '`f` es un parámetro como cualquier otro, solo que su tipo es una función, y se llama con `f(n)`. El slice de resultados se crea antes del bucle y se devuelve después. Con `func(n int) int { return n * n }`, `mapear([]int{1, 2, 3}, …)` da `[1 4 9]`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `var f func(string)
f("hola")`,
              options: [
                'Un pánico: f vale nil y no hay función que llamar',
                'Nada: llamar a una función nil no hace nada',
                'No compila: f no tiene cuerpo',
                'Imprime hola',
              ],
              answer: 0,
              explain: 'Una variable de tipo función que no se inicializó vale `nil`. El compilador no puede saberlo, así que compila; al ejecutarse, la llamada falla con `panic: runtime error: invalid memory address or nil pointer dereference`. Si una función es opcional, pregunta `if f != nil` antes de llamarla.',
            },
          ],
        },
        {
          id: 'variadicas',
          title: 'Variádicas y retornos con nombre',
          lesson: `### Funciones variádicas

Si el último parámetro lleva \`...\` antes del tipo, la función acepta cualquier cantidad de argumentos de ese tipo, incluso ninguno. Adentro, ese parámetro es un slice:

\`\`\`go
func sumar(nums ...int) int {
    total := 0
    for _, n := range nums {
        total += n
    }
    return total
}

sumar()        // 0
sumar(1, 2, 3) // 6
s := []int{4, 5}
sumar(s...)    // 9: el slice va como la lista de argumentos
\`\`\`

\`fmt.Println\` es variádica: por eso recibe tantos argumentos como quieras.

### Retornos con nombre

Los resultados pueden tener nombre: \`func dividir(a, b int) (cociente, resto int)\`. Son variables que ya existen al entrar en la función, empiezan en su valor cero, y un \`return\` a secas devuelve lo que valgan en ese momento.

> El \`return\` a secas va bien en funciones cortas. En las largas obliga a buscar qué se está devolviendo: ahí conviene escribir los valores.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func contar(palabras ...string) int {
    return len(palabras)
}

func main() {
    fmt.Println(contar(), contar("a", "b", "c"))
}`,
              options: ['0 3', '1 3', '0 1', 'No compila: contar() necesita al menos un argumento'],
              answer: 0,
              explain: 'Una función variádica acepta cero o más argumentos. Sin argumentos, `palabras` es un slice vacío y su largo es 0; con tres, es un slice de tres elementos.',
            },
            {
              kind: 'input',
              prompt: 'Completa para pasar el slice entero a la función variádica `sumar(nums ...int)`.',
              code: `nums := []int{3, 4, 5}
fmt.Println(sumar(___))`,
              answers: ['nums...'],
              explain: '`nums...` reparte el slice como la lista de argumentos, y se imprime 12. Sin los puntos no compila: `cannot use nums (variable of type []int) as int value in argument to sumar`, porque cada argumento suelto tiene que ser un `int`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func registrar(partes ...string, nivel int) {',
                '    for _, p := range partes {',
                '        fmt.Println(nivel, p)',
                '    }',
                '}',
              ],
              answer: 0,
              explain: 'El parámetro variádico tiene que ser el último: si no, Go no sabría dónde terminan las `partes` y dónde empieza `nivel`. El error es `can only use ... with final parameter in list`. Se arregla con `func registrar(nivel int, partes ...string)`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func dividir(a, b int) (cociente, resto int) {
    cociente = a / b
    resto = a % b
    return
}

func main() {
    q, r := dividir(17, 5)
    fmt.Println(q, r)
}`,
              answers: ['3 2'],
              explain: '`cociente` y `resto` existen desde que empieza la función. Se les asigna con `=` (con `:=` se declararían otras variables), y el `return` a secas devuelve sus valores: 17 / 5 es 3, con resto 2.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func buscar(nums []int, x int) (pos int, ok bool) {
    for i, n := range nums {
        if n == x {
            return i, true
        }
    }
    return
}

func main() {
    fmt.Println(buscar([]int{7, 8, 9}, 5))
}`,
              options: ['0 false', '-1 false', '<nil> false', 'No compila: el último return no tiene valores'],
              answer: 0,
              explain: 'El 5 no está, así que se llega al `return` a secas, que devuelve los resultados con nombre tal como están: nadie los tocó, así que tienen su valor cero, `0` y `false`. Y `Println` acepta los dos resultados de `buscar` directamente como argumentos.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `maximo`, que exige al menos un número (`primero`) y acepta cualquier cantidad más.',
              lines: [
                'func maximo(primero int, resto ...int) int {',
                '    mayor := primero',
                '    for _, n := range resto {',
                '        if n > mayor {',
                '            mayor = n',
                '        }',
                '    }',
                '    return mayor',
                '}',
              ],
              explain: 'Separar `primero` de `resto ...int` hace que el compilador exija al menos un argumento: `maximo()` no compila. El bucle recorre `resto`, que es un `[]int`, y `maximo(3, 9, 4)` da 9.',
            },
            {
              kind: 'choice',
              prompt: 'Con `func sumar(nums ...int) int` y `nums := []int{1, 2}`, ¿cuál de estas llamadas no compila?',
              options: ['sumar(1, nums...)', 'sumar(nums...)', 'sumar()', 'sumar(1, 2)'],
              answer: 0,
              explain: '`nums...` tiene que ocupar toda la parte variádica: no se mezcla con argumentos sueltos, y Go responde `too many arguments in call to sumar`. Si quieres sumar también el 1, agrégalo al slice: `sumar(append([]int{1}, nums...)...)`.',
            },
          ],
        },
        {
          id: 'defer-panic-recover',
          title: 'defer, panic y recover',
          lesson: `### defer

\`defer\` anota una llamada para cuando la función termine, salga por donde salga: un \`return\`, el final del cuerpo o un pánico. Sirve para no olvidar la limpieza: \`defer f.Close()\` justo después de abrir un archivo.

\`\`\`go
func main() {
    for i := 1; i <= 3; i++ {
        defer fmt.Println("defer", i)
    }
    fmt.Println("fin")
}
\`\`\`

Imprime \`fin\` y después \`defer 3\`, \`defer 2\` y \`defer 1\`: las llamadas diferidas corren al revés, como una pila (la última en entrar es la primera en salir). Y sus argumentos se evalúan **en el momento del \`defer\`**, no al final.

### panic y recover

\`panic\` corta la función y empieza a deshacer la pila de llamadas, corriendo los \`defer\` de cada una. Si nadie lo detiene, el programa termina con el mensaje y la traza. \`recover()\`, llamado dentro de una función diferida, detiene el pánico y devuelve su valor; fuera de un \`defer\` devuelve \`nil\` y no hace nada.

> \`panic\` es para lo que no debería pasar nunca. Lo que puede fallar en el uso normal se devuelve como \`error\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime? (`fmt.Print` no agrega un salto de línea).',
              code: `func main() {
    defer fmt.Print("a")
    defer fmt.Print("b")
    fmt.Print("c")
}`,
              answers: ['cba'],
              explain: '`c` se imprime enseguida. Los dos `defer` esperan a que `main` termine y corren en orden inverso: primero el último que se anotó, `b`, y después `a`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func main() {
    x := 1
    defer fmt.Println("x vale", x)
    x = 10
}`,
              options: ['x vale 1', 'x vale 10', 'x vale 0', 'Nada: main termina antes del defer'],
              answer: 0,
              explain: 'Los argumentos de una llamada diferida se evalúan cuando se ejecuta el `defer`, no cuando la llamada corre. En ese momento `x` valía 1, y eso es lo que queda guardado.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime? Fíjate en qué se difiere.',
              code: `func main() {
    x := 1
    defer func() { fmt.Println("x vale", x) }()
    x = 10
}`,
              options: ['x vale 10', 'x vale 1', 'x vale 0', 'No compila: defer necesita una función con nombre'],
              answer: 0,
              explain: 'Lo diferido es un closure sin argumentos: al momento del `defer` no hay nada que evaluar. El closure lee `x` cuando corre, al final de `main`, y para entonces vale 10.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `seguro` se recupere del pánico.',
              code: `func seguro() {
    defer func() {
        if r := ___(); r != nil {
            fmt.Println("recuperado:", r)
        }
    }()
    panic("algo salió mal")
}`,
              answers: ['recover'],
              explain: '`recover()` dentro de una función diferida detiene el pánico y devuelve el valor que recibió `panic`. Imprime `recuperado: algo salió mal`, y `seguro` termina con normalidad: quien la llamó sigue como si nada.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func dividir(a, b int) (res int, err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("falló: %v", r)
        }
    }()
    return a / b, nil
}

func main() {
    fmt.Println(dividir(10, 0))
}`,
              options: [
                '0 falló: runtime error: integer divide by zero',
                'panic: runtime error: integer divide by zero',
                '0 <nil>',
                'No compila: un defer no puede cambiar err',
              ],
              answer: 0,
              explain: 'Dividir un entero por cero es un pánico. Antes de que salga de `dividir`, corre la función diferida: `recover` lo detiene, y como `err` es un resultado con nombre, asignarle algo cambia lo que la función devuelve. `res` nunca se asignó y queda en 0. Así se convierte un pánico en un `error`.',
            },
            {
              kind: 'bug',
              prompt: 'No compila: `expression in defer must be function call`. ¿Qué línea hay que corregir?',
              code: [
                'func procesar() (err error) {',
                '    defer func() {',
                '        if r := recover(); r != nil {',
                '            err = fmt.Errorf("recuperado: %v", r)',
                '        }',
                '    }',
                '    panic("fallo")',
                '}',
              ],
              answer: 5,
              explain: '`defer` necesita una **llamada**, no una función. `func() { … }` solo define la función anónima; los `()` del final la llaman. La línea tiene que ser `}()`, igual que en `go func() { … }()`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `seguro`, que llama a `f` y convierte un pánico en un `error`.',
              lines: [
                'func seguro(f func()) (err error) {',
                '    defer func() {',
                '        if r := recover(); r != nil {',
                '            err = fmt.Errorf("pánico: %v", r)',
                '        }',
                '    }()',
                '    f()',
                '    return nil',
                '}',
              ],
              explain: 'El `defer` tiene que anotarse **antes** de llamar a `f`: si `f()` entra en pánico antes de que exista el `defer`, nada lo recupera. Si `f` termina bien, `return nil` deja `err` en `nil`; si entra en pánico, el `return` nunca llega y la función diferida pone el error.',
            },
          ],
        },
        {
          id: 'jefe-funciones',
          title: 'Jefe: Funciones a fondo',
          boss: true,
          lesson: `### Repaso del mundo

- Las funciones son valores: se guardan, se pasan y se devuelven. Un **closure** se queda con las variables de afuera que usa, no con copias.
- \`func f(xs ...int)\` recibe cualquier cantidad de \`int\`, que adentro son un \`[]int\`; \`f(s...)\` pasa un slice entero.
- Los resultados con nombre empiezan en su valor cero, y un \`return\` a secas los devuelve.
- \`defer\` corre al salir de la función, en orden inverso, con los argumentos evaluados en el momento del \`defer\`.
- \`recover()\`, dentro de una función diferida, detiene un \`panic\`.

\`\`\`go
func intentar(f func()) (ok bool) {
    defer func() {
        if recover() != nil {
            ok = false
        }
    }()
    f()
    return true
}
\`\`\`

> Un \`return\` con valores primero asigna los resultados con nombre y después corre los \`defer\`: una función diferida todavía puede cambiarlos.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `func main() {
    defer fmt.Println("limpieza")
    panic("se rompió")
}`,
              options: [
                'Imprime limpieza y después termina con panic: se rompió',
                'Termina con panic: se rompió sin imprimir limpieza',
                'Imprime limpieza y termina sin error',
                'Termina con panic: se rompió y después imprime limpieza',
              ],
              answer: 0,
              explain: 'Un pánico deshace la pila corriendo los `defer` que encuentra, así que `limpieza` se imprime. Como nadie llama a `recover`, después el programa termina con `panic: se rompió` y la traza de la goroutine. Por eso la limpieza va en un `defer`: corre incluso si algo explota.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime este `main`?',
              code: `func main() {
    for i := 0; i < 3; i++ {
        defer fmt.Print(i)
    }
}`,
              answers: ['210'],
              explain: 'Cada vuelta anota un `defer` con el valor que tenía `i` en ese momento: 0, 1 y 2. Al terminar `main` corren al revés: `210`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func acumulador() func(int) int {
    total := 0
    return func(x int) int {
        total += x
        return total
    }
}

func main() {
    sumar := acumulador()
    sumar(10)
    sumar(5)
    fmt.Println(sumar(1))
}`,
              answers: ['16'],
              explain: 'El closure se queda con `total`, que sobrevive entre llamadas: 10, después 15 y por último 16. Los resultados de las dos primeras llamadas se descartan, pero la suma igual quedó guardada en `total`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `ops := map[string]func(int, int) int{
    "+": func(a, b int) int { return a + b },
    "*": func(a, b int) int { return a * b },
}
fmt.Println(ops["*"](3, 4), ops["+"](3, 4))`,
              answers: ['12 7'],
              explain: 'Las funciones son valores, así que pueden ser los valores de un map. `ops["*"]` devuelve la función de multiplicar, y `(3, 4)` la llama. Ojo: con una clave que no está, el map devuelve el valor cero, `nil`, y llamarlo es un pánico.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func f() (n int) {
    defer func() { n *= 2 }()
    return 3
}

func main() {
    fmt.Println(f())
}`,
              options: ['6', '3', '0', 'No compila: return 3 con un resultado con nombre'],
              answer: 0,
              explain: '`return 3` primero asigna 3 a `n`, después corren los `defer`, y recién entonces la función devuelve. La función diferida duplica `n`, así que `f()` devuelve 6. Con un resultado sin nombre, el `defer` no tendría cómo tocarlo.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func promedio(nums ...float64) float64 {',
                '    total := 0.0',
                '    for _, n := range nums {',
                '        total += n',
                '    }',
                '    return total / float64(len(nums))',
                '}',
                '',
                'func main() {',
                '    notas := []float64{6, 7, 8}',
                '    fmt.Println(promedio(notas))',
                '}',
              ],
              answer: 10,
              explain: '`promedio` espera `float64` sueltos, y `notas` es un `[]float64`: `cannot use notas (variable of type []float64) as float64 value in argument to promedio`. Con `promedio(notas...)` el slice se reparte como argumentos, y el programa imprime 7.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `generador`, que devuelve una función que da ids seguidos: `pedido-1`, `pedido-2`…',
              lines: [
                'func generador(prefijo string) func() string {',
                '    n := 0',
                '    return func() string {',
                '        n++',
                '        return fmt.Sprintf("%s-%d", prefijo, n)',
                '    }',
                '}',
              ],
              explain: '`n` se declara una vez, fuera del closure, para que la cuenta sobreviva entre llamadas; `prefijo` también queda capturado. Adentro, primero se incrementa y después se arma el id, así el primero es `pedido-1`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `registrar` acepte cualquier cantidad de valores de cualquier tipo, como `Printf`.',
              code: `func registrar(formato string, args ___) {
    fmt.Printf("[log] "+formato+"\\n", args...)
}

registrar("%d usuarios en %s", 3, "Lima")`,
              answers: ['...any', '...interface{}'],
              explain: '`...any` recibe valores de cualquier tipo, que adentro son un `[]any`. Para pasárselos a `Printf` hace falta `args...`: sin los puntos, `Printf` recibiría un solo argumento, el slice entero. Imprime `[log] 3 usuarios en Lima`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime con Go 1.22 o posterior?',
              code: `var fs []func()
for i := 0; i < 3; i++ {
    fs = append(fs, func() { fmt.Print(i) })
}
for _, f := range fs {
    f()
}`,
              options: ['012', '333', '222', '000'],
              answer: 0,
              explain: 'Cada closure se queda con la variable `i`, no con su valor. Desde Go 1.22, cada vuelta del `for` tiene su propia `i`, así que cada closure guarda una distinta: `012`. Antes de 1.22 había una sola `i` para todo el bucle, que al final valía 3, y se imprimía `333`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func intentar() {
    defer func() {
        fmt.Println("recuperado:", recover())
    }()
    panic("sin batería")
}

func main() {
    intentar()
    fmt.Println("sigue")
}`,
              options: [
                'recuperado: sin batería, y después sigue',
                'recuperado: sin batería, y el programa termina con el pánico',
                'recuperado: <nil>, y después sigue',
                'panic: sin batería',
              ],
              answer: 0,
              explain: '`recover()` detiene el pánico y devuelve el valor que recibió `panic`. Desde ese momento, `intentar` termina como si hubiera hecho un `return`, y `main` sigue en la línea siguiente: el pánico no vuelve a aparecer.',
            },
          ],
        },
      ],
    },
    {
      id: 'tipos',
      title: 'Tipos a fondo',
      description: 'Composición con embedding, genéricos con restricciones, y type assertions para mirar dentro de una interfaz.',
      levels: [
        {
          id: 'embedding',
          title: 'Embedding y composición',
          lesson: `### Composición en vez de herencia

Go no tiene herencia. En su lugar, un struct puede **incrustar** otro tipo (*embedding*): lo pones entre los campos, solo con su tipo, sin nombre.

\`\`\`go
type Motor struct{ Potencia int }

func (m Motor) Encender() string { return "brrrum" }

type Auto struct {
    Motor // incrustado: el campo se llama Motor
    Marca string
}

a := Auto{Motor{150}, "Fiat"}
fmt.Println(a.Potencia, a.Encender()) // 150 brrrum
\`\`\`

Los campos y métodos de \`Motor\` quedan **promovidos**: los usas desde \`a\` como si fueran de \`Auto\`. \`a.Encender()\` es un atajo de \`a.Motor.Encender()\`. Y como los métodos promovidos cuentan, \`Auto\` cumple las interfaces que cumple \`Motor\`.

Si \`Auto\` define su propio \`Encender\`, ese gana: el de afuera tapa al de adentro, que sigue disponible como \`a.Motor.Encender()\`.

Las interfaces también se componen: \`io.ReadWriter\` incrusta \`io.Reader\` e \`io.Writer\`, y pide los métodos de las dos.

> Un \`Auto\` no es un \`Motor\`: no puedes pasar un \`Auto\` donde se pide un \`Motor\`. Embedding es composición, no herencia.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Persona struct{ Nombre string }

func (p Persona) Saludo() string { return "Hola, soy " + p.Nombre }

type Empleado struct {
    Persona
    Puesto string
}

func main() {
    e := Empleado{Persona{"Ana"}, "dev"}
    fmt.Println(e.Saludo())
}`,
              options: ['Hola, soy Ana', 'Hola, soy dev', 'Hola, soy ', 'No compila: Empleado no tiene un método Saludo'],
              answer: 0,
              explain: '`Empleado` incrusta `Persona`, así que el método `Saludo` queda promovido: `e.Saludo()` es un atajo de `e.Persona.Saludo()`. El receptor es la `Persona` de adentro, por eso usa su `Nombre`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para llegar a `Nombre` por el camino largo, sin usar la promoción.',
              code: `type Empleado struct {
    Persona
    Puesto string
}

e := Empleado{Persona{"Ana"}, "dev"}
fmt.Println(e.___.Nombre)`,
              answers: ['Persona'],
              explain: 'Un campo incrustado tiene nombre: el de su tipo, sin el paquete. Por eso `e.Persona.Nombre` y `e.Nombre` son lo mismo. El camino largo hace falta cuando un campo o método de afuera tapa al de adentro.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `type Base struct{}

func (Base) Nombre() string { return "base" }

type Hijo struct{ Base }

func (Hijo) Nombre() string { return "hijo" }

func main() {
    h := Hijo{}
    fmt.Println(h.Nombre(), h.Base.Nombre())
}`,
              answers: ['hijo base'],
              explain: '`Hijo` define su propio `Nombre`, que tapa al promovido desde `Base`: `h.Nombre()` llama al de `Hijo`. El de `Base` no desaparece: se llega a él por el campo incrustado, `h.Base.Nombre()`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'type Motor struct{ Potencia int }',
                '',
                'type Auto struct {',
                '    Motor',
                '    Marca string',
                '}',
                '',
                'func revisar(m Motor) { fmt.Println(m.Potencia) }',
                '',
                'func main() {',
                '    a := Auto{Motor{150}, "Fiat"}',
                '    revisar(a)',
                '}',
              ],
              answer: 11,
              explain: 'Incrustar no es heredar: un `Auto` contiene un `Motor`, pero no es un `Motor`. El error es `cannot use a (variable of struct type Auto) as Motor value in argument to revisar`. Se pasa el campo incrustado: `revisar(a.Motor)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué métodos necesita un tipo para cumplir `LectorEscritor`?',
              code: `type Lector interface{ Leer() string }
type Escritor interface{ Escribir(s string) }

type LectorEscritor interface {
    Lector
    Escritor
}`,
              options: [
                'Leer() string y Escribir(s string)',
                'Solo Leer() string: manda la primera interfaz incrustada',
                'Un método llamado LectorEscritor()',
                'Ninguno: incrustar interfaces no pide métodos',
              ],
              answer: 0,
              explain: 'Incrustar interfaces suma sus listas de métodos: `LectorEscritor` pide `Leer` y `Escribir`. Así arma la biblioteca estándar `io.ReadWriter` a partir de `io.Reader` e `io.Writer`. Un tipo con los dos métodos la cumple sin declarar nada.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el método `Presentarse` de `Perro`, que reutiliza el de `Animal` (incrustado) y agrega la raza si la conoce.',
              lines: [
                'func (p Perro) Presentarse() string {',
                '    base := p.Animal.Presentarse()',
                '    if p.Raza == "" {',
                '        return base',
                '    }',
                '    return base + ", raza " + p.Raza',
                '}',
              ],
              explain: 'El método de `Perro` tapa al de `Animal`, pero puede llamarlo por el camino largo, `p.Animal.Presentarse()`, para reutilizarlo. Primero se arma `base`; si no hay raza se devuelve tal cual, y si la hay, con la raza agregada: `soy Toby, raza beagle`.',
            },
            {
              kind: 'choice',
              prompt: '¿Compila la última línea?',
              code: `type Motor struct{ Potencia int }

func (m Motor) Encender() string { return "brrrum" }

type Auto struct {
    Motor
    Marca string
}

type Encendible interface{ Encender() string }

var e Encendible = Auto{Motor{150}, "Fiat"}`,
              options: [
                'Sí: el método promovido Encender cuenta para cumplir la interfaz',
                'No: Auto no declara Encender',
                'Solo si Auto incrusta un puntero, *Motor',
                'Solo si se convierte primero: Encendible(a.Motor)',
              ],
              answer: 0,
              explain: 'Los métodos promovidos son parte de los métodos de `Auto`, así que `Auto` cumple `Encendible` sin escribir nada más. Así se arman tipos que cumplen interfaces combinando piezas, sin herencia.',
            },
          ],
        },
        {
          id: 'genericos',
          title: 'Genéricos',
          lesson: `### Parámetros de tipo

Desde Go 1.18, una función puede recibir **parámetros de tipo**, entre corchetes y antes de los parámetros de siempre:

\`\`\`go
func Mayor[T cmp.Ordered](a, b T) T {
    if a > b {
        return a
    }
    return b
}

Mayor(3, 7)            // 7: Go deduce que T es int
Mayor("ana", "eva")    // "eva"
Mayor[float64](2, 1.5) // 2: T explícito
\`\`\`

### Restricciones

\`cmp.Ordered\` es una **restricción**: dice qué tipos valen para \`T\` y, con eso, qué operaciones puedes usar.

- \`any\`: cualquier tipo, pero solo puedes asignarlo y pasarlo: no hay \`+\` ni \`<\`.
- \`comparable\`: los tipos que admiten \`==\` y \`!=\` (los que sirven de clave de un map).
- \`cmp.Ordered\`: los que admiten \`<\` y \`>\`: enteros, decimales y strings.
- Una interfaz propia, como \`interface{ ~int | ~float64 }\`. La \`~\` acepta también los tipos cuyo tipo de fondo es ese: con \`~int\` entra \`type Edad int\`; con \`int\` a secas, no.

Los tipos también pueden ser genéricos: \`type Pila[T any] struct{ items []T }\`.

> Si una función solo necesita llamar métodos, una interfaz común basta. Los genéricos brillan en contenedores y algoritmos que no dependen del tipo.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `func Primero[T any](xs []T) T {
    return xs[0]
}

func main() {
    fmt.Println(Primero([]string{"go", "rust"}), Primero([]int{4, 5}))
}`,
              options: ['go 4', '[go rust] [4 5]', 'go go', 'No compila: Primero no puede recibir dos tipos distintos'],
              answer: 0,
              explain: 'En cada llamada Go deduce `T` a partir del argumento: en la primera es `string` y en la segunda, `int`. Una función genérica es como una plantilla: sirve para cualquier tipo que cumpla la restricción, y `any` deja pasar a todos.',
            },
            {
              kind: 'bug',
              prompt: 'Queremos que `Sumar` acepte también tipos propios como `Celsius`, pero no compila. ¿Qué línea hay que cambiar?',
              code: [
                'type Numero interface {',
                '    int | float64',
                '}',
                '',
                'func Sumar[T Numero](xs []T) T {',
                '    var total T',
                '    for _, x := range xs {',
                '        total += x',
                '    }',
                '    return total',
                '}',
                '',
                'type Celsius float64',
                '',
                'func main() {',
                '    temps := []Celsius{20.5, 22}',
                '    fmt.Println(Sumar(temps))',
                '}',
              ],
              answer: 1,
              explain: 'Con `int | float64`, la restricción acepta exactamente esos dos tipos, y `Celsius` es otro tipo, aunque por dentro sea un `float64`. El compilador lo sugiere: `possibly missing ~ for float64 in Numero`. Con `~int | ~float64` entran todos los tipos cuyo tipo de fondo es `int` o `float64`, y el programa imprime 42.5.',
            },
            {
              kind: 'input',
              prompt: 'Completa con la restricción más amplia que permite usar `==` con `T`.',
              code: `func Contiene[T ___](xs []T, x T) bool {
    for _, v := range xs {
        if v == x {
            return true
        }
    }
    return false
}`,
              answers: ['comparable'],
              explain: '`comparable` acepta todos los tipos que admiten `==` y `!=`: números, strings, booleanos, punteros, structs con campos comparables… `any` no alcanza, porque incluye slices y maps, que no se comparan con `==`. `cmp.Ordered` también compilaría, pero dejaría afuera, por ejemplo, a los structs.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué restricción necesita `T` para que `a < b` compile dentro de la función?',
              options: ['cmp.Ordered', 'comparable', 'any', 'Ninguna: < funciona con cualquier tipo'],
              answer: 0,
              explain: '`<` solo existe para enteros, decimales y strings, y `cmp.Ordered` es justo ese conjunto (con `~`, así que también entran tus tipos basados en ellos). Con `comparable` o `any`, el compilador responde `type parameter T cannot use operator <`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `type Pila[T any] struct {
    items []T
}

func (p *Pila[T]) Push(x T) { p.items = append(p.items, x) }

func (p *Pila[T]) Pop() T {
    ultimo := p.items[len(p.items)-1]
    p.items = p.items[:len(p.items)-1]
    return ultimo
}

func main() {
    var p Pila[string]
    p.Push("a")
    p.Push("b")
    p.Push("c")
    fmt.Println(p.Pop(), p.Pop())
}`,
              answers: ['c b'],
              explain: '`Pila[string]` es la pila genérica con `T = string`. `Pop` saca el último que entró: primero `c` y después `b` (las llamadas dentro de `Println` se evalúan de izquierda a derecha). Fíjate en el receptor de un tipo genérico: `(p *Pila[T])`.',
            },
            {
              kind: 'choice',
              prompt: 'Con `type Edad int`, ¿qué restricción acepta tanto `int` como `Edad`?',
              options: ['interface{ ~int }', 'interface{ int }', 'interface{ Edad }', 'interface{ *int }'],
              answer: 0,
              explain: 'La `~` significa «cualquier tipo cuyo tipo de fondo sea `int`», y `Edad` está definida sobre `int`. `interface{ int }` acepta solo `int` (con `Edad`, el error sugiere `possibly missing ~ for int`), e `interface{ Edad }` acepta solo `Edad`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `Contar`, que cuenta cuántas veces aparece cada elemento de un slice de cualquier tipo comparable.',
              lines: [
                'func Contar[T comparable](xs []T) map[T]int {',
                '    conteo := make(map[T]int)',
                '    for _, x := range xs {',
                '        conteo[x]++',
                '    }',
                '    return conteo',
                '}',
              ],
              explain: '`T` tiene que ser `comparable` porque se usa como clave del map, y las claves se comparan con `==`. El map se crea antes del bucle y se devuelve después. `Contar([]string{"go", "es", "go"})` da `map[es:1 go:2]`.',
            },
          ],
        },
        {
          id: 'aserciones-de-tipo',
          title: 'Type assertions y type switches',
          lesson: `### Mirar dentro de una interfaz

Una variable de interfaz guarda un valor concreto y su tipo. Una **type assertion** pregunta por ese tipo:

\`\`\`go
var x any = "hola"

s := x.(string)  // "hola"
n, ok := x.(int) // 0 false: no es un int
\`\`\`

La forma con un solo resultado entra en **pánico** si el tipo no coincide. La forma con \`ok\` nunca falla: si no coincide, da el valor cero y \`false\`.

### Type switch

Para probar varios tipos, un **type switch**:

\`\`\`go
switch v := x.(type) {
case int:
    fmt.Println("entero", v+1)
case string:
    fmt.Println("texto de largo", len(v))
case nil:
    fmt.Println("nada")
default:
    fmt.Printf("otro: %T\\n", v)
}
\`\`\`

En cada \`case\`, \`v\` ya tiene ese tipo: en \`case int\` puedes sumarle. En \`default\`, o en un \`case\` con varios tipos, \`v\` conserva el tipo de \`x\`.

> También puedes preguntar por una interfaz: \`w, ok := x.(fmt.Stringer)\` dice si el valor tiene un método \`String() string\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var x any = 42
n, ok := x.(string)
fmt.Printf("%q %v\\n", n, ok)`,
              options: ['"" false', '"42" true', '42 false', 'panic: interface conversion: interface {} is int, not string'],
              answer: 0,
              explain: 'Con la forma de dos resultados, una aserción que no coincide no falla: `n` queda en el valor cero de `string`, `""`, y `ok` en `false`. Go no convierte el 42 en texto: una aserción solo pregunta qué hay guardado, no transforma nada.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutar esto?',
              code: `var x any = 42
s := x.(string)
fmt.Println(s)`,
              options: [
                'panic: interface conversion: interface {} is int, not string',
                'Imprime una línea vacía',
                'Imprime 42',
                'No compila: x no es un string',
              ],
              answer: 0,
              explain: 'Con un solo resultado, la aserción da por hecho que el tipo coincide, y si no coincide es un pánico. Compila porque el compilador no sabe qué habrá en `x` al ejecutarse. Si no estás seguro del tipo, usa la forma con `ok`.',
            },
            {
              kind: 'input',
              prompt: 'Completa el type switch.',
              code: `switch v := x.___ {
case int:
    fmt.Println("entero", v)
case string:
    fmt.Println("texto", v)
}`,
              answers: ['(type)'],
              explain: '`x.(type)` es la sintaxis del type switch, y solo vale dentro de un `switch`. En cada `case`, `v` tiene el tipo de ese caso: `int` en el primero y `string` en el segundo.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func describir(x any) string {
    switch v := x.(type) {
    case int:
        return fmt.Sprintf("int %d", v*2)
    case string:
        return "string " + v
    default:
        return "otro"
    }
}

func main() {
    fmt.Println(describir(21), describir("go"), describir(1.5))
}`,
              answers: ['int 42 string go otro'],
              explain: '`21` es un `int`: en ese `case`, `v` es un `int` y se puede multiplicar. `"go"` cae en `string`. `1.5` es un `float64`, que no tiene `case`, así que va al `default`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func doble(x any) any {',
                '    switch v := x.(type) {',
                '    case int, int64:',
                '        return v * 2',
                '    case string:',
                '        return v + v',
                '    }',
                '    return nil',
                '}',
              ],
              answer: 3,
              explain: 'En un `case` con varios tipos, `v` no puede tener los dos a la vez, así que conserva el tipo de `x`: `any`. Y un `any` no se multiplica: `invalid operation: v * 2 (mismatched types any and int)`. Se arregla con un `case` para cada tipo. En `case string`, en cambio, `v` es un `string` y `v + v` funciona.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Temp float64

func (t Temp) String() string { return fmt.Sprintf("%.1f°C", float64(t)) }

func main() {
    var x any = Temp(21.5)
    if s, ok := x.(fmt.Stringer); ok {
        fmt.Println("es Stringer:", s)
    } else {
        fmt.Println("no es Stringer")
    }
}`,
              options: [
                'es Stringer: 21.5°C',
                'es Stringer: 21.5',
                'no es Stringer',
                'No compila: Temp no declara que implementa fmt.Stringer',
              ],
              answer: 0,
              explain: 'Una aserción también puede preguntar por una interfaz: `x.(fmt.Stringer)` dice si el valor guardado tiene un método `String() string`. `Temp` lo tiene, así que `ok` es `true`, y `Println` usa ese método para mostrar `s`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `comoTexto`, que devuelve un error si el valor no es un `string`.',
              lines: [
                'func comoTexto(x any) (string, error) {',
                '    s, ok := x.(string)',
                '    if !ok {',
                '        return "", fmt.Errorf("esperaba string, llegó %T", x)',
                '    }',
                '    return s, nil',
                '}',
              ],
              explain: 'La forma con `ok` revisa el tipo sin arriesgar un pánico. Si no coincide, se sale temprano con un error que dice qué llegó (`%T` imprime el tipo: `esperaba string, llegó float64`); si coincide, `s` ya es un `string`.',
            },
          ],
        },
        {
          id: 'jefe-tipos',
          title: 'Jefe: Tipos a fondo',
          boss: true,
          lesson: `### Repaso del mundo

- **Embedding**: un struct incrusta otro tipo y sus campos y métodos quedan promovidos, como atajos. Lo de afuera tapa a lo de adentro. Es composición: un \`Auto\` no es un \`Motor\`.
- **Genéricos**: \`func F[T restricción](…)\`. La restricción dice qué tipos valen y qué operaciones puedes usar: \`any\`, \`comparable\`, \`cmp.Ordered\` o una interfaz como \`interface{ ~int | ~float64 }\`.
- **Aserciones**: \`v, ok := x.(T)\` pregunta sin riesgo; \`x.(T)\` a secas entra en pánico si no coincide. Un \`switch v := x.(type)\` prueba varios tipos.

\`\`\`go
func Claves[K comparable, V any](m map[K]V) []K {
    claves := make([]K, 0, len(m))
    for k := range m {
        claves = append(claves, k)
    }
    return claves
}
\`\`\`

> Un método promovido también cuenta para las interfaces de la biblioteca estándar, como \`fmt.Stringer\`. A veces eso sorprende.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué pasa con este código?',
              code: `type A struct{}

func (A) Hola() string { return "A" }

type B struct{}

func (B) Hola() string { return "B" }

type C struct {
    A
    B
}

func main() {
    var c C
    fmt.Println(c.Hola())
}`,
              options: ['No compila: c.Hola es ambiguo', 'Imprime A', 'Imprime B', 'Imprime AB'],
              answer: 0,
              explain: '`A` y `B` promueven un `Hola` cada uno, al mismo nivel, y Go no elige por ti: `ambiguous selector c.Hola`. Solo falla si lo usas. Se resuelve con el camino largo, `c.A.Hola()`, o definiendo un `Hola` en `C` que tape a los dos.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func Mayor[T cmp.Ordered](a, b T) T {
    if a > b {
        return a
    }
    return b
}

func main() {
    fmt.Println(Mayor("pera", "manzana"))
}`,
              answers: ['pera'],
              explain: 'Los strings se comparan letra por letra: `p` va después de `m`, así que `"pera"` es mayor aunque sea más corto. `cmp.Ordered` incluye a `string` justamente porque admite `<` y `>`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con la restricción de la biblioteca estándar que permite usar `<`.',
              code: `func Min[T ___](a, b T) T {
    if a < b {
        return a
    }
    return b
}`,
              answers: ['cmp.Ordered'],
              explain: '`cmp.Ordered`, del paquete `cmp`, reúne los tipos que admiten `<`, `<=`, `>` y `>=`: enteros, decimales y strings, y los tipos basados en ellos. `comparable` no alcanza: solo garantiza `==` y `!=`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var x any
switch x.(type) {
case nil:
    fmt.Println("nil")
case int:
    fmt.Println("int")
default:
    fmt.Println("otro")
}`,
              options: ['nil', 'otro', 'Un pánico: x es nil', 'No compila: falta v :='],
              answer: 0,
              explain: 'Una interfaz sin nada adentro es `nil`, y un type switch tiene `case nil` justo para eso. Tampoco hace falta `v :=` si no vas a usar el valor: `switch x.(type)` basta.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func Mayor[T cmp.Ordered](a, b T) T {',
                '    if a > b {',
                '        return a',
                '    }',
                '    return b',
                '}',
                '',
                'func main() {',
                '    edad := 30',
                '    altura := 1.75',
                '    fmt.Println(Mayor(edad, 18))',
                '    fmt.Println(Mayor(altura, 2))',
                '    fmt.Println(Mayor(edad, altura))',
                '}',
              ],
              answer: 12,
              explain: '`a` y `b` son del mismo tipo `T`. En la última llamada, `edad` fija `T = int` y `altura` es un `float64`: `type float64 of altura does not match inferred type int for T`. Las otras dos compilan porque `18` y `2` son constantes sin tipo, que se adaptan al `T` de la variable.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `Pop`: devuelve el último elemento y `true`, o el valor cero de `T` y `false` si la pila está vacía.',
              lines: [
                'func (p *Pila[T]) Pop() (T, bool) {',
                '    var cero T',
                '    if len(p.items) == 0 {',
                '        return cero, false',
                '    }',
                '    ultimo := p.items[len(p.items)-1]',
                '    p.items[len(p.items)-1] = cero',
                '    p.items = p.items[:len(p.items)-1]',
                '    return ultimo, true',
                '}',
              ],
              explain: '`var cero T` es la forma de conseguir el valor cero de un tipo que no conoces: `0`, `""`, `nil`… según qué sea `T`. Primero se revisa el caso vacío, para no leer fuera del slice. Después se guarda el último, se pisa su lugar con `cero` (así el arreglo de fondo no lo retiene si `T` es un puntero) y recién entonces se acorta el slice.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Base struct{ ID int }

func (b Base) String() string { return fmt.Sprintf("#%d", b.ID) }

type Usuario struct {
    Base
    Nombre string
}

func main() {
    u := Usuario{Base{7}, "Ana"}
    fmt.Println(u)
}`,
              options: ['#7', '{#7 Ana}', '{{7} Ana}', '{7 Ana}'],
              answer: 0,
              explain: '`Base` tiene un método `String()`, y al incrustarla ese método queda promovido: `Usuario` también cumple `fmt.Stringer`. `Println` lo usa, y el `Nombre` desaparece de la salida. Si quieres otra cosa, define un `String()` propio en `Usuario`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `var x any = 3.5
f, ok := x.(float64)
n, ok2 := x.(int)
fmt.Println(f, ok, n, ok2)`,
              answers: ['3.5 true 0 false'],
              explain: 'La primera aserción coincide: `f` vale 3.5 y `ok`, `true`. La segunda no: un `float64` no es un `int`, así que `n` queda en 0 y `ok2` en `false`. Una aserción nunca convierte.',
            },
            {
              kind: 'choice',
              prompt: 'Con `func Unicos[T comparable](xs []T) []T`, ¿cuál de estas llamadas no compila?',
              options: [
                'Unicos([][]int{{1}, {2}})',
                'Unicos([]string{"a", "a"})',
                'Unicos([]int{1, 2, 1})',
                'Unicos([]bool{true, false})',
              ],
              answer: 0,
              explain: 'Con `[][]int`, `T` sería `[]int`, y los slices no se comparan con `==`: `[]int does not satisfy comparable`. Strings, enteros y booleanos sí son comparables.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `func tipo(x any) string {
    switch x.(type) {
    case int, int64:
        return "entero"
    case float64:
        return "decimal"
    }
    return "?"
}

func main() {
    fmt.Println(tipo(int64(5)), tipo(2.0), tipo("2"))
}`,
              answers: ['entero decimal ?'],
              explain: '`int64(5)` cae en `case int, int64`. `2.0` es una constante decimal, que dentro de un `any` se guarda como `float64`. `"2"` es un `string`: no tiene `case`, y como no hay `default`, el `switch` no hace nada y se llega al `return "?"`.',
            },
          ],
        },
      ],
    },
    {
      id: 'biblioteca-estandar',
      title: 'Biblioteca estándar',
      description: 'strings y strconv, los verbos de fmt, errores envueltos, y ordenar y buscar con slices, maps y sort.',
      levels: [
        {
          id: 'strings-y-strconv',
          title: 'strings y strconv',
          lesson: `### El paquete strings

Los strings de Go no tienen métodos: las operaciones viven en el paquete \`strings\`.

\`\`\`go
partes := strings.Split("a,b,c", ",")          // [a b c]
fmt.Println(strings.Join(partes, " - "))       // a - b - c
fmt.Println(strings.Fields("  hola   mundo ")) // [hola mundo]
\`\`\`

\`Split\` corta en cada separador, aunque queden pedazos vacíos; \`Fields\` corta en cualquier cantidad de espacios y descarta los vacíos. También están \`Contains\`, \`HasPrefix\`, \`ToUpper\`, \`TrimSpace\`, \`Replace\`…

Para armar un string en un bucle, usa un \`strings.Builder\` y su método \`WriteString\`: concatenar con \`+\` crea un string nuevo en cada vuelta.

### Convertir con strconv

- \`strconv.Atoi("42")\` da \`42\` y \`nil\`; con \`"42a"\` da \`0\` y un error.
- \`strconv.Itoa(42)\` da \`"42"\`. Ojo: \`string(42)\` no hace eso, sino que da el carácter con código 42, \`"*"\`.
- \`strconv.FormatFloat(3.14159, 'f', 2, 64)\` da \`"3.14"\`: formato, decimales y bits.

> El error de \`Atoi\` es un \`*strconv.NumError\`, y su mensaje dice qué falló: \`strconv.Atoi: parsing "42a": invalid syntax\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `s := "rojo,verde,,azul"
partes := strings.Split(s, ",")
fmt.Println(len(partes))`,
              answers: ['4'],
              explain: '`Split` corta en cada coma, sin saltarse ninguna: entre las dos comas seguidas queda un pedazo vacío. Las partes son `"rojo"`, `"verde"`, `""` y `"azul"`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `s := "  uno  dos   tres "
fmt.Println(len(strings.Fields(s)), len(strings.Split(s, " ")))`,
              options: ['3 9', '3 3', '3 4', '9 9'],
              answer: 0,
              explain: '`Fields` corta en cualquier cantidad de espacios y descarta los pedazos vacíos: 3 palabras. `Split(s, " ")` corta en **cada** espacio, así que cada espacio de más, y los de los bordes, dejan un string vacío: 9 pedazos. Para separar palabras, `Fields`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para imprimir `go es simple`.',
              code: `palabras := []string{"go", "es", "simple"}
fmt.Println(strings.___(palabras, " "))`,
              answers: ['Join'],
              explain: '`strings.Join` es lo contrario de `Split`: une un `[]string` poniendo el separador entre cada par de elementos, no al final.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `n, err := strconv.Atoi("12abc")
fmt.Println(n, err)`,
              options: [
                '0 strconv.Atoi: parsing "12abc": invalid syntax',
                '12 <nil>',
                '12 strconv.Atoi: parsing "12abc": invalid syntax',
                'panic: invalid syntax',
              ],
              answer: 0,
              explain: '`Atoi` exige que todo el texto sea un número: no se queda con el `12` del principio. Devuelve 0 y un `*strconv.NumError`, cuyo mensaje dice la función, el texto y el problema.',
            },
            {
              kind: 'bug',
              prompt: '`lista([]int{1, 2, 3})` debería devolver `1, 2, 3`, pero devuelve caracteres raros. ¿Qué línea está mal?',
              code: [
                'func lista(nums []int) string {',
                '    var b strings.Builder',
                '    for i, n := range nums {',
                '        if i > 0 {',
                '            b.WriteString(", ")',
                '        }',
                '        b.WriteString(string(n))',
                '    }',
                '    return b.String()',
                '}',
              ],
              answer: 6,
              explain: '`string(n)` no escribe los dígitos: convierte el número en el carácter con ese código, y el 1 es un carácter de control invisible. `go vet` lo avisa: `conversion from int to string yields a string of one rune, not a string of digits`. Para los dígitos va `strconv.Itoa(n)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `fmt.Println(strconv.FormatFloat(2.0/3, 'f', 2, 64))`,
              options: ['0.67', '0.66', '0.6666666666666666', '0.7'],
              answer: 0,
              explain: 'La `f` pide notación decimal sin exponente, el `2` son los decimales y el `64` dice que el número es un `float64`. Redondea, no corta: 0.666… queda en `0.67`. `fmt.Sprintf("%.2f", x)` da lo mismo.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `sumarLinea`, que suma los números de una línea separados por espacios y avisa si alguno no es un número.',
              lines: [
                'func sumarLinea(linea string) (int, error) {',
                '    total := 0',
                '    for _, campo := range strings.Fields(linea) {',
                '        n, err := strconv.Atoi(campo)',
                '        if err != nil {',
                '            return 0, err',
                '        }',
                '        total += n',
                '    }',
                '    return total, nil',
                '}',
              ],
              explain: '`Fields` separa los números aunque haya varios espacios entre ellos. Cada campo pasa por `Atoi`, y el error se revisa enseguida: si hay uno, se devuelve sin seguir. `total` se declara antes del bucle y se devuelve después: `sumarLinea(" 4 5  6 ")` da `15 <nil>`.',
            },
          ],
        },
        {
          id: 'fmt-y-errores',
          title: 'Verbos de fmt y errores envueltos',
          lesson: `### Los verbos de Printf

\`\`\`go
p := Punto{X: 1, Y: 2}
fmt.Printf("%v | %+v | %#v | %T\\n", p, p, p, p)
// {1 2} | {X:1 Y:2} | main.Punto{X:1, Y:2} | main.Punto
\`\`\`

- \`%v\`: el valor tal cual (lo que usa \`Println\`); \`%+v\` agrega los nombres de los campos; \`%#v\` lo muestra como código Go.
- \`%T\`: el tipo. \`%d\`: un entero. \`%s\`: un string; \`%q\`, entre comillas.
- \`%x\`: hexadecimal (255 da \`ff\`). \`%5.2f\`: un decimal con 2 decimales, en al menos 5 caracteres.

### Errores envueltos

\`fmt.Errorf\` con \`%w\` arma un error nuevo que **envuelve** al original: el mensaje los encadena y la causa sigue adentro.

\`\`\`go
_, err := strconv.Atoi("x")
err = fmt.Errorf("leer edad: %w", err)

fmt.Println(errors.Is(err, strconv.ErrSyntax)) // true
var numErr *strconv.NumError
if errors.As(err, &numErr) {
    fmt.Println("no se pudo leer", numErr.Num) // x
}
\`\`\`

\`errors.Is\` busca en la cadena un **valor** concreto. \`errors.As\` busca un **tipo** de error y, si lo encuentra, lo deja en tu variable.

> Compara errores con \`errors.Is\`, no con \`==\`: el \`==\` deja de funcionar en cuanto alguien envuelve el error.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type Punto struct{ X, Y int }

p := Punto{3, 4}
fmt.Printf("%+v\\n", p)`,
              options: ['{X:3 Y:4}', '{3 4}', 'main.Punto{X:3, Y:4}', 'Punto{X: 3, Y: 4}'],
              answer: 0,
              explain: '`%+v` es `%v` con los nombres de los campos. `%v` a secas daría `{3 4}`, y `%#v` daría `main.Punto{X:3, Y:4}`, con el paquete y el tipo, como se escribiría en el código.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'fmt.Printf("%T %x %q\\n", 3.0, 255, "go")',
              answers: ['float64 ff "go"'],
              explain: 'Una constante decimal como `3.0` se vuelve `float64` al pasarla, y `%T` muestra ese tipo. `%x` escribe 255 en hexadecimal, `ff`. `%q` pone el string entre comillas dobles: útil para ver espacios o strings vacíos.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'fmt.Printf("[%5.2f]\\n", 3.14159)',
              options: ['[ 3.14]', '[3.14]', '[3.14 ]', '[03.14]'],
              answer: 0,
              explain: 'El `.2` deja dos decimales (redondeando) y el `5` es el ancho mínimo: `3.14` ocupa 4 caracteres, así que se rellena con un espacio **a la izquierda**. Con `%-5.2f` el relleno iría a la derecha, y con `%05.2f` serían ceros.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var ErrVacio = errors.New("vacío")

func main() {
    err := fmt.Errorf("leer: %w", ErrVacio)
    fmt.Println(err == ErrVacio, errors.Is(err, ErrVacio))
}`,
              options: ['false true', 'true true', 'false false', 'true false'],
              answer: 0,
              explain: '`err` es un error nuevo que envuelve a `ErrVacio`: no es el mismo valor, así que `==` da `false`. `errors.Is` abre el envoltorio y encuentra a `ErrVacio` adentro. Por eso los errores se comparan con `errors.Is`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para sacar el `*strconv.NumError` del error.',
              code: `_, err := strconv.Atoi("x1")
var numErr *strconv.NumError
if errors.___(err, &numErr) {
    fmt.Println("valor inválido:", numErr.Num)
}`,
              answers: ['As'],
              explain: '`errors.As` busca en la cadena un error del tipo de la variable (`*strconv.NumError`) y, si lo encuentra, lo guarda ahí. Después puedes leer sus campos: imprime `valor inválido: x1`. `errors.Is` no serviría: compara con un valor, no busca un tipo.',
            },
            {
              kind: 'bug',
              prompt: 'Nunca se avisa al cliente, aunque falte stock. ¿Qué línea está mal?',
              code: [
                'var ErrSinStock = errors.New("sin stock")',
                '',
                'func reservar(id int) error {',
                '    return fmt.Errorf("reservar %d: %v", id, ErrSinStock)',
                '}',
                '',
                'func main() {',
                '    err := reservar(3)',
                '    if errors.Is(err, ErrSinStock) {',
                '        fmt.Println("avisar al cliente")',
                '    }',
                '}',
              ],
              answer: 3,
              explain: '`%v` copia el texto de `ErrSinStock` en el mensaje, pero no lo guarda adentro: el error nuevo no tiene nada que desenvolver, y `errors.Is` da `false`. Con `%w` el mensaje es el mismo, `reservar 3: sin stock`, y además la causa queda envuelta.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `cargarPuerto`, que convierte el texto en número y, si falla, agrega contexto sin perder el error original.',
              lines: [
                'func cargarPuerto(s string) (int, error) {',
                '    p, err := strconv.Atoi(s)',
                '    if err != nil {',
                '        return 0, fmt.Errorf("puerto %q: %w", s, err)',
                '    }',
                '    return p, nil',
                '}',
              ],
              explain: 'El error se revisa justo después de `Atoi` y se devuelve envuelto con `%w`: el mensaje queda `puerto "80a": strconv.Atoi: parsing "80a": invalid syntax`, y quien lo reciba todavía puede usar `errors.As` para sacar el `*strconv.NumError`.',
            },
          ],
        },
        {
          id: 'ordenar-y-buscar',
          title: 'slices, maps y sort',
          lesson: `### Los paquetes slices y maps

Desde Go 1.21, las tareas de siempre con slices tienen funciones genéricas en el paquete \`slices\`:

\`\`\`go
nums := []int{5, 2, 8}
slices.Sort(nums)                     // ordena en el lugar: [2 5 8]
fmt.Println(slices.Contains(nums, 8)) // true
fmt.Println(slices.Index(nums, 5))    // 1 (o -1 si no está)
\`\`\`

### El orden de un map

Recorrer un map con \`range\` da las claves en un orden **no garantizado**: Go lo varía a propósito, para que nadie dependa de él. Si necesitas un orden, ordena las claves:

\`\`\`go
for _, k := range slices.Sorted(maps.Keys(edades)) {
    fmt.Println(k, edades[k])
}
\`\`\`

\`maps.Keys\` devuelve un iterador con las claves, y \`slices.Sorted\` las junta en un slice ordenado (los dos existen desde Go 1.23).

### sort.Slice

Para ordenar con un criterio propio, \`sort.Slice\` recibe una función que responde «¿va el elemento \`i\` antes que el \`j\`?»: \`sort.Slice(personas, func(i, j int) bool { return personas[i].Edad < personas[j].Edad })\`.

> \`slices.SortFunc\` hace lo mismo con otra firma; \`sort.Slice\` es el clásico y lo vas a ver en todas partes.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `nums := []int{4, 1, 3}
slices.Sort(nums)
fmt.Println(nums, slices.Index(nums, 4))`,
              answers: ['[1 3 4] 2'],
              explain: '`slices.Sort` ordena el slice en el lugar: no devuelve nada, cambia `nums`. Después, `Index` busca el 4 y devuelve su posición en el slice ya ordenado: 2.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `frutas := []string{"pera", "kiwi"}
fmt.Println(slices.Contains(frutas, "Kiwi"), slices.Index(frutas, "uva"))`,
              options: ['false -1', 'true -1', 'false 0', 'true 2'],
              answer: 0,
              explain: '`Contains` compara con `==`, y `"Kiwi"` no es igual a `"kiwi"`: las mayúsculas cuentan. `Index` devuelve -1 cuando no encuentra el elemento, porque 0 es una posición válida.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `m := map[string]int{"a": 1, "b": 2, "c": 3}
for k := range m {
    fmt.Print(k)
}`,
              options: [
                'Las tres letras, en un orden que puede cambiar de una ejecución a otra',
                'abc, siempre: el orden en que se escribieron',
                'abc, siempre: el orden alfabético',
                'Un orden al azar, pero el mismo en todas las ejecuciones',
              ],
              answer: 0,
              explain: 'Go no garantiza el orden de un `range` sobre un map, y lo varía a propósito para que ningún programa dependa de él. Varias ejecuciones seguidas pueden dar `abc`, `cab`, `bca`… `fmt.Println(m)`, en cambio, sí muestra las claves ordenadas.',
            },
            {
              kind: 'input',
              prompt: 'Completa para imprimir las claves en orden: `[azúcar café pan]`.',
              code: `stock := map[string]int{"pan": 3, "café": 0, "azúcar": 2}
fmt.Println(slices.Sorted(maps.___(stock)))`,
              answers: ['Keys'],
              explain: '`maps.Keys` devuelve un iterador sobre las claves, en el orden que le toque. `slices.Sorted` recorre ese iterador, junta las claves en un slice y lo ordena. Para los valores existe `maps.Values`.',
            },
            {
              kind: 'bug',
              prompt: 'Queríamos ordenar por edad, pero el slice queda igual. ¿Qué línea está mal?',
              code: [
                'personas := []Persona{{"Ana", 30}, {"Luis", 25}, {"Eva", 35}}',
                'sort.Slice(personas, func(i, j int) bool {',
                '    return personas[i].Edad < personas[i].Edad',
                '})',
                'fmt.Println(personas)',
              ],
              answer: 2,
              explain: 'La función compara `personas[i]` consigo misma, así que siempre da `false`: para `sort.Slice`, ningún elemento va antes que otro, y aquí el slice queda como estaba. Tiene que comparar `i` con `j`: `personas[i].Edad < personas[j].Edad`, y entonces imprime `[{Luis 25} {Ana 30} {Eva 35}]`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `frutas := []string{"banana", "Cereza", "anana"}
slices.Sort(frutas)
fmt.Println(frutas)`,
              options: ['[Cereza anana banana]', '[anana banana Cereza]', '[anana Cereza banana]', '[banana Cereza anana]'],
              answer: 0,
              explain: 'Los strings se ordenan por el código de cada letra, y todas las mayúsculas van antes que las minúsculas: `C` es 67 y `a` es 97. Para ignorar las mayúsculas, ordena con `slices.SortFunc` comparando `strings.ToLower` de cada uno.',
            },
            {
              kind: 'order',
              prompt: 'Ordena las líneas para imprimir las edades en orden alfabético de nombre.',
              lines: [
                'edades := map[string]int{"eva": 35, "ana": 30, "luis": 25}',
                'claves := slices.Sorted(maps.Keys(edades))',
                'for _, k := range claves {',
                '    fmt.Println(k, edades[k])',
                '}',
              ],
              explain: 'Primero el map, después sus claves ordenadas (`[ana eva luis]`) y por último el recorrido de ese slice, que sí tiene orden. Recorrer el map directamente podría dar los nombres en cualquier orden.',
            },
          ],
        },
        {
          id: 'jefe-biblioteca',
          title: 'Jefe: Biblioteca estándar',
          boss: true,
          lesson: `### Repaso del mundo

- \`strings\`: \`Split\` corta en cada separador, \`Fields\` en cualquier cantidad de espacios y \`Join\` une. \`strings.Builder\` arma strings largos sin copiar en cada paso.
- \`strconv\`: \`Atoi\` (con su error), \`Itoa\` y \`FormatFloat\`. Nunca \`string(n)\` para escribir un número.
- \`fmt\`: \`%v %+v %#v %T %q %x %5.2f\`. \`fmt.Errorf\` con \`%w\` envuelve; \`errors.Is\` busca un valor, y \`errors.As\`, un tipo.
- \`slices\`, \`maps\` y \`sort\`: ordenar, buscar, y sacar las claves de un map en orden, porque el map no lo garantiza.

\`\`\`go
var b strings.Builder
for i, p := range []string{"go", "es", "simple"} {
    if i > 0 {
        b.WriteString(" ")
    }
    b.WriteString(strings.ToUpper(p))
}
fmt.Println(b.String()) // GO ES SIMPLE
\`\`\`

> \`fmt.Fprintf\` escribe en cualquier \`io.Writer\`: un archivo, la salida estándar o un \`strings.Builder\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'fmt.Println(strings.ToUpper(strings.TrimSpace("  go ")) + "!")',
              answers: ['GO!'],
              caseSensitive: true,
              explain: '`TrimSpace` quita los espacios de los dos extremos (`"go"`), `ToUpper` lo pasa a mayúsculas y `+` le pega el `!`. Las funciones de `strings` devuelven strings nuevos: en Go, un string no se modifica.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'fmt.Printf("%#v\\n", []string{"a", "b"})',
              options: ['[]string{"a", "b"}', '[a b]', '["a" "b"]', '[]string[a b]'],
              answer: 0,
              explain: '`%#v` muestra el valor como se escribiría en código Go: el tipo y los elementos entre comillas. `%v` daría `[a b]` y `%q` daría `["a" "b"]`: con un slice, el verbo se aplica a cada elemento.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que imprima `pedido-7`.',
              code: `n := 7
s := "pedido-" + strconv.___(n)
fmt.Println(s)`,
              answers: ['Itoa'],
              explain: '`strconv.Itoa` (de *integer to ASCII*) escribe los dígitos de un `int`. Es la inversa de `Atoi`, y no puede fallar, así que no devuelve un error.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `type ErrValidacion struct{ Campo string }

func (e *ErrValidacion) Error() string { return "campo inválido: " + e.Campo }

func validar() error {
    return fmt.Errorf("guardar: %w", &ErrValidacion{Campo: "email"})
}

func main() {
    err := validar()
    var ev *ErrValidacion
    if errors.As(err, &ev) {
        fmt.Println("revisa", ev.Campo)
    } else {
        fmt.Println(err)
    }
}`,
              options: ['revisa email', 'guardar: campo inválido: email', 'campo inválido: email', 'No compila: ErrValidacion no es un error'],
              answer: 0,
              explain: '`fmt.Errorf` con `%w` envuelve el `*ErrValidacion`, y `errors.As` lo encuentra en la cadena porque `ev` es de ese mismo tipo. Lo guarda en `ev`, y de ahí se lee `Campo`. Imprimir `err` habría dado `guardar: campo inválido: email`.',
            },
            {
              kind: 'bug',
              prompt: 'Compila, pero entra en pánico con `errors: target must be a non-nil pointer`. ¿Qué línea está mal?',
              code: [
                '_, err := strconv.Atoi("x1")',
                'var numErr *strconv.NumError',
                'if errors.As(err, numErr) {',
                '    fmt.Println("no es un número:", numErr.Num)',
                '}',
              ],
              answer: 2,
              explain: '`errors.As` necesita saber **dónde** guardar lo que encuentre: un puntero a tu variable, `&numErr`. `numErr` a secas es un puntero `nil`, y `As` no tiene dónde escribir. `go vet` también lo detecta.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `nums := []int{3, 1, 2}
copia := nums
slices.Sort(copia)
fmt.Println(nums)`,
              answers: ['[1 2 3]'],
              explain: '`copia := nums` no copia los elementos: los dos slices comparten el mismo arreglo de fondo. `slices.Sort` ordena en el lugar, así que `nums` también queda ordenado. Para una copia de verdad, `slices.Clone(nums)`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `var b strings.Builder
for i := 3; i > 0; i-- {
    fmt.Fprintf(&b, "%d,", i)
}
s := strings.TrimSuffix(b.String(), ",")
fmt.Println(s)`,
              answers: ['3,2,1'],
              explain: '`fmt.Fprintf` escribe en el `strings.Builder` como `Printf` en la pantalla: queda `3,2,1,`. `TrimSuffix` quita la última coma porque está al final. Otra forma: juntar los números en un `[]string` y usar `strings.Join(partes, ",")`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `edadesOrdenadas`, que para `{"luis": 25, "ana": 30}` devuelve `ana=30 luis=25`: siempre en orden alfabético.',
              lines: [
                'func edadesOrdenadas(edades map[string]int) string {',
                '    var partes []string',
                '    for _, nombre := range slices.Sorted(maps.Keys(edades)) {',
                '        partes = append(partes, fmt.Sprintf("%s=%d", nombre, edades[nombre]))',
                '    }',
                '    return strings.Join(partes, " ")',
                '}',
              ],
              explain: 'Las claves se ordenan con `slices.Sorted(maps.Keys(…))` porque el `range` de un map no garantiza el orden. Cada par se arma con `Sprintf` y se agrega al slice; al final, `Join` los une con espacios.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `_, err := strconv.Atoi("tres")
err = fmt.Errorf("leer cantidad: %w", err)
fmt.Println(err)`,
              options: [
                'leer cantidad: strconv.Atoi: parsing "tres": invalid syntax',
                'strconv.Atoi: parsing "tres": invalid syntax',
                'leer cantidad',
                'leer cantidad: %w',
              ],
              answer: 0,
              explain: 'El mensaje de un error envuelto es el texto del `Errorf`, con `%w` reemplazado por el mensaje del original. Así cada capa agrega su contexto y la causa de fondo sigue a la vista.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué función, pasada a `sort.Slice(nums, …)`, ordena `nums` de mayor a menor?',
              options: [
                'func(i, j int) bool { return nums[i] > nums[j] }',
                'func(i, j int) bool { return nums[i] < nums[j] }',
                'func(i, j int) bool { return i > j }',
                'func(a, b int) int { return b - a }',
              ],
              answer: 0,
              explain: 'La función responde «¿va `nums[i]` antes que `nums[j]`?». De mayor a menor, el más grande va primero: `nums[i] > nums[j]`. Comparar `i` con `j` compara posiciones, no valores. Y `sort.Slice` necesita un `bool`: una función que devuelve `int` es lo que pide `slices.SortFunc`.',
            },
          ],
        },
      ],
    },
    {
      id: 'concurrencia-y-pruebas',
      title: 'Concurrencia y pruebas',
      description: 'select, plazos y context, mutex y condiciones de carrera, y pruebas con go test.',
      levels: [
        {
          id: 'select-y-context',
          title: 'select, plazos y context',
          lesson: `### select

\`select\` espera en varios canales a la vez y sigue con el primero que esté listo; si hay varios listos, elige uno al azar. Con \`default\` no espera: si ninguno está listo, corre el \`default\`. Recuerda que un canal con búfer, \`make(chan int, 3)\`, acepta envíos sin esperar hasta llenarse.

\`\`\`go
select {
case msg := <-respuestas:
    fmt.Println("llegó:", msg)
case <-time.After(2 * time.Second):
    fmt.Println("tiempo agotado")
}
\`\`\`

\`time.After\` devuelve un canal que recibe un valor cuando pasa ese tiempo: así se pone un límite a una espera.

### context

Un \`context.Context\` lleva una señal de cancelación a todas las funciones de una operación:

\`\`\`go
ctx, cancel := context.WithTimeout(context.Background(), time.Second)
defer cancel()

select {
case r := <-resultado:
    fmt.Println(r)
case <-ctx.Done():
    fmt.Println(ctx.Err()) // context deadline exceeded
}
\`\`\`

\`ctx.Done()\` es un canal que se cierra al cancelar o al vencer el plazo. \`context.WithCancel\` es igual, pero sin plazo: cancelas tú, llamando a \`cancel()\`.

> Llama siempre a \`cancel\`, con \`defer\`: libera lo que el contexto tenga reservado. Y el contexto va como primer parámetro: \`func Buscar(ctx context.Context, q string)\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ch := make(chan int)
select {
case v := <-ch:
    fmt.Println("recibí", v)
default:
    fmt.Println("nada todavía")
}`,
              options: [
                'nada todavía',
                'recibí 0',
                'Nada: se queda esperando para siempre',
                'fatal error: all goroutines are asleep - deadlock!',
              ],
              answer: 0,
              explain: 'Nadie envió nada por `ch`, así que ese `case` no está listo. Con `default`, `select` no espera: corre el `default` enseguida. Sin él, `main` se bloquearía y Go abortaría con *deadlock*.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ch := make(chan string, 2)
ch <- "a"
ch <- "b"
select {
case ch <- "c":
    fmt.Println("enviado")
default:
    fmt.Println("lleno")
}`,
              options: ['lleno', 'enviado', 'fatal error: all goroutines are asleep - deadlock!', 'No compila: un case no puede enviar'],
              answer: 0,
              explain: 'Un `case` también puede enviar. El canal tiene búfer para 2 y ya guarda 2 valores, así que enviar un tercero tendría que esperar: ese `case` no está listo, y corre el `default`. Así se intenta enviar sin bloquearse.',
            },
            {
              kind: 'input',
              prompt: 'Completa para dejar de esperar el resultado después de un segundo.',
              code: `select {
case r := <-resultado:
    fmt.Println(r)
case <-time.___(time.Second):
    fmt.Println("tardó demasiado")
}`,
              answers: ['After'],
              explain: '`time.After(d)` devuelve un canal que recibe un valor cuando pasa `d`. Si `resultado` no llegó antes, gana ese `case` y se imprime `tardó demasiado`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
defer cancel()

lento := make(chan string, 1)
go func() {
    time.Sleep(time.Second)
    lento <- "listo"
}()

select {
case r := <-lento:
    fmt.Println(r)
case <-ctx.Done():
    fmt.Println(ctx.Err())
}`,
              answers: ['context deadline exceeded'],
              explain: 'El plazo de 10 ms vence mucho antes que el segundo que tarda la goroutine, así que `ctx.Done()` se cierra primero y `ctx.Err()` dice por qué: `context deadline exceeded`. El canal `lento` tiene búfer de 1 para que la goroutine pueda enviar y terminar aunque ya nadie la escuche.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ctx, cancel := context.WithCancel(context.Background())
cancel()
<-ctx.Done()
fmt.Println(ctx.Err())`,
              options: ['context canceled', 'context deadline exceeded', '<nil>', 'Nada: se queda esperando, porque nadie cierra ctx.Done()'],
              answer: 0,
              explain: 'Llamar a `cancel()` cierra el canal de `ctx.Done()`, y recibir de un canal cerrado no espera. Desde ese momento, `ctx.Err()` devuelve `context.Canceled`, que se imprime `context canceled`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'func trabajar(ctx context.Context, tareas <-chan int) {',
                '    for {',
                '        select {',
                '        case <-ctx.Done:',
                '            return',
                '        case t := <-tareas:',
                '            procesar(t)',
                '        }',
                '    }',
                '}',
              ],
              answer: 3,
              explain: '`Done` es un método que **devuelve** el canal: hay que llamarlo, `<-ctx.Done()`. Sin los paréntesis, `ctx.Done` es la función misma, y de una función no se recibe: `cannot receive from non-channel ctx.Done`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `buscarConLimite`, que le da a `buscar` como mucho 2 segundos.',
              lines: [
                'func buscarConLimite(consulta string) (string, error) {',
                '    ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)',
                '    defer cancel()',
                '    return buscar(ctx, consulta)',
                '}',
              ],
              explain: 'Primero se crea el contexto con plazo; enseguida, `defer cancel()`, para liberarlo pase lo que pase; por último se le pasa `ctx` a `buscar`, que deja de esperar cuando vence el plazo. Un `defer` después del `return` nunca llegaría a anotarse.',
            },
          ],
        },
        {
          id: 'mutex-y-carreras',
          title: 'Mutex y condiciones de carrera',
          lesson: `### Una condición de carrera

Si varias goroutines leen y escriben la misma variable sin coordinarse, hay una **condición de carrera**. \`contador++\` no es una sola operación: lee, suma y escribe, y dos goroutines pueden leer el mismo valor y pisarse.

\`\`\`go
var mu sync.Mutex
contador := 0
for range 1000 {
    wg.Add(1)
    go func() {
        defer wg.Done()
        mu.Lock()
        contador++
        mu.Unlock()
    }()
}
wg.Wait() // contador vale 1000, siempre
\`\`\`

\`mu.Lock()\` deja pasar a una sola goroutine por vez, hasta su \`Unlock()\`. Sin el mutex, el resultado cambia entre ejecuciones y casi nunca es 1000.

### Detectarlas

\`go run -race main.go\` (o \`go test -race\`) agrega el **detector de carreras**: si dos goroutines tocan la misma memoria sin sincronizarse, avisa con \`WARNING: DATA RACE\` y dice dónde pasó.

### sync/atomic

Para un contador simple, \`sync/atomic\` hace la operación entera de una vez, sin mutex: con \`var n atomic.Int64\`, \`n.Add(1)\` suma y \`n.Load()\` lee.

> Lo usual es \`mu.Lock()\` seguido de \`defer mu.Unlock()\`: así el candado se suelta aunque la función salga por un \`return\` o un pánico.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `var wg sync.WaitGroup
contador := 0
for range 1000 {
    wg.Add(1)
    go func() {
        defer wg.Done()
        contador++
    }()
}
wg.Wait()
fmt.Println(contador)`,
              options: [
                'Un número que puede cambiar entre ejecuciones, a menudo menor que 1000',
                '1000, siempre: wg.Wait espera a todas las goroutines',
                '0: main no espera a las goroutines',
                'No compila: las goroutines no pueden usar contador',
              ],
              answer: 0,
              explain: '`wg.Wait` sí espera a todas, pero mil goroutines hacen `contador++` sin coordinarse: dos pueden leer el mismo valor, sumar 1 y escribir lo mismo, y se pierde un incremento. Es una condición de carrera: el resultado depende de cómo se intercalen, y puede dar 949, 986 o 1000.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que el candado se suelte al salir del método.',
              code: `func (c *Contador) Incrementar() {
    c.mu.Lock()
    defer c.mu.___()
    c.n++
}`,
              answers: ['Unlock'],
              explain: '`Lock` toma el candado y `Unlock` lo suelta. Con `defer` justo después del `Lock`, se suelta al salir del método, aunque salga por un `return` temprano o por un pánico.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace `go run -race main.go`?',
              options: [
                'Compila con el detector de carreras, que avisa si dos goroutines tocan la misma memoria sin sincronizarse',
                'Corre el programa más rápido, usando todos los núcleos',
                'Prueba todas las intercalaciones posibles y demuestra que no hay carreras',
                'Corre las goroutines de a una, para que no haya carreras',
              ],
              answer: 0,
              explain: 'El detector vigila los accesos a memoria mientras el programa corre, y ante una carrera imprime `WARNING: DATA RACE` con las dos líneas involucradas. Solo ve las carreras que ocurren en esa ejecución: si no avisa, no prueba que no haya ninguna. Además hace el programa más lento, por eso se usa al probar.',
            },
            {
              kind: 'bug',
              prompt: 'Después de llamar varias veces a `Incrementar`, `n` sigue en 0. ¿Qué línea está mal?',
              code: [
                'type Contador struct {',
                '    mu sync.Mutex',
                '    n  int',
                '}',
                '',
                'func (c Contador) Incrementar() {',
                '    c.mu.Lock()',
                '    defer c.mu.Unlock()',
                '    c.n++',
                '}',
              ],
              answer: 5,
              explain: 'El receptor es un valor: cada llamada recibe una **copia** del `Contador`, con su propio mutex y su propia `n`, y suma en la copia. Tiene que ser `func (c *Contador) Incrementar()`. `go vet` lo avisa: `Incrementar passes lock by value`. Un struct con un `sync.Mutex` adentro no se copia.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `var n atomic.Int64
var wg sync.WaitGroup
for range 50 {
    wg.Add(1)
    go func() {
        defer wg.Done()
        n.Add(2)
    }()
}
wg.Wait()
fmt.Println(n.Load())`,
              answers: ['100'],
              explain: '`atomic.Int64` hace cada `Add` de una sola vez, sin que otra goroutine pueda meterse en el medio: 50 goroutines suman 2 cada una, y el total es 100 siempre. Para un contador así, un atómico basta; para proteger varias variables juntas, un mutex.',
            },
            {
              kind: 'order',
              prompt: 'Ordena `Obtener`, que lee del map protegido por el mutex.',
              lines: [
                'func (c *Cache) Obtener(clave string) (string, bool) {',
                '    c.mu.Lock()',
                '    v, ok := c.datos[clave]',
                '    c.mu.Unlock()',
                '    return v, ok',
                '}',
              ],
              explain: 'Se toma el candado antes de leer y se suelta enseguida, antes del `return`: la parte protegida queda lo más corta posible. Leer un map mientras otra goroutine escribe en él también es una carrera, y Go puede abortar con `concurrent map read and map write`.',
            },
            {
              kind: 'choice',
              prompt: '¿Por qué `contador++` desde varias goroutines a la vez puede perder incrementos?',
              options: [
                'Porque lee, suma y escribe en pasos separados, y dos goroutines pueden leer el mismo valor',
                'Porque cada goroutine trabaja con su propia copia de contador',
                'Porque ++ no está permitido en variables compartidas',
                'Porque Go descarta operaciones cuando hay demasiadas goroutines',
              ],
              answer: 0,
              explain: '`contador++` parece una sola operación, pero son tres: leer, sumar 1 y escribir. Si dos goroutines leen 41 a la vez, las dos escriben 42, y uno de los incrementos se pierde. Un mutex hace que esos tres pasos ocurran sin interrupciones.',
            },
          ],
        },
        {
          id: 'pruebas',
          title: 'Pruebas con go test',
          lesson: `### Archivos _test.go

Las pruebas viven junto al código, en archivos que terminan en \`_test.go\`, y se corren con \`go test\` (\`go test ./...\` prueba todos los paquetes). Una prueba es una función \`func TestAlgo(t *testing.T)\`: el nombre empieza con \`Test\` y sigue con mayúscula.

\`\`\`go
func TestSumar(t *testing.T) {
    got := Sumar(2, 3)
    if got != 5 {
        t.Errorf("Sumar(2, 3) = %d; want 5", got)
    }
}
\`\`\`

- \`t.Errorf\` marca la prueba como fallida y **sigue**: ves todos los fallos de una vez.
- \`t.Fatalf\` marca el fallo y **corta** la prueba: para cuando seguir no tiene sentido.

### Pruebas de tabla

Lo idiomático es una tabla de casos, y \`t.Run\` para darle a cada uno su subprueba con nombre:

\`\`\`go
casos := []struct {
    nombre     string
    a, b, want int
}{
    {"positivos", 2, 3, 5},
    {"con cero", 0, 7, 7},
}
for _, c := range casos {
    t.Run(c.nombre, func(t *testing.T) {
        if got := Sumar(c.a, c.b); got != c.want {
            t.Errorf("got %d, want %d", got, c.want)
        }
    })
}
\`\`\`

> \`got\` y \`want\` (lo que salió y lo que querías) son los nombres de costumbre. \`go test -v\` muestra cada prueba, y \`go test -run Sumar\` corre solo las que coinciden.`,
          exercises: [
            {
              kind: 'choice',
              prompt: 'Tu código está en `calc.go`. ¿Dónde van sus pruebas para que `go test` las encuentre?',
              options: ['calc_test.go', 'test_calc.go', 'calc.test.go', 'calc_spec.go'],
              answer: 0,
              explain: '`go test` busca los archivos que terminan en `_test.go`, en el mismo directorio que el código. Esos archivos no entran en el programa normal: solo se compilan al probar.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuántos mensajes de fallo muestra `go test`?',
              code: `func TestVarios(t *testing.T) {
    t.Errorf("fallo 1")
    t.Errorf("fallo 2")
    t.Fatalf("fallo 3")
    t.Errorf("fallo 4")
}`,
              options: ['3', '4', '1', '2'],
              answer: 0,
              explain: '`t.Errorf` registra el fallo y sigue, así que se ven el 1 y el 2. `t.Fatalf` registra el 3 y corta la prueba ahí: el 4 nunca se ejecuta. En los dos casos la prueba queda como fallida.',
            },
            {
              kind: 'input',
              prompt: 'Completa la firma de la prueba.',
              code: `func TestDividir(t ___) {
    if _, err := Dividir(1, 0); err == nil {
        t.Errorf("Dividir(1, 0) debería dar un error")
    }
}`,
              answers: ['*testing.T'],
              explain: 'Toda prueba recibe un `*testing.T`, un puntero: con él informa los fallos (`Errorf`, `Fatalf`), crea subpruebas (`Run`) y más. Con otra firma, `go test` la rechaza: `wrong signature for TestDividir, must be: func TestDividir(t *testing.T)`.',
            },
            {
              kind: 'bug',
              prompt: 'Este `calc_test.go` compila, pero `go test` responde `[no tests to run]`. ¿Qué línea está mal?',
              code: [
                'package calc',
                '',
                'import "testing"',
                '',
                'func testSumar(t *testing.T) {',
                '    if Sumar(2, 3) != 5 {',
                '        t.Errorf("Sumar(2, 3) debería dar 5")',
                '    }',
                '}',
              ],
              answer: 4,
              explain: '`go test` solo ejecuta las funciones que empiezan con `Test`, con mayúscula, y reciben un `*testing.T`. `testSumar` es una función común que nadie llama. Con `func TestSumar(t *testing.T)` la prueba corre.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el recorrido de una prueba de tabla: una subprueba por caso.',
              lines: [
                'for _, c := range casos {',
                '    t.Run(c.nombre, func(t *testing.T) {',
                '        got := Sumar(c.a, c.b)',
                '        if got != c.want {',
                '            t.Errorf("Sumar(%d, %d) = %d; want %d", c.a, c.b, got, c.want)',
                '        }',
                '    })',
                '}',
              ],
              explain: '`t.Run` recibe el nombre del caso y una función con su propio `t`: cada caso es una subprueba, que aparece como `TestSumar/positivos`. Adentro se calcula `got` y se compara con `c.want`; el mensaje dice qué entrada falló, qué salió y qué se esperaba.',
            },
            {
              kind: 'choice',
              prompt: '¿En cuál de estos casos conviene `t.Fatalf` en vez de `t.Errorf`?',
              options: [
                'No se pudo abrir el archivo de datos que necesita el resto de la prueba',
                'Un caso de la tabla da un resultado distinto del esperado',
                'Quieres ver todos los casos que fallan en una sola corrida',
                'La función devolvió el valor correcto',
              ],
              answer: 0,
              explain: 'Si falta el archivo, todo lo que sigue fallaría o entraría en pánico por usar algo que no existe: conviene cortar ahí. Cuando un caso da mal, es mejor `Errorf`, que deja correr los demás y muestra todos los fallos juntos.',
            },
            {
              kind: 'input',
              prompt: 'Escribe el comando que corre las pruebas de todos los paquetes del módulo con el detector de carreras.',
              answers: ['go test -race ./...', 'go test ./... -race'],
              explain: '`./...` significa «este directorio y todos los de abajo», y `-race` activa el detector de carreras también en las pruebas. Es una buena costumbre antes de publicar código con goroutines.',
            },
          ],
        },
        {
          id: 'jefe-concurrencia',
          title: 'Jefe: Concurrencia y pruebas',
          boss: true,
          lesson: `### Repaso del mundo

- \`select\` espera en varios canales y sigue con el primero listo (al azar si hay varios); con \`default\`, no espera.
- \`time.After\` y \`context.WithTimeout\` ponen plazos; \`ctx.Done()\` se cierra al cancelar o al vencer, y \`ctx.Err()\` dice por qué.
- Un \`sync.Mutex\` protege lo compartido: \`Lock\` y enseguida \`defer Unlock\`. \`go test -race\` busca las carreras.
- Las pruebas van en \`_test.go\`: \`TestX(t *testing.T)\`; \`Errorf\` sigue, \`Fatalf\` corta, y \`t.Run\` da una subprueba por caso.

\`\`\`go
func (c *Cuenta) Depositar(monto int) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.saldo += monto
}
\`\`\`

> Piensa en lo que pasa **siempre** y en lo que pasa solo a veces: con goroutines, lo segundo es justo lo que se esconde en las pruebas.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `a := make(chan string, 1)
b := make(chan string, 1)
a <- "a"
b <- "b"
select {
case v := <-a:
    fmt.Println(v)
case v := <-b:
    fmt.Println(v)
}`,
              options: [
                'a o b: con los dos casos listos, select elige uno al azar',
                'a, siempre: gana el primer case',
                'b, siempre: gana el último case',
                'a y b, una en cada línea',
              ],
              answer: 0,
              explain: 'Los dos canales tienen un valor esperando, así que los dos casos están listos. `select` no mira el orden en que están escritos: elige uno al azar, para que ningún canal quede siempre relegado. Ejecutándolo varias veces aparecen las dos salidas.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `ctx, cancel := context.WithCancel(context.Background())
antes := ctx.Err()
cancel()
fmt.Println(antes, ctx.Err())`,
              answers: ['<nil> context canceled'],
              explain: 'Mientras el contexto está vivo, `Err()` devuelve `nil`, que `Println` muestra como `<nil>`. Después de `cancel()` devuelve `context.Canceled`, que se imprime `context canceled`.',
            },
            {
              kind: 'bug',
              prompt: 'Después de un retiro rechazado, la siguiente llamada se queda bloqueada para siempre. ¿Qué línea sale sin soltar el candado?',
              code: [
                'func (c *Cuenta) Retirar(monto int) error {',
                '    c.mu.Lock()',
                '    if monto > c.saldo {',
                '        return errors.New("saldo insuficiente")',
                '    }',
                '    c.saldo -= monto',
                '    c.mu.Unlock()',
                '    return nil',
                '}',
              ],
              answer: 3,
              explain: 'El `return` del error sale con el mutex tomado, y nadie lo suelta: el siguiente `Lock` espera para siempre. Por eso se escribe `defer c.mu.Unlock()` justo después del `Lock`: el candado se suelta por cualquier salida, y el `Unlock` de abajo sobra.',
            },
            {
              kind: 'input',
              prompt: 'Completa: sin el archivo, no tiene sentido seguir con la prueba.',
              code: `f, err := os.Open("testdata/casos.txt")
if err != nil {
    t.___("no se pudo abrir: %v", err)
}
defer f.Close()`,
              answers: ['Fatalf'],
              explain: '`t.Fatalf` marca la prueba como fallida y la corta ahí. Con `Errorf` seguiría hasta usar un `f` que no sirve. `testdata` es la carpeta de costumbre para los archivos de las pruebas: las herramientas de Go no la tratan como un paquete.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `lento := make(chan int)
go func() {
    time.Sleep(time.Second)
    lento <- 1
}()
select {
case v := <-lento:
    fmt.Println("valor", v)
case <-time.After(50 * time.Millisecond):
    fmt.Println("timeout")
}`,
              options: ['timeout', 'valor 1', 'timeout y después valor 1', 'fatal error: all goroutines are asleep - deadlock!'],
              answer: 0,
              explain: 'La goroutine tarda un segundo en enviar, y el plazo de `time.After` vence a los 50 ms: ese `case` está listo primero y gana. `select` ejecuta un solo caso, así que no se imprime nada más.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `resultados := make(chan int, 3)
for i := 1; i <= 3; i++ {
    go func() { resultados <- i * i }()
}
suma := 0
for range 3 {
    suma += <-resultados
}
fmt.Println(suma)`,
              answers: ['14'],
              explain: 'Cada goroutine envía el cuadrado de su `i` (desde Go 1.22, cada vuelta tiene su propia `i`): 1, 4 y 9. Llegan en cualquier orden, pero la suma no depende del orden: 14. Recibir tres veces sincroniza, así que no hace falta un `WaitGroup`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la prueba de tabla de `EsPar`.',
              lines: [
                'func TestEsPar(t *testing.T) {',
                '    casos := map[int]bool{2: true, 7: false, 0: true}',
                '    for n, want := range casos {',
                '        if got := EsPar(n); got != want {',
                '            t.Errorf("EsPar(%d) = %v; want %v", n, got, want)',
                '        }',
                '    }',
                '}',
              ],
              explain: 'La tabla es un map de cada entrada a su resultado esperado. Recorrerlo da los casos en cualquier orden, y para una prueba da igual: cada caso es independiente. `got` se calcula en el `if`, y el mensaje muestra la entrada, lo que salió y lo que se quería.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué ganas al usar `t.Run` en una prueba de tabla?',
              options: [
                'Cada caso es una subprueba con nombre: sabes cuál falló y puedes correr solo ese con -run',
                'Cada caso corre en otro proceso',
                'Un fallo en un caso detiene los demás',
                'Nada: sin t.Run, go test ignora los casos de la tabla',
              ],
              answer: 0,
              explain: 'Con `t.Run`, cada caso aparece con su nombre (`TestSumar/con_cero`), así sabes cuál falló, y `go test -run TestSumar/con_cero` corre solo ese. Además, un `t.Fatalf` dentro de una subprueba corta esa subprueba, no las demás.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
defer cancel()
<-ctx.Done()
err := fmt.Errorf("consulta: %w", ctx.Err())
fmt.Println(errors.Is(err, context.DeadlineExceeded))`,
              options: ['true', 'false', 'consulta: context deadline exceeded', 'Nada: se queda esperando, porque nadie cancela el contexto'],
              answer: 0,
              explain: 'A los 10 ms vence el plazo, se cierra `ctx.Done()` y `ctx.Err()` devuelve `context.DeadlineExceeded`. Envuelto con `%w`, `errors.Is` lo sigue encontrando: así quien recibe el error distingue un plazo vencido de otras fallas.',
            },
            {
              kind: 'bug',
              prompt: '`go vet` avisa de una fuga de contexto. ¿Qué línea está mal?',
              code: [
                'func consultar(id int) (string, error) {',
                '    ctx, _ := context.WithTimeout(context.Background(), time.Second)',
                '    return buscar(ctx, id)',
                '}',
              ],
              answer: 1,
              explain: 'Descartar `cancel` con `_` deja el contexto vivo hasta que venza su plazo, con todo lo que tenga reservado. `go vet` lo detecta: `the cancel function returned by context.WithTimeout should be called, not discarded`. Lo correcto es `ctx, cancel := …` y `defer cancel()` en la línea siguiente.',
            },
          ],
        },
      ],
    },
  ],
};
