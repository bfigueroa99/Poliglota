import type { Track } from '../core/types';

/** Une las líneas de una lección: así el markdown, con sus comillas invertidas, se escribe sin escapar. */
const md = (...lines: string[]): string => lines.join('\n');

export const python: Track = {
  id: 'python',
  name: 'Python',
  glyph: 'Py',
  color: '#3776ab',
  tagline: 'El lenguaje que se lee como pseudocódigo.',
  syntax: 'python',
  worlds: [
    // ── Mundo 1 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'fundamentos',
      title: 'Fundamentos',
      description: 'Variables, tipos, f-strings, listas, diccionarios y bucles: la base de cualquier programa.',
      levels: [
        {
          id: 'variables-y-tipos',
          title: 'Variables, tipos y f-strings',
          lesson: md(
            '### Nombres que apuntan a valores',
            '',
            'En Python no declaras el tipo de una variable: escribes `nombre = valor` y listo. El tipo lo lleva el valor: `int`, `float`, `str` o `bool`.',
            '',
            '```python',
            'name = "Ada"',
            'age = 36',
            'print(f"{name} tiene {age} años")  # Ada tiene 36 años',
            "print(type(age))                 # <class 'int'>",
            'print(7 / 2, 7 // 2, 7 % 2)      # 3.5 3 1',
            '```',
            '',
            'Las **f-strings** llevan una `f` antes de las comillas y evalúan lo que pongas entre llaves. `print` recibe varios valores y los separa con un espacio.',
            '',
            'Fíjate en la división: `/` siempre devuelve un `float` (`6 / 2` es `3.0`), `//` es la división entera y `%` es el resto.',
            '',
            '> Python no convierte tipos por su cuenta: `"Edad: " + 36` es un `TypeError`. Usa una f-string o `str(36)`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `x = 7
y = 2
print(x / y, x // y)`,
              options: ['3 3', '3.5 3', '3.5 3.5', '3.5 3.0'],
              answer: 1,
              explain:
                '`/` es la división real y siempre da un `float`: `3.5`. `//` es la división entera; entre dos `int` devuelve un `int`: `3`. `print` separa los dos valores con un espacio.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `a = "3"
b = 4
print(a * b)`,
              options: ['12', '34', '3333', 'TypeError'],
              answer: 2,
              explain:
                'Multiplicar un `str` por un `int` repite el texto: `"3" * 4` es `"3333"`. Python no convierte `"3"` en número por su cuenta; para multiplicar de verdad tendrías que escribir `int(a) * b`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que imprima `Hola, Ada`.',
              code: `name = "Ada"
print(___"Hola, {name}")`,
              answers: ['f'],
              explain:
                'La `f` antes de las comillas convierte el texto en una f-string: lo que va entre llaves se evalúa. Sin ella imprimirías literalmente `Hola, {name}`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `print(17 // 5, 17 % 5)`,
              answers: ['3 2'],
              explain:
                'El 5 cabe 3 veces en 17 (`17 // 5`) y sobran 2 (`17 % 5`). Juntos sirven para cosas como pasar 135 minutos a 2 horas y 15 minutos.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `price = 1234.5
print(f"Total: {price:.2f}")`,
              options: ['Total: 1234.5', 'Total: 1234.50', 'Total: 1,234.50', 'Total: 1234'],
              answer: 1,
              hint: 'Lo que va después de `:` dentro de las llaves es un formato.',
              explain:
                'En una f-string, lo que va después de `:` es el formato. `.2f` significa "número con 2 decimales", así que completa con un cero: `1234.50`. Para separar los miles usarías `:,.2f`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'name = input("¿Cómo te llamas? ")',
                'age = 30',
                'print("Hola, " + name)',
                'print("Tienes " + age + " años")',
              ],
              answer: 3,
              explain:
                '`age` es un `int` y `+` no mezcla `str` con `int`: Python lanza `TypeError` en vez de adivinar qué querías. `"Hola, " + name` funciona porque `input` siempre devuelve un `str`. Arreglo: `print(f"Tienes {age} años")`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el programa para que convierta 25 °C a Fahrenheit e imprima el resultado.',
              lines: [
                'celsius = 25',
                'fahrenheit = celsius * 9 / 5 + 32',
                'label = f"{celsius} °C son {fahrenheit} °F"',
                'print(label)',
              ],
              explain:
                'Cada línea usa lo que define la anterior: no puedes calcular `fahrenheit` sin `celsius`, ni armar `label` sin los dos. Imprime `25 °C son 77.0 °F`: como hay un `/` en la fórmula, el resultado es un `float`.',
            },
          ],
        },
        {
          id: 'colecciones-y-bucles',
          title: 'Listas, diccionarios y bucles',
          lesson: md(
            '### Guardar muchos valores y recorrerlos',
            '',
            'Una **lista** guarda valores en orden; un **diccionario** asocia cada clave con un valor. Las dos se pueden modificar.',
            '',
            '```python',
            'langs = ["python", "rust"]',
            'langs.append("go")',
            'print(langs[0], langs[-1], len(langs))  # python go 3',
            '',
            'ages = {"ada": 36, "alan": 41}',
            'ages["grace"] = 85',
            'for name, age in ages.items():',
            '    if age > 40:',
            '        print(name)                     # alan y luego grace',
            '```',
            '',
            'Los índices empiezan en 0 y los negativos cuentan desde el final. `for` recorre cualquier colección: sobre un diccionario recorre sus claves, y con `.items()`, los pares clave-valor. `range(n)` da los números de 0 a `n - 1`, y `while` repite mientras su condición sea verdadera.',
            '',
            'Leer con `[]` una clave que no existe lanza `KeyError`; `.get(clave, por_defecto)` devuelve el valor por defecto en su lugar.',
            '',
            '> `b = a` no copia la lista: los dos nombres apuntan a la misma. Para copiarla, usa `a.copy()`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `nums = [10, 20, 30, 40]
print(nums[-1] + nums[1])`,
              options: ['50', '60', '70', 'IndexError'],
              answer: 1,
              explain:
                '`nums[-1]` es el último (40) y `nums[1]` es el *segundo* (20), porque los índices empiezan en 0. Total: 60. Si pensaste en 50, contaste desde 1.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `a = [1, 2, 3]
b = a
b.append(4)
print(len(a))`,
              answers: ['4'],
              explain:
                '`b = a` no copia nada: `a` y `b` son dos nombres para la misma lista. Al agregar por `b`, `a` también lo ve. Con `b = a.copy()` habría impreso 3.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `total = 0
for i in range(1, 5):
    total += i
print(total)`,
              options: ['15', '4', '10', '5'],
              answer: 2,
              explain:
                '`range(1, 5)` empieza en 1 y se detiene *antes* de 5: 1, 2, 3, 4, que suman 10. Que el final quede afuera es una regla de todo Python; la vas a ver otra vez en los slices.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `ages = {"ada": 36, "alan": 41}
print(36 in ages, "ada" in ages)`,
              options: ['True True', 'False True', 'True False', 'False False'],
              answer: 1,
              explain:
                '`in` sobre un diccionario busca entre las **claves**, no entre los valores. `"ada"` es una clave; `36` es un valor. Para buscar un valor: `36 in ages.values()`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'prices = {"cafe": 2.5, "te": 2.0}',
                'prices["jugo"] = 3.0',
                'total = prices["cafe"] + prices["agua"]',
                'print(total)',
              ],
              answer: 2,
              explain:
                '`"agua"` no es una clave del diccionario, así que `prices["agua"]` lanza `KeyError`. *Asignar* una clave nueva, como `"jugo"`, está permitido; *leer* una que no existe, no. Si la clave puede faltar, usa `prices.get("agua", 0)`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para contar cuántas veces aparece cada palabra.',
              code: `counts = {}
for word in ["sol", "mar", "sol"]:
    counts[word] = counts.___(word, 0) + 1
print(counts)  # {'sol': 2, 'mar': 1}`,
              answers: ['get'],
              explain:
                'La primera vez que aparece una palabra, `counts.get(word, 0)` devuelve 0 en vez de lanzar `KeyError`; las siguientes, devuelve la cuenta que ya había. Es el patrón clásico para contar.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima 3, 2 y 1, y después `¡Despegue!`.',
              lines: ['n = 3', 'while n > 0:', '    print(n)', '    n -= 1', 'print("¡Despegue!")'],
              explain:
                'El bucle imprime y *después* resta: si restaras primero, verías 2, 1 y 0. Cuando `n` llega a 0, la condición `n > 0` es falsa, el bucle termina y se ejecuta la línea sin sangría.',
            },
          ],
        },
        {
          id: 'jefe-fundamentos',
          title: 'Jefe: Fundamentos',
          boss: true,
          lesson: md(
            '### Repaso: la base',
            '',
            'Este jefe mezcla todo el mundo. Antes de entrar, repasa:',
            '',
            '- `/` siempre da un `float`; `//` y `%` son la división entera y el resto.',
            '- Las f-strings evalúan lo que va entre llaves: `f"{x * 2}"`.',
            '- Las listas se indexan desde 0, y `[-1]` es el último elemento.',
            '- `for` sobre un diccionario recorre sus claves; `.items()` da los pares.',
            '- `range(a, b)` llega hasta `b - 1`.',
            '',
            '```python',
            'stock = {"manzana": 3, "pera": 0}',
            'for fruit, qty in stock.items():',
            '    if qty == 0:',
            '        print(f"{fruit}: agotada")',
            '    else:',
            '        print(f"{fruit}: {qty}")',
            '```',
            '',
            '> Lee cada línea como lo haría Python: de arriba abajo y sin adivinar lo que el programador *quiso* decir.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `words = ["sol", "luna", "estrella"]
long_words = []
for w in words:
    if len(w) > 3:
        long_words.append(w)
print(len(long_words), long_words[0])`,
              options: ['3 sol', '2 luna', '1 estrella', '2 sol'],
              answer: 1,
              explain:
                '`"sol"` tiene 3 letras y `3 > 3` es falso, así que queda afuera. Entran `"luna"` y `"estrella"`: son 2, y la primera es `"luna"`.',
            },
            {
              kind: 'input',
              prompt: '¿De qué tipo es el resultado de `10 / 5`? Escribe solo el nombre del tipo.',
              answers: ['float'],
              explain:
                '`/` siempre devuelve un `float`, aunque la división sea exacta: `10 / 5` es `2.0`. Si quieres un `int`, usa `//`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `n = 10
steps = 0
while n != 1:
    if n % 2 == 0:
        n = n // 2
    else:
        n = 3 * n + 1
    steps += 1
print(steps)`,
              options: ['5', '7', 'Nunca termina', '6'],
              answer: 3,
              hint: 'Sigue los valores de `n` a mano: 10, 5, …',
              explain:
                '`n` pasa por 10 → 5 → 16 → 8 → 4 → 2 → 1: son 6 pasos. Los pares se dividen con `//` (así `n` sigue siendo `int`) y los impares se multiplican por 3 y suman 1.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'user = {"name": "Ada", "age": 36}',
                'for key in user:',
                '    print(key, user[key])',
                'print(user.name)',
              ],
              answer: 3,
              explain:
                'A los valores de un diccionario se llega con corchetes: `user["name"]`. El punto sirve para atributos y métodos (como `user.get`), así que `user.name` lanza `AttributeError`. Si vienes de JavaScript, esta es la trampa.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima la suma de los números pares del 1 al 10 (`30`).',
              lines: ['total = 0', 'for n in range(1, 11):', '    if n % 2 == 0:', '        total += n', 'print(total)'],
              explain:
                '`total` tiene que existir antes del bucle. `range(1, 11)` llega hasta 10, el `if` deja pasar solo los pares (2 + 4 + 6 + 8 + 10 = 30) y el `print`, sin sangría, corre una sola vez al final.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `items = ["pan", "leche"]
print(f"Tienes {len(items)} cosas: {items[-1]}")`,
              options: [
                'Tienes 2 cosas: pan',
                'Tienes {len(items)} cosas: {items[-1]}',
                'Tienes 2 cosas: leche',
                'Tienes 1 cosas: leche',
              ],
              answer: 2,
              explain:
                'Entre las llaves de una f-string puede ir cualquier expresión, también llamadas a funciones e índices. `len(items)` es 2 e `items[-1]` es el último: `"leche"`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para recorrer las claves *y* los valores del diccionario.',
              code: `ages = {"ada": 36, "alan": 41}
for name, age in ages.___():
    print(name, age)`,
              answers: ['items'],
              explain:
                '`.items()` devuelve pares `(clave, valor)`, y `for name, age in …` los separa en dos variables. Sin `.items()`, el `for` recorre solo las claves y no habría dos cosas que separar.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `inventory = {"pan": 2}
inventory["pan"] = inventory["pan"] + 1
inventory["leche"] = inventory.get("leche", 0) + 1
print(inventory)`,
              options: ["{'pan': 3}", 'KeyError', "{'pan': 3, 'leche': 1}", "{'pan': 2, 'leche': 1}"],
              answer: 2,
              explain:
                '`"pan"` existe, así que se lee y se actualiza a 3. `"leche"` no existe, pero `.get("leche", 0)` devuelve 0 en vez de fallar, y la asignación crea la clave con 1. Los diccionarios conservan el orden en que se insertaron las claves.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `x = "5"
y = int(x) + 2
print(x * 2, y)`,
              answers: ['55 7'],
              explain:
                '`x` sigue siendo el texto `"5"`: `x * 2` lo repite y da `55`. `int(x)` crea un número nuevo sin cambiar `x`, así que `y` vale 7.',
            },
          ],
        },
      ],
    },

    // ── Mundo 2 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'funciones-y-colecciones',
      title: 'Funciones y colecciones',
      description: 'Funciones con argumentos por defecto y con nombre, slicing de strings y comprensiones.',
      levels: [
        {
          id: 'funciones',
          title: 'Funciones y argumentos',
          lesson: md(
            '### Empaquetar lógica con def',
            '',
            'Una función se define con `def`, recibe parámetros y devuelve un valor con `return`. Si no llega a ningún `return`, devuelve `None`.',
            '',
            '```python',
            'def greet(name, greeting="Hola"):',
            '    return f"{greeting}, {name}"',
            '',
            'print(greet("Ada"))                       # Hola, Ada',
            'print(greet("Ada", "Buenas"))             # Buenas, Ada',
            'print(greet(greeting="Hey", name="Ada"))  # Hey, Ada',
            '```',
            '',
            'Un parámetro con `=` tiene un **valor por defecto**: puedes omitirlo al llamar. Los argumentos se pasan **por posición** o **por nombre**; los nombrados dejan claro qué es cada cosa y pueden ir en cualquier orden, pero siempre después de los posicionales.',
            '',
            '> El valor por defecto se evalúa **una sola vez**, al definir la función. Por eso no se usa una lista como valor por defecto: escribe `items=None` y crea la lista adentro.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def double(x):
    print(x * 2)

result = double(5)
print(result)`,
              options: ['10 y después 10', 'Solo 10', '10 y después None', 'None y después 10'],
              answer: 2,
              explain:
                '`double` *imprime* pero no *devuelve*: sin `return`, toda función devuelve `None`. Primero aparece 10, por el `print` de adentro, y después `None`, que es lo que quedó en `result`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `def power(base, exp=2):
    return base ** exp

print(power(3), power(2, 5))`,
              answers: ['9 32'],
              explain:
                'En `power(3)` falta `exp`, así que usa el valor por defecto: 3 al cuadrado es 9. En `power(2, 5)`, el 5 reemplaza al 2 por defecto: 2 a la quinta es 32.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def describe(name, lang, years):
    return f"{name}: {lang} ({years})"

print(describe("Ada", years=3, lang="Python"))`,
              options: ['Ada: 3 (Python)', 'Ada: Python (3)', 'TypeError', 'Ada: lang (years)'],
              answer: 1,
              explain:
                'Los argumentos con nombre se asignan por nombre, no por posición: el orden en la llamada no importa. `"Ada"` va por posición a `name`, y los otros dos caen donde dicen.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea tiene un error de sintaxis?',
              code: [
                'def area(width, height):',
                '    return width * height',
                '',
                'print(area(3, 4))',
                'print(area(height=2, 5))',
              ],
              answer: 4,
              explain:
                'Un argumento posicional no puede ir después de uno con nombre: Python no sabría a qué parámetro corresponde el 5. Es un `SyntaxError`, así que el programa ni siquiera empieza. Arreglo: `area(5, height=2)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def add(item, items=[]):
    items.append(item)
    return items

add("a")
print(add("b"))`,
              options: ["['b']", "['a', 'b']", "['a']", 'TypeError'],
              answer: 1,
              hint: '¿Cuándo se crea esa lista vacía?',
              explain:
                'La lista por defecto se crea una sola vez, al definir la función, y todas las llamadas comparten esa misma lista. Por eso la `"a"` de la primera llamada sigue ahí. La forma correcta: `items=None` y adentro `if items is None: items = []`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que la función entregue el promedio a quien la llama.',
              code: `def average(nums):
    ___ sum(nums) / len(nums)

print(average([4, 6, 8]))  # 6.0`,
              answers: ['return'],
              explain:
                '`return` termina la función y entrega el valor. Sin él, `average` calcularía el promedio, lo descartaría y devolvería `None`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `9.50 EUR`.',
              lines: [
                'def format_price(amount, currency="USD"):',
                '    text = f"{amount:.2f}"',
                '    return text + " " + currency',
                'print(format_price(9.5, currency="EUR"))',
              ],
              explain:
                'Primero se define la función (si la llamaras antes, sería un `NameError`). Adentro, `text` tiene que existir antes del `return` que lo usa. En la llamada, `currency="EUR"` reemplaza al `"USD"` por defecto.',
            },
          ],
        },
        {
          id: 'slicing-y-comprensiones',
          title: 'Strings, slicing y comprensiones',
          lesson: md(
            '### Cortar y transformar secuencias',
            '',
            'Un **slice** `s[inicio:fin:paso]` saca un trozo de un string o de una lista. El inicio se incluye y el fin no; cualquiera de los tres se puede omitir.',
            '',
            '```python',
            'word = "python"',
            'print(word[0:2], word[2:], word[-3:])  # py thon hon',
            'print(word[::-1])                      # nohtyp',
            '',
            'nums = [1, 2, 3, 4, 5, 6]',
            'squares = [n * n for n in nums if n % 2 == 0]',
            'print(squares)                         # [4, 16, 36]',
            '```',
            '',
            'Una **comprensión** construye una lista nueva en una línea: `[expresión for x in iterable if condición]`. Con llaves arma un diccionario: `{w: len(w) for w in words}`.',
            '',
            'Los strings no se pueden modificar: `word[0] = "P"` es un `TypeError`. Por eso sus métodos (`upper`, `strip`, `replace`, `split`) siempre devuelven un string **nuevo**.',
            '',
            '> Si una comprensión no cabe cómodamente en una línea, vuelve al `for` de siempre.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `s = "programar"
print(s[3:6])`,
              options: ['gram', 'ogr', 'gra', 'ram'],
              answer: 2,
              explain:
                'Contando desde 0: p0 r1 o2 g3 r4 a5 m6. `s[3:6]` toma los índices 3, 4 y 5 y se detiene antes del 6: `"gra"`. Un truco: el largo del slice es `fin - inicio`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `print("hola"[::-1])`,
              answers: ['aloh'],
              explain:
                'Con paso `-1`, el slice recorre la secuencia de atrás hacia adelante. Sin inicio ni fin, la toma entera: es la forma idiomática de invertir un string.',
            },
            {
              kind: 'input',
              prompt: 'Completa la comprensión para quedarte solo con los mayores que 5.',
              code: `nums = [3, 8, 1, 6]
big = [n for n in nums ___ n > 5]
print(big)  # [8, 6]`,
              answers: ['if'],
              explain:
                'El `if` al final de una comprensión filtra: solo entran los elementos que cumplen la condición. Conservan su orden original, por eso queda `[8, 6]`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `words = ["sol", "mar", "cielo"]
lengths = {w: len(w) for w in words}
print(lengths["cielo"])`,
              options: ['3', '5', "{'cielo': 5}", 'KeyError'],
              answer: 1,
              explain:
                'Con llaves y `clave: valor`, la comprensión arma un diccionario: `{\'sol\': 3, \'mar\': 3, \'cielo\': 5}`. Pedir `"cielo"` devuelve su valor, 5.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['code = "abc-123"', 'code = code.upper()', 'code[3] = "_"', 'print(code)'],
              answer: 2,
              explain:
                'Los strings son inmutables: no se puede asignar a una posición (`TypeError: \'str\' object does not support item assignment`). Se crea uno nuevo: `code = code.replace("-", "_")`. La línea con `upper()` está bien porque reasigna el resultado.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `title = "hola mundo"
title.upper()
print(title)`,
              options: ['HOLA MUNDO', 'hola mundo', 'Hola mundo', 'None'],
              answer: 1,
              explain:
                '`upper()` no cambia `title`: devuelve un string nuevo, y aquí nadie lo guarda. Para quedarte con el cambio: `title = title.upper()`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima las iniciales `A.L.`',
              lines: [
                'full_name = "ada lovelace"',
                'parts = full_name.split()',
                'initials = [p[0].upper() for p in parts]',
                'print(".".join(initials) + ".")',
              ],
              explain:
                '`split()` separa por espacios: `["ada", "lovelace"]`. La comprensión toma la primera letra de cada parte en mayúscula, y `".".join(...)` las une con puntos: `A.L`, más el punto final.',
            },
          ],
        },
        {
          id: 'jefe-funciones',
          title: 'Jefe: Funciones y colecciones',
          boss: true,
          lesson: md(
            '### Repaso: funciones y secuencias',
            '',
            '- Sin `return`, una función devuelve `None`.',
            '- Los argumentos con nombre van después de los posicionales.',
            '- Un valor por defecto se evalúa una sola vez: nada de listas ahí.',
            '- `s[a:b]` incluye `a` y excluye `b`; `s[::-1]` invierte la secuencia.',
            '- `[f(x) for x in xs if cond]` filtra y transforma a la vez.',
            '',
            '```python',
            'def top(words, n=2):',
            '    long_ones = [w for w in words if len(w) > 3]',
            '    return long_ones[:n]',
            '',
            'print(top(["sol", "luna", "estrella", "cometa"]))  # [\'luna\', \'estrella\']',
            '```',
            '',
            '> Un slice que se pasa del largo no falla: `"abc"[:10]` es `"abc"`. Un índice suelto sí: `"abc"[10]` es un `IndexError`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def top(words, n=2):
    long_ones = [w for w in words if len(w) > 3]
    return long_ones[:n]

print(len(top(["sol", "luna", "estrella", "cometa"], n=5)))`,
              options: ['5', '4', 'IndexError', '3'],
              answer: 3,
              explain:
                'Solo tres palabras tienen más de 3 letras. Pedir `[:5]` de una lista de 3 no falla: el slice se queda con lo que hay. Por eso el largo es 3.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `nums = [1, 2, 3, 4, 5]
print(nums[1:4][::-1])`,
              answers: ['[4, 3, 2]'],
              explain:
                '`nums[1:4]` es `[2, 3, 4]` (índices 1, 2 y 3). Ese resultado es una lista nueva, y `[::-1]` la invierte: `[4, 3, 2]`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'def greet(name, greeting="Hola"):',
                '    return greeting + ", " + name',
                '',
                'print(greet("Ada"))',
                'print(greet(greeting="Hey"))',
              ],
              answer: 4,
              explain:
                '`greeting` tiene valor por defecto, pero `name` no: es obligatorio. La última llamada no lo pasa y Python lanza `TypeError: greet() missing 1 required positional argument: \'name\'`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def is_palindrome(text):
    clean = text.replace(" ", "").lower()
    return clean == clean[::-1]

print(is_palindrome("Anita lava la tina"))`,
              options: ['False', 'True', 'None', 'anitalavalatina'],
              answer: 1,
              explain:
                'Sin espacios y en minúsculas queda `"anitalavalatina"`, que se lee igual al derecho y al revés. La función devuelve el resultado de la comparación, un `bool`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el operador que falta para quedarte con los pares: `[0, 2, 4, 6, 8]`.',
              code: `evens = [n for n in range(10) if n ___ 2 == 0]`,
              answers: ['%'],
              explain:
                '`n % 2` es el resto de dividir por 2: vale 0 en los pares. Otra forma sin filtro: `list(range(0, 10, 2))`, con el paso como tercer argumento.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def shout(words):
    return [w.upper() for w in words]

names = ["ana", "luis"]
loud = shout(names)
print(names[0], loud[0])`,
              options: ['ANA ANA', 'ana ana', 'ana ANA', 'ANA ana'],
              answer: 2,
              explain:
                'La comprensión crea una lista nueva con strings nuevos; la original no se toca (y aunque quisieras, los strings no se modifican). `names` sigue en minúsculas y `loud` tiene las versiones en mayúscula.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función que cuenta vocales para que imprima `3`.',
              lines: [
                'def count_vowels(text):',
                '    vowels = "aeiou"',
                '    found = [c for c in text.lower() if c in vowels]',
                '    return len(found)',
                'print(count_vowels("Programar"))',
              ],
              explain:
                '`vowels` se define antes de que la comprensión la use, y el `return` va al final del cuerpo. `"programar"` tiene o, a, a: 3 vocales. El `lower()` hace que una mayúscula también cuente.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `def f(a, b=2, c=3):
    return a + b * c

print(f(1, c=10))`,
              answers: ['21'],
              explain:
                '`a` recibe 1 por posición, `c` recibe 10 por nombre y `b` se queda con su valor por defecto, 2. Entonces `1 + 2 * 10`: la multiplicación va primero y da 21.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `filename = "reporte.final.pdf"
print(filename[-3:], filename.split(".")[0])`,
              options: ['.pdf reporte', 'pdf final', 'pdf reporte', 'fdp reporte'],
              answer: 2,
              explain:
                '`[-3:]` toma los últimos 3 caracteres: `pdf`, sin el punto. `split(".")` corta en cada punto, `["reporte", "final", "pdf"]`, y `[0]` es el primero.',
            },
          ],
        },
      ],
    },

    // ── Mundo 3 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'mas-alla',
      title: 'Más allá',
      description: 'Clases, excepciones, iteradores, generadores y módulos: Python para programas de verdad.',
      levels: [
        {
          id: 'clases-y-excepciones',
          title: 'Clases y excepciones',
          lesson: md(
            '### Objetos que se defienden',
            '',
            'Una **clase** junta datos con las funciones que trabajan sobre ellos, sus **métodos**. `__init__` prepara cada objeto nuevo, y `self` es el objeto sobre el que se llama el método.',
            '',
            '```python',
            'class Account:',
            '    def __init__(self, owner, balance=0):',
            '        self.owner = owner',
            '        self.balance = balance',
            '',
            '    def withdraw(self, amount):',
            '        if amount > self.balance:',
            '            raise ValueError("saldo insuficiente")',
            '        self.balance -= amount',
            '',
            'acc = Account("Ada", 100)',
            'try:',
            '    acc.withdraw(150)',
            'except ValueError as e:',
            '    print("No se pudo:", e)  # No se pudo: saldo insuficiente',
            '```',
            '',
            '`raise` corta la función y lanza una **excepción**. Quien llama la atrapa con `try`/`except`; si nadie la atrapa, el programa termina con un *traceback*. Un bloque `finally` corre siempre, haya error o no.',
            '',
            '> Atrapa solo los errores que sabes manejar: `except ValueError`, no un `except:` pelado que esconde todo.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Counter:
    def __init__(self):
        self.count = 0

    def increment(self):
        self.count += 1

c = Counter()
c.increment()
c.increment()
print(c.count)`,
              options: ['0', '1', '2', 'AttributeError'],
              answer: 2,
              explain:
                '`__init__` deja `count` en 0 al crear el objeto, y cada `increment()` suma 1 sobre `self.count`, que es el atributo de *ese* objeto. Dos llamadas: 2.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa lanza `TypeError`. ¿Qué línea hay que corregir?',
              code: [
                'class Dog:',
                '    def __init__(self, name):',
                '        self.name = name',
                '',
                '    def bark():',
                '        return f"{self.name}: ¡guau!"',
                '',
                'rex = Dog("Rex")',
                'print(rex.bark())',
              ],
              answer: 4,
              explain:
                'Al llamar `rex.bark()`, Python pasa `rex` como primer argumento. `bark` no declara `self`, así que recibe un argumento que no espera: `bark() takes 0 positional arguments but 1 was given`. El error salta en la llamada, pero se arregla en la definición: `def bark(self):`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime, en orden?',
              code: `def parse(text):
    try:
        return int(text)
    except ValueError:
        return -1
    finally:
        print("listo")

print(parse("abc"))`,
              options: ['-1 y después listo', 'listo y después -1', 'Solo -1', 'ValueError'],
              answer: 1,
              explain:
                '`int("abc")` lanza `ValueError`, el `except` lo atrapa y prepara el `return -1`. Pero antes de salir de la función corre el `finally`, que imprime `listo`. Recién entonces el `print` de afuera recibe el -1.',
            },
            {
              kind: 'input',
              prompt: 'Completa para lanzar el error cuando la edad es negativa.',
              code: `def set_age(age):
    if age < 0:
        ___ ValueError("la edad no puede ser negativa")
    return age`,
              answers: ['raise'],
              explain:
                '`raise` lanza la excepción y corta la función en ese punto: el `return` no se ejecuta. Quien llamó a `set_age` puede atraparla con `try`/`except ValueError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `try:
    nums = [1, 2, 3]
    print(nums[5])
except KeyError:
    print("clave")
except IndexError:
    print("índice")`,
              options: ['clave', 'clave y después índice', 'El programa termina con un traceback', 'índice'],
              answer: 3,
              explain:
                'Un índice fuera de rango en una lista lanza `IndexError` (el `KeyError` es de los diccionarios). Python prueba los `except` en orden y entra solo al primero que coincide.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __str__(self):
        return f"({self.x}, {self.y})"

p = Point(2, 3)
print(p)`,
              options: ['<__main__.Point object at 0x…>', '(2, 3)', 'Point(2, 3)', '2 3'],
              answer: 1,
              explain:
                '`print` convierte el objeto a texto llamando a su método `__str__`. Sin él, verías algo como `<__main__.Point object at 0x…>`. Los métodos con doble guion bajo son los que Python llama por su cuenta.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que convierta el texto a número y avise si no se puede.',
              lines: [
                'try:',
                '    value = int("42a")',
                '    print("número:", value)',
                'except ValueError:',
                '    print("eso no es un número")',
              ],
              explain:
                'Lo que puede fallar va dentro del `try`. Cuando `int("42a")` lanza `ValueError`, el resto del bloque se salta (no se imprime `número:`) y se ejecuta el `except`.',
            },
          ],
        },
        {
          id: 'generadores-y-modulos',
          title: 'Iteradores, generadores y módulos',
          lesson: md(
            '### Valores a pedido',
            '',
            'Un `for` funciona con cualquier **iterable**: le pide un **iterador** con `iter()` y llama a `next()` hasta que se acaba (`StopIteration`). Un **generador** es la forma fácil de escribir uno: una función con `yield`.',
            '',
            '```python',
            'def countdown(n):',
            '    while n > 0:',
            '        yield n',
            '        n -= 1',
            '',
            'gen = countdown(3)',
            'print(next(gen))  # 3',
            'print(list(gen))  # [2, 1]',
            '```',
            '',
            'Llamar a `countdown(3)` no ejecuta nada todavía: devuelve un generador. Cada `next` corre el cuerpo hasta el siguiente `yield` y se pausa ahí. Una vez agotado, no vuelve a empezar.',
            '',
            'Los **módulos** agrupan código para reutilizarlo, y la biblioteca estándar trae muchos:',
            '',
            '```python',
            'import math',
            'from itertools import islice',
            '',
            'print(math.sqrt(16))                    # 4.0',
            'print(list(islice(countdown(10), 2)))  # [10, 9]',
            '```',
            '',
            '> Una expresión generadora, como `sum(x * x for x in range(10))`, no arma la lista completa en memoria.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿En qué orden aparecen las líneas?',
              code: `def numbers():
    print("empieza")
    yield 1
    yield 2

gen = numbers()
print("creado")
print(next(gen))`,
              options: ['empieza, creado, 1', 'creado, empieza, 1', 'creado, 1', 'empieza, 1, 2'],
              answer: 1,
              explain:
                'Llamar a `numbers()` solo crea el generador: el cuerpo no corre todavía. Recién el primer `next` lo ejecuta hasta el primer `yield`: imprime `empieza` y entrega el 1. El `yield 2` nunca llega a correr.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `gen = (n * 2 for n in range(3))
print(sum(gen), sum(gen))`,
              answers: ['6 0'],
              explain:
                'El primer `sum` consume el generador entero: 0 + 2 + 4 = 6. El segundo lo encuentra agotado y suma nada: 0. Un generador se recorre una sola vez; si lo necesitas dos veces, guárdalo con `list()`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que la función sea un generador.',
              code: `def squares(n):
    for i in range(n):
        ___ i * i

print(list(squares(4)))  # [0, 1, 4, 9]`,
              answers: ['yield'],
              explain:
                'Con `yield`, la función entrega un valor cada vez que se lo piden y se pausa hasta el siguiente pedido. Con `return` terminaría en la primera vuelta y devolvería solo un 0.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa?',
              code: `it = iter([10, 20])
print(next(it))
print(next(it))
print(next(it))`,
              options: [
                'Imprime 10 y 20, y luego lanza StopIteration',
                'Imprime 10, 20 y None',
                'Imprime 10, 20 y otra vez 10',
                'Imprime 10 y 20, y luego lanza IndexError',
              ],
              answer: 0,
              explain:
                'Un iterador agotado avisa lanzando `StopIteration`. El `for` lo atrapa por su cuenta y termina el bucle; si llamas a `next` a mano, te toca a ti. `next(it, None)` devuelve `None` en vez de lanzar.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['import math', 'from itertools import islice', 'print(sqrt(25))', 'print(math.pi)'],
              answer: 2,
              explain:
                '`import math` solo crea el nombre `math`; lo de adentro se usa con el punto: `math.sqrt(25)`. Para escribir `sqrt` a secas tendrías que importarlo así: `from math import sqrt`. Tal como está, es un `NameError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from itertools import islice

def evens():
    n = 0
    while True:
        yield n
        n += 2

print(list(islice(evens(), 4)))`,
              options: ['[2, 4, 6, 8]', 'Nunca termina', '[0, 2, 4, 6]', '[0, 2, 4, 6, 8]'],
              answer: 2,
              explain:
                'Aunque el `while True` es infinito, el generador solo calcula lo que le piden. `islice` pide 4 valores, empezando por el 0, y luego deja de pedir. Con una lista, en cambio, nunca terminarías de construirla.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el generador que entrega las líneas no vacías, sin espacios a los lados.',
              lines: [
                'def non_empty(lines):',
                '    for line in lines:',
                '        if line.strip():',
                '            yield line.strip()',
                'print(list(non_empty(["a", " ", "b "])))',
              ],
              explain:
                'Un string vacío es falso en un `if`, así que `line.strip()` sirve de condición: `" "` queda en `""` y se salta. Imprime `[\'a\', \'b\']`. La sangría marca qué va dentro de qué.',
            },
          ],
        },
        {
          id: 'jefe-mas-alla',
          title: 'Jefe: Más allá',
          boss: true,
          lesson: md(
            '### Repaso: Python de verdad',
            '',
            '- Los métodos reciben `self` primero; `__init__` arma el objeto.',
            '- `raise` lanza, `try`/`except` atrapa y `finally` corre siempre.',
            '- Una función con `yield` devuelve un generador perezoso, que se agota.',
            '- `import modulo` te da el nombre del módulo; `from modulo import nombre`, solo ese nombre.',
            '',
            '```python',
            'class Playlist:',
            '    def __init__(self, songs):',
            '        self.songs = songs',
            '',
            '    def __iter__(self):',
            '        yield from self.songs',
            '',
            'for song in Playlist(["uno", "dos"]):',
            '    print(song)',
            '```',
            '',
            'Si una clase define `__iter__`, un `for` puede recorrerla. `yield from` entrega, uno por uno, los valores de otro iterable.',
            '',
            '> Las excepciones también son clases: `class SaldoError(Exception): pass` te da un error propio, que se atrapa por su nombre.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Player:
    count = 0

    def __init__(self, name):
        self.name = name
        Player.count += 1

a = Player("Ana")
b = Player("Beto")
print(Player.count, a.name)`,
              options: ['1 Ana', '2 Beto', '0 Ana', '2 Ana'],
              answer: 3,
              explain:
                '`count` está definido en la clase, no en cada objeto: es uno solo, compartido. Cada `__init__` lo incrementa, así que tras dos jugadores vale 2. `name`, en cambio, es de cada objeto.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def load(path):
    if not path.endswith(".json"):
        raise ValueError("formato no soportado")
    return {}

try:
    load("datos.csv")
    print("cargado")
except ValueError as e:
    print("error:", e)`,
              options: [
                'cargado',
                'error: formato no soportado',
                'cargado y después error: formato no soportado',
                'Un traceback con ValueError',
              ],
              answer: 1,
              explain:
                'El `raise` corta `load` y también el resto del `try`: `print("cargado")` nunca corre. El `except` atrapa el error, y `e` convertido a texto es su mensaje.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Playlist:
    def __init__(self, songs):
        self.songs = songs

    def __iter__(self):
        yield from self.songs

for song in Playlist(["uno", "dos"]):
    print(song.upper())`,
              options: [
                "TypeError: 'Playlist' object is not iterable",
                'UNO y DOS, cada uno en su línea',
                "['UNO', 'DOS']",
                'Nada',
              ],
              answer: 1,
              explain:
                'El `for` llama a `__iter__`, que aquí es un generador: `yield from` entrega cada canción de la lista. Sin `__iter__`, sí verías el `TypeError` de que el objeto no es iterable.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'class Cart:',
                '    def __init__(self):',
                '        self.items = []',
                '',
                '    def add(self, item):',
                '        items.append(item)',
                '',
                'cart = Cart()',
                'cart.add("pan")',
              ],
              answer: 5,
              explain:
                'Dentro de un método, los atributos se alcanzan a través de `self`: `self.items.append(item)`. `items` a secas busca una variable local o global con ese nombre, no la encuentra y lanza `NameError`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el generador para que imprima `[1, 3]`, saltando lo que no es un número.',
              lines: [
                'def parse_all(items):',
                '    for item in items:',
                '        try:',
                '            yield int(item)',
                '        except ValueError:',
                '            continue',
                'print(list(parse_all(["1", "x", "3"])))',
              ],
              explain:
                'Para `"x"`, `int(item)` lanza `ValueError` antes de llegar al `yield`. El `except` lo atrapa y `continue` pasa al siguiente elemento. Generadores y excepciones combinan bien.',
            },
            {
              kind: 'choice',
              prompt: '¿Con cuál de estas líneas puedes escribir `sqrt(9)` directamente?',
              options: ['import math', 'from math import sqrt', 'import sqrt from math', 'include math'],
              answer: 1,
              explain:
                '`from math import sqrt` trae ese nombre a tu archivo. `import math` también sirve, pero obliga a escribir `math.sqrt(9)`. `import sqrt from math` es sintaxis de JavaScript, no de Python.',
            },
            {
              kind: 'input',
              prompt: 'Completa para atrapar el error y mostrar su mensaje.',
              code: `try:
    int("doce")
except ValueError ___ e:
    print("No es un número:", e)`,
              answers: ['as'],
              explain:
                '`except ValueError as e` atrapa el error y lo guarda en `e`, para que puedas leer su mensaje o registrarlo. Sin `as e` lo atrapas igual, pero no tienes cómo nombrarlo.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Email:
    def __init__(self, address):
        if "@" not in address:
            raise ValueError("email inválido")
        self.address = address

emails = []
for raw in ["ada@mail.com", "sin-arroba", "alan@mail.com"]:
    try:
        emails.append(Email(raw))
    except ValueError:
        pass
print(len(emails))`,
              options: ['3', '1', 'ValueError', '2'],
              answer: 3,
              explain:
                'Si `__init__` lanza una excepción, el objeto nunca llega a existir y `append` no se ejecuta. El `except` deja seguir el bucle: entran los dos emails válidos.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `squares = (n * n for n in range(4))
print(next(squares), list(squares))`,
              answers: ['0 [1, 4, 9]'],
              explain:
                '`next` saca el primer valor, 0. `list` recibe el generador ya avanzado y se lleva lo que queda: `[1, 4, 9]`. Un generador recuerda dónde se quedó.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'def evens(limit):',
                '    for n in range(0, limit, 2):',
                '        yield n',
                '',
                'nums = evens(6)',
                'print(len(nums))',
              ],
              answer: 5,
              explain:
                'Un generador no sabe cuántos valores tiene hasta producirlos todos, así que no tiene `len`: `TypeError: object of type \'generator\' has no len()`. Si necesitas el largo, conviértelo: `len(list(nums))`.',
            },
          ],
        },
      ],
    },
  ],
};
