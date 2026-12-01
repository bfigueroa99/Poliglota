// Las katas del Banco de pruebas, de fácil a difícil. Cada una trae su enunciado, sus pruebas y una solución de
// referencia en TypeScript que calcula lo esperado: así una prueba nueva no necesita su respuesta escrita a mano, y las
// soluciones que se muestran al resolverla se comprueban contra ella (katas.test.ts). Las pruebas grandes se arman con
// una semilla fija, para que sean las mismas en cualquier navegador. Los ids son parte de la clave del progreso
// guardado: no se renombran.

import { Rng } from '../codigo/rng';
import type { KataDef } from './types';

/**
 * Una bodega de 400 × 400 con un laberinto de contenedores, para la prueba grande de la sonda. Las casillas del
 * laberinto son las de coordenadas pares y se cavan con un recorrido en profundidad (un laberinto perfecto: un solo
 * camino entre dos casillas). Después se abren algunos muros al azar: con atajos, el primer camino que se encuentra
 * deja de ser el más corto.
 */
function cargoHold(seed: number): string[] {
  const size = 400;
  const cells = size / 2;
  const rng = new Rng(seed);
  const map = Array.from({ length: size }, () => Array<string>(size).fill('#'));
  const dug = new Uint8Array(cells * cells);
  const stack: [number, number][] = [[0, 0]];
  dug[0] = 1;
  map[0][0] = '.';
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const next = ([[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as [number, number][]).filter(
      ([nr, nc]) => nr >= 0 && nr < cells && nc >= 0 && nc < cells && !dug[nr * cells + nc],
    );
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nr, nc] = rng.pick(next);
    dug[nr * cells + nc] = 1;
    map[r + nr][c + nc] = '.';
    map[2 * nr][2 * nc] = '.';
    stack.push([nr, nc]);
  }
  for (let i = 0; i < 400; i++) {
    const r = rng.int(0, size - 2);
    const c = r % 2 === 0 ? 2 * rng.int(0, cells - 2) + 1 : 2 * rng.int(0, cells - 1);
    map[r][c] = '.';
  }
  map[0][0] = 'S';
  map[size - 2][size - 2] = 'E';
  return map.map((row) => row.join(''));
}

