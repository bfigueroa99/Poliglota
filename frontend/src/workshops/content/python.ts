// Los talleres y labs de Python, en el orden en que se hacen. Los ids son parte de la clave del progreso guardado: no se
// renombran. Cada paso tiene que fallar con su código de partida y pasar con su solución (content.test.ts).

import { codeOnly, defined, isFunction, logged, near, returned, same, valueOf } from '../grade';
import type { WorkshopDef } from '../types';

const py = (code: string) => codeOnly(code, 'python');
/** Una f-string (con `f` antes de las comillas) que usa `{nombre}`. */
const fStringUses = (code: string, name: string) => new RegExp(`\\bf(["'])[^"'\\n]*\\{\\s*${name}\\s*\\}[^"'\\n]*\\1`).test(code);

// ── Taller: Calculadora de combustible ───────────────────────────────────────

const COMB_0 = `# La calculadora de combustible
`;
const COMB_1 = `${COMB_0}print("Calculadora de combustible")
`;
const COMB_2 = `${COMB_1}distance = 1200
consumption = 3.5
`;
const COMB_3 = `${COMB_2}fuel_needed = distance * consumption
`;
const COMB_4 = `${COMB_3}print(f"Necesitas {fuel_needed} litros")
`;
const COMB_5 = `${COMB_4}

def fuel_for(km, rate):
    return km * rate
`;
const COMB_6 = `${COMB_5}

def can_reach(km, rate, tank):
    return fuel_for(km, rate) <= tank
`;
const COMB_7 = `${COMB_6}

routes = {"Luna": 384, "Marte": 2250}
`;
const COMB_8 = `${COMB_7}for place, km in routes.items():
    print(f"{place}: {fuel_for(km, consumption)} litros")
`;
const COMB_9 = `${COMB_8}

def reachable(routes, rate, tank):
    return [place for place, km in routes.items() if can_reach(km, rate, tank)]
`;

