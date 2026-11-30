import type { Track } from '../core/types';

// Go (1.22 o posterior): de un programa mínimo a la concurrencia con goroutines y canales.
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
  ],
};