export const KATAS: KataDef[] = [
  {
    id: 'senal-mas-fuerte',
    title: 'La señal más fuerte',
    difficulty: 1,
    fn: 'strongestSignal',
    pyFn: 'strongest_signal',
    params: [{ name: 'readings', pyName: 'readings', ts: 'number[]', py: 'list[int]' }],
    returns: { ts: 'number', py: 'int' },
    story: [
      'La antena de la nave barre el cielo y anota la potencia de cada señal que capta. Termi quiere girar el ' +
        'receptor hacia la más fuerte antes de que se pierda.',
      '',
      'Tu función recibe `readings`, las potencias en el orden en que llegaron, y devuelve la **posición** de la más ' +
        'alta: su índice, contando desde 0. No devuelvas la potencia, sino dónde está.',
      '',
      'Si la potencia más alta se repite, gana la que llegó primero: devuelve el índice menor.',
    ].join('\n'),
    tags: ['arreglos'],
    constraints: ['`1 ≤ n ≤ 1000`, donde `n` es el largo de `readings`', 'cada potencia va de `-10⁹` a `10⁹`'],
    examples: [[[12, 45, 7, 30]], [[8, 3, 8, 1]], [[-4, -9, -2]]],
    hidden: [
      [[42]],
      [[7, 7, 7, 7]],
      [[1, 2, 3, 4, 5]],
      [[9, 8, 7, 6]],
      [[-10, -3, -3, -20]],
      [[0, -1, 0, -1]],
      [[-1_000_000_000, 1_000_000_000, 999_999_999, 1_000_000_000]],
      [[2, 9, 4, 9, 9, 1]],
      [[5, 3, 8, 1, 8, 2, 9]],
    ],
    reference: (readings: number[]) => {
      let best = 0;
      for (let i = 1; i < readings.length; i++) if (readings[i] > readings[best]) best = i;
      return best;
    },
    hint: 'Recorre la lista una vez y guarda el **índice** de la mejor hasta ahora, no su valor. En un empate, ¿te ' +
      'conviene comparar con `>` o con `>=`?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una pasada que recuerda el índice de la mejor. Como solo cambia si la lectura es *estrictamente* mayor, ' +
          'en un empate se queda la primera. O(n) en tiempo y O(1) en memoria.',
        javascript: `function strongestSignal(readings) {
  let best = 0;
  for (let i = 1; i < readings.length; i++) {
    if (readings[i] > readings[best]) best = i;
  }
  return best;
}`,
        python: `def strongest_signal(readings):
    best = 0
    for i in range(1, len(readings)):
        if readings[i] > readings[best]:
            best = i
    return best`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Busca el valor más alto con `max` y devuelve su primera aparición con `indexOf` (`index` en Python): ' +
          'dos pasadas, O(n) en tiempo. En JavaScript, `Math.max(...readings)` pasa cada lectura como un argumento: ' +
          'sirve para listas cortas, no para millones.',
        javascript: `function strongestSignal(readings) {
  return readings.indexOf(Math.max(...readings));
}`,
        python: `def strongest_signal(readings):
    return readings.index(max(readings))`,
      },
    ],
  },
  {
    id: 'bitacora-comprimida',
    title: 'Bitácora comprimida',
    difficulty: 1,
    fn: 'compress',
    pyFn: 'compress',
    params: [{ name: 'log', pyName: 'log', ts: 'string', py: 'str' }],
    returns: { ts: 'string', py: 'str' },
    story: [
      'La bitácora de la nave anota un evento por letra, y casi siempre el mismo evento se repite muchas veces ' +
        'seguidas: en un turno tranquilo, la `a` de «todo en orden» llena páginas. Antes de mandarla a la base, hay ' +
        'que reducirla.',
      '',
      'Tu función recibe el texto `log` y devuelve su versión comprimida: cada tramo de letras iguales seguidas se ' +
        'escribe como la letra y, a continuación, cuántas veces se repite. El número va solo si el tramo es de 2 o ' +
        'más; una letra suelta queda tal cual.',
      '',
      'Un tramo largo lleva un número de varias cifras. Las mayúsculas y las minúsculas son letras distintas, y una ' +
        'bitácora vacía se comprime en un texto vacío.',
    ].join('\n'),
    tags: ['textos'],
    constraints: [
      'el largo de `log` va de `0` a `1000`',
      '`log` solo tiene letras sin tilde, de la `a` a la `z` y de la `A` a la `Z`',
    ],
    examples: [['aaabcc'], ['nave']],
    hidden: [
      [''],
      ['a'],
      ['zz'],
      ['abab'],
      ['aAAa'],
      ['zzzzzzzzzzzz'],
      ['xxyyzzx'],
      ['Termi'],
      ['b'.repeat(100) + 'c'],
    ],
    reference: (log: string) => {
      let out = '';
      for (let i = 0; i < log.length; ) {
        let j = i;
        while (j < log.length && log[j] === log[i]) j++;
        out += j - i > 1 ? `${log[i]}${j - i}` : log[i];
        i = j;
      }
      return out;
    },
    hint: 'Cuenta mientras la letra se repita; cuando cambie, escribe lo que contaste y empieza de nuevo. Ojo con el ' +
      'último tramo: no hay una letra distinta que lo cierre.',
    solutions: [
      {
        label: 'Clara',
        idea: 'Recorre el texto por tramos: desde cada letra, avanza mientras se repita y escribe la letra y, si el ' +
          'tramo es de 2 o más, su largo. O(n) en tiempo y O(n) en memoria para el resultado.',
        javascript: `function compress(log) {
  let out = '';
  let i = 0;
  while (i < log.length) {
    let j = i;
    while (j < log.length && log[j] === log[i]) j++;
    const run = j - i;
    out += run > 1 ? log[i] + run : log[i];
    i = j;
  }
  return out;
}`,
        python: `def compress(log):
    out = []
    i = 0
    while i < len(log):
        j = i
        while j < len(log) and log[j] == log[i]:
            j += 1
        run = j - i
        out.append(log[i] + str(run) if run > 1 else log[i])
        i = j
    return ''.join(out)`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Una expresión regular encuentra los tramos: `(.)\\1+` es una letra seguida de sí misma una o más veces, ' +
          'y cada tramo se reemplaza por la letra y su largo. O(n) en tiempo.',
        javascript: `function compress(log) {
  return log.replace(/(.)\\1+/g, (run, letter) => letter + run.length);
}`,
        python: `import re


def compress(log):
    return re.sub(r'(.)\\1+', lambda m: m.group(1) + str(len(m.group(0))), log)`,
      },
    ],
  },
  {
    id: 'escotillas-balanceadas',
    title: 'Escotillas balanceadas',
    difficulty: 1,
    fn: 'balanced',
    pyFn: 'balanced',
    params: [{ name: 'code', pyName: 'code', ts: 'string', py: 'str' }],
    returns: { ts: 'boolean', py: 'bool' },
    story: [
      'Antes de cargar un programa en la computadora de la nave, Termi revisa que cada escotilla que se abre se ' +
        'cierre. En el código, las escotillas son los paréntesis `()`, los corchetes `[]` y las llaves `{}`.',
      '',
      'Tu función recibe el texto `code` y devuelve verdadero si está balanceado, y falso si no. Está balanceado si ' +
        'cada signo que cierra corresponde al último que quedó abierto, y es de su mismo tipo, y si al final no queda ' +
        'ninguno abierto. Los demás caracteres no cuentan.',
      '',
      'El orden importa: `([)]` tiene un signo de cada tipo para abrir y otro para cerrar, pero no está balanceado. ' +
        'Un texto sin escotillas sí lo está.',
    ].join('\n'),
    tags: ['pila', 'textos'],
    constraints: ['el largo de `code` va de `0` a `10 000`', '`code` puede tener cualquier carácter: solo cuentan `()[]{}`'],
    examples: [['motor({ fase: [1, 2] })'], ['((escotilla)'], ['{]']],
    hidden: [
      [''],
      ['sin escotillas'],
      ['('],
      [')'],
      ['())('],
      ['([)]'],
      ['{[()()]}'],
      ['}{'],
      ['a(b[c]{d}e)f'],
      ['('.repeat(50) + ')'.repeat(50)],
      ['('.repeat(50) + ')'.repeat(49)],
    ],
    reference: (code: string) => {
      const opener: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
      const stack: string[] = [];
      for (const ch of code) {
        if ('([{'.includes(ch)) stack.push(ch);
        else if (ch in opener && stack.pop() !== opener[ch]) return false;
      }
      return stack.length === 0;
    },
    hint: 'Cada signo que cierra tiene que emparejarse con el **último** que quedó abierto. ¿Qué estructura te ' +
      'devuelve siempre lo último que guardaste?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una pila: cada signo que abre se apila, y cada uno que cierra tiene que encontrar arriba a su pareja. Al ' +
          'final, la pila tiene que quedar vacía. O(n) en tiempo y O(n) en memoria.',
        javascript: `function balanced(code) {
  const opener = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of code) {
    if ('([{'.includes(ch)) {
      stack.push(ch);
    } else if (')]}'.includes(ch) && stack.pop() !== opener[ch]) {
      return false;
    }
  }
  return stack.length === 0;
}`,
        python: `def balanced(code):
    opener = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in code:
        if ch in '([{':
            stack.append(ch)
        elif ch in opener:
            if not stack or stack.pop() != opener[ch]:
                return False
    return not stack`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Deja solo los signos y borra los pares vecinos (`()`, `[]`, `{}`) hasta que no quede ninguno: está ' +
          'balanceado si no sobra nada. Corta de escribir, pero O(n²) en el peor caso: sirve para textos cortos.',
        javascript: `function balanced(code) {
  let rest = code.replace(/[^()[\\]{}]/g, '');
  let before;
  do {
    before = rest;
    rest = rest.replace(/\\(\\)|\\[\\]|\\{\\}/g, '');
  } while (rest !== before);
  return rest === '';
}`,
        python: `import re


def balanced(code):
    rest = re.sub(r'[^()\\[\\]{}]', '', code)
    before = None
    while rest != before:
        before = rest
        rest = rest.replace('()', '').replace('[]', '').replace('{}', '')
    return rest == ''`,
      },
    ],
  },
  {
    id: 'par-de-combustible',
    title: 'Par de combustible',
    difficulty: 2,
    fn: 'fuelPair',
    pyFn: 'fuel_pair',
    params: [
      { name: 'cells', pyName: 'cells', ts: 'number[]', py: 'list[int]' },
      { name: 'target', pyName: 'target', ts: 'number', py: 'int' },
    ],
    returns: { ts: 'number[]', py: 'list[int]' },
    story: [
      'Para un salto, el motor necesita exactamente `target` unidades de combustible, y tienen que salir de **dos** ' +
        'celdas distintas de la fila de reserva. `cells` dice cuánto tiene cada celda, en orden.',
      '',
      'Tu función devuelve una lista con los índices `[i, j]` de dos celdas, con `i < j`, cuyas cargas suman ' +
        '`target`. Si hay varios pares, devuelve el que termina antes (el `j` menor) y, entre los que terminan en esa ' +
        'celda, el que empieza antes (el `i` menor). Si no hay ninguno, devuelve una lista vacía.',
      '',
      'Una celda no se puede usar dos veces: si `target` es 10 y hay una sola celda con 5, no hay par.',
    ].join('\n'),
    tags: ['arreglos', 'mapas'],
    constraints: [
      '`1 ≤ n ≤ 200 000`, donde `n` es el largo de `cells`',
      'cada carga va de `0` a `10⁹`, y `target` de `0` a `2 × 10⁹`',
    ],
    examples: [[[4, 9, 2, 7, 5], 9], [[3, 8, 1], 10]],
    hidden: [
      [[5], 10],
      [[5, 5], 10],
      [[5, 1], 10],
      [[2, 2, 5, 4], 6],
      [[3, 3, 3], 6],
      [[0, 7, 0], 0],
      [[1, 4, 2, 5], 6],
      [[1_000_000_000, 1, 1_000_000_000], 2_000_000_000],
      [[6, 1, 3, 7, 3, 3], 6],
      [[8, 0, 2, 6], 8],
      [[1, 2, 3, 4, 5], 100],
    ],
    big: {
      label: '200 000 celdas: el único par está al final',
      make: () => {
        // Todas las cargas son pares salvo la última, y `target` es impar: solo la última celda puede cerrar un par, y
        // su pareja (10⁹, que el azar no saca) es la penúltima. Probar todos los pares no termina a tiempo.
        const rng = new Rng(4242);
        const cells = Array.from({ length: 199_998 }, () => 2 * rng.int(0, 499_999_999));
        cells.push(1_000_000_000, 500_000_001);
        return [cells, 1_500_000_001];
      },
    },
    reference: (cells: number[], target: number) => {
      const first = new Map<number, number>();
      for (let j = 0; j < cells.length; j++) {
        const i = first.get(target - cells[j]);
        if (i !== undefined) return [i, j];
        if (!first.has(cells[j])) first.set(cells[j], j);
      }
      return [];
    },
    hint: 'En la celda `j` ya sabes qué carga le falta: `target - cells[j]`. ¿Cómo preguntas en un paso si ya la ' +
      'viste antes, y dónde?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una pasada con un mapa de cada carga a la primera celda donde apareció: en la celda `j`, si la carga que ' +
          'falta ya está en el mapa, ese es el par. Guardar solo la primera aparición deja el `i` menor. O(n) en ' +
          'tiempo y O(n) en memoria.',
        javascript: `function fuelPair(cells, target) {
  const seen = new Map();
  for (let j = 0; j < cells.length; j++) {
    const need = target - cells[j];
    if (seen.has(need)) return [seen.get(need), j];
    if (!seen.has(cells[j])) seen.set(cells[j], j);
  }
  return [];
}`,
        python: `def fuel_pair(cells, target):
    seen = {}
    for j, charge in enumerate(cells):
        need = target - charge
        if need in seen:
            return [seen[need], j]
        seen.setdefault(charge, j)
    return []`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Primero arma el mapa de la primera aparición de cada carga, recorriendo al revés para que la primera ' +
          'pise a las demás. Después, para cada `j`, basta ver si la carga que falta apareció antes de `j`. Dos ' +
          'pasadas: O(n) en tiempo y O(n) en memoria.',
        javascript: `function fuelPair(cells, target) {
  const first = new Map(cells.map((charge, i) => [charge, i]).reverse());
  for (let j = 0; j < cells.length; j++) {
    const i = first.get(target - cells[j]);
    if (i !== undefined && i < j) return [i, j];
  }
  return [];
}`,
        python: `def fuel_pair(cells, target):
    first = {charge: i for i, charge in reversed(list(enumerate(cells)))}
    for j, charge in enumerate(cells):
        i = first.get(target - charge, j)
        if i < j:
            return [i, j]
    return []`,
      },
    ],
  },
  {
    id: 'ventana-de-lecturas',
    title: 'Ventana de lecturas',
    difficulty: 2,
    fn: 'bestWindow',
    pyFn: 'best_window',
    params: [
      { name: 'readings', pyName: 'readings', ts: 'number[]', py: 'list[int]' },
      { name: 'k', pyName: 'k', ts: 'number', py: 'int' },
    ],
    returns: { ts: 'number', py: 'int' },
    story: [
      'El sensor de radiación del casco anota una lectura por minuto. El blindaje aguanta bien un golpe corto, pero ' +
        'no uno largo, y para calibrarlo Termi necesita saber cuál fue el peor tramo de `k` minutos seguidos.',
      '',
      'Tu función recibe las lecturas en `readings` y el largo del tramo en `k`, y devuelve la mayor suma de `k` ' +
        'lecturas **seguidas**.',
      '',
      'Las lecturas pueden ser negativas (el sensor descuenta el fondo), así que la mayor suma también puede serlo. ' +
        'Si `k` es igual a la cantidad de lecturas, hay un solo tramo: todas.',
    ].join('\n'),
    tags: ['ventana deslizante', 'arreglos'],
    constraints: ['`1 ≤ k ≤ n ≤ 200 000`, donde `n` es el largo de `readings`', 'cada lectura va de `-10⁹` a `10⁹`'],
    examples: [[[2, -1, 3, 5, -2, 4, 1], 3], [[-4, -2, -7, -1], 2]],
    hidden: [
      [[7], 1],
      [[-3, -1, -2], 1],
      [[1, 2, 3, 4], 4],
      [[5, -10, 5], 2],
      [[0, 0, 0, 0], 2],
      [[9, 9, -100, 1, 1], 2],
      [[1, 1, -100, 9, 9], 2],
      [[1_000_000_000, 1_000_000_000, 1_000_000_000, -1_000_000_000], 3],
      [[3, -1, 4, -1, 5, -9, 2, 6], 3],
      [[-5, -5, -5, -5, -5], 5],
    ],
    big: {
      label: '200 000 lecturas y tramos de 100 000',
      make: () => {
        const rng = new Rng(5150);
        return [Array.from({ length: 200_000 }, () => rng.int(-1_000_000_000, 1_000_000_000)), 100_000];
      },
    },
    reference: (readings: number[], k: number) => {
      let sum = 0;
      for (let i = 0; i < k; i++) sum += readings[i];
      let best = sum;
      for (let i = k; i < readings.length; i++) {
        sum += readings[i] - readings[i - k];
        if (sum > best) best = sum;
      }
      return best;
    },
    hint: 'Al mover el tramo un minuto hacia adelante, entra una lectura y sale otra. ¿Hace falta volver a sumar las demás?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una ventana que se desliza: suma las primeras `k` y, en cada paso, suma la lectura que entra y resta la ' +
          'que sale. O(n) en tiempo y O(1) en memoria.',
        javascript: `function bestWindow(readings, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += readings[i];
  let best = sum;
  for (let i = k; i < readings.length; i++) {
    sum += readings[i] - readings[i - k];
    best = Math.max(best, sum);
  }
  return best;
}`,
        python: `def best_window(readings, k):
    total = best = sum(readings[:k])
    for i in range(k, len(readings)):
        total += readings[i] - readings[i - k]
        best = max(best, total)
    return best`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Las sumas acumuladas: si `prefix[i]` es la suma de las primeras `i` lecturas, cada tramo es la resta de ' +
          'dos de ellas. O(n) en tiempo y O(n) en memoria, y responde al instante cualquier otro tramo.',
        javascript: `function bestWindow(readings, k) {
  const prefix = [0];
  for (const x of readings) prefix.push(prefix[prefix.length - 1] + x);
  let best = -Infinity;
  for (let i = k; i < prefix.length; i++) {
    best = Math.max(best, prefix[i] - prefix[i - k]);
  }
  return best;
}`,
        python: `from itertools import accumulate


def best_window(readings, k):
    prefix = [0, *accumulate(readings)]
    return max(b - a for a, b in zip(prefix, prefix[k:]))`,
      },
    ],
  },
  {
    id: 'turnos-que-se-pisan',
    title: 'Turnos que se pisan',
    difficulty: 2,
    fn: 'mergeShifts',
    pyFn: 'merge_shifts',
    params: [{ name: 'shifts', pyName: 'shifts', ts: 'number[][]', py: 'list[list[int]]' }],
    returns: { ts: 'number[][]', py: 'list[list[int]]' },
    story: [
      'Cada tripulante anota su turno en la sala de máquinas como `[inicio, fin]`, en horas desde que zarpó la nave. ' +
        'Para el informe, Termi solo necesita saber en qué tramos hubo alguien en la sala.',
      '',
      'Tu función recibe la lista `shifts`, en cualquier orden, y devuelve los tramos que resultan de unir los turnos ' +
        'que se pisan, ordenados por inicio. También se unen dos turnos que se tocan: uno que termina a las 3 y otro ' +
        'que empieza a las 3 forman un solo tramo.',
      '',
      'Pero `[1, 3]` y `[4, 6]` quedan separados: entre las 3 y las 4 la sala estuvo vacía. Un turno puede durar cero ' +
        'horas, como `[7, 7]`, y una lista vacía no tiene tramos.',
    ].join('\n'),
    tags: ['ordenar', 'intervalos'],
    constraints: ['`0 ≤ n ≤ 200 000`, donde `n` es el largo de `shifts`', 'en cada turno, `0 ≤ inicio ≤ fin ≤ 10⁹`'],
    examples: [[[[1, 3], [2, 6], [8, 10], [9, 12]]], [[[9, 11], [4, 6], [1, 4]]]],
    hidden: [
      [[]],
      [[[4, 8]]],
      [[[1, 3], [4, 6]]],
      [[[1, 10], [2, 3], [4, 5]]],
      [[[2, 2], [2, 2]]],
      [[[0, 0], [1, 1]]],
      [[[1, 2], [2, 3], [3, 4]]],
      [[[6, 8], [1, 9], [2, 4], [4, 7]]],
      [[[5, 5], [1, 5]]],
      [[[20, 25], [1, 2], [12, 15], [5, 8], [14, 16]]],
      [[[1_000_000_000, 1_000_000_000], [0, 1_000_000_000]]],
    ],
    big: {
      label: '200 000 turnos desordenados',
      make: () => {
        // Turnos cortos repartidos en un rango amplio: quedan más de cien mil tramos, y comparar cada turno con todos
        // los tramos ya armados no termina a tiempo.
        const rng = new Rng(6060);
        return [
          Array.from({ length: 200_000 }, () => {
            const start = rng.int(0, 999_996_000);
            return [start, start + rng.int(0, 4000)];
          }),
        ];
      },
    },
    reference: (shifts: number[][]) => {
      const merged: number[][] = [];
      for (const [start, end] of [...shifts].sort((a, b) => a[0] - b[0])) {
        const last = merged[merged.length - 1];
        if (last && start <= last[1]) last[1] = Math.max(last[1], end);
        else merged.push([start, end]);
      }
      return merged;
    },
    hint: 'Si los turnos estuvieran ordenados por inicio, cada uno solo podría unirse con el último tramo que armaste.',
    solutions: [
      {
        label: 'Clara',
        idea: 'Ordena una copia por inicio y recórrela: cada turno se une al último tramo si empieza antes de que ese ' +
          'termine (o justo cuando termina), y si no, abre uno nuevo. O(n log n) en tiempo y O(n) en memoria.',
        javascript: `function mergeShifts(shifts) {
  const sorted = [...shifts].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}`,
        python: `def merge_shifts(shifts):
    merged = []
    for start, end in sorted(shifts):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Ordena los inicios y los finales por separado: no importa qué fin era de qué turno. Un tramo se cierra ' +
          'en `ends[i]` cuando el inicio siguiente, `starts[i + 1]`, queda después. O(n log n) en tiempo y O(n) en ' +
          'memoria.',
        javascript: `function mergeShifts(shifts) {
  const starts = shifts.map((s) => s[0]).sort((a, b) => a - b);
  const ends = shifts.map((s) => s[1]).sort((a, b) => a - b);
  const merged = [];
  let first = 0;
  for (let i = 0; i < starts.length; i++) {
    if (i === starts.length - 1 || starts[i + 1] > ends[i]) {
      merged.push([starts[first], ends[i]]);
      first = i + 1;
    }
  }
  return merged;
}`,
        python: `def merge_shifts(shifts):
    starts = sorted(start for start, _ in shifts)
    ends = sorted(end for _, end in shifts)
    merged = []
    first = 0
    for i in range(len(starts)):
        if i == len(starts) - 1 or starts[i + 1] > ends[i]:
            merged.append([starts[first], ends[i]])
            first = i + 1
    return merged`,
      },
    ],
  },
  {
    id: 'conteo-de-orbitas',
    title: 'Conteo de órbitas',
    difficulty: 3,
    fn: 'countAtMost',
    pyFn: 'count_at_most',
    params: [
      { name: 'altitudes', pyName: 'altitudes', ts: 'number[]', py: 'list[int]' },
      { name: 'queries', pyName: 'queries', ts: 'number[]', py: 'list[int]' },
    ],
    returns: { ts: 'number[]', py: 'list[int]' },
    story: [
      'El radar lleva la lista de las altitudes de todos los satélites que orbitan el planeta, de menor a mayor. ' +
        'Antes de bajar, cada sonda pregunta cuántos satélites vuelan a su altitud o más abajo: son los que tendrá que ' +
        'esquivar.',
      '',
      'Tu función recibe `altitudes`, ordenada y con repetidos (varios satélites pueden compartir órbita), y ' +
        '`queries`, las altitudes de las sondas, en cualquier orden. Devuelve una lista con una respuesta por ' +
        'consulta, en el mismo orden: cuántos valores de `altitudes` son menores o iguales que ella.',
      '',
      'Una consulta igual a una órbita compartida cuenta a todos los satélites de esa órbita.',
    ].join('\n'),
    tags: ['búsqueda binaria'],
    constraints: [
      '`1 ≤ n ≤ 100 000` y `1 ≤ q ≤ 100 000`: los largos de `altitudes` y de `queries`',
      'las altitudes y las consultas van de `0` a `10⁹`',
    ],
    examples: [
      [[100, 200, 200, 350, 500], [200, 50, 400]],
      [[300, 300, 300], [299, 300, 301]],
    ],
    hidden: [
      [[500], [499, 500, 501]],
      [[10, 20, 30], [0]],
      [[10, 20, 30], [1_000_000_000]],
      [[5, 5, 5, 5], [5, 5]],
      [[1, 2, 3, 4, 5, 6, 7, 8], [8, 1, 4, 0, 5]],
      [[0, 0, 7], [0]],
      [[100, 200, 300], [150, 250, 350, 50]],
      [[2, 4, 4, 4, 9], [4, 3, 9, 10]],
      [[0, 1_000_000_000], [999_999_999, 1_000_000_000]],
    ],
    big: {
      label: '100 000 satélites y 100 000 consultas',
      make: () => {
        // Las altitudes van en kilómetros redondos (en metros), así que se repiten mucho; la mitad de las consultas cae
        // justo en una órbita. Recorrer la lista entera por cada consulta no termina a tiempo.
        const rng = new Rng(7007);
        const altitudes = Array.from({ length: 100_000 }, () => rng.int(160, 2000) * 1000).sort((a, b) => a - b);
        const queries = Array.from({ length: 100_000 }, () =>
          rng.chance(0.5) ? rng.pick(altitudes) : rng.int(0, 2_100_000),
        );
        return [altitudes, queries];
      },
    },
    reference: (altitudes: number[], queries: number[]) =>
      queries.map((q) => {
        let lo = 0;
        let hi = altitudes.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (altitudes[mid] <= q) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      }),
    hint: 'Como `altitudes` está ordenada, cada pregunta puede descartar la mitad: ¿el valor del medio es menor o ' +
      'igual que la consulta?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una búsqueda binaria por consulta encuentra el primer valor mayor que ella, y su índice es la cuenta (en ' +
          'Python la trae `bisect_right`). O(q log n) en tiempo y O(1) en memoria, aparte de la respuesta.',
        javascript: `// El primer índice cuyo valor es mayor que q: todos los de antes son menores o iguales.
function upperBound(values, q) {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] <= q) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function countAtMost(altitudes, queries) {
  return queries.map((q) => upperBound(altitudes, q));
}`,
        python: `from bisect import bisect_right


def count_at_most(altitudes, queries):
    # bisect_right da el primer índice cuyo valor es mayor que q: todos los de antes son menores o iguales.
    return [bisect_right(altitudes, q) for q in queries]`,
      },
      {
        label: 'Ingeniosa',
        idea: 'Ordena las consultas, recordando su lugar, y recorre `altitudes` una sola vez con un puntero que nunca ' +
          'retrocede. O(n + q log q) en tiempo y O(q) en memoria.',
        javascript: `function countAtMost(altitudes, queries) {
  const order = queries.map((_, i) => i).sort((a, b) => queries[a] - queries[b]);
  const answer = Array(queries.length).fill(0);
  let i = 0;
  for (const q of order) {
    while (i < altitudes.length && altitudes[i] <= queries[q]) i++;
    answer[q] = i;
  }
  return answer;
}`,
        python: `def count_at_most(altitudes, queries):
    answer = [0] * len(queries)
    i = 0
    for q in sorted(range(len(queries)), key=queries.__getitem__):
        while i < len(altitudes) and altitudes[i] <= queries[q]:
            i += 1
        answer[q] = i
    return answer`,
      },
    ],
  },
  {
    id: 'ruta-de-la-sonda',
    title: 'Ruta de la sonda',
    difficulty: 3,
    fn: 'shortestRoute',
    pyFn: 'shortest_route',
    params: [{ name: 'grid', pyName: 'grid', ts: 'string[]', py: 'list[str]' }],
    returns: { ts: 'number', py: 'int' },
    story: [
      'La sonda tiene que cruzar la bodega de carga, llena de contenedores, desde la escotilla `S` hasta el muelle ' +
        '`E`. Avanza una casilla por paso, al norte, al sur, al este o al oeste: nunca en diagonal ni fuera del mapa.',
      '',
      'Tu función recibe el mapa `grid`, una lista de filas del mismo largo, donde `.` es piso libre y `#` es un ' +
        'contenedor. Hay una sola `S` y una sola `E`. Devuelve la menor cantidad de pasos para ir de `S` a `E`, o `-1` ' +
        'si los contenedores tapan todos los caminos.',
      '',
      'El primer camino que encuentres no tiene por qué ser el más corto: se pide el mínimo.',
    ].join('\n'),
    tags: ['grafos', 'búsqueda en anchura'],
    constraints: ['el mapa tiene de 1 a 400 filas y de 1 a 400 columnas', '`grid` solo tiene `.`, `#`, una `S` y una `E`'],
    examples: [[['S..#', '.#..', '...E']], [['S#.', '.#E', '.#.']]],
    hidden: [
      [['SE']],
      [['S#E']],
      [['S', '.', 'E']],
      [['E....S']],
      [['S...', '.###', '.#E#', '.###']],
      [['S....', '.....', '.....', '.....', '....E']],
      [['S....E', '.####.', '......']],
      [['S.#...', '#.#.#.', '#...#E']],
      [['..#....', 'S.#.##.', '..#..#.', '....#E.']],
    ],
    big: {
      label: 'una bodega de 400 × 400 con un laberinto de contenedores',
      make: () => [cargoHold(8080)],
    },
    reference: (grid: string[]) => {
      // Una búsqueda en anchura sobre el mapa aplanado: la casilla (r, c) es el número r * cols + c.
      const rows = grid.length;
      const cols = grid[0].length;
      const flat = grid.join('');
      const dist = new Int32Array(flat.length).fill(-1);
      const queue = [flat.indexOf('S')];
      dist[queue[0]] = 0;
      for (let head = 0; head < queue.length; head++) {
        const cell = queue[head];
        if (flat[cell] === 'E') return dist[cell];
        const r = Math.floor(cell / cols);
        const c = cell % cols;
        for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
          const next = nr * cols + nc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && flat[next] !== '#' && dist[next] === -1) {
            dist[next] = dist[cell] + 1;
            queue.push(next);
          }
        }
      }
      return -1;
    },
    hint: 'Piensa en ondas que salen de `S`: primero todo lo que está a 1 paso, después a 2… ¿Qué estructura te deja ' +
      'visitar las casillas en ese orden?',
    solutions: [
      {
        label: 'Clara',
        idea: 'Una búsqueda en anchura: una cola visita las casillas en orden de distancia a `S`, así que la primera vez ' +
          'que llega a `E` es por el camino más corto. Cada casilla entra a la cola una sola vez: O(filas × columnas) ' +
          'en tiempo y en memoria.',
        javascript: `function shortestRoute(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = grid.map((row) => Array(row.length).fill(-1));
  const queue = [];
  grid.forEach((row, r) => {
    const c = row.indexOf('S');
    if (c !== -1) {
      dist[r][c] = 0;
      queue.push([r, c]);
    }
  });
  // La cola avanza con un índice: shift() en un arreglo largo es lento.
  for (let head = 0; head < queue.length; head++) {
    const [r, c] = queue[head];
    if (grid[r][c] === 'E') return dist[r][c];
    for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== '#' && dist[nr][nc] === -1) {
        dist[nr][nc] = dist[r][c] + 1;
        queue.push([nr, nc]);
      }
    }
  }
  return -1;
}`,
        python: `from collections import deque


def shortest_route(grid):
    rows, cols = len(grid), len(grid[0])
    start = next((r, row.index('S')) for r, row in enumerate(grid) if 'S' in row)
    dist = [[-1] * cols for _ in range(rows)]
    dist[start[0]][start[1]] = 0
    queue = deque([start])
    while queue:
        r, c = queue.popleft()
        if grid[r][c] == 'E':
            return dist[r][c]
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != '#' and dist[nr][nc] == -1:
                dist[nr][nc] = dist[r][c] + 1
                queue.append((nr, nc))
    return -1`,
      },
      {
        label: 'Eficiente',
        idea: 'La misma búsqueda sobre el mapa aplanado y rodeado de muros: cada casilla es un número, sus vecinas ' +
          'están a `±1` y a `±ancho`, y el borde evita revisar los límites. O(filas × columnas), con arreglos planos ' +
          'en vez de pares.',
        javascript: `function shortestRoute(grid) {
  // Un borde de muros alrededor: ninguna vecina se sale del mapa.
  const width = grid[0].length + 2;
  const wall = '#'.repeat(width);
  const cells = wall + grid.map((row) => '#' + row + '#').join('') + wall;
  const start = cells.indexOf('S');
  const dist = new Int32Array(cells.length).fill(-1);
  const queue = new Int32Array(cells.length);
  dist[start] = 0;
  queue[0] = start;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const cell = queue[head];
    if (cells[cell] === 'E') return dist[cell];
    for (const next of [cell - width, cell + width, cell - 1, cell + 1]) {
      if (cells[next] !== '#' && dist[next] === -1) {
        dist[next] = dist[cell] + 1;
        queue[tail++] = next;
      }
    }
  }
  return -1;
}`,
        python: `from collections import deque


def shortest_route(grid):
    # Un borde de muros alrededor: ninguna vecina se sale del mapa.
    width = len(grid[0]) + 2
    wall = '#' * width
    cells = wall + ''.join('#' + row + '#' for row in grid) + wall
    start = cells.index('S')
    dist = [-1] * len(cells)
    dist[start] = 0
    queue = deque([start])
    while queue:
        cell = queue.popleft()
        if cells[cell] == 'E':
            return dist[cell]
        for near in (cell - width, cell + width, cell - 1, cell + 1):
            if cells[near] != '#' and dist[near] == -1:
                dist[near] = dist[cell] + 1
                queue.append(near)
    return -1`,
      },
    ],
  },
];