const combustible: WorkshopDef = {
  id: 'calculadora-de-combustible',
  kind: 'taller',
  lang: 'python',
  trackId: 'python',
  title: 'Calculadora de combustible',
  tagline: 'Cuánto combustible pide cada ruta y a qué destinos se llega con el estanque lleno.',
  topics: ['print', 'variables', 'f-strings', 'funciones', 'diccionarios', 'comprensiones'],
  intro:
    'Antes de despegar, Termi calcula el combustible de cada ruta. Vas a armar su **calculadora**: unas variables, una ' +
    'cuenta, un par de funciones y un recorrido por las rutas de la nave.',
  start: COMB_0,
  steps: [
    {
      instructions: [
        'En Python, `print` escribe una línea en la consola:',
        '',
        '```python',
        'print("Hola, nave")',
        '```',
        '',
        'Imprime `Calculadora de combustible`.',
      ].join('\n'),
      tests: [{ text: 'Imprimes `Calculadora de combustible`.', hint: 'El texto va entre comillas, dentro de los paréntesis de `print`.', check: (run) => logged(run, 'Calculadora de combustible') }],
      solution: COMB_1,
    },
    {
      instructions: [
        'Una variable se crea asignándole un valor: el nombre, `=` y el valor. No hace falta decir el tipo.',
        '',
        '```python',
        'speed = 900',
        '```',
        '',
        'Crea `distance` con `1200` (kilómetros) y `consumption` con `3.5` (litros por kilómetro).',
      ].join('\n'),
      tests: [
        { text: '`distance` vale `1200`.', hint: 'Un entero, sin comillas.', check: (run) => valueOf(run, 'distance') === 1200 },
        { text: '`consumption` vale `3.5`.', hint: 'Los decimales van con punto: `3.5`.', check: (run) => valueOf(run, 'consumption') === 3.5 },
      ],
      solution: COMB_2,
      inspect: { vars: ['distance', 'consumption'] },
    },
    {
      instructions: 'Crea `fuel_needed` con el combustible del viaje: `distance` por `consumption` (el producto es `*`).',
      tests: [
        { text: '`fuel_needed` vale `4200.0`.', hint: 'Multiplica las dos variables.', check: (run) => near(valueOf(run, 'fuel_needed'), 4200) },
        {
          text: 'Lo calculas con `distance * consumption`.',
          hint: 'Si la distancia cambia, la cuenta tiene que cambiar sola: usa las variables, no el número.',
          check: (_run, code) => /\bdistance\s*\*\s*consumption\b|\bconsumption\s*\*\s*distance\b/.test(py(code)),
        },
      ],
      solution: COMB_3,
      inspect: { vars: ['fuel_needed'] },
    },
    {
      instructions: [
        'Una **f-string** lleva una `f` antes de las comillas y mete el valor de lo que va entre llaves:',
        '',
        '```python',
        'planet = "Marte"',
        'print(f"Destino: {planet}")  # Destino: Marte',
        '```',
        '',
        'Imprime `Necesitas 4200.0 litros` con una f-string que use `fuel_needed`.',
      ].join('\n'),
      tests: [
        { text: 'Imprimes `Necesitas 4200.0 litros`.', hint: 'Un producto con un `float` da un `float`: por eso el `.0`.', check: (run) => logged(run, 'Necesitas 4200.0 litros') },
        { text: 'Usas una f-string con `{fuel_needed}`.', hint: 'La `f` va pegada a las comillas: `f"…{fuel_needed}…"`.', check: (_run, code) => fStringUses(code, 'fuel_needed') },
      ],
      solution: COMB_4,
    },
    {
      instructions: [
        'Una **función** se define con `def`, sus parámetros entre paréntesis y dos puntos; el cuerpo va con sangría y ' +
          'devuelve con `return`:',
        '',
        '```python',
        'def double(n):',
        '    return n * 2',
        '```',
        '',
        'Define `fuel_for(km, rate)`, que devuelva los litros para recorrer `km` kilómetros gastando `rate` litros por kilómetro.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `fuel_for` con dos parámetros.', hint: '`def fuel_for(km, rate):`', check: (run) => isFunction(run, 'fuel_for', 2) },
        { text: '`fuel_for(100, 2)` devuelve `200`.', hint: 'Devuelve con `return`: imprimir no basta.', check: (run) => returned(run, 0) === 200 },
        { text: '`fuel_for(10, 0.5)` devuelve `5.0`.', hint: 'Usa los parámetros, no `distance` ni `consumption`.', check: (run) => near(returned(run, 1), 5) },
      ],
      solution: COMB_5,
      inspect: { vars: ['fuel_for'], calls: [{ fn: 'fuel_for', args: [100, 2] }, { fn: 'fuel_for', args: [10, 0.5] }] },
    },
    {
      instructions: [
        'Una comparación da `True` o `False`, y una función puede devolverla tal cual:',
        '',
        '```python',
        'def is_far(km):',
        '    return km > 1000',
        '```',
        '',
        'Define `can_reach(km, rate, tank)`: `True` si el combustible para ese viaje (usa `fuel_for`) cabe en el estanque, o sea, si es **menor o igual** que `tank`.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `can_reach` con tres parámetros.', hint: '`def can_reach(km, rate, tank):`', check: (run) => isFunction(run, 'can_reach', 3) },
        { text: '`can_reach(100, 2, 250)` devuelve `True`.', hint: 'Hacen falta 200 litros y hay 250.', check: (run) => returned(run, 0) === true },
        { text: '`can_reach(100, 2, 150)` devuelve `False`.', hint: 'Hacen falta 200 y hay 150.', check: (run) => returned(run, 1) === false },
        { text: '`can_reach(100, 2, 200)` devuelve `True`.', hint: 'Justo alcanza: `<=`, no `<`.', check: (run) => returned(run, 2) === true },
      ],
      solution: COMB_6,
      inspect: {
        vars: ['can_reach'],
        calls: [
          { fn: 'can_reach', args: [100, 2, 250] },
          { fn: 'can_reach', args: [100, 2, 150] },
          { fn: 'can_reach', args: [100, 2, 200] },
        ],
      },
    },
    {
      instructions: [
        'Un **diccionario** guarda pares de clave y valor entre llaves:',
        '',
        '```python',
        'ages = {"Ada": 36, "Lin": 29}',
        'ages["Ada"]  # 36',
        '```',
        '',
        'Crea `routes` con dos rutas: `"Luna"` a `384` kilómetros y `"Marte"` a `2250`.',
      ].join('\n'),
      tests: [
        {
          text: '`routes` es `{"Luna": 384, "Marte": 2250}`.',
          hint: 'Las claves son textos (entre comillas) y los valores, números.',
          check: (run) => same(valueOf(run, 'routes'), { Luna: 384, Marte: 2250 }),
        },
      ],
      solution: COMB_7,
      inspect: { vars: ['routes'] },
    },
    {
      instructions: [
        '`.items()` recorre un diccionario de a pares:',
        '',
        '```python',
        'for person, age in ages.items():',
        '    print(person, age)',
        '```',
        '',
        'Recorre `routes` e imprime, para cada ruta, `<destino>: <litros> litros`, calculando los litros con `fuel_for` y `consumption`. Tiene que salir `Luna: 1344.0 litros` y `Marte: 7875.0 litros`.',
      ].join('\n'),
      tests: [
        { text: 'Imprimes `Luna: 1344.0 litros`.', hint: '384 × 3.5 = 1344.0', check: (run) => logged(run, 'Luna: 1344.0 litros') },
        { text: 'Imprimes `Marte: 7875.0 litros`.', hint: '2250 × 3.5 = 7875.0', check: (run) => logged(run, 'Marte: 7875.0 litros') },
        {
          text: 'Recorres `routes.items()` con un `for`.',
          hint: 'Dos líneas escritas a mano no cuentan: con otra ruta, no la verías.',
          check: (_run, code) => /\bfor\s+\w+\s*,\s*\w+\s+in\s+routes\.items\(\s*\)\s*:/.test(py(code)),
        },
      ],
      solution: COMB_8,
    },
    {
      instructions: [
        'Una **comprensión de lista** arma una lista recorriendo y filtrando en una línea:',
        '',
        '```python',
        '[n * 2 for n in [1, 2, 3] if n > 1]  # [4, 6]',
        '```',
        '',
        'Define `reachable(routes, rate, tank)`, que devuelva la lista de los destinos a los que se llega (usa `can_reach`), en el orden del diccionario.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `reachable` con tres parámetros.', hint: '`def reachable(routes, rate, tank):`', check: (run) => isFunction(run, 'reachable', 3) },
        {
          text: '`reachable({"Luna": 384, "Marte": 2250}, 3.5, 5000)` devuelve `["Luna"]`.',
          hint: 'Devuelve los **nombres** de los destinos.',
          check: (run) => same(returned(run, 0), ['Luna']),
        },
        { text: '`reachable({"A": 10, "B": 20}, 1, 100)` devuelve `["A", "B"]`.', hint: 'Usa los parámetros, no las variables de arriba.', check: (run) => same(returned(run, 1), ['A', 'B']) },
        { text: '`reachable({}, 1, 1)` devuelve `[]`.', hint: 'Sin rutas, una lista vacía.', check: (run) => same(returned(run, 2), []) },
      ],
      solution: COMB_9,
      inspect: {
        vars: ['reachable'],
        calls: [
          { fn: 'reachable', args: [{ Luna: 384, Marte: 2250 }, 3.5, 5000] },
          { fn: 'reachable', args: [{ A: 10, B: 20 }, 1, 100] },
          { fn: 'reachable', args: [{}, 1, 1] },
        ],
      },
    },
  ],
};

