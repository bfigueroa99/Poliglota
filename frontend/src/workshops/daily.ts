// El banco del reto de código del reto del día: una función corta con cinco pruebas, la misma en JavaScript y en
// Python. Las pruebas son datos (los argumentos y lo que tiene que devolver), así que sirven para los dos lenguajes y
// corren sobre el corredor de los talleres (run.ts). Todo es propio, escrito para Políglota. Cada reto trae su solución
// de referencia en los dos lenguajes: `daily.test.ts` exige que pase sus cinco pruebas y que el código de partida no.

import { same } from './grade';
import type { Inspect, StepRun, WValue } from './types';

/** Los lenguajes del reto de código: TypeScript queda para los talleres. */
export type DailyLang = 'javascript' | 'python';

export interface DailyCodeTest {
  args: WValue[];
  expected: WValue;
}

export interface DailyCodeChallenge {
  /** Único, en kebab-case. No se guarda en el progreso: el día ya dice cuál tocó (también en «Días anteriores»). */
  id: string;
  title: string;
  /** Qué hace la función, en mini-markdown (ui/Markdown.tsx), sin su nombre: el nombre cambia con el lenguaje. */
  prompt: string;
  /** El nombre de la función en cada lenguaje: camelCase en JavaScript, snake_case en Python. */
  names: Record<DailyLang, string>;
  /** Los parámetros, en el orden de los argumentos de las pruebas (también cambian de forma con el lenguaje). */
  params: Record<DailyLang, string[]>;
  /** Exactamente cinco. */
  tests: DailyCodeTest[];
  solutions: Record<DailyLang, string>;
}

const t = (expected: WValue, ...args: WValue[]): DailyCodeTest => ({ args, expected });

// El orden importa: `dailyCodeIndex` (core/daily.ts) toma el reto de cada día por su lugar y el largo del banco. Un reto
// nuevo cambia cuál toca cada día desde que se publica (hoy puede tocar otro que ayer en otro dispositivo con la app
// vieja); el borrador guardado lleva el id del reto, así que no se cruza. Se agregan al final.
// También cambia el de cada día de «Días anteriores», y `codeDays` marca días, no retos (lo avisa daily.test.ts).

