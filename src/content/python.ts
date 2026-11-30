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

    // ── Mundo 4 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'estructuras-de-datos',
      title: 'Estructuras de datos',
      description: 'Tuplas, sets, ordenar con `key`, `zip` y `enumerate`, y las herramientas del módulo `collections`.',
      levels: [
        {
          id: 'tuplas-y-sets',
          title: 'Tuplas, desempaquetado y sets',
          lesson: md(
            '### Tuplas y conjuntos',
            '',
            'Una **tupla** es como una lista que no se puede modificar. Se escribe con comas, casi siempre entre paréntesis, y sirve para agrupar valores que van juntos, como las coordenadas de un punto.',
            '',
            '```python',
            'point = (3, 4)',
            'x, y = point                  # desempaquetado',
            'first, *rest = [1, 2, 3, 4]',
            'print(first, rest)            # 1 [2, 3, 4]',
            '',
            'langs = {"python", "go", "python"}',
            'print(len(langs))             # 2',
            'print({1, 2, 3} & {2, 3, 4})  # {2, 3}',
            '```',
            '',
            'El **desempaquetado** reparte una secuencia en varias variables, una por valor. Con `*`, una de ellas se lleva el resto. Así se intercambian dos variables sin una auxiliar: `a, b = b, a`.',
            '',
            'Un **set** guarda valores sin repetir y sin un orden fijo. Preguntar `x in s` es rapidísimo, y los conjuntos se combinan con `|` (unión), `&` (intersección), `-` (diferencia) y `^` (lo que está en uno solo de los dos).',
            '',
            '> `{}` es un diccionario vacío, no un set. El set vacío se escribe `set()`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `first, *rest = (10, 20, 30, 40)
print(first, rest)`,
              options: ['10 (20, 30, 40)', '10 [20, 30, 40]', '10 20', 'ValueError'],
              answer: 1,
              explain:
                'El primer valor va a `first` y `*rest` se lleva todos los demás. Aunque lo que desempaquetas sea una tupla, la variable con `*` siempre recibe una **lista**. Sin el `*`, cuatro valores en dos variables serían un `ValueError`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `a, b = 1, 2
a, b = b, a + b
print(a, b)`,
              answers: ['2 3'],
              explain:
                'Python evalúa **todo** el lado derecho antes de asignar: arma la tupla `(2, 1 + 2)`, es decir `(2, 3)`, y recién entonces la reparte. Por eso `a + b` usa el `a` de antes. Es el mismo mecanismo que hace funcionar `a, b = b, a`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `t = (5)
u = 5,
print(type(t).__name__, type(u).__name__)`,
              options: ['tuple tuple', 'int tuple', 'int int', 'SyntaxError'],
              answer: 1,
              explain:
                'Lo que hace una tupla es la **coma**, no los paréntesis: `(5)` es solo el número 5 entre paréntesis, como en `(5) * 2`. `5,` sí es una tupla de un elemento; con paréntesis se escribe `(5,)`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el operador que deja solo a quienes programan en los dos lenguajes.',
              code: `python_devs = {"ana", "luis", "eva"}
go_devs = {"luis", "eva", "tom"}
both = python_devs ___ go_devs
print(sorted(both))  # ['eva', 'luis']`,
              answers: ['&'],
              explain:
                '`&` es la **intersección**: los elementos que están en los dos sets. `|` sería la unión (los cuatro nombres) y `-`, quienes programan en Python pero no en Go. El `sorted` está porque un set no tiene un orden fijo: así la salida es siempre la misma.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `a = {1, 2, 3, 4}
b = {3, 4, 5}
print(a - b, a ^ b)`,
              options: ['{1, 2} {1, 2, 5}', '{1, 2, 5} {1, 2}', '{1, 2} {3, 4}', '{5} {1, 2, 5}'],
              answer: 0,
              explain:
                '`a - b` deja lo que está en `a` pero no en `b`: `{1, 2}`. `a ^ b` es la diferencia simétrica: lo que está en uno solo de los dos, sin el 3 y el 4, que son comunes. La resta no es simétrica: `b - a` sería `{5}`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['colors = {"rojo", "verde"}', 'colors.add("azul")', 'colors.add("rojo")', 'print(colors[0])'],
              answer: 3,
              explain:
                'Un set no tiene orden, así que tampoco posiciones: `colors[0]` lanza `TypeError: \'set\' object is not subscriptable`. Agregar `"rojo"` otra vez no es un error: el set lo ignora porque ya lo tiene. Si necesitas un orden, conviértelo: `sorted(colors)[0]`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `1..9`.',
              lines: [
                'def min_max(nums):',
                '    return min(nums), max(nums)',
                'low, high = min_max([4, 9, 1])',
                'print(f"{low}..{high}")',
              ],
              explain:
                'Una función puede devolver varios valores separados por comas: en realidad devuelve **una** tupla, `(1, 9)`, que quien llama desempaqueta en `low` y `high`. La función tiene que estar definida antes de la llamada.',
            },
          ],
        },
        {
          id: 'ordenar-y-combinar',
          title: 'Ordenar y combinar',
          lesson: md(
            '### Ordenar, numerar y emparejar',
            '',
            '`sorted(xs)` devuelve una lista **nueva** y ordenada; `xs.sort()` ordena la misma lista y devuelve `None`. Los dos aceptan `reverse=True` y `key`: una función que se aplica a cada elemento para decidir el orden.',
            '',
            '```python',
            'words = ["kiwi", "uva", "banana"]',
            "print(sorted(words))                       # ['banana', 'kiwi', 'uva']",
            "print(sorted(words, key=len))              # ['uva', 'kiwi', 'banana']",
            "print(sorted(words, key=lambda w: w[-1]))  # ['uva', 'banana', 'kiwi']",
            '',
            'prices = [900, 300, 1500]',
            "print(list(enumerate(words)))    # [(0, 'kiwi'), (1, 'uva'), (2, 'banana')]",
            "print(list(zip(words, prices)))  # [('kiwi', 900), ('uva', 300), ('banana', 1500)]",
            'print(any(p > 1000 for p in prices))  # True',
            '```',
            '',
            'Una **lambda** es una función corta y sin nombre: `lambda w: w[-1]` recibe `w` y devuelve su última letra. Es ideal para una `key` que usas una sola vez.',
            '',
            '`enumerate` entrega pares `(índice, elemento)`, desde 0 o desde lo que pidas con `start`. `zip` recorre varias secuencias a la vez y se detiene en la más corta. `any` es `True` si **algún** elemento es verdadero; `all`, si lo son **todos**.',
            '',
            '> El orden de Python es **estable**: si dos elementos empatan en la `key`, conservan el orden que tenían.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `nums = [3, 1, 2]
result = nums.sort()
print(result)`,
              options: ['[1, 2, 3]', 'None', '[3, 1, 2]', 'AttributeError'],
              answer: 1,
              explain:
                '`.sort()` ordena la lista **en su lugar** y devuelve `None`, justamente para que no confundas los dos estilos. `nums` sí quedó ordenada. Si quieres una lista nueva sin tocar la original, usa `result = sorted(nums)`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `words = ["pera", "higo", "kiwi", "uva"]
print(sorted(words, key=len))`,
              answers: ["['uva', 'pera', 'higo', 'kiwi']", '["uva", "pera", "higo", "kiwi"]'],
              hint: 'Tres palabras tienen el mismo largo. ¿En qué orden quedan entre ellas?',
              explain:
                'Con `key=len`, Python compara largos, no letras. `"uva"` (3) va primero, y las otras tres empatan con 4 letras: como el orden es **estable**, quedan como estaban (`pera`, `higo`, `kiwi`), no en orden alfabético.',
            },
            {
              kind: 'input',
              prompt: 'Completa para ordenar a las personas por edad.',
              code: `people = [("Ana", 31), ("Beto", 25), ("Ceci", 40)]
by_age = sorted(people, key=___ p: p[1])
print(by_age[0])  # ('Beto', 25)`,
              answers: ['lambda'],
              explain:
                '`lambda p: p[1]` es una función que recibe una tupla y devuelve su segundo elemento, la edad. `sorted` la llama con cada persona y ordena por lo que devuelve. Sin `key`, ordenaría por el primer elemento: el nombre.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `names = ["Ana", "Beto", "Ceci"]
ages = [31, 25]
for name, age in zip(names, ages):
    print(name, age)`,
              options: [
                'Ana 31 y Beto 25',
                'Ana 31, Beto 25 y Ceci None',
                'Lanza ValueError: las listas tienen distinto largo',
                'Ana 31, Beto 25 y Ceci 31',
              ],
              answer: 0,
              explain:
                '`zip` se detiene en cuanto se acaba la secuencia más corta: `"Ceci"` no tiene pareja y queda afuera, sin error. Si un largo distinto debería ser un error, usa `zip(names, ages, strict=True)`, que lanza `ValueError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `scores = [8, 0, 5]
print(any(scores), all(scores))`,
              options: ['True True', 'True False', 'False False', 'False True'],
              answer: 1,
              explain:
                '`any` y `all` miran si cada elemento es verdadero o falso, y el 0 cuenta como falso. Hay alguno verdadero (el 8), así que `any` da `True`; no lo son todos, así que `all` da `False`. Con una condición se escriben así: `all(s >= 5 for s in scores)`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea tiene un error de sintaxis?',
              code: [
                'words = ["sol", "estrella", "luna"]',
                'by_length = sorted(words, key=lambda w: return len(w))',
                'print(by_length[-1])',
              ],
              answer: 1,
              explain:
                'Una `lambda` contiene una sola **expresión**, y lo que vale esa expresión es lo que devuelve: no lleva `return`, que es una instrucción. Se escribe `key=lambda w: len(w)`, o directamente `key=len`, que ya es una función.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima el podio: `1. Beto`, `2. Ana` y `3. Ceci`.',
              lines: [
                'scores = {"Ana": 7, "Beto": 9, "Ceci": 4}',
                'ranking = sorted(scores, key=scores.get, reverse=True)',
                'for place, name in enumerate(ranking, start=1):',
                '    print(f"{place}. {name}")',
              ],
              explain:
                '`sorted` sobre un diccionario ordena sus claves, y `key=scores.get` las ordena por su valor: le pasas el método sin llamarlo y `sorted` lo llama con cada nombre. `reverse=True` pone el puntaje más alto primero, y `enumerate(..., start=1)` numera desde 1, como un podio.',
            },
          ],
        },
        {
          id: 'modulo-collections',
          title: 'Counter, defaultdict y deque',
          lesson: md(
            '### Las herramientas de collections',
            '',
            'El módulo `collections` trae estructuras para problemas que aparecen todo el tiempo.',
            '',
            '```python',
            'from collections import Counter, defaultdict, deque',
            '',
            'votes = Counter(["sí", "no", "sí", "sí"])',
            'print(votes["sí"], votes["nulo"])  # 3 0',
            "print(votes.most_common(1))        # [('sí', 3)]",
            '',
            'by_letter = defaultdict(list)',
            'for name in ["ana", "alan", "beto"]:',
            '    by_letter[name[0]].append(name)',
            "print(by_letter[\"a\"])              # ['ana', 'alan']",
            '',
            'queue = deque([1, 2, 3])',
            'queue.appendleft(0)',
            'print(queue.popleft(), queue.pop())  # 0 3',
            '```',
            '',
            '- **`Counter`** cuenta cuántas veces aparece cada cosa. Una clave que no está vale 0, sin `KeyError`.',
            '- **`defaultdict(fábrica)`** crea el valor la primera vez que pides una clave que falta: con `list` empieza en `[]` y con `int`, en `0`.',
            '- **`deque`** es una cola con dos extremos: agregar o sacar por cualquiera de los dos es rápido. En una lista, `insert(0, x)` y `pop(0)` tienen que correr todos los demás elementos.',
            '',
            '> `deque(maxlen=3)` guarda solo los últimos 3: al agregar un cuarto, el más viejo se cae por el otro lado.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from collections import Counter

letters = Counter("banana")
print(letters["a"], letters["z"])`,
              options: ['3 0', '3 None', 'KeyError', '1 0'],
              answer: 0,
              explain:
                '`Counter` recorre lo que le pasas (un string, letra por letra) y cuenta: hay tres `a`. A diferencia de un diccionario común, pedir una clave que no está devuelve 0 en vez de lanzar `KeyError`: es la respuesta correcta a "¿cuántas z hay?".',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `from collections import Counter

words = "el sol y el mar y el cielo".split()
print(Counter(words).most_common(2))`,
              answers: ["[('el', 3), ('y', 2)]", '[("el", 3), ("y", 2)]'],
              explain:
                '`most_common(n)` devuelve los `n` más frecuentes como una lista de tuplas `(elemento, cuenta)`, de mayor a menor. `"el"` aparece 3 veces e `"y"`, 2. Sin argumento, los devuelve todos.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que la cuenta de cada letra nueva empiece en 0.',
              code: `from collections import defaultdict

counts = defaultdict(___)
for ch in "hola":
    counts[ch] += 1
print(counts["h"], counts["x"])  # 1 0`,
              answers: ['int', 'lambda: 0'],
              explain:
                '`defaultdict` recibe una **fábrica**: algo que se llama sin argumentos para crear el valor que falta. `int()` devuelve 0, así que `counts[ch] += 1` funciona incluso la primera vez. Se pasa `int`, sin paréntesis: `defaultdict(0)` lanza `TypeError`, porque un 0 no se puede llamar.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from collections import defaultdict

groups = defaultdict(list)
groups["frutas"].append("pera")
print(len(groups), groups["verduras"], len(groups))`,
              options: ['1 [] 1', '1 [] 2', '1 KeyError', '2 [] 2'],
              answer: 1,
              hint: 'Los argumentos de `print` se evalúan de izquierda a derecha.',
              explain:
                'En un `defaultdict`, con solo **leer** una clave que falta, ya se crea: `groups["verduras"]` agrega la clave con una lista vacía. Por eso el largo pasa de 1 a 2 en la misma línea. Para preguntar sin crear, usa `"verduras" in groups` o `groups.get("verduras")`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from collections import deque

recent = deque(maxlen=3)
for page in ["inicio", "blog", "contacto", "tienda"]:
    recent.append(page)
print(list(recent))`,
              options: [
                "['inicio', 'blog', 'contacto']",
                "['blog', 'contacto', 'tienda']",
                "['inicio', 'blog', 'contacto', 'tienda']",
                'IndexError',
              ],
              answer: 1,
              explain:
                'Con `maxlen=3`, el `deque` nunca pasa de 3 elementos: al agregar `"tienda"` por la derecha, `"inicio"` se cae por la izquierda. Es la estructura justa para "las últimas N cosas": historiales, promedios móviles, los últimos mensajes.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: ['counts = {}', 'for word in ["sol", "mar", "sol"]:', '    counts[word] += 1', 'print(counts)'],
              answer: 2,
              explain:
                '`counts[word] += 1` es `counts[word] = counts[word] + 1`: primero **lee** la clave, y en un diccionario vacío no existe (`KeyError: \'sol\'`). Con `counts = defaultdict(int)` funcionaría; con `Counter(["sol", "mar", "sol"])` ni siquiera necesitas el bucle.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para atender la fila por orden de llegada: primero imprime `ana` y después `beto`.',
              lines: [
                'from collections import deque',
                'queue = deque()',
                'queue.append("ana")',
                'queue.append("beto")',
                'while queue:',
                '    print(queue.popleft())',
              ],
              explain:
                'Una fila (el primero en llegar es el primero en salir) agrega por un extremo con `append` y saca por el otro con `popleft`. `while queue` sigue mientras queden elementos: un `deque` vacío es falso, igual que una lista vacía.',
            },
          ],
        },
        {
          id: 'jefe-estructuras',
          title: 'Jefe: Estructuras de datos',
          boss: true,
          lesson: md(
            '### Repaso: elegir la estructura',
            '',
            '- Tupla para valores fijos que van juntos; `a, *resto = xs` desempaqueta.',
            '- Set para no repetir y preguntar `in` rápido; `|`, `&`, `-` y `^` combinan conjuntos.',
            '- `sorted(xs, key=..., reverse=True)` devuelve una lista nueva; `.sort()` devuelve `None`.',
            '- `enumerate` numera, `zip` empareja y corta en la más corta, y `any`/`all` resumen condiciones.',
            '- `Counter` cuenta, `defaultdict` crea los valores que faltan y `deque` es una cola rápida por los dos lados.',
            '',
            '```python',
            'from collections import Counter',
            '',
            'orders = ["café", "té", "café", "jugo", "café", "té"]',
            'top, *others = Counter(orders).most_common()',
            "print(top)          # ('café', 3)",
            'print(len(others))  # 2',
            '```',
            '',
            '> Antes de escribir un bucle a mano, pregúntate si ya existe una estructura que haga ese trabajo por ti.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `pairs = [(2, "b"), (1, "z"), (2, "a")]
print(sorted(pairs))`,
              options: [
                "[(1, 'z'), (2, 'a'), (2, 'b')]",
                "[(1, 'z'), (2, 'b'), (2, 'a')]",
                "[(2, 'a'), (2, 'b'), (1, 'z')]",
                'TypeError',
              ],
              answer: 0,
              explain:
                'Las tuplas se comparan elemento por elemento, como las palabras en un diccionario: primero el número y, solo si empatan, la letra. Por eso `(2, "a")` va antes que `(2, "b")`. Con `key=lambda p: p[0]` habrías obtenido la segunda opción: empate, y quedan como estaban.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `a = [1, 2, 2, 3]
b = [2, 3, 3, 4]
print(sorted(set(a) ^ set(b)))`,
              answers: ['[1, 4]'],
              explain:
                '`set()` quita los repetidos: `{1, 2, 3}` y `{2, 3, 4}`. `^` deja lo que está en uno solo de los dos, el 1 y el 4, y `sorted` los devuelve en una lista: siempre devuelve una lista, aunque le pases un set.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `keys = ["a", "b", "c"]
values = [1, 2]
print(dict(zip(keys, values)))`,
              options: ["{'a': 1, 'b': 2}", "{'a': 1, 'b': 2, 'c': None}", 'ValueError', "[('a', 1), ('b', 2)]"],
              answer: 0,
              explain:
                '`zip` arma pares `(clave, valor)` y `dict` los convierte en un diccionario. Como `zip` corta en la secuencia más corta, `"c"` se pierde en silencio. Si eso sería un error en tu programa, usa `strict=True`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'line = "Ada,Lovelace,1815,Londres"',
                'fields = line.split(",")',
                'name, last, year = fields',
                'print(f"{name} {last} nació en {year}")',
              ],
              answer: 2,
              explain:
                '`split` devuelve 4 valores y hay 3 variables: `ValueError: too many values to unpack (expected 3)`. El desempaquetado exige que la cuenta calce justo. Si solo te interesan los primeros, junta el resto con `*`: `name, last, year, *_ = fields`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para quedarte con la opción más votada.',
              code: `from collections import Counter

votes = ["sí", "no", "sí"]
winner, count = Counter(votes).___(1)[0]
print(winner, count)  # sí 2`,
              answers: ['most_common'],
              explain:
                '`most_common(1)` devuelve una lista con una sola tupla, `[(\'sí\', 2)]`. El `[0]` saca esa tupla y el desempaquetado la reparte en `winner` y `count`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `tasks = []
print(all(t.done for t in tasks), any(t.done for t in tasks))`,
              options: ['True False', 'False False', 'True True', 'AttributeError'],
              answer: 0,
              hint: '¿Hay alguna tarea que *no* esté hecha?',
              explain:
                'Con una lista vacía, el generador no produce nada y `t.done` nunca se evalúa: por eso no hay `AttributeError`. `all` busca un contraejemplo y no lo encuentra: `True`. `any` busca un ejemplo y tampoco: `False`. Tenlo en cuenta al validar listas que pueden venir vacías.',
            },
            {
              kind: 'order',
              prompt: "Ordena para agrupar las palabras por largo e imprimir `['sol', 'mar']`.",
              lines: [
                'from collections import defaultdict',
                'by_len = defaultdict(list)',
                'for word in ["sol", "mar", "luna"]:',
                '    by_len[len(word)].append(word)',
                'print(by_len[3])',
              ],
              explain:
                'El `defaultdict(list)` crea la lista vacía la primera vez que aparece cada largo, así que `append` funciona sin preguntar antes. Las palabras de 3 letras quedan en `by_len[3]`, en el orden en que llegaron.',
            },
            {
              kind: 'choice',
              prompt:
                'Tu programa guarda los ids de los usuarios que ya vio y pregunta millones de veces `if user_id in seen`. ¿Qué estructura conviene para `seen`?',
              options: ['Una lista', 'Un set', 'Una tupla', 'Un deque'],
              answer: 1,
              explain:
                'Un set encuentra un elemento por su *hash*, casi sin importar cuántos guarde. En una lista, una tupla o un `deque`, `in` revisa los elementos uno por uno: con millones de ids, cada pregunta se vuelve lenta. Además, el set ya ignora los repetidos.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta, con sus mayúsculas.',
              code: `words = ["bote", "ancla", "Casa"]
print(sorted(words)[0], sorted(words, key=str.lower)[0])`,
              answers: ['Casa ancla'],
              caseSensitive: true,
              explain:
                'Los strings se ordenan por el código de cada carácter, y todas las mayúsculas van antes que las minúsculas: `"Casa"` queda primera. Con `key=str.lower` se compara la versión en minúsculas, y gana `"ancla"`. `str.lower` es un método usado como función: no hace falta una `lambda`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `from collections import deque

d = deque([1, 2, 3])
d.appendleft(d.pop())
first, *rest = d
print(first, rest)`,
              answers: ['3 [1, 2]'],
              explain:
                '`d.pop()` saca el 3 por la derecha y `appendleft` lo pone a la izquierda: `deque([3, 1, 2])`. El desempaquetado funciona con cualquier iterable, también con un `deque`, y `*rest` siempre arma una lista.',
            },
          ],
        },
      ],
    },

    // ── Mundo 5 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'objetos-a-fondo',
      title: 'Objetos a fondo',
      description: 'Herencia, métodos especiales, propiedades y dataclasses: clases que se comportan como las de Python.',
      levels: [
        {
          id: 'herencia',
          title: 'Herencia y super()',
          lesson: md(
            '### Clases que heredan',
            '',
            'Una clase puede **heredar** de otra: recibe todos sus métodos y puede **sobrescribir** los que quiera. `super()` llama a la versión del padre; lo típico es usarlo para no repetir su `__init__`.',
            '',
            '```python',
            'class Animal:',
            '    def __init__(self, name):',
            '        self.name = name',
            '',
            '    def speak(self):',
            '        return "..."',
            '',
            '    def intro(self):',
            '        return f"{self.name} dice {self.speak()}"',
            '',
            'class Dog(Animal):',
            '    def __init__(self, name, breed):',
            '        super().__init__(name)',
            '        self.breed = breed',
            '',
            '    def speak(self):',
            '        return "¡guau!"',
            '',
            'rex = Dog("Rex", "labrador")',
            'print(rex.intro())              # Rex dice ¡guau!',
            'print(isinstance(rex, Animal))  # True',
            '```',
            '',
            '`intro` está escrito en `Animal`, pero `self.speak()` busca el método empezando por la clase del objeto, y encuentra el de `Dog`. Así, la clase base define el esqueleto y cada hija cambia las piezas.',
            '',
            '> Si la hija define su propio `__init__` y no llama a `super().__init__(...)`, el del padre no corre, y los atributos que él crea no existen.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Animal:
    def speak(self):
        return "..."

class Cat(Animal):
    def speak(self):
        return "miau"

class Fish(Animal):
    pass

print(Cat().speak(), Fish().speak())`,
              options: ['miau ...', '... ...', 'miau None', 'AttributeError'],
              answer: 0,
              explain:
                '`Cat` sobrescribe `speak`, así que usa la suya. `Fish` no define nada (`pass`), pero hereda todo de `Animal`: cuando Python no encuentra `speak` en `Fish`, la busca en el padre.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `Manager` reutilice el `__init__` de `Employee`.',
              code: `class Employee:
    def __init__(self, name):
        self.name = name

class Manager(Employee):
    def __init__(self, name, team):
        ___().__init__(name)
        self.team = team

print(Manager("Ana", ["Beto"]).name)  # Ana`,
              answers: ['super'],
              explain:
                '`super()` busca los métodos a partir del padre, así que `super().__init__(name)` corre el `__init__` de `Employee`, que crea `self.name`. Después, `Manager` agrega lo suyo: `self.team`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Greeter:
    def greet(self):
        return f"{self.prefix()}, mundo"

    def prefix(self):
        return "Hola"

class LoudGreeter(Greeter):
    def prefix(self):
        return "HOLA"

print(LoudGreeter().greet())`,
              options: ['Hola, mundo', 'HOLA, mundo', 'HOLA, MUNDO', 'AttributeError'],
              answer: 1,
              explain:
                '`greet` está en `Greeter`, pero `self` es un `LoudGreeter`, y `self.prefix()` busca primero en la clase del objeto. Por eso usa el `prefix` de la hija, aunque el código que lo llama esté en el padre. El resto del texto no cambia: `mundo` sigue en minúsculas.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa lanza `TypeError`. ¿Qué línea hay que corregir?',
              code: [
                'class Vehicle:',
                '    def __init__(self, wheels):',
                '        self.wheels = wheels',
                '',
                'class Bike(Vehicle):',
                '    def __init__(self, color):',
                '        super().__init__()',
                '        self.color = color',
                '',
                'bike = Bike("rojo")',
              ],
              answer: 6,
              explain:
                '`super().__init__()` llama al `__init__` de `Vehicle`, que exige `wheels`: `TypeError: Vehicle.__init__() missing 1 required positional argument: \'wheels\'`. El error salta al crear la bicicleta, pero se arregla en la llamada al padre: `super().__init__(2)`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `class Shape:
    def describe(self):
        return "figura"

class Square(Shape):
    def describe(self):
        return super().describe() + " de 4 lados"

print(Square().describe())`,
              answers: ['figura de 4 lados'],
              explain:
                'Sobrescribir no obliga a empezar de cero: `super().describe()` trae el resultado del padre y la hija le agrega su parte. Si ahí adentro escribieras `self.describe()`, la hija se llamaría a sí misma una y otra vez, hasta un `RecursionError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class A:
    pass

class B(A):
    pass

b = B()
print(isinstance(b, A), isinstance(A(), B), type(b) == A)`,
              options: ['True False False', 'True True False', 'False False True', 'True False True'],
              answer: 0,
              explain:
                'Un `B` también **es** un `A`, porque hereda de él: `isinstance(b, A)` es `True`. Al revés no: un `A` cualquiera no es un `B`. `type(b)` devuelve la clase exacta, `B`, sin mirar la herencia; por eso, para preguntar por un tipo, se prefiere `isinstance`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `[log] 12:00 listo`.',
              lines: [
                'class Logger:',
                '    def log(self, msg):',
                '        print(f"[log] {msg}")',
                'class TimeLogger(Logger):',
                '    def log(self, text):',
                '        super().log(f"12:00 {text}")',
                'TimeLogger().log("listo")',
              ],
              explain:
                '`TimeLogger` sobrescribe `log` para agregar la hora, y `super().log(...)` le pasa el texto ya armado a la versión del padre, que es la que imprime. La clase base tiene que estar definida antes que la clase que hereda de ella.',
            },
          ],
        },
        {
          id: 'metodos-especiales',
          title: 'Métodos especiales',
          lesson: md(
            '### Que tus objetos hablen Python',
            '',
            'Los métodos con doble guion bajo, como `__init__`, son los que Python llama por su cuenta. Si los defines, tus objetos funcionan con `print`, `==`, `len`, `for` o `+`.',
            '',
            '```python',
            'class Money:',
            '    def __init__(self, amount):',
            '        self.amount = amount',
            '',
            '    def __repr__(self):',
            '        return f"Money({self.amount})"',
            '',
            '    def __str__(self):',
            '        return f"${self.amount}"',
            '',
            '    def __eq__(self, other):',
            '        return self.amount == other.amount',
            '',
            '    def __add__(self, other):',
            '        return Money(self.amount + other.amount)',
            '',
            'total = Money(5) + Money(3)',
            'print(total)              # $8',
            'print([total])            # [Money(8)]',
            'print(total == Money(8))  # True',
            '```',
            '',
            '- `__str__` es el texto para personas (`print`, `str`); `__repr__`, el texto para programadores: lo que ves en la consola, dentro de una lista o al depurar. Si solo defines `__repr__`, Python lo usa para los dos.',
            '- `__eq__` define `==`. Sin él, dos objetos solo son iguales si son el mismo objeto.',
            '- `__len__` responde a `len()`, `__iter__` a `for` y `__add__` a `+`.',
            '',
            '> Un buen `__repr__` se parece al código que crea el objeto: `Money(8)`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Tag:
    def __init__(self, name):
        self.name = name

    def __repr__(self):
        return f"Tag({self.name!r})"

    def __str__(self):
        return f"#{self.name}"

tags = [Tag("python"), Tag("go")]
print(tags[0], tags)`,
              options: [
                '#python [#python, #go]',
                "#python [Tag('python'), Tag('go')]",
                "Tag('python') [Tag('python'), Tag('go')]",
                "#python ['#python', '#go']",
              ],
              answer: 1,
              explain:
                '`print(tags[0])` usa `__str__`: `#python`. Pero una lista se muestra con el `__repr__` de cada elemento, aunque la imprimas con `print`. El `!r` de la f-string usa el `repr` del nombre, que lo pone entre comillas.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

a = Point(1, 2)
b = Point(1, 2)
print(a == b, a == a)`,
              options: ['True True', 'False True', 'False False', 'TypeError'],
              answer: 1,
              explain:
                'Sin `__eq__`, `==` compara identidad: solo da `True` si los dos lados son **el mismo** objeto, como `is`. `a` y `b` tienen los mismos datos, pero son dos objetos distintos. Para comparar por contenido, define `__eq__` (o usa una dataclass, que lo escribe por ti).',
            },
            {
              kind: 'input',
              prompt: 'Completa para que `len()` funcione con un `Deck`.',
              code: `class Deck:
    def __init__(self):
        self.cards = ["A", "K", "Q"]

    def ___(self):
        return len(self.cards)

print(len(Deck()))  # 3`,
              answers: ['__len__'],
              explain:
                '`len(x)` llama a `x.__len__()`. Sin ese método, `len(Deck())` lanzaría `TypeError: object of type \'Deck\' has no len()`. Además, un objeto cuyo `__len__` devuelve 0 cuenta como falso en un `if`, igual que una lista vacía.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"

print(Vector(1, 2) + Vector(3, 4))`,
              answers: ['Vector(4, 6)'],
              explain:
                '`a + b` se traduce a `a.__add__(b)`, que suma componente a componente y devuelve un `Vector` nuevo. Como la clase no tiene `__str__`, `print` usa el `__repr__`.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa lanza `TypeError`. ¿Qué línea hay que corregir?',
              code: [
                'class Temperature:',
                '    def __init__(self, degrees):',
                '        self.degrees = degrees',
                '',
                '    def __str__(self):',
                '        return self.degrees',
                '',
                'print(Temperature(21))',
              ],
              answer: 5,
              explain:
                '`__str__` tiene que devolver un `str`, y aquí devuelve el número 21: `TypeError: __str__ returned non-string (type int)`. El error aparece en el `print`, pero el problema está en el `return`: `return f"{self.degrees} °C"`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Countdown:
    def __init__(self, start):
        self.start = start

    def __iter__(self):
        n = self.start
        while n > 0:
            yield n
            n -= 1

c = Countdown(3)
print(list(c), sum(c))`,
              options: ['[3, 2, 1] 6', '[3, 2, 1] 0', '[1, 2, 3] 6', 'TypeError'],
              answer: 0,
              explain:
                'Cada `for`, `list` o `sum` llama de nuevo a `__iter__`, que arma un generador nuevo desde `self.start`. Por eso `c` se puede recorrer todas las veces que quieras, a diferencia de un generador suelto, que se agota en la primera vuelta y la segunda vez sumaría 0.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `a | b`.',
              lines: [
                'class Stack(list):',
                '    def __str__(self):',
                '        return " | ".join(self)',
                's = Stack()',
                's.append("a")',
                's.append("b")',
                'print(s)',
              ],
              explain:
                '`Stack` hereda de `list`, así que ya sabe hacer `append` y todo lo demás; solo cambia cómo se muestra. `print` llama a `__str__`, que une los elementos con `" | "`. Sin ese método, verías `[\'a\', \'b\']`, como en cualquier lista.',
            },
          ],
        },
        {
          id: 'propiedades-y-dataclasses',
          title: 'Propiedades, métodos de clase y dataclasses',
          lesson: md(
            '### Menos código repetido',
            '',
            '`@property` hace que un método se lea como un atributo: sirve para valores calculados. `@classmethod` recibe la clase (`cls`) en vez del objeto, y se usa para constructores alternativos. `@staticmethod` no recibe ni la una ni el otro: es una función común que vive dentro de la clase.',
            '',
            '```python',
            'from dataclasses import dataclass, field',
            '',
            '@dataclass',
            'class Order:',
            '    customer: str',
            '    items: list = field(default_factory=list)',
            '',
            '    @property',
            '    def size(self):',
            '        return len(self.items)',
            '',
            '    @classmethod',
            '    def from_csv(cls, line):',
            '        name, *items = line.split(",")',
            '        return cls(name, items)',
            '',
            'order = Order.from_csv("Ada,pan,leche")',
            "print(order)       # Order(customer='Ada', items=['pan', 'leche'])",
            'print(order.size)  # 2',
            '```',
            '',
            '`@dataclass` lee los campos declarados como `nombre: tipo` y escribe por ti `__init__`, `__repr__` y `__eq__`. Una lista como valor por defecto va con `field(default_factory=list)`, por la misma razón que en las funciones: si no, todos los objetos compartirían la misma. Con `@dataclass(frozen=True)`, los objetos no se pueden modificar.',
            '',
            '> Una `property` se usa sin paréntesis: `order.size`, no `order.size()`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Circle:
    def __init__(self, radius):
        self.radius = radius

    @property
    def diameter(self):
        return self.radius * 2

c = Circle(5)
c.radius = 7
print(c.diameter)`,
              options: ['10', '14', 'Un método sin llamar: <bound method …>', 'AttributeError'],
              answer: 1,
              explain:
                'Una `property` no guarda un valor: corre su método cada vez que la lees. Como `radius` ya vale 7, `diameter` da 14. Y aunque es un método, se lee sin paréntesis, como cualquier atributo.',
            },
            {
              kind: 'input',
              prompt: 'Completa para crear un constructor alternativo.',
              code: `class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius

    @___
    def from_fahrenheit(cls, f):
        return cls((f - 32) * 5 / 9)

print(Temperature.from_fahrenheit(212).celsius)  # 100.0`,
              answers: ['classmethod'],
              explain:
                '`@classmethod` hace que el método reciba la clase como primer argumento (`cls`), así que se llama sobre la clase, sin tener un objeto todavía. `cls(...)` crea el objeto; si una subclase hereda este método, `cls` será la subclase.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

print(Point(1, 2), Point(1, 2) == Point(1, 2))`,
              options: [
                'Point(x=1, y=2) True',
                'Point(1, 2) False',
                '<__main__.Point object at 0x…> False',
                'Point(x=1, y=2) False',
              ],
              answer: 0,
              explain:
                '`@dataclass` escribió `__repr__`, que muestra cada campo con su nombre, y `__eq__`, que compara campo por campo. Con una clase común habrías visto `<__main__.Point object at 0x…>` y `False`.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa lanza `ValueError` al definir la clase. ¿Qué línea hay que corregir?',
              code: [
                'from dataclasses import dataclass',
                '',
                '@dataclass',
                'class Team:',
                '    name: str',
                '    members: list = []',
                '',
                'team = Team("rojo")',
              ],
              answer: 5,
              explain:
                'Una lista como valor por defecto se compartiría entre todos los equipos, y `@dataclass` lo rechaza: `ValueError: mutable default <class \'list\'> for field members is not allowed: use default_factory`. Se escribe `members: list = field(default_factory=list)`, que crea una lista nueva para cada objeto (importando también `field`).',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutarlo?',
              code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Color:
    r: int
    g: int
    b: int

red = Color(255, 0, 0)
red.g = 10`,
              options: [
                'red pasa a ser Color(r=255, g=10, b=0)',
                'Lanza FrozenInstanceError en la última línea',
                'La asignación se ignora en silencio',
                'Lanza un error al definir la clase',
              ],
              answer: 1,
              explain:
                'Con `frozen=True`, la dataclass no deja asignar atributos después de crear el objeto: `FrozenInstanceError: cannot assign to field \'g\'`. Para "cambiar" un valor se crea otro objeto, por ejemplo con `dataclasses.replace(red, g=10)`. A cambio, los objetos congelados se pueden guardar en sets y usar como claves.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Text:
    @staticmethod
    def is_blank(s):
        return s.strip() == ""

print(Text.is_blank("   "), Text().is_blank("hola"))`,
              options: ['True False', 'False True', 'TypeError', 'True True'],
              answer: 0,
              explain:
                'Un `@staticmethod` no recibe `self` ni `cls`: solo los argumentos que le pasas, lo llames sobre la clase o sobre un objeto. Sin el decorador, `Text().is_blank("hola")` pasaría el objeto como `s` y además `"hola"`: `TypeError`, porque sobra un argumento.',
            },
            {
              kind: 'order',
              prompt: "Ordena para que imprima `Inbox(owner='ana', messages=[])`.",
              lines: [
                'from dataclasses import dataclass, field',
                '@dataclass',
                'class Inbox:',
                '    owner: str',
                '    messages: list = field(default_factory=list)',
                'box = Inbox("ana")',
                'print(box)',
              ],
              explain:
                'El decorador va justo encima de la clase. El orden de los campos importa: es el de los parámetros del `__init__` generado, y un campo sin valor por defecto no puede ir después de uno que lo tiene (sería un `TypeError`, como en las funciones). Por eso `owner` va primero.',
            },
          ],
        },
        {
          id: 'jefe-objetos',
          title: 'Jefe: Objetos a fondo',
          boss: true,
          lesson: md(
            '### Repaso: clases con oficio',
            '',
            '- Una hija hereda todo y sobrescribe lo que quiera; `super()` llama a la versión del padre.',
            '- `self.metodo()` busca primero en la clase del objeto, aunque el código esté en el padre.',
            '- `__str__` es para personas y `__repr__` para programadores; `__eq__`, `__len__`, `__iter__` y `__add__` conectan tu clase con `==`, `len`, `for` y `+`.',
            '- `@property` se lee sin paréntesis, `@classmethod` recibe `cls` y `@staticmethod` no recibe nada extra.',
            '- `@dataclass` genera `__init__`, `__repr__` y `__eq__`; con `frozen=True`, el objeto no se puede modificar.',
            '',
            '```python',
            'from dataclasses import dataclass',
            '',
            '@dataclass',
            'class Product:',
            '    name: str',
            '    price: float',
            '',
            '    @property',
            '    def with_tax(self):',
            '        return round(self.price * 1.19, 2)',
            '',
            'class Book(Product):',
            '    def __str__(self):',
            '        return f"Libro: {self.name}"',
            '',
            'book = Book("Dune", 10.0)',
            'print(book, book.with_tax)  # Libro: Dune 11.9',
            "print([book])               # [Book(name='Dune', price=10.0)]",
            '```',
            '',
            '> Una clase que hereda de una dataclass también hereda los métodos que `@dataclass` generó.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Base:
    def __init__(self):
        self.tags = ["base"]

class Child(Base):
    def __init__(self):
        super().__init__()
        self.tags.append("child")

print(Child().tags)`,
              options: ["['base', 'child']", "['child']", "['base']", 'AttributeError'],
              answer: 0,
              explain:
                'El `__init__` de `Child` primero corre el del padre con `super().__init__()`, que crea `self.tags` con `"base"`, y después agrega `"child"` a esa misma lista. Si no llamara a `super()`, `self.tags` no existiría y el `append` lanzaría `AttributeError`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutarlo?',
              code: `from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

visited = {Point(0, 0), Point(1, 2)}
print(len(visited))`,
              options: [
                'Imprime 2',
                'Lanza TypeError: unhashable type',
                'Lanza un error al definir la clase',
                'Imprime 0',
              ],
              answer: 1,
              explain:
                'Un set necesita el *hash* de cada elemento. Una dataclass común define `__eq__` y, como sus objetos se pueden modificar, se queda sin hash: `TypeError: unhashable type: \'Point\'`. Con `@dataclass(frozen=True)` sí funciona, porque un objeto que no cambia puede tener un hash fijo.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `class Playlist:
    def __init__(self, songs):
        self.songs = songs

    def __len__(self):
        return len(self.songs)

    def __str__(self):
        return f"Playlist de {len(self)} canciones"

print(Playlist(["a", "b", "c"]))`,
              answers: ['Playlist de 3 canciones'],
              explain:
                '`print` llama a `__str__`, y adentro `len(self)` llama al `__len__` del mismo objeto, que cuenta las canciones. Los métodos especiales se pueden usar entre ellos, igual que cualquier otro método.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'class User:',
                '    def __init__(self, first, last):',
                '        self.first = first',
                '        self.last = last',
                '',
                '    @property',
                '    def full_name(self):',
                '        return f"{self.first} {self.last}"',
                '',
                'user = User("Ada", "Lovelace")',
                'print(user.full_name)',
                'user.full_name = "Grace Hopper"',
              ],
              answer: 11,
              explain:
                'Una `property` sola es de solo lectura: se calcula a partir de `first` y `last`, y no hay dónde guardar lo que le asignas. Python lanza `AttributeError: property \'full_name\' of \'User\' object has no setter`. Para permitirlo hay que definir un *setter* con `@full_name.setter`, o asignar `first` y `last` por separado.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Shape:
    @classmethod
    def create(cls):
        return cls()

class Square(Shape):
    pass

print(type(Square.create()).__name__)`,
              options: ['Shape', 'Square', 'type', 'TypeError'],
              answer: 1,
              explain:
                '`cls` es la clase sobre la que se llamó el método, no la clase donde está escrito. `Square.create()` recibe `Square` y crea un `Square`. Por eso los constructores alternativos son `@classmethod`: siguen funcionando en las subclases.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que dos versiones con los mismos números sean iguales.',
              code: `class Version:
    def __init__(self, major, minor):
        self.major, self.minor = major, minor

    def ___(self, other):
        return (self.major, self.minor) == (other.major, other.minor)

print(Version(1, 2) == Version(1, 2))  # True`,
              answers: ['__eq__'],
              explain:
                '`a == b` llama a `a.__eq__(b)`. Comparar tuplas es una forma corta de comparar varios campos a la vez. Sin `__eq__`, la comparación daría `False`, porque son dos objetos distintos.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `2`.',
              lines: [
                'from dataclasses import dataclass',
                '@dataclass(frozen=True)',
                'class Tag:',
                '    name: str',
                'tags = {Tag("py"), Tag("py"), Tag("go")}',
                'print(len(tags))',
              ],
              explain:
                '`frozen=True` hace que los objetos sean inmutables y tengan *hash*, así que se pueden guardar en un set. Como `@dataclass` también define `__eq__`, los dos `Tag("py")` son iguales y el set guarda uno solo: quedan 2.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):
        return f"Point({self.x}, {self.y})"

p = Point(1, 2)
print(p, str(p), [p])`,
              options: [
                'Point(1, 2) Point(1, 2) [Point(1, 2)]',
                '<__main__.Point object at 0x…> Point(1, 2) [Point(1, 2)]',
                'Point(1, 2) <__main__.Point object at 0x…> [Point(1, 2)]',
                '(1, 2) (1, 2) [(1, 2)]',
              ],
              answer: 0,
              explain:
                'Si una clase no define `__str__`, `str()` y `print` usan el `__repr__`. Al revés no pasa: con solo `__str__`, la lista mostraría `[<__main__.Point object at 0x…>]`. Por eso, si vas a escribir uno solo, que sea `__repr__`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from dataclasses import dataclass

@dataclass
class Animal:
    name: str

@dataclass
class Dog(Animal):
    breed: str

print(Dog("Rex", "labrador"))`,
              options: ["Dog(name='Rex', breed='labrador')", "Dog(breed='labrador')", "Animal(name='Rex')", 'TypeError'],
              answer: 0,
              explain:
                'Una dataclass que hereda de otra suma sus campos a los del padre, en orden: primero `name` y después `breed`. El `__init__` generado recibe los dos, y el `__repr__` los muestra todos con el nombre de la clase real, `Dog`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `class Money:
    def __init__(self, cents):
        self.cents = cents

    def __add__(self, other):
        return Money(self.cents + other.cents)

total = Money(100) + Money(50) + Money(25)
print(total.cents)`,
              answers: ['175'],
              explain:
                '`a + b + c` se evalúa como `(a + b) + c`. Como `__add__` devuelve un `Money`, el resultado de la primera suma también sabe sumar, y la cadena sigue. Si `__add__` devolviera un número, la segunda suma fallaría.',
            },
          ],
        },
      ],
    },

    // ── Mundo 6 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'python-idiomatico',
      title: 'Python idiomático',
      description: 'Decoradores, context managers y pattern matching: las herramientas que hacen que el código se lea como Python.',
      levels: [
        {
          id: 'decoradores',
          title: 'Decoradores',
          lesson: md(
            '### Funciones que envuelven funciones',
            '',
            'En Python, las funciones son valores: se pasan como argumento y se devuelven como cualquier otro. Un **decorador** es una función que recibe una función y devuelve otra que la envuelve, para agregarle algo antes o después.',
            '',
            '```python',
            'import functools',
            '',
            'def shout(func):',
            '    @functools.wraps(func)',
            '    def wrapper(*args, **kwargs):',
            '        result = func(*args, **kwargs)',
            '        return result.upper()',
            '    return wrapper',
            '',
            '@shout',
            'def greet(name):',
            '    return f"hola, {name}"',
            '',
            'print(greet("ada"))    # HOLA, ADA',
            'print(greet.__name__)  # greet',
            '```',
            '',
            'Escribir `@shout` encima de `def greet` es lo mismo que escribir `greet = shout(greet)` después de definirla. Desde ahí, llamar a `greet` es llamar a `wrapper`.',
            '',
            '`*args, **kwargs` recibe cualquier combinación de argumentos (los posicionales en una tupla y los con nombre en un diccionario) y se los pasa tal cual a la función original. `functools.wraps` copia el nombre y la documentación de la original al envoltorio; sin él, `greet.__name__` sería `"wrapper"`.',
            '',
            '> El decorador corre **una vez**, al definir la función; el `wrapper`, en cada llamada.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿A qué equivale escribir `@timer` encima de `def work():`?',
              options: [
                'work = timer(work), una sola vez, al definir work',
                'timer(work) en cada llamada a work',
                'work = work(timer)',
                'timer = timer(work)',
              ],
              answer: 0,
              explain:
                'El `@` es una forma cómoda de escribir `work = timer(work)` justo después del `def`. El decorador corre una vez; lo que corre en cada llamada es la función que devolvió, el `wrapper`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime, en orden?',
              code: `def announce(func):
    print("decorando")
    def wrapper():
        print("antes")
        func()
    return wrapper

@announce
def hello():
    print("hola")

hello()
hello()`,
              options: [
                'decorando, antes, hola, antes, hola',
                'decorando, antes, hola, decorando, antes, hola',
                'antes, hola, antes, hola',
                'decorando, hola, hola',
              ],
              answer: 0,
              explain:
                '`decorando` se imprime una sola vez, cuando Python aplica `@announce` al definir `hello`, antes de cualquier llamada. Desde ahí, `hello` es el `wrapper`: cada llamada imprime `antes` y después corre la función original.',
            },
            {
              kind: 'input',
              prompt: 'Completa el decorador.',
              code: `def twice(func):
    def wrapper(*args, **kwargs):
        func(*args, **kwargs)
        func(*args, **kwargs)
    ___ wrapper

@twice
def ping():
    print("ping")

ping()  # imprime ping dos veces`,
              answers: ['return'],
              explain:
                'El decorador tiene que **devolver** la función nueva, porque `@twice` reemplaza `ping` por lo que `twice` devuelva. Sin `return`, devolvería `None`, y `ping()` lanzaría `TypeError: \'NoneType\' object is not callable`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def deco(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs)
    return wrapper

@deco
def calculate():
    return 42

print(calculate.__name__, calculate())`,
              options: ['calculate 42', 'wrapper 42', 'deco 42', 'wrapper None'],
              answer: 1,
              explain:
                'Después de decorar, el nombre `calculate` apunta al `wrapper`, y su `__name__` es `"wrapper"`: eso confunde a los mensajes de error, a los registros y a las herramientas de depuración. Con `@functools.wraps(func)` sobre el `def wrapper`, el nombre y la documentación se copian de la original.',
            },
            {
              kind: 'bug',
              prompt: 'Este programa lanza `TypeError` en la última línea. ¿Qué línea hay que corregir?',
              code: [
                'def log_call(func):',
                '    def wrapper(*args, **kwargs):',
                '        print(f"llamando a {func.__name__}")',
                '        func(*args, **kwargs)',
                '    return wrapper',
                '',
                '@log_call',
                'def add(a, b):',
                '    return a + b',
                '',
                'print(add(2, 3) * 10)',
              ],
              answer: 3,
              explain:
                'El `wrapper` llama a la función original pero descarta su resultado, así que devuelve `None`, y `None * 10` es un `TypeError`. La línea correcta es `return func(*args, **kwargs)`. Es el error más común al escribir decoradores.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `def add_one(func):
    def wrapper(x):
        return func(x) + 1
    return wrapper

def double(func):
    def wrapper(x):
        return func(x) * 2
    return wrapper

@add_one
@double
def identity(x):
    return x

print(identity(5))`,
              answers: ['11'],
              hint: 'Los decoradores se aplican de abajo hacia arriba.',
              explain:
                'Equivale a `identity = add_one(double(identity))`: el decorador más cercano al `def` envuelve primero. Al llamar, el de afuera (`add_one`) llama al de adentro, que duplica: 5 * 2 = 10, y después suma 1: 11. Con los decoradores al revés serían 12.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `-> max(3, 7)` y después `7`.',
              lines: [
                'def trace(func):',
                '    def wrapper(*args):',
                '        print(f"-> {func.__name__}{args}")',
                '        return func(*args)',
                '    return wrapper',
                'loud_max = trace(max)',
                'print(loud_max(3, 7))',
              ],
              explain:
                '`trace(max)` es exactamente lo que haría `@trace` sobre una función: devuelve un `wrapper` que avisa y después llama a la original con los mismos argumentos. `args` es la tupla `(3, 7)`, y por eso el aviso parece una llamada. El `return wrapper` va después de definir el `wrapper`, al nivel de `trace`.',
            },
          ],
        },
        {
          id: 'context-managers',
          title: 'Context managers y with',
          lesson: md(
            '### Abrir, usar y cerrar sin olvidos',
            '',
            'Un **context manager** prepara algo al entrar a un bloque `with` y lo limpia al salir, **pase lo que pase**: aunque haya un `return` o una excepción en el medio. El ejemplo clásico es `with open(...)`, que cierra el archivo solo.',
            '',
            '```python',
            'class Task:',
            '    def __enter__(self):',
            '        print("empieza")',
            '        return self',
            '',
            '    def __exit__(self, exc_type, exc, tb):',
            '        print("termina")',
            '        return False',
            '',
            'with Task() as t:',
            '    print("trabajando")  # empieza, trabajando, termina',
            '```',
            '',
            '`with` llama a `__enter__`, y lo que este devuelve queda en la variable del `as`. Al salir, llama a `__exit__` con los datos de la excepción, si la hubo (si no, los tres son `None`). Si `__exit__` devuelve `True`, la excepción se descarta; si no, sigue su camino.',
            '',
            'Con `contextlib`, lo mismo se escribe como un generador:',
            '',
            '```python',
            'from contextlib import contextmanager',
            '',
            '@contextmanager',
            'def task():',
            '    print("empieza")',
            '    try:',
            '        yield',
            '    finally:',
            '        print("termina")',
            '```',
            '',
            '> Lo que va antes del `yield` hace de `__enter__`, y lo que va en el `finally`, de `__exit__`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime, en orden?',
              code: `class Guard:
    def __enter__(self):
        print("entra")

    def __exit__(self, exc_type, exc, tb):
        print("sale")

try:
    with Guard():
        print("dentro")
        raise ValueError("ups")
except ValueError:
    print("atrapado")`,
              options: [
                'entra, dentro, sale, atrapado',
                'entra, dentro, atrapado, sale',
                'entra, dentro, atrapado',
                'entra, dentro, sale',
              ],
              answer: 0,
              explain:
                'Cuando la excepción sale del bloque `with`, Python llama primero a `__exit__` (que imprime `sale`) y, como este no devuelve `True`, la excepción sigue su camino hasta el `except`. La limpieza ocurre siempre, y antes de que alguien atrape el error.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `class Resource:
    def __enter__(self):
        return "conexión lista"

    def __exit__(self, exc_type, exc, tb):
        return False

with Resource() as r:
    print(r)`,
              answers: ['conexión lista', 'conexion lista'],
              explain:
                'La variable del `as` recibe lo que **devuelve** `__enter__`, no el objeto del `with`: aquí, un texto. En `with open(...) as f`, `__enter__` devuelve el mismo archivo, y por eso `f` es el archivo.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que el bloque del `with` corra entre las dos etiquetas.',
              code: `from contextlib import contextmanager

@contextmanager
def tag(name):
    print(f"<{name}>")
    ___
    print(f"</{name}>")

with tag("p"):
    print("hola")  # <p>, hola, </p>`,
              answers: ['yield'],
              explain:
                '`@contextmanager` corre la función hasta el `yield` al entrar al `with`, ejecuta el bloque y, al salir, sigue después del `yield`. Si el `yield` entrega un valor (`yield name`), ese valor es el que recibe el `as`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `class Silence:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return exc_type is ZeroDivisionError

with Silence():
    print(1 / 0)
print("sigue")`,
              options: ['sigue', 'ZeroDivisionError, y el programa termina', 'inf y después sigue', 'Nada'],
              answer: 0,
              explain:
                '`1 / 0` lanza `ZeroDivisionError` antes de que `print` reciba algo. Al salir del bloque, `__exit__` devuelve `True` para ese tipo de error, y eso le dice a Python que la excepción ya está manejada: se descarta y el programa sigue. `contextlib.suppress(ZeroDivisionError)` hace exactamente esto.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'class Connection:',
                '    def open(self):',
                '        print("abierta")',
                '',
                '    def close(self):',
                '        print("cerrada")',
                '',
                'with Connection() as conn:',
                '    print("consultando")',
              ],
              answer: 7,
              explain:
                '`with` necesita `__enter__` y `__exit__`; tener métodos llamados `open` y `close` no basta, porque Python no adivina cuál usar. Lanza `TypeError: \'Connection\' object does not support the context manager protocol`. Para objetos que solo tienen `close()`, existe `contextlib.closing(obj)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from contextlib import contextmanager

@contextmanager
def opened(name):
    print("abre", name)
    yield name
    print("cierra", name)

try:
    with opened("db"):
        raise RuntimeError("falla")
except RuntimeError:
    print("error")`,
              options: ['abre db, cierra db, error', 'abre db, error', 'abre db, error, cierra db', 'abre db, cierra db'],
              answer: 1,
              hint: '¿Dónde reaparece la excepción dentro del generador?',
              explain:
                'Si el bloque falla, `@contextmanager` lanza la excepción **dentro** del generador, justo en el `yield`. Como no hay `try`/`finally`, la línea de `cierra` nunca corre y el error sigue hasta el `except`. Por eso la limpieza va siempre en un `finally`.',
            },
            {
              kind: 'order',
              prompt:
                'Ordena el context manager para que, al terminar el bloque del `with`, imprima `listo` siempre, aunque el bloque falle.',
              lines: [
                'from contextlib import contextmanager',
                '@contextmanager',
                'def task(name):',
                '    try:',
                '        yield name',
                '    finally:',
                '        print("listo")',
              ],
              explain:
                'El `yield` va dentro del `try`: si el bloque del `with` lanza una excepción, reaparece en el `yield`, y el `finally` corre igual antes de dejarla seguir. El decorador va justo encima del `def`, y `try` y `finally` quedan al mismo nivel de sangría.',
            },
          ],
        },
        {
          id: 'pattern-matching',
          title: 'Pattern matching con match',
          lesson: md(
            '### Comparar contra formas',
            '',
            '`match` (desde Python 3.10) compara un valor contra **patrones**, en orden, y ejecuta el primer `case` que encaja. No es solo un `switch`: un patrón puede **desarmar** el valor y capturar sus partes.',
            '',
            '```python',
            'def run(command):',
            '    match command:',
            '        case "salir":',
            '            return "adiós"',
            '        case ["ir", direction]:',
            '            return f"vas hacia el {direction}"',
            '        case ["tomar", *items] if items:',
            '            return f"tomas {len(items)} cosas"',
            '        case _:',
            '            return "no entiendo"',
            '',
            'print(run(["ir", "norte"]))            # vas hacia el norte',
            'print(run(["tomar", "llave", "pan"]))  # tomas 2 cosas',
            '```',
            '',
            '- Un **literal** (`"salir"`, `404`) encaja si es igual.',
            '- Un **nombre suelto** (`direction`) encaja con cualquier cosa y la **captura**.',
            '- Una **secuencia** (`["ir", d]`) encaja con una lista o tupla de ese largo; `*items` se lleva el resto.',
            '- Una **clase** (`Point(x=0, y=0)`) comprueba que el valor sea un `Point` y que sus atributos encajen.',
            '- Una **guarda** (`if items`) agrega una condición, y `_` encaja con todo: es el caso por defecto.',
            '',
            '> Un nombre suelto siempre captura: `case limit:` no compara con la variable `limit`, la reemplaza. Para comparar con una constante, usa un literal o un nombre con punto, como `Color.RED`.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def http_status(code):
    match code:
        case 200:
            return "ok"
        case 404:
            return "no encontrado"
        case _:
            return "otro"

print(http_status(404), http_status(500))`,
              options: ['no encontrado otro', 'no encontrado None', 'ok otro', 'no encontrado no encontrado'],
              answer: 0,
              explain:
                '`match` prueba los `case` en orden y ejecuta solo el primero que encaja: `404` es igual al literal `404`. Para `500` no encaja ningún número, y `_` atrapa todo lo demás.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def name_of(n):
    match n:
        case 1:
            return "uno"
        case 2:
            return "dos"

print(name_of(7))`,
              options: ['None', 'Un error: ningún case encaja', 'uno', 'dos'],
              answer: 0,
              explain:
                'Que ningún `case` encaje no es un error: el `match` simplemente no hace nada. La función llega al final sin `return` y devuelve `None`. Si quieres un caso por defecto, agrega `case _:` al final.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `point = (3, 0)
match point:
    case (0, 0):
        print("origen")
    case (x, 0):
        print(f"eje x en {x}")
    case (0, y):
        print(f"eje y en {y}")
    case (x, y):
        print(f"punto {x},{y}")`,
              answers: ['eje x en 3'],
              explain:
                '`(0, 0)` no encaja porque el primer valor es 3. `(x, 0)` sí: el 0 es un literal que tiene que ser igual, y `x` es un nombre que captura lo que haya, el 3. El último `case` también encajaría, pero `match` se queda con el primero.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea tiene un error de sintaxis?',
              code: [
                'MAX = 10',
                '',
                'def check(n):',
                '    match n:',
                '        case MAX:',
                '            return "en el límite"',
                '        case _:',
                '            return "normal"',
              ],
              answer: 4,
              explain:
                '`case MAX:` no compara `n` con 10: un nombre suelto **captura** cualquier valor en una variable nueva llamada `MAX`. Como encaja siempre, el `case _` nunca podría ejecutarse, y Python rechaza el programa: `SyntaxError: name capture \'MAX\' makes remaining patterns unreachable`. Se arregla con `case 10:` o con una guarda: `case value if value == MAX:`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con la palabra que agrega una condición al patrón.',
              code: `def classify(age):
    match age:
        case n ___ n < 18:
            return "menor"
        case _:
            return "adulto"

print(classify(15))  # menor`,
              answers: ['if'],
              explain:
                'Una **guarda** es un `if` después del patrón: el `case` encaja solo si el patrón encaja **y** la condición es verdadera. Aquí `n` captura la edad y el `if` la revisa. Si la guarda da `False`, `match` sigue probando los `case` siguientes.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from dataclasses import dataclass

@dataclass
class Circle:
    radius: float

@dataclass
class Rect:
    width: float
    height: float

def area(shape):
    match shape:
        case Circle(radius=r):
            return 3.14 * r * r
        case Rect(width=w, height=h):
            return w * h

print(area(Rect(2, 5)), area(Circle(1)))`,
              options: ['10 3.14', 'None None', '10 None', 'TypeError'],
              answer: 0,
              explain:
                '`Rect(width=w, height=h)` no crea un rectángulo: comprueba que el valor **sea** un `Rect` y captura sus atributos en `w` y `h`. Por eso el `Circle` no encaja en el segundo `case`, aunque los dos sean figuras. Es una forma ordenada de elegir qué hacer según el tipo.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `mover a 3,4`.',
              lines: [
                'def run(command):',
                '    match command:',
                '        case ["mover", x, y]:',
                '            print(f"mover a {x},{y}")',
                '        case _:',
                '            print("comando desconocido")',
                'run(["mover", "3", "4"])',
              ],
              explain:
                'Los `case` van dentro del `match`, y el cuerpo de cada uno, un nivel más adentro. `case _` tiene que ir al final: si fuera primero, encajaría con todo y Python ni siquiera aceptaría el programa, porque el otro `case` quedaría inalcanzable.',
            },
          ],
        },
        {
          id: 'jefe-idiomatico',
          title: 'Jefe: Python idiomático',
          boss: true,
          lesson: md(
            '### Repaso: el estilo de Python',
            '',
            '- `@deco` sobre una función equivale a `f = deco(f)`: el decorador corre una vez; el `wrapper`, en cada llamada.',
            '- El `wrapper` recibe `*args, **kwargs`, devuelve el resultado de la original y lleva `@functools.wraps`.',
            '- `with` llama a `__enter__` al entrar y a `__exit__` al salir, siempre. Con `@contextmanager`, el `yield` marca dónde corre el bloque, y el `finally`, la limpieza.',
            '- `match` prueba los `case` en orden: literales, capturas, secuencias, clases y guardas; `_` va al final.',
            '',
            '```python',
            'import functools',
            '',
            'def retry(func):',
            '    @functools.wraps(func)',
            '    def wrapper(*args, **kwargs):',
            '        try:',
            '            return func(*args, **kwargs)',
            '        except ConnectionError:',
            '            return func(*args, **kwargs)  # un segundo intento',
            '    return wrapper',
            '```',
            '',
            '> Las tres herramientas sirven para lo mismo: sacar lo repetitivo (reintentar, cerrar, despachar) del código que importa.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `calls = []

def record(func):
    def wrapper(*args):
        calls.append(func.__name__)
        return func(*args)
    return wrapper

@record
def add(a, b):
    return a + b

add(1, 2)
add(3, 4)
print(calls)`,
              options: ["['add', 'add']", "['wrapper', 'wrapper']", "['add']", '[]'],
              answer: 0,
              explain:
                'Cada llamada a `add` corre el `wrapper`, que anota un nombre: dos llamadas, dos entradas. Y el nombre es `"add"` porque `func` es la función **original**, guardada cuando se aplicó el decorador. Afuera, en cambio, `add.__name__` sería `"wrapper"`, porque no se usó `functools.wraps`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `def summary(items):
    match items:
        case []:
            return "vacío"
        case [only]:
            return f"solo {only}"
        case [first, *rest]:
            return f"{first} y {len(rest)} más"

print(summary(["a", "b", "c"]))`,
              answers: ['a y 2 más', 'a y 2 mas'],
              explain:
                '`[]` solo encaja con una secuencia vacía y `[only]`, con una de un elemento. `[first, *rest]` encaja con cualquiera de uno o más: `first` captura `"a"` y `*rest` se lleva el resto como lista, `["b", "c"]`. Es el mismo `*` del desempaquetado.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime, en orden?',
              code: `class Door:
    def __enter__(self):
        print("abre")

    def __exit__(self, exc_type, exc, tb):
        print("cierra")

def visit():
    with Door():
        return "visita"

print(visit())`,
              options: ['abre, cierra, visita', 'abre, visita, cierra', 'abre, visita', 'visita'],
              answer: 0,
              explain:
                'El `return` sale del bloque `with`, así que `__exit__` corre antes de que la función termine de verdad: `cierra` aparece antes de que el `print` de afuera reciba el valor. Un `return`, un `break` o una excepción: cualquier salida del bloque pasa por `__exit__`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'def shout(func):',
                '    def wrapper(*args, **kwargs):',
                '        return func(*args, **kwargs).upper()',
                '    return wrapper',
                '',
                '@shout()',
                'def greet(name):',
                '    return f"hola, {name}"',
              ],
              answer: 5,
              explain:
                '`@shout()` primero **llama** a `shout` sin argumentos, y falta `func`: `TypeError: shout() missing 1 required positional argument: \'func\'`. Se escribe `@shout`, sin paréntesis. Los paréntesis son para los decoradores que reciben opciones, como `@dataclass(frozen=True)`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from dataclasses import dataclass

@dataclass
class Order:
    total: float
    paid: bool

def status(order):
    match order:
        case Order(paid=False):
            return "pendiente"
        case Order(total=t) if t > 100:
            return "envío gratis"
        case Order():
            return "pagado"

print(status(Order(150, True)), status(Order(150, False)))`,
              options: [
                'envío gratis pendiente',
                'pagado pendiente',
                'envío gratis envío gratis',
                'pendiente pendiente',
              ],
              answer: 0,
              explain:
                'El primer pedido está pagado, así que no encaja en el primer `case`; sí en el segundo, porque es un `Order` **y** la guarda `t > 100` se cumple. El segundo no está pagado y se queda en el primer `case`, aunque también cumpliría la guarda: gana el primero que encaja. `Order()` sin atributos encaja con cualquier `Order`.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el método que `with` llama al salir del bloque.',
              code: `class Lock:
    def __enter__(self):
        print("bloqueado")
        return self

    def ___(self, exc_type, exc, tb):
        print("liberado")

with Lock():
    print("trabajando")`,
              answers: ['__exit__'],
              explain:
                '`__exit__` recibe el tipo, el valor y el *traceback* de la excepción, si la hubo, o tres `None` si todo salió bien. Aquí no devuelve nada (es decir, `None`), así que un error dentro del bloque seguiría su camino después de imprimir `liberado`.',
            },
            {
              kind: 'order',
              prompt:
                'Ordena para que `grade(95)` devuelva `"A"`, `grade(70)` devuelva `"B"` y cualquier nota menor que 60, `"C"`.',
              lines: [
                'def grade(score):',
                '    match score:',
                '        case n if n >= 90:',
                '            return "A"',
                '        case n if n >= 60:',
                '            return "B"',
                '        case _:',
                '            return "C"',
              ],
              explain:
                'Los `case` se prueban en orden, así que el más exigente va primero: si `n >= 60` estuviera antes, un 95 se quedaría con la `"B"`. Cada `n` captura la nota y su guarda decide si el `case` encaja. `case _` cierra la lista con lo que no cumplió ninguna guarda.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime este programa?',
              code: `def a(func):
    print("a")
    return func

def b(func):
    print("b")
    return func

@a
@b
def f():
    pass`,
              options: ['a y después b', 'b y después a', 'Nada: f nunca se llama', 'a, b, a y b'],
              answer: 1,
              explain:
                'Los decoradores corren al **definir** la función, no al llamarla, así que algo se imprime aunque `f` nunca se llame. Se aplican de abajo hacia arriba: `f = a(b(f))`. Primero `b` recibe la función original, y después `a` recibe lo que devolvió `b`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def first_two(value):
    match value:
        case [a, b, *_]:
            return a + b
        case _:
            return "otra cosa"

print(first_two([1, 2, 3]), first_two("hola"))`,
              options: ['3 ho', '3 otra cosa', '3 None', 'TypeError'],
              answer: 1,
              explain:
                'Con `[1, 2, 3]`, `a` y `b` capturan 1 y 2, y `*_` descarta el resto: 3. Un string también es una secuencia, pero los patrones de secuencia lo excluyen **a propósito** (igual que a `bytes`), para que un texto no se desarme letra por letra sin querer. Por eso `"hola"` cae en `_`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `class Depth:
    def __init__(self):
        self.level = 0

    def __enter__(self):
        self.level += 1
        return self.level

    def __exit__(self, exc_type, exc, tb):
        self.level -= 1

d = Depth()
with d as a:
    with d as b:
        pass
print(a, b, d.level)`,
              answers: ['1 2 0'],
              explain:
                'Cada `with` llama a `__enter__`, que sube el nivel y lo devuelve: el de afuera entrega 1 y el de adentro, 2. Al salir, cada `__exit__` lo baja, y al final vuelve a 0. Las variables del `as` siguen existiendo después del bloque: un `with` no crea un ámbito nuevo.',
            },
          ],
        },
      ],
    },

    // ── Mundo 7 ─────────────────────────────────────────────────────────────────────────────
    {
      id: 'archivos-tipos-y-pruebas',
      title: 'Archivos, tipos y pruebas',
      description: 'Leer y escribir archivos y JSON, anotar tipos y probar tu código con unittest y pytest.',
      levels: [
        {
          id: 'archivos-y-json',
          title: 'Archivos y JSON',
          lesson: md(
            '### Guardar y leer datos',
            '',
            '`pathlib.Path` representa una ruta y sabe operar con ella. Para leer o escribir un archivo, ábrelo con `with open(...)`: se cierra solo al salir del bloque.',
            '',
            '```python',
            'import json',
            'from pathlib import Path',
            '',
            'folder = Path("datos")',
            'folder.mkdir(exist_ok=True)',
            'path = folder / "config.json"      # datos/config.json',
            '',
            'config = {"tema": "oscuro", "volumen": 7}',
            'with open(path, "w", encoding="utf-8") as f:',
            '    f.write(json.dumps(config))',
            '',
            'with open(path, encoding="utf-8") as f:',
            '    loaded = json.loads(f.read())',
            'print(loaded["volumen"])           # 7',
            'print(path.suffix, path.exists())  # .json True',
            '```',
            '',
            '- El modo de `open`: `"r"` lee (es el modo por omisión), `"w"` **reemplaza** el archivo entero y `"a"` agrega al final.',
            '- `json.dumps` convierte datos de Python en un texto JSON, y `json.loads` hace el camino inverso. `json.dump` y `json.load`, sin la *s*, hacen lo mismo con un archivo abierto.',
            '- Para archivos cortos, `path.read_text()` y `path.write_text(texto)` lo hacen todo en una línea.',
            '',
            '> Indica siempre `encoding="utf-8"`: si no, cada sistema usa su codificación por defecto y las tildes pueden llegar rotas.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `import json

data = {"nombre": "Ada", "activo": True, "nota": None}
print(json.dumps(data))`,
              options: [
                '{"nombre": "Ada", "activo": true, "nota": null}',
                "{'nombre': 'Ada', 'activo': True, 'nota': None}",
                '{"nombre": "Ada", "activo": True, "nota": None}',
                '{nombre: "Ada", activo: true, nota: null}',
              ],
              answer: 0,
              explain:
                'JSON no es Python: usa siempre comillas dobles, y sus valores especiales se escriben `true`, `false` y `null`. `json.dumps` hace esa traducción. La segunda opción es lo que mostraría `print(data)`: el formato de Python.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `import json

scores = {1: "oro", 2: "plata"}
back = json.loads(json.dumps(scores))
print(list(back))`,
              answers: ["['1', '2']", '["1", "2"]'],
              explain:
                'En JSON, las claves de un objeto son **siempre** texto, así que `json.dumps` convierte el 1 y el 2 en `"1"` y `"2"`. Al volver con `json.loads` siguen siendo strings: `back[1]` lanzaría `KeyError`. Lo que viaja por JSON puede volver distinto.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from pathlib import Path

path = Path("log.txt")
path.write_text("uno\\n", encoding="utf-8")
with open(path, "w", encoding="utf-8") as f:
    f.write("dos\\n")
with open(path, "a", encoding="utf-8") as f:
    f.write("tres\\n")
print(path.read_text(encoding="utf-8").split())`,
              options: ["['uno', 'dos', 'tres']", "['dos', 'tres']", "['tres']", "['uno', 'tres']"],
              answer: 1,
              explain:
                'Abrir con `"w"` vacía el archivo en el momento de abrirlo, antes de escribir nada: `uno` se pierde. `"a"` (de *append*, agregar) escribe al final sin tocar lo que había. Un `"w"` por error es la forma más rápida de perder datos.',
            },
            {
              kind: 'input',
              prompt: 'Completa con el operador que une partes de una ruta.',
              code: `from pathlib import Path

base = Path("proyectos")
readme = base ___ "README.md"
print(readme)  # proyectos/README.md`,
              answers: ['/'],
              explain:
                '`Path` define el operador `/` (con el método especial `__truediv__`) para unir tramos de una ruta, con el separador de cada sistema: en Windows imprimiría `proyectos\\README.md`. Es más seguro que pegar textos con `+`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea lanza un error?',
              code: [
                'lines = ["primera", "segunda"]',
                'with open("notas.txt", "w", encoding="utf-8") as f:',
                '    f.write(lines[0] + "\\n")',
                'f.write(lines[1] + "\\n")',
              ],
              answer: 3,
              explain:
                'Al salir del bloque `with`, el archivo se cierra, aunque la variable `f` siga existiendo. Escribir en un archivo cerrado lanza `ValueError: I/O operation on closed file.` La última línea tenía que ir con sangría, dentro del `with`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from pathlib import Path

p = Path("fotos/2024/playa.final.jpg")
print(p.name, p.stem, p.suffix)`,
              options: [
                'playa.final.jpg playa.final .jpg',
                'playa.final.jpg playa .final.jpg',
                'playa.final.jpg playa.final jpg',
                'fotos/2024 playa .jpg',
              ],
              answer: 0,
              explain:
                '`name` es el último tramo de la ruta, con su extensión. `suffix` es solo la **última** extensión, con el punto incluido, y `stem` es el nombre sin ella: por eso `stem` conserva `.final`. La carpeta que lo contiene es `p.parent`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para leer `config.json`, subir el volumen en 1 y guardar el cambio.',
              lines: [
                'import json',
                'with open("config.json", encoding="utf-8") as f:',
                '    config = json.loads(f.read())',
                'config["volumen"] += 1',
                'with open("config.json", "w", encoding="utf-8") as f:',
                '    f.write(json.dumps(config))',
              ],
              explain:
                'Primero se lee todo y se cierra el archivo; recién después se abre en modo `"w"`, que lo vacía. Si lo abrieras para escribir antes de leer, leerías un archivo vacío. Con `json.load(f)` y `json.dump(config, f)` te ahorras el `read` y el `write`.',
            },
          ],
        },
        {
          id: 'type-hints',
          title: 'Type hints',
          lesson: md(
            '### Anotar tipos (que Python no revisa)',
            '',
            'Los **type hints** dicen qué tipo esperas en cada parámetro, variable o valor de retorno. Se escriben con `:` y con `->`:',
            '',
            '```python',
            'from collections.abc import Callable',
            '',
            'def double(x: int) -> int:',
            '    return x * 2',
            '',
            'ages: dict[str, int] = {"ada": 36}',
            '',
            'def find_age(name: str) -> int | None:',
            '    return ages.get(name)',
            '',
            'def apply(func: Callable[[int], int], x: int) -> int:',
            '    return func(x)',
            '',
            'print(double("ja"))  # jaja: Python no revisa los tipos',
            '```',
            '',
            '- `list[int]` es una lista de enteros, y `dict[str, int]`, un diccionario con claves `str` y valores `int`.',
            '- `int | None` es "un `int` o `None`", por ejemplo cuando algo puede no encontrarse.',
            '- `Callable[[int], int]` es una función que recibe un `int` y devuelve un `int`.',
            '',
            'Al ejecutar, Python **no revisa** las anotaciones: las guarda y sigue de largo. Quien las revisa es un verificador como **mypy**, que lee el código sin ejecutarlo:',
            '',
            '```plain',
            '$ mypy app.py',
            'app.py:14: error: Argument 1 to "double" has incompatible type "str"; expected "int"  [arg-type]',
            'Found 1 error in 1 file (checked 1 source file)',
            '```',
            '',
            '> Los type hints son documentación que una herramienta puede comprobar. A Python, al ejecutar, le dan igual.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def total(prices: list[float]) -> float:
    return sum(prices)

print(total((1, 2, 3)))`,
              options: ['6', '6.0', 'TypeError: se esperaba list[float]', 'Nada: el programa no arranca'],
              answer: 0,
              explain:
                'Python no mira las anotaciones al ejecutar: recibe una tupla de enteros y `sum` la suma sin problema. Tampoco convierte nada: la suma de enteros es el `int` 6, no `6.0`, aunque el retorno diga `float`. mypy sí marcaría la llamada, pero mypy es otra herramienta, que corres aparte.',
            },
            {
              kind: 'input',
              prompt: 'Completa la anotación del valor de retorno.',
              code: `def is_even(n: int) ___ bool:
    return n % 2 == 0

print(is_even(4))  # True`,
              answers: ['->'],
              explain:
                'El tipo de retorno va después de los paréntesis, con una flecha `->`, y antes de los dos puntos. Los parámetros, en cambio, se anotan con `:`, como `n: int`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué anotación de retorno describe bien a esta función?',
              code: `def find_user(users, user_id):
    for user in users:
        if user["id"] == user_id:
            return user["name"]`,
              options: ['str', 'str | None', 'None', 'list[str]'],
              answer: 1,
              explain:
                'Si encuentra al usuario, devuelve su nombre, un `str`; si el bucle termina sin encontrarlo, la función llega al final y devuelve `None`. Por eso es `str | None`. Si anotaras solo `-> str`, mypy avisaría `Missing return statement`. Anotarlo bien obliga a quien llama a revisar el `None`.',
            },
            {
              kind: 'bug',
              prompt: 'El programa corre sin errores, pero mypy marca una línea. ¿Cuál?',
              code: [
                'def area(width: float, height: float) -> float:',
                '    return width * height',
                '',
                'rooms: dict[str, float] = {}',
                'rooms["cocina"] = area(3, 4.5)',
                'rooms["baño"] = "6 m2"',
                'print(rooms)',
              ],
              answer: 5,
              explain:
                '`rooms` promete valores `float`, y `"6 m2"` es un `str`: mypy marca `Incompatible types in assignment`. Python, en cambio, lo ejecuta sin quejarse, y el error aparecería más tarde, cuando alguien intente sumar las áreas. `area(3, 4.5)` está bien: mypy acepta un `int` donde se espera un `float`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace mypy?',
              options: [
                'Revisa los tipos leyendo el código, sin ejecutarlo',
                'Convierte los argumentos al tipo anotado cuando llamas a la función',
                'Hace que Python lance TypeError si un argumento no coincide con su anotación',
                'Acelera el programa usando los tipos',
              ],
              answer: 0,
              explain:
                'mypy es un verificador **estático**: analiza el código como texto, sigue el tipo de cada valor y avisa de las incoherencias antes de ejecutar nada. Python nunca convierte ni rechaza argumentos por sus anotaciones, ni corre más rápido por tenerlas.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tipo de `func`: una función que recibe un `int` y devuelve un `int`.',
              code: `from collections.abc import Callable

def apply_twice(func: ___[[int], int], x: int) -> int:
    return func(func(x))

print(apply_twice(lambda n: n + 3, 1))  # 7`,
              answers: ['Callable'],
              caseSensitive: true,
              explain:
                '`Callable[[parámetros], retorno]` describe una función: entre los primeros corchetes van los tipos de los parámetros, y después, el del valor que devuelve. Va con mayúscula: `callable`, en minúscula, es otra cosa, una función que pregunta si algo se puede llamar.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para que imprima `42`.',
              lines: [
                'def parse_age(text: str) -> int | None:',
                '    if text.isdigit():',
                '        return int(text)',
                '    return None',
                'age = parse_age("42")',
                'print(age)',
              ],
              explain:
                'El `return None` va al final, al nivel del `if`: es lo que pasa cuando el texto no es un número. Por eso el retorno es `int | None`, y quien llama debería revisar si `age` es `None` antes de usarla como número.',
            },
          ],
        },
        {
          id: 'pruebas',
          title: 'Pruebas con assert, unittest y pytest',
          lesson: md(
            '### Código que se revisa solo',
            '',
            'Una **prueba** ejecuta tu código con datos conocidos y compara el resultado con lo esperado. La pieza mínima es `assert`: si la condición es falsa, lanza `AssertionError`.',
            '',
            '```python',
            '# test_prices.py',
            'import pytest',
            'from prices import apply_discount',
            '',
            'def test_discount():',
            '    assert apply_discount(100, 0.25) == 75',
            '',
            'def test_negative_price():',
            '    with pytest.raises(ValueError):',
            '        apply_discount(-5, 0.1)',
            '```',
            '',
            '**pytest** busca los archivos `test_*.py`, corre cada función cuyo nombre empieza con `test` y te muestra qué falló y por qué. Usa el `assert` de siempre, y `pytest.raises` comprueba que un bloque lance una excepción: si no la lanza, la prueba falla.',
            '',
            '**unittest** viene con Python y hace lo mismo con clases:',
            '',
            '```python',
            'import unittest',
            '',
            'class TestDiscount(unittest.TestCase):',
            '    def test_discount(self):',
            '        self.assertEqual(apply_discount(100, 0.25), 75)',
            '```',
            '',
            '> Una prueba que nunca viste fallar no prueba nada: rompe el código a propósito y comprueba que se pone roja.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué pasa al ejecutarlo?',
              code: `def average(nums):
    return sum(nums) / len(nums)

assert average([2, 4]) == 3
assert average([1, 2]) == 1
print("todo bien")`,
              options: [
                'Imprime todo bien',
                'Lanza AssertionError en el segundo assert',
                'Lanza AssertionError en el primer assert',
                'No imprime nada y termina sin error',
              ],
              answer: 1,
              explain:
                '`average([2, 4])` es `3.0`, y `3.0 == 3` es verdadero: pasa. `average([1, 2])` es `1.5`, distinto de 1, así que el segundo `assert` lanza `AssertionError` y el programa se detiene antes del `print`. Un `assert` que pasa no hace nada; uno que falla, lo corta todo.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuántas pruebas corre pytest en este archivo, `test_math.py`?',
              code: `def helper():
    return 2

def test_sum():
    assert 1 + 1 == helper()

def check_product():
    assert 2 * 2 == 4

def test_division():
    assert 10 / 2 == 5`,
              options: ['4', '2', '3', '1'],
              answer: 1,
              explain:
                'pytest solo corre como pruebas las funciones que empiezan con `test`: `test_sum` y `test_division`. Que `helper` no corra está bien, porque es una función auxiliar; pero `check_product` es una prueba que nunca se ejecuta, y nadie se entera. En pytest, los nombres no son decoración.',
            },
            {
              kind: 'input',
              prompt: 'Completa para comprobar que `int("hola")` lanza `ValueError`.',
              code: `import pytest

def test_int_rejects_text():
    with pytest.___(ValueError):
        int("hola")`,
              answers: ['raises'],
              explain:
                '`pytest.raises(ValueError)` es un context manager: la prueba pasa si el bloque lanza esa excepción, y falla si termina sin lanzarla. Así se prueba que el código **rechaza** lo que tiene que rechazar.',
            },
            {
              kind: 'bug',
              prompt: 'Esta prueba falla, aunque `parse_age` hace lo correcto. ¿Qué línea está mal?',
              code: [
                'import pytest',
                '',
                'def parse_age(text):',
                '    age = int(text)',
                '    if age < 0:',
                '        raise ValueError("edad negativa")',
                '    return age',
                '',
                'def test_rejects_negative():',
                '    with pytest.raises(TypeError):',
                '        parse_age("-3")',
              ],
              answer: 9,
              explain:
                '`parse_age("-3")` lanza `ValueError`, pero la prueba espera un `TypeError`. `pytest.raises` solo atrapa el tipo que le pides: el `ValueError` se le escapa y la prueba falla con ese error. Con `pytest.raises(ValueError)`, pasa.',
            },
            {
              kind: 'choice',
              prompt: '¿Pasa esta prueba?',
              code: `def test_total():
    assert 0.1 + 0.2 == 0.3`,
              options: [
                'Sí',
                'No: 0.1 + 0.2 da 0.30000000000000004',
                'No: assert no se puede usar fuera de unittest',
                'Depende del sistema operativo',
              ],
              answer: 1,
              explain:
                'Muchos decimales no tienen una representación exacta en binario, y esos errores mínimos se notan al comparar con `==`. Con números con decimales, compara con tolerancia: `assert 0.1 + 0.2 == pytest.approx(0.3)`, o `math.isclose(...)`. En unittest existe `assertAlmostEqual`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que unittest reconozca la clase como un grupo de pruebas.',
              code: `import unittest

class TestUpper(unittest.___):
    def test_upper(self):
        self.assertEqual("hola".upper(), "HOLA")

if __name__ == "__main__":
    unittest.main()`,
              answers: ['TestCase'],
              explain:
                'unittest busca las clases que heredan de `unittest.TestCase` y corre sus métodos que empiezan con `test`. La herencia es la que trae `assertEqual`, `assertTrue`, `assertRaises` y compañía. Con pytest, en cambio, bastan funciones y `assert`.',
            },
            {
              kind: 'order',
              prompt:
                'Con `pytest` ya importado, ordena la prueba para que pase: sacar el único elemento de una lista funciona, y sacar de una lista vacía lanza `IndexError`.',
              lines: [
                'def test_pop():',
                '    stack = [1]',
                '    assert stack.pop() == 1',
                '    with pytest.raises(IndexError):',
                '        stack.pop()',
              ],
              explain:
                'Dentro de una prueba, el orden importa como en cualquier función: primero se arma el dato y después se usa. El primer `pop` saca el 1 y deja la lista vacía; recién entonces el segundo `pop` lanza `IndexError`, que es lo que `pytest.raises` espera.',
            },
          ],
        },
        {
          id: 'jefe-archivos-tipos-pruebas',
          title: 'Jefe: Archivos, tipos y pruebas',
          boss: true,
          lesson: md(
            '### Repaso: código que dura',
            '',
            '- `with open(ruta, modo, encoding="utf-8")` cierra solo; `"w"` reemplaza y `"a"` agrega.',
            '- `Path("a") / "b.txt"` arma rutas, y `.name`, `.stem` y `.suffix` las desarman.',
            '- `json.dumps` y `json.loads` van y vuelven entre Python y JSON; las claves vuelven como `str` y las tuplas, como listas.',
            '- Python no revisa los type hints al ejecutar: para eso está mypy.',
            '- `assert`, `unittest.TestCase` y pytest (`test_*`, `pytest.raises`) comprueban que el código hace lo que dice.',
            '',
            '```python',
            'import json',
            'from pathlib import Path',
            '',
            'def save_scores(path: Path, scores: dict[str, int]) -> None:',
            '    path.write_text(json.dumps(scores), encoding="utf-8")',
            '',
            'def test_save_scores(tmp_path):',
            '    file = tmp_path / "scores.json"',
            '    save_scores(file, {"ada": 10})',
            '    assert json.loads(file.read_text(encoding="utf-8")) == {"ada": 10}',
            '```',
            '',
            '> `tmp_path` es un *fixture* de pytest: basta con nombrarlo como parámetro para recibir una carpeta temporal nueva en cada prueba.',
          ),
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `import json

point = {"coords": (3, 4)}
print(json.loads(json.dumps(point)) == point)`,
              options: ['True', 'False', 'TypeError', "{'coords': [3, 4]}"],
              answer: 1,
              explain:
                'JSON no tiene tuplas: `json.dumps` escribe `(3, 4)` como la lista `[3, 4]`, y `json.loads` devuelve una lista. Una lista y una tupla nunca son iguales con `==`, aunque tengan los mismos elementos.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `from pathlib import Path

p = Path("musica") / "rock" / "tema.mp3"
print(p.suffix, p.stem)`,
              answers: ['.mp3 tema'],
              explain:
                'El `/` se puede encadenar para armar rutas de varios tramos. `suffix` es la extensión con su punto, `.mp3`, y `stem` es el nombre sin la extensión, `tema`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `def repeat(text: str, times: int) -> str:
    return text * times

print(repeat(3, 2))`,
              options: ['33', '6', 'TypeError', '3 3'],
              answer: 1,
              explain:
                'Las anotaciones no convierten ni revisan nada: `text` es el número 3, y `3 * 2` es 6. Habría salido `33` solo si `text` fuera de verdad el texto `"3"`. mypy, en cambio, marcaría la llamada sin ejecutarla.',
            },
            {
              kind: 'bug',
              prompt: 'pytest dice que no encontró pruebas en `test_cart.py`. ¿Qué línea hay que corregir?',
              code: [
                'from cart import total',
                '',
                'def check_total():',
                '    assert total([]) == 0',
                '    assert total([10, 20]) == 30',
              ],
              answer: 2,
              explain:
                'pytest solo recoge las funciones cuyo nombre empieza con `test`. `check_total` está bien escrita, pero nadie la llama: el archivo no prueba nada, y eso es peor que fallar, porque no avisa. Se arregla con un nombre como `test_total`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para convertir el texto JSON en un diccionario.',
              code: `import json

text = '{"nivel": 3}'
data = json.___(text)
print(data["nivel"] + 1)  # 4`,
              answers: ['loads'],
              explain:
                '`json.loads` (con *s*, de *string*) recibe un texto. `json.load`, sin la *s*, espera un archivo abierto y llama a su `read()`: con un string lanzaría `AttributeError: \'str\' object has no attribute \'read\'`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `from pathlib import Path

path = Path("visitas.txt")
for name in ["ana", "beto", "ceci"]:
    with open(path, "w", encoding="utf-8") as f:
        f.write(name + "\\n")
print(path.read_text(encoding="utf-8").split())`,
              options: ["['ana', 'beto', 'ceci']", "['ceci']", "['ana']", '[]'],
              answer: 1,
              explain:
                'Cada vuelta abre el archivo con `"w"`, que lo vacía antes de escribir: cada nombre borra al anterior y solo sobrevive el último. Para ir sumando líneas, abre con `"a"`; o mejor, abre el archivo una sola vez, fuera del bucle.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función anotada para que el `assert` del final pase.',
              lines: [
                'def word_count(text: str) -> dict[str, int]:',
                '    counts: dict[str, int] = {}',
                '    for word in text.split():',
                '        counts[word] = counts.get(word, 0) + 1',
                '    return counts',
                'assert word_count("a b a") == {"a": 2, "b": 1}',
              ],
              explain:
                '`counts` se crea antes del bucle, y el `return` va después, al nivel del `for`: si estuviera adentro, la función volvería en la primera vuelta con `{\'a\': 1}`. La anotación `dict[str, int]` documenta lo que devuelve, pero quien comprueba que funciona es el `assert`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa al correr esta prueba con pytest?',
              code: `import pytest

def test_parse():
    with pytest.raises(ValueError):
        int("12")`,
              options: [
                'Pasa, porque int("12") funciona',
                'Falla con DID NOT RAISE: el bloque no lanzó ValueError',
                'Falla con ValueError',
                'pytest la salta',
              ],
              answer: 1,
              explain:
                '`pytest.raises` exige que el bloque lance la excepción. `int("12")` funciona sin problemas, así que la prueba falla con el mensaje `DID NOT RAISE` («no la lanzó») y el nombre de la excepción que esperaba. Es justo lo que quieres: si un día el código deja de rechazar lo inválido, te enteras.',
            },
            {
              kind: 'bug',
              prompt: 'mypy marca una sola línea de este programa. ¿Cuál?',
              code: [
                'def first_word(text: str) -> str:',
                '    return text.split()[0]',
                '',
                'def shout(text: str) -> str:',
                '    return text.upper() + "!"',
                '',
                'word: str = first_word("hola mundo")',
                'size: int = len(word)',
                'label: str = size',
                'print(shout(label))',
              ],
              answer: 8,
              explain:
                '`label` promete ser un `str`, pero recibe `size`, un `int`: mypy marca `Incompatible types in assignment` justo ahí. Al ejecutar, en cambio, Python fallaría recién dentro de `shout`, con `AttributeError: \'int\' object has no attribute \'upper\'`, lejos del verdadero problema. Para eso sirve mypy: señala la causa, no el síntoma.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Escribe la salida exacta.',
              code: `def find(items: list[str], target: str) -> int | None:
    for i, item in enumerate(items):
        if item == target:
            return i
    return None

print(find(["a", "b"], "b"), find(["a"], "z"))`,
              answers: ['1 None'],
              explain:
                '`enumerate` cuenta desde 0, así que `"b"` está en la posición 1. Con `"z"` el bucle termina sin encontrarlo y llega al `return None`. Por eso el retorno se anota `int | None`: quien llama tiene que estar listo para los dos casos.',
            },
          ],
        },
      ],
    },
  ],
};