// ── Lab: Turnos de guardia ───────────────────────────────────────────────────

const TURNOS_START = `# Los turnos de guardia: cumple las historias de usuario.
`;
const TURNOS_SOLUTION = `${TURNOS_START}

def shift_hours(start, end):
    return (end - start) % 24


def total_hours(shifts):
    return sum(shift_hours(start, end) for start, end in shifts)


def busiest(crew):
    best = None
    for person in sorted(crew):
        if best is None or total_hours(crew[person]) > total_hours(crew[best]):
            best = person
    return best


def schedule(crew):
    return [f"{person}: {total_hours(crew[person])} h" for person in sorted(crew)]


print("Guardias listas")
`;

const turnos: WorkshopDef = {
  id: 'turnos-de-guardia',
  kind: 'lab',
  lang: 'python',
  trackId: 'python',
  title: 'Turnos de guardia',
  tagline: 'Cuántas horas hace cada quien de guardia, quién hace más y el horario ordenado. Sin guía.',
  topics: ['funciones', 'listas', 'diccionarios', 'sorted', 'f-strings'],
  intro: 'La nave nunca duerme: alguien siempre está de guardia. Escribe las funciones que piden las historias; las pruebas las llaman con turnos de verdad.',
  start: TURNOS_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. `shift_hours(start, end)` devuelve las horas de un turno en un reloj de 24 horas. Un turno puede pasar la medianoche: de 22 a 6 son 8 horas.',
        '2. `total_hours(shifts)` recibe una lista de turnos `[inicio, fin]` y devuelve la suma de sus horas.',
        '3. `busiest(crew)` recibe un diccionario de persona a lista de turnos y devuelve quién hace más horas; si hay empate, la que va primero en orden alfabético; con el diccionario vacío, `None`.',
        '4. `schedule(crew)` devuelve una lista de textos `"<persona>: <horas> h"`, ordenada por nombre.',
        '5. El programa imprime `Guardias listas`.',
      ].join('\n'),
      tests: [
        { text: '`shift_hours(8, 16)` devuelve `8`.', hint: 'Fin menos inicio.', check: (run) => returned(run, 0) === 8 },
        { text: '`shift_hours(22, 6)` devuelve `8`.', hint: 'El resto de dividir por 24 (`% 24`) da la vuelta al reloj.', check: (run) => returned(run, 1) === 8 },
        { text: '`shift_hours(0, 0)` devuelve `0`.', hint: 'Un turno vacío no tiene horas.', check: (run) => returned(run, 2) === 0 },
        { text: '`total_hours([[8, 16], [22, 6]])` devuelve `16`.', hint: 'Suma las horas de cada turno, usando `shift_hours`.', check: (run) => returned(run, 3) === 16 },
        { text: '`total_hours([])` devuelve `0`.', hint: 'Sin turnos, cero horas.', check: (run) => returned(run, 4) === 0 },
        {
          text: '`busiest({"Ada": [[8, 16]], "Lin": [[22, 6], [6, 8]]})` devuelve `"Lin"`.',
          hint: 'Ada hace 8 horas y Lin 10.',
          check: (run) => returned(run, 5) === 'Lin',
        },
        {
          text: '`busiest({"Bo": [[4, 8]], "Ana": [[0, 4]]})` devuelve `"Ana"`.',
          hint: 'Empatan con 4: gana la primera en orden alfabético (`sorted`).',
          check: (run) => returned(run, 6) === 'Ana',
        },
        { text: '`busiest({})` devuelve `None`.', hint: 'Sin tripulación, no hay nadie.', check: (run) => returned(run, 7) === null && run.calls[7]?.ok === true },
        {
          text: '`schedule({"Lin": [[22, 6]], "Ada": [[8, 16], [16, 18]]})` devuelve `["Ada: 10 h", "Lin: 8 h"]`.',
          hint: 'Ordena los nombres con `sorted` y arma cada texto con una f-string.',
          check: (run) => same(returned(run, 8), ['Ada: 10 h', 'Lin: 8 h']),
        },
        { text: 'Imprimes `Guardias listas`.', hint: 'Un `print` fuera de las funciones.', check: (run) => logged(run, 'Guardias listas') },
        {
          text: 'Las cuatro funciones existen.',
          hint: 'Revisa los nombres: `shift_hours`, `total_hours`, `busiest` y `schedule`.',
          check: (run) => ['shift_hours', 'total_hours', 'busiest', 'schedule'].every((n) => defined(run, n)),
        },
      ],
      solution: TURNOS_SOLUTION,
      inspect: {
        vars: ['shift_hours', 'total_hours', 'busiest', 'schedule'],
        calls: [
          { fn: 'shift_hours', args: [8, 16] },
          { fn: 'shift_hours', args: [22, 6] },
          { fn: 'shift_hours', args: [0, 0] },
          {
            fn: 'total_hours',
            args: [
              [
                [8, 16],
                [22, 6],
              ],
            ],
          },
          { fn: 'total_hours', args: [[]] },
          {
            fn: 'busiest',
            args: [
              {
                Ada: [[8, 16]],
                Lin: [
                  [22, 6],
                  [6, 8],
                ],
              },
            ],
          },
          { fn: 'busiest', args: [{ Bo: [[4, 8]], Ana: [[0, 4]] }] },
          { fn: 'busiest', args: [{}] },
          {
            fn: 'schedule',
            args: [
              {
                Lin: [[22, 6]],
                Ada: [
                  [8, 16],
                  [16, 18],
                ],
              },
            ],
          },
        ],
      },
    },
  ],
};

export const PYTHON_WORKSHOPS: WorkshopDef[] = [combustible, turnos];