export const DAILY_CODE: readonly DailyCodeChallenge[] = [
  {
    id: 'contar-vocales',
    title: 'Contar vocales',
    prompt: 'Recibe un texto y devuelve cuántas vocales tiene: `a`, `e`, `i`, `o` y `u`, en mayúscula o en minúscula. Los textos de las pruebas no llevan tildes.',
    names: { javascript: 'contarVocales', python: 'contar_vocales' },
    params: { javascript: ['texto'], python: ['texto'] },
    tests: [t(2, 'nave'), t(0, 'xyz'), t(5, 'AEIOU'), t(6, 'Peuco vuela'), t(0, '')],
    solutions: {
      javascript: 'function contarVocales(texto) {\n  let total = 0;\n  for (const letra of texto.toLowerCase()) {\n    if ("aeiou".includes(letra)) total++;\n  }\n  return total;\n}\n',
      python: 'def contar_vocales(texto):\n    return sum(1 for letra in texto.lower() if letra in "aeiou")\n',
    },
  },
  {
    id: 'invertir-palabras',
    title: 'Palabras al revés',
    prompt: 'Recibe una frase con las palabras separadas por un espacio y devuelve las mismas palabras en el orden contrario. `"hola nave"` da `"nave hola"`.',
    names: { javascript: 'invertirPalabras', python: 'invertir_palabras' },
    params: { javascript: ['frase'], python: ['frase'] },
    tests: [t('nave hola', 'hola nave'), t('uno', 'uno'), t('c b a', 'a b c'), t('motor del luz', 'luz del motor'), t('', '')],
    solutions: {
      javascript: 'function invertirPalabras(frase) {\n  return frase.split(" ").reverse().join(" ");\n}\n',
      python: 'def invertir_palabras(frase):\n    return " ".join(reversed(frase.split(" ")))\n',
    },
  },
  {
    id: 'es-palindromo',
    title: '¿Palíndromo?',
    prompt: 'Recibe un texto y devuelve `true` (en Python, `True`) si se lee igual al derecho y al revés, sin contar los espacios ni las mayúsculas. `"Anita lava la tina"` lo es.',
    names: { javascript: 'esPalindromo', python: 'es_palindromo' },
    params: { javascript: ['texto'], python: ['texto'] },
    tests: [t(true, 'Anita lava la tina'), t(false, 'nave'), t(true, 'oso'), t(true, 'A'), t(false, 'ab')],
    solutions: {
      javascript: 'function esPalindromo(texto) {\n  const limpio = texto.toLowerCase().split(" ").join("");\n  return limpio === [...limpio].reverse().join("");\n}\n',
      python: 'def es_palindromo(texto):\n    limpio = texto.lower().replace(" ", "")\n    return limpio == limpio[::-1]\n',
    },
  },
  {
    id: 'sumar-digitos',
    title: 'Sumar los dígitos',
    prompt: 'Recibe un número entero que no es negativo y devuelve la suma de sus dígitos. `305` da `8`.',
    names: { javascript: 'sumarDigitos', python: 'sumar_digitos' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t(8, 305), t(0, 0), t(9, 9), t(45, 123456789), t(1, 1000)],
    solutions: {
      javascript: 'function sumarDigitos(n) {\n  let total = 0;\n  for (const d of String(n)) total += Number(d);\n  return total;\n}\n',
      python: 'def sumar_digitos(n):\n    return sum(int(d) for d in str(n))\n',
    },
  },
  {
    id: 'el-mayor',
    title: 'El mayor de la lista',
    prompt: 'Recibe una lista de números con al menos uno y devuelve el más grande. Puede haber negativos.',
    names: { javascript: 'elMayor', python: 'el_mayor' },
    params: { javascript: ['numeros'], python: ['numeros'] },
    tests: [t(9, [3, 9, 2]), t(-1, [-5, -1, -3]), t(7, [7]), t(4, [4, 4, 4]), t(10, [10, -10, 0])],
    solutions: {
      javascript: 'function elMayor(numeros) {\n  let mayor = numeros[0];\n  for (const n of numeros) if (n > mayor) mayor = n;\n  return mayor;\n}\n',
      python: 'def el_mayor(numeros):\n    mayor = numeros[0]\n    for n in numeros:\n        if n > mayor:\n            mayor = n\n    return mayor\n',
    },
  },
  {
    id: 'fizzbuzz',
    title: 'FizzBuzz',
    prompt: 'Recibe un número entero positivo. Devuelve `"FizzBuzz"` si es múltiplo de 3 y de 5, `"Fizz"` si solo de 3, `"Buzz"` si solo de 5, y si no, el número como texto (`7` da `"7"`).',
    names: { javascript: 'fizzbuzz', python: 'fizzbuzz' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t('Fizz', 9), t('Buzz', 10), t('FizzBuzz', 30), t('7', 7), t('1', 1)],
    solutions: {
      javascript: 'function fizzbuzz(n) {\n  if (n % 15 === 0) return "FizzBuzz";\n  if (n % 3 === 0) return "Fizz";\n  if (n % 5 === 0) return "Buzz";\n  return String(n);\n}\n',
      python: 'def fizzbuzz(n):\n    if n % 15 == 0:\n        return "FizzBuzz"\n    if n % 3 == 0:\n        return "Fizz"\n    if n % 5 == 0:\n        return "Buzz"\n    return str(n)\n',
    },
  },
  {
    id: 'contar-palabras',
    title: 'Contar palabras',
    prompt: 'Recibe una frase y devuelve cuántas palabras tiene. Entre dos palabras puede haber más de un espacio, y puede haber espacios al principio y al final.',
    names: { javascript: 'contarPalabras', python: 'contar_palabras' },
    params: { javascript: ['frase'], python: ['frase'] },
    tests: [t(3, 'la nave despega'), t(2, '  dos   palabras '), t(0, ''), t(0, '   '), t(1, 'Peuco')],
    solutions: {
      javascript: 'function contarPalabras(frase) {\n  return frase.split(" ").filter((p) => p !== "").length;\n}\n',
      python: 'def contar_palabras(frase):\n    return len(frase.split())\n',
    },
  },
  {
    id: 'capitalizar',
    title: 'Mayúscula inicial',
    prompt: 'Recibe una frase en minúsculas con las palabras separadas por un espacio y devuelve la misma frase con la primera letra de cada palabra en mayúscula. `"sala de motores"` da `"Sala De Motores"`.',
    names: { javascript: 'capitalizar', python: 'capitalizar' },
    params: { javascript: ['frase'], python: ['frase'] },
    tests: [t('Sala De Motores', 'sala de motores'), t('Peuco', 'peuco'), t('A B', 'a b'), t('', ''), t('Hola Mundo', 'hola mundo')],
    solutions: {
      javascript: 'function capitalizar(frase) {\n  return frase\n    .split(" ")\n    .map((p) => p.slice(0, 1).toUpperCase() + p.slice(1))\n    .join(" ");\n}\n',
      python: 'def capitalizar(frase):\n    return " ".join(p[:1].upper() + p[1:] for p in frase.split(" "))\n',
    },
  },
  {
    id: 'reloj',
    title: 'Segundos en el reloj',
    prompt: 'Recibe una cantidad de segundos, de 0 a 3599, y devuelve el tiempo como en un reloj, `"mm:ss"`, con dos dígitos cada parte. `125` da `"02:05"`.',
    names: { javascript: 'reloj', python: 'reloj' },
    params: { javascript: ['segundos'], python: ['segundos'] },
    tests: [t('02:05', 125), t('00:00', 0), t('59:59', 3599), t('10:00', 600), t('00:59', 59)],
    solutions: {
      javascript: 'function reloj(segundos) {\n  const mm = String(Math.floor(segundos / 60)).padStart(2, "0");\n  const ss = String(segundos % 60).padStart(2, "0");\n  return `${mm}:${ss}`;\n}\n',
      python: 'def reloj(segundos):\n    return f"{segundos // 60:02d}:{segundos % 60:02d}"\n',
    },
  },
  {
    id: 'solo-pares',
    title: 'Solo los pares',
    prompt: 'Recibe una lista de números enteros y devuelve otra con los pares, en el mismo orden. El `0` es par.',
    names: { javascript: 'soloPares', python: 'solo_pares' },
    params: { javascript: ['numeros'], python: ['numeros'] },
    tests: [t([2, 4], [1, 2, 3, 4]), t([], [1, 3, 5]), t([0], [0]), t([], []), t([8, 6, -2], [8, 7, 6, -2])],
    solutions: {
      javascript: 'function soloPares(numeros) {\n  return numeros.filter((n) => n % 2 === 0);\n}\n',
      python: 'def solo_pares(numeros):\n    return [n for n in numeros if n % 2 == 0]\n',
    },
  },
  {
    id: 'promedio-entero',
    title: 'Promedio sin decimales',
    prompt: 'Recibe una lista con al menos un número entero que no es negativo y devuelve su promedio sin la parte decimal (redondeado hacia abajo). `[1, 2]` da `1`.',
    names: { javascript: 'promedioEntero', python: 'promedio_entero' },
    params: { javascript: ['numeros'], python: ['numeros'] },
    tests: [t(1, [1, 2]), t(5, [5]), t(2, [1, 2, 3]), t(3, [3, 3, 4]), t(0, [0, 0, 1])],
    solutions: {
      javascript: 'function promedioEntero(numeros) {\n  let suma = 0;\n  for (const n of numeros) suma += n;\n  return Math.floor(suma / numeros.length);\n}\n',
      python: 'def promedio_entero(numeros):\n    return sum(numeros) // len(numeros)\n',
    },
  },
  {
    id: 'comprimir',
    title: 'Comprimir un texto',
    prompt: 'Recibe un texto y devuelve cada racha de letras iguales seguidas como la letra y cuántas veces sale. `"aaabcc"` da `"a3b1c2"`; un texto vacío da `""`.',
    names: { javascript: 'comprimir', python: 'comprimir' },
    params: { javascript: ['texto'], python: ['texto'] },
    tests: [t('a3b1c2', 'aaabcc'), t('', ''), t('x1', 'x'), t('a2b1a2', 'aabaa'), t('z5', 'zzzzz')],
    solutions: {
      javascript:
        'function comprimir(texto) {\n  let salida = "";\n  let i = 0;\n  while (i < texto.length) {\n    let j = i;\n    while (j < texto.length && texto[j] === texto[i]) j++;\n    salida += texto[i] + (j - i);\n    i = j;\n  }\n  return salida;\n}\n',
      python:
        'def comprimir(texto):\n    salida = ""\n    i = 0\n    while i < len(texto):\n        j = i\n        while j < len(texto) and texto[j] == texto[i]:\n            j += 1\n        salida += texto[i] + str(j - i)\n        i = j\n    return salida\n',
    },
  },
  {
    id: 'contar-letra',
    title: 'Contar una letra',
    prompt: 'Recibe un texto y una letra, y devuelve cuántas veces sale esa letra en el texto. Las mayúsculas y las minúsculas cuentan como distintas.',
    names: { javascript: 'contarLetra', python: 'contar_letra' },
    params: { javascript: ['texto', 'letra'], python: ['texto', 'letra'] },
    tests: [t(3, 'banana', 'a'), t(0, 'nave', 'z'), t(1, 'Ana', 'A'), t(0, '', 'a'), t(2, 'ojo', 'o')],
    solutions: {
      javascript: 'function contarLetra(texto, letra) {\n  let total = 0;\n  for (const c of texto) if (c === letra) total++;\n  return total;\n}\n',
      python: 'def contar_letra(texto, letra):\n    return texto.count(letra)\n',
    },
  },
  {
    id: 'rotar',
    title: 'Rotar una lista',
    prompt: 'Recibe una lista con al menos un elemento y un número `k` que no es negativo, y devuelve la lista girada `k` lugares hacia la derecha: el último pasa a ser el primero. `k` puede ser mayor que el largo.',
    names: { javascript: 'rotar', python: 'rotar' },
    params: { javascript: ['lista', 'k'], python: ['lista', 'k'] },
    tests: [t([3, 1, 2], [1, 2, 3], 1), t([1, 2, 3], [1, 2, 3], 0), t([2, 3, 1], [1, 2, 3], 5), t(['a'], ['a'], 7), t([1, 2, 3, 4], [1, 2, 3, 4], 4)],
    solutions: {
      javascript: 'function rotar(lista, k) {\n  const n = k % lista.length;\n  return [...lista.slice(lista.length - n), ...lista.slice(0, lista.length - n)];\n}\n',
      python: 'def rotar(lista, k):\n    n = k % len(lista)\n    return lista[len(lista) - n:] + lista[:len(lista) - n]\n',
    },
  },
  {
    id: 'sin-repetidos',
    title: 'Sin repetidos',
    prompt: 'Recibe una lista y devuelve otra sin los elementos repetidos: de cada uno queda la primera vez que aparece, en el mismo orden.',
    names: { javascript: 'sinRepetidos', python: 'sin_repetidos' },
    params: { javascript: ['lista'], python: ['lista'] },
    tests: [t([1, 2, 3], [1, 2, 1, 3, 2]), t([], []), t(['a', 'b'], ['a', 'a', 'b']), t([5], [5, 5, 5]), t([3, 2, 1], [3, 2, 1])],
    solutions: {
      javascript: 'function sinRepetidos(lista) {\n  return [...new Set(lista)];\n}\n',
      python: 'def sin_repetidos(lista):\n    vistos = []\n    for x in lista:\n        if x not in vistos:\n            vistos.append(x)\n    return vistos\n',
    },
  },
  {
    id: 'distancia-manhattan',
    title: 'Distancia por los pasillos',
    prompt: 'La nave es una cuadrícula y Peuco solo camina en línea recta por los pasillos. Recibe dos puntos `[x, y]` y devuelve cuántos pasos hay entre ellos: la diferencia en x más la diferencia en y, las dos sin signo.',
    names: { javascript: 'pasos', python: 'pasos' },
    params: { javascript: ['a', 'b'], python: ['a', 'b'] },
    tests: [t(7, [0, 0], [3, 4]), t(0, [2, 2], [2, 2]), t(7, [3, 4], [0, 0]), t(10, [-2, 1], [3, -4]), t(1, [0, 0], [0, -1])],
    solutions: {
      javascript: 'function pasos(a, b) {\n  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);\n}\n',
      python: 'def pasos(a, b):\n    return abs(a[0] - b[0]) + abs(a[1] - b[1])\n',
    },
  },
  {
    id: 'ocultar-clave',
    title: 'Ocultar la clave',
    prompt: 'Recibe una clave y devuelve la misma con cada carácter cambiado por `*`, salvo los cuatro últimos. Si tiene cuatro o menos, queda igual. `"aurora2026"` da `"******2026"`.',
    names: { javascript: 'ocultarClave', python: 'ocultar_clave' },
    params: { javascript: ['clave'], python: ['clave'] },
    tests: [t('******2026', 'aurora2026'), t('1234', '1234'), t('ab', 'ab'), t('*bcde', 'abcde'), t('', '')],
    solutions: {
      javascript: 'function ocultarClave(clave) {\n  if (clave.length <= 4) return clave;\n  return "*".repeat(clave.length - 4) + clave.slice(-4);\n}\n',
      python: 'def ocultar_clave(clave):\n    if len(clave) <= 4:\n        return clave\n    return "*" * (len(clave) - 4) + clave[-4:]\n',
    },
  },
  {
    id: 'anagramas',
    title: '¿Anagramas?',
    prompt: 'Recibe dos palabras y devuelve si una se escribe con las mismas letras que la otra, las mismas veces, sin contar las mayúsculas. `"Roma"` y `"amor"` lo son.',
    names: { javascript: 'sonAnagramas', python: 'son_anagramas' },
    params: { javascript: ['a', 'b'], python: ['a', 'b'] },
    tests: [t(true, 'Roma', 'amor'), t(false, 'nave', 'naves'), t(true, 'saco', 'cosa'), t(false, 'aab', 'abb'), t(true, 'Ola', 'loA')],
    solutions: {
      javascript: 'function sonAnagramas(a, b) {\n  const orden = (s) => [...s.toLowerCase()].sort().join("");\n  return orden(a) === orden(b);\n}\n',
      python: 'def son_anagramas(a, b):\n    return sorted(a.lower()) == sorted(b.lower())\n',
    },
  },
  {
    id: 'factorial',
    title: 'Factorial',
    prompt: 'Recibe un número entero de 0 a 12 y devuelve su factorial: el producto de todos los enteros de 1 hasta él. El factorial de `0` es `1`.',
    names: { javascript: 'factorial', python: 'factorial' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t(1, 0), t(1, 1), t(120, 5), t(5040, 7), t(479001600, 12)],
    solutions: {
      javascript: 'function factorial(n) {\n  let producto = 1;\n  for (let i = 2; i <= n; i++) producto *= i;\n  return producto;\n}\n',
      python: 'def factorial(n):\n    producto = 1\n    for i in range(2, n + 1):\n        producto *= i\n    return producto\n',
    },
  },
  {
    id: 'fibonacci',
    title: 'Fibonacci',
    prompt: 'Recibe un número `n` de 0 a 30 y devuelve el término `n` de la sucesión de Fibonacci: el `0` es `0`, el `1` es `1` y cada uno de los siguientes es la suma de los dos anteriores.',
    names: { javascript: 'fibonacci', python: 'fibonacci' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t(0, 0), t(1, 1), t(1, 2), t(55, 10), t(832040, 30)],
    solutions: {
      javascript: 'function fibonacci(n) {\n  let [a, b] = [0, 1];\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}\n',
      python: 'def fibonacci(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n',
    },
  },
  {
    id: 'mcd',
    title: 'Máximo común divisor',
    prompt: 'Recibe dos números enteros positivos y devuelve el más grande que divide a los dos sin resto. Una pista: el de `a` y `b` es el mismo que el de `b` y el resto de `a` entre `b`.',
    names: { javascript: 'mcd', python: 'mcd' },
    params: { javascript: ['a', 'b'], python: ['a', 'b'] },
    tests: [t(6, 12, 18), t(1, 7, 13), t(5, 5, 5), t(4, 4, 100), t(12, 84, 36)],
    solutions: {
      javascript: 'function mcd(a, b) {\n  while (b !== 0) [a, b] = [b, a % b];\n  return a;\n}\n',
      python: 'def mcd(a, b):\n    while b != 0:\n        a, b = b, a % b\n    return a\n',
    },
  },
  {
    id: 'es-primo',
    title: '¿Es primo?',
    prompt: 'Recibe un número entero que no es negativo y devuelve si es primo: mayor que 1 y divisible solo por 1 y por sí mismo. Ni el `0` ni el `1` lo son.',
    names: { javascript: 'esPrimo', python: 'es_primo' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t(true, 2), t(false, 1), t(true, 97), t(false, 91), t(false, 0)],
    solutions: {
      javascript: 'function esPrimo(n) {\n  if (n < 2) return false;\n  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;\n  return true;\n}\n',
      python: 'def es_primo(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True\n',
    },
  },
  {
    id: 'binario',
    title: 'En binario',
    prompt: 'Recibe un número entero que no es negativo y devuelve un texto con ese número escrito en binario, sin ceros a la izquierda. `5` da `"101"` y `0` da `"0"`.',
    names: { javascript: 'binario', python: 'binario' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t('101', 5), t('0', 0), t('1', 1), t('11111111', 255), t('10000000000', 1024)],
    solutions: {
      javascript: 'function binario(n) {\n  return n.toString(2);\n}\n',
      python: 'def binario(n):\n    return format(n, "b")\n',
    },
  },
  {
    id: 'aplanar',
    title: 'Aplanar una lista',
    prompt: 'Recibe una lista de listas y devuelve una sola lista con todos los elementos, en el mismo orden. Las de adentro no tienen otras listas.',
    names: { javascript: 'aplanar', python: 'aplanar' },
    params: { javascript: ['listas'], python: ['listas'] },
    tests: [t([1, 2, 3], [[1], [2, 3]]), t([], []), t([], [[], []]), t(['a', 'b', 'c'], [['a', 'b'], [], ['c']]), t([4, 4], [[4], [4]])],
    solutions: {
      javascript: 'function aplanar(listas) {\n  const salida = [];\n  for (const l of listas) salida.push(...l);\n  return salida;\n}\n',
      python: 'def aplanar(listas):\n    return [x for l in listas for x in l]\n',
    },
  },
  {
    id: 'frecuencias',
    title: 'Cuántas de cada una',
    prompt: 'Recibe un texto y devuelve un objeto (en Python, un diccionario) que dice cuántas veces sale cada carácter que no es un espacio. `"ala"` da `{ "a": 2, "l": 1 }`.',
    names: { javascript: 'frecuencias', python: 'frecuencias' },
    params: { javascript: ['texto'], python: ['texto'] },
    tests: [t({ a: 2, l: 1 }, 'ala'), t({}, ''), t({}, '  '), t({ o: 2, s: 1 }, 'o s o'), t({ A: 1, a: 1 }, 'Aa')],
    solutions: {
      javascript: 'function frecuencias(texto) {\n  const cuenta = {};\n  for (const c of texto) {\n    if (c !== " ") cuenta[c] = (cuenta[c] ?? 0) + 1;\n  }\n  return cuenta;\n}\n',
      python: 'def frecuencias(texto):\n    cuenta = {}\n    for c in texto:\n        if c != " ":\n            cuenta[c] = cuenta.get(c, 0) + 1\n    return cuenta\n',
    },
  },
  {
    id: 'palabra-mas-larga',
    title: 'La palabra más larga',
    prompt: 'Recibe una frase con al menos una palabra, separadas por un espacio, y devuelve la más larga. Si hay empate, la que sale primero.',
    names: { javascript: 'masLarga', python: 'mas_larga' },
    params: { javascript: ['frase'], python: ['frase'] },
    tests: [t('despega', 'la nave despega'), t('sol', 'sol'), t('uno', 'uno dos'), t('ccc', 'a bb ccc dd'), t('motor', 'motor radar')],
    solutions: {
      javascript: 'function masLarga(frase) {\n  let mejor = "";\n  for (const p of frase.split(" ")) if (p.length > mejor.length) mejor = p;\n  return mejor;\n}\n',
      python: 'def mas_larga(frase):\n    mejor = ""\n    for p in frase.split(" "):\n        if len(p) > len(mejor):\n            mejor = p\n    return mejor\n',
    },
  },
  {
    id: 'sobre-el-limite',
    title: 'Sobre el límite',
    prompt: 'Recibe una lista de lecturas de un sensor y un límite, y devuelve cuántas lecturas pasan el límite. Una lectura igual al límite no lo pasa.',
    names: { javascript: 'sobreElLimite', python: 'sobre_el_limite' },
    params: { javascript: ['lecturas', 'limite'], python: ['lecturas', 'limite'] },
    tests: [t(2, [10, 50, 80], 40), t(0, [], 5), t(0, [5, 5], 5), t(3, [-1, 0, 1], -2), t(1, [100, 3], 99)],
    solutions: {
      javascript: 'function sobreElLimite(lecturas, limite) {\n  return lecturas.filter((x) => x > limite).length;\n}\n',
      python: 'def sobre_el_limite(lecturas, limite):\n    return len([x for x in lecturas if x > limite])\n',
    },
  },
  {
    id: 'iniciales',
    title: 'Las iniciales',
    prompt: 'Recibe un nombre con las palabras separadas por un espacio y devuelve sus iniciales en mayúscula, cada una seguida de un punto. `"ada lovelace"` da `"A.L."`.',
    names: { javascript: 'iniciales', python: 'iniciales' },
    params: { javascript: ['nombre'], python: ['nombre'] },
    tests: [t('A.L.', 'ada lovelace'), t('P.', 'Peuco'), t('G.M.H.', 'grace murray hopper'), t('A.T.', 'Alan Turing'), t('L.', 'l')],
    solutions: {
      javascript: 'function iniciales(nombre) {\n  return nombre\n    .split(" ")\n    .map((p) => p[0].toUpperCase() + ".")\n    .join("");\n}\n',
      python: 'def iniciales(nombre):\n    return "".join(p[0].upper() + "." for p in nombre.split(" "))\n',
    },
  },
  {
    id: 'lo-que-falta',
    title: 'Lo que falta',
    prompt: 'Recibe dos listas, `a` y `b`, y devuelve los elementos de `a` que no están en `b`, en el orden de `a` (con sus repetidos).',
    names: { javascript: 'loQueFalta', python: 'lo_que_falta' },
    params: { javascript: ['a', 'b'], python: ['a', 'b'] },
    tests: [t([1, 3], [1, 2, 3], [2]), t([], [], [1]), t([1, 2], [1, 2], []), t([], [4, 4], [4]), t(['x', 'x'], ['x', 'y', 'x'], ['y', 'z'])],
    solutions: {
      javascript: 'function loQueFalta(a, b) {\n  return a.filter((x) => !b.includes(x));\n}\n',
      python: 'def lo_que_falta(a, b):\n    return [x for x in a if x not in b]\n',
    },
  },
  {
    id: 'cuenta-regresiva',
    title: 'Cuenta regresiva',
    prompt: 'Recibe un número entero que no es negativo y devuelve la lista de la cuenta regresiva desde él hasta el `0`. `3` da `[3, 2, 1, 0]`.',
    names: { javascript: 'cuentaRegresiva', python: 'cuenta_regresiva' },
    params: { javascript: ['n'], python: ['n'] },
    tests: [t([3, 2, 1, 0], 3), t([0], 0), t([1, 0], 1), t([5, 4, 3, 2, 1, 0], 5), t([2, 1, 0], 2)],
    solutions: {
      javascript: 'function cuentaRegresiva(n) {\n  const salida = [];\n  for (let i = n; i >= 0; i--) salida.push(i);\n  return salida;\n}\n',
      python: 'def cuenta_regresiva(n):\n    return list(range(n, -1, -1))\n',
    },
  },
  {
    id: 'parentesis',
    title: 'Paréntesis balanceados',
    prompt: 'Recibe un texto hecho solo de `(`, `)`, `[`, `]`, `{` y `}`, y devuelve si cada uno que abre se cierra con el suyo y en el orden correcto. `"([])"` sí; `"(]"` no.',
    names: { javascript: 'balanceados', python: 'balanceados' },
    params: { javascript: ['texto'], python: ['texto'] },
    tests: [t(true, '([])'), t(false, '(]'), t(false, ')('), t(false, '(('), t(true, '{}[()]')],
    solutions: {
      javascript:
        'function balanceados(texto) {\n  const pareja = { ")": "(", "]": "[", "}": "{" };\n  const pila = [];\n  for (const c of texto) {\n    if ("([{".includes(c)) pila.push(c);\n    else if (pila.pop() !== pareja[c]) return false;\n  }\n  return pila.length === 0;\n}\n',
      python:
        'def balanceados(texto):\n    pareja = {")": "(", "]": "[", "}": "{"}\n    pila = []\n    for c in texto:\n        if c in "([{":\n            pila.append(c)\n        elif not pila or pila.pop() != pareja[c]:\n            return False\n    return not pila\n',
    },
  },
];

/** El código con que empieza el jugador: la función vacía, con sus parámetros, que todavía no devuelve nada. */
export function dailyCodeStart(c: DailyCodeChallenge, lang: DailyLang): string {
  const name = c.names[lang];
  const params = c.params[lang].join(', ');
  return lang === 'python' ? `def ${name}(${params}):\n    # Tu código aquí\n    pass\n` : `function ${name}(${params}) {\n  // Tu código aquí\n}\n`;
}

/** Un valor escrito como se escribe en el lenguaje: `true` en JavaScript es `True` en Python, `null` es `None`. */
export function literal(v: WValue, lang: DailyLang): string {
  if (v === null) return lang === 'python' ? 'None' : 'null';
  if (typeof v === 'boolean') return lang === 'python' ? (v ? 'True' : 'False') : String(v);
  if (typeof v === 'number' || typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => literal(x, lang)).join(', ')}]`;
  const entries = Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${literal(x, lang)}`);
  return entries.length === 0 ? '{}' : lang === 'python' ? `{${entries.join(', ')}}` : `{ ${entries.join(', ')} }`;
}

/** La llamada de una prueba como se escribe: `contarVocales("nave")`. */
export function callText(c: DailyCodeChallenge, test: DailyCodeTest, lang: DailyLang): string {
  return `${c.names[lang]}(${test.args.map((a) => literal(a, lang)).join(', ')})`;
}

/** Lo que el corredor tiene que hacer después de correr el código: llamar a la función con cada prueba. */
export function dailyCodeInspect(c: DailyCodeChallenge, lang: DailyLang): Inspect {
  return { calls: c.tests.map((test) => ({ fn: c.names[lang], args: test.args })) };
}

/** Cómo salió una prueba: si pasó y qué pasó, como una oración («Devolvió `3`», «Lanzó un error…»). */
export interface DailyCodeResult {
  passed: boolean;
  got: string;
}

/** Las cinco pruebas con lo que hizo el código (`dailyCodeInspect`). */
export function gradeDailyCode(c: DailyCodeChallenge, lang: DailyLang, run: StepRun): DailyCodeResult[] {
  return c.tests.map((test, i) => {
    const call = run.calls[i];
    if (!call) return { passed: false, got: run.error ? 'El código no llegó a correr' : 'No se pudo llamar' };
    // El corredor lo dice en minúscula («no hay una función…», «lanzó un error…»): aquí va como oración.
    if (!call.ok) return { passed: false, got: call.error.charAt(0).toUpperCase() + call.error.slice(1) };
    const seen = call.value;
    if (seen.kind === 'value') {
      const passed = same(seen.value, test.expected);
      // Una función de Python sin `return` devuelve None: decirlo ayuda más que solo mostrar el valor.
      const hint = !passed && seen.value === null && lang === 'python' ? ' (¿falta el `return`?)' : '';
      return { passed, got: `Devolvió \`${literal(seen.value, lang)}\`${hint}` };
    }
    if (seen.kind === 'function') return { passed: false, got: 'Devolvió una función' };
    if (seen.kind === 'other') return { passed: false, got: seen.type === 'undefined' ? 'No devolvió nada (¿falta el `return`?)' : `Devolvió ${seen.type}` };
    return { passed: false, got: 'No devolvió nada' };
  });
}
