// Los talleres y labs de Python, en el orden en que se hacen. Los ids son parte de la clave del progreso guardado: no se
// renombran. Cada paso tiene que fallar con su código de partida y pasar con su solución (content.test.ts).

import { codeOnly, defined, isFunction, logged, near, returned, same, valueOf } from '../grade';
import type { StepRun, WorkshopDef } from '../types';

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
    'Antes de despegar, Peuco calcula el combustible de cada ruta. Vas a armar su **calculadora**: unas variables, una ' +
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

// ── Taller: Lecturas de sensores ─────────────────────────────────────────────

/** El código sin comentarios, con los textos intactos: para las pruebas de sintaxis que miran una clave entre comillas. */
const noComments = (code: string) => code.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|#.*$/gm, (_m, text: string | undefined) => text ?? '');

/** Si la llamada número `i` lanzó un error y su mensaje dice `text` («ValueError: …»). */
const raised = (run: StepRun, i: number, text: string) => {
  const c = run.calls[i];
  return c !== undefined && !c.ok && c.error.includes(text);
};
/** Si la llamada número `i` terminó bien y devolvió `None`. */
const returnedNone = (run: StepRun, i: number) => returned(run, i) === null && run.calls[i]?.ok === true;

const SENS_0 = `# Las lecturas de los sensores
`;
const SENS_1 = `${SENS_0}limits = {"temperatura": 40, "presion": 110}
print(limits["temperatura"])
`;
const SENS_2 = `${SENS_1}limits["radiacion"] = 5
`;
const SENS_3 = `${SENS_2}

def limit_of(sensor):
    return limits.get(sensor)
`;
const SENS_4 = `${SENS_3}

def parse_reading(line):
    name, value = line.split("=")
    return name.strip(), float(value)
`;
const SENS_5 = SENS_4.replace(
  `def parse_reading(line):
`,
  `def parse_reading(line):
    if "=" not in line:
        raise ValueError(f"lectura sin =: {line}")
`,
);
const SENS_6 = `${SENS_5}

def safe_reading(line):
    try:
        return parse_reading(line)
    except ValueError:
        return None
`;
const SENS_7 = `${SENS_6}

def status(line):
    reading = safe_reading(line)
    if reading is None:
        return "error"
    name, value = reading
    limit = limit_of(name)
    if limit is None:
        return "desconocido"
    if value > limit:
        return "alarma"
    return "ok"
`;
const SENS_8 = `${SENS_7}

def summary(lines):
    counts = {}
    for line in lines:
        key = status(line)
        counts[key] = counts.get(key, 0) + 1
    return counts
`;
const SENS_9 = `${SENS_8}

log = ["temperatura=38.5", "presion=125", "radiacion=alta"]
print(f"Alarmas: {summary(log).get('alarma', 0)}")
`;

const sensores: WorkshopDef = {
  id: 'lecturas-de-sensores',
  kind: 'taller',
  lang: 'python',
  trackId: 'python',
  title: 'Lecturas de sensores',
  tagline: 'Leer lo que mandan los sensores de la nave, sin caerse con una línea rota, y avisar cuando algo pasa del límite.',
  topics: ['diccionarios', 'funciones', 'split', 'try y except', 'raise'],
  intro:
    'Los sensores de la nave mandan líneas de texto como `temperatura=38.5`, y a veces llegan rotas. Vas a armar el ' +
    'programa que las **lee**: un diccionario de límites, funciones que separan cada línea, errores que se lanzan y se ' +
    'atrapan, y un resumen de cuántas lecturas están bien, en alarma o rotas.',
  start: SENS_0,
  steps: [
    {
      instructions: [
        'Un **diccionario** guarda pares de clave y valor entre llaves, y se lee con la clave entre corchetes:',
        '',
        '```python',
        'crew = {"piloto": "Ada", "radio": "Lin"}',
        'print(crew["radio"])  # Lin',
        '```',
        '',
        'Crea `limits` con el máximo que aguanta cada sensor: `"temperatura"` hasta `40` y `"presion"` hasta `110`. ' +
          'Después imprime el límite de `"temperatura"` leyéndolo del diccionario.',
      ].join('\n'),
      tests: [
        {
          text: '`limits` es `{"temperatura": 40, "presion": 110}`.',
          hint: 'Las claves van entre comillas y los valores son números.',
          check: (run) => same(valueOf(run, 'limits'), { temperatura: 40, presion: 110 }),
        },
        { text: 'Imprimes `40`.', hint: 'Lee la clave entre corchetes: `limits["temperatura"]`.', check: (run) => logged(run, '40') },
        {
          text: 'Lo lees con `limits["temperatura"]`.',
          hint: 'Si el límite cambia, lo impreso tiene que cambiar solo: no escribas el `40` a mano.',
          check: (_run, code) => /\blimits\s*\[\s*["']temperatura["']\s*\]/.test(noComments(code)),
        },
      ],
      solution: SENS_1,
      inspect: { vars: ['limits'] },
    },
    {
      instructions: [
        'Asignar a una clave que no está la **agrega**; a una que está, la cambia:',
        '',
        '```python',
        'crew["cocina"] = "Bo"  # ahora hay tres',
        '```',
        '',
        'Llegó un sensor nuevo: agrega a `limits` la clave `"radiacion"` con `5`, en una línea aparte (sin tocar la de arriba).',
      ].join('\n'),
      tests: [
        {
          text: '`limits` termina con `"radiacion"` en `5`.',
          hint: 'Siguen las otras dos claves: `{"temperatura": 40, "presion": 110, "radiacion": 5}`.',
          check: (run) => same(valueOf(run, 'limits'), { temperatura: 40, presion: 110, radiacion: 5 }),
        },
        {
          text: 'La agregas con `limits["radiacion"] = 5`.',
          hint: 'Una asignación a la clave nueva, no otra vez el diccionario entero.',
          check: (_run, code) => /^limits\s*\[\s*["']radiacion["']\s*\]\s*=/m.test(noComments(code)),
        },
      ],
      solution: SENS_2,
      inspect: { vars: ['limits'] },
    },
    {
      instructions: [
        'Leer con corchetes una clave que no está lanza un `KeyError` y corta el programa. `.get` no: devuelve `None`, ' +
          'o lo que le pases como segundo argumento.',
        '',
        '```python',
        'crew.get("radio")     # "Lin"',
        'crew.get("medico")    # None',
        'crew.get("medico", "nadie")  # "nadie"',
        '```',
        '',
        'Define `limit_of(sensor)`, que devuelva el límite de ese sensor, o `None` si `limits` no lo tiene.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `limit_of` con un parámetro.', hint: '`def limit_of(sensor):`', check: (run) => isFunction(run, 'limit_of', 1) },
        { text: '`limit_of("presion")` devuelve `110`.', hint: 'Busca el sensor en `limits` y devuélvelo con `return`.', check: (run) => returned(run, 0) === 110 },
        { text: '`limit_of("radiacion")` devuelve `5`.', hint: 'Usa el parámetro, no una clave escrita a mano.', check: (run) => returned(run, 1) === 5 },
        {
          text: '`limit_of("ruido")` devuelve `None`.',
          hint: 'Con `limits["ruido"]` sale un `KeyError`; `limits.get("ruido")` da `None`.',
          check: (run) => returnedNone(run, 2),
        },
      ],
      solution: SENS_3,
      inspect: {
        vars: ['limit_of'],
        calls: [
          { fn: 'limit_of', args: ['presion'] },
          { fn: 'limit_of', args: ['radiacion'] },
          { fn: 'limit_of', args: ['ruido'] },
        ],
      },
    },
    {
      instructions: [
        '`split` corta un texto donde aparece un separador y da la lista de los pedazos; `strip` le quita los espacios de ' +
          'los bordes, y `float` convierte un texto en número. Una función puede devolver dos cosas separadas por coma:',
        '',
        '```python',
        'a, b = "Ada:36".split(":")  # a = "Ada", b = "36"',
        '" hola ".strip()            # "hola"',
        'float("36")                 # 36.0',
        '```',
        '',
        'Define `parse_reading(line)`, que corte la línea en el `=` y devuelva el nombre del sensor (sin espacios en los ' +
          'bordes) y el valor como número.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `parse_reading` con un parámetro.', hint: '`def parse_reading(line):`', check: (run) => isFunction(run, 'parse_reading', 1) },
        {
          text: '`parse_reading("temperatura=38.5")` devuelve `("temperatura", 38.5)`.',
          hint: 'Corta con `line.split("=")` y devuelve `name, float(value)`.',
          check: (run) => same(returned(run, 0), ['temperatura', 38.5]),
        },
        {
          text: '`parse_reading("presion = 101")` devuelve `("presion", 101.0)`.',
          hint: 'El nombre queda con un espacio al final: quítaselo con `.strip()`.',
          check: (run) => same(returned(run, 1), ['presion', 101]),
        },
      ],
      solution: SENS_4,
      inspect: {
        vars: ['parse_reading'],
        calls: [
          { fn: 'parse_reading', args: ['temperatura=38.5'] },
          { fn: 'parse_reading', args: ['presion = 101'] },
        ],
      },
    },
    {
      instructions: [
        'Una línea sin `=` hace fallar a `parse_reading` con un error que no dice qué pasó («not enough values to ' +
          'unpack»). Una función puede **lanzar** su propio error con `raise`, y explicar el problema:',
        '',
        '```python',
        'def age(text):',
        '    if not text.isdigit():',
        '        raise ValueError(f"edad no válida: {text}")',
        '    return int(text)',
        '```',
        '',
        'Haz que `parse_reading`, antes de cortar, lance `ValueError(f"lectura sin =: {line}")` si la línea no tiene `=`.',
      ].join('\n'),
      tests: [
        {
          text: '`parse_reading("temperatura 38.5")` lanza `ValueError: lectura sin =: temperatura 38.5`.',
          hint: 'Pregunta `if "=" not in line:` y lanza el error con `raise`.',
          check: (run) => raised(run, 0, 'ValueError: lectura sin =: temperatura 38.5'),
        },
        {
          text: '`parse_reading("temperatura=38.5")` sigue devolviendo `("temperatura", 38.5)`.',
          hint: 'El `raise` va dentro del `if`: con `=`, la función sigue como antes.',
          check: (run) => same(returned(run, 1), ['temperatura', 38.5]),
        },
      ],
      solution: SENS_5,
      inspect: {
        calls: [
          { fn: 'parse_reading', args: ['temperatura 38.5'] },
          { fn: 'parse_reading', args: ['temperatura=38.5'] },
        ],
      },
    },
    {
      instructions: [
        'Un error se **atrapa** con `try` y `except`: si algo dentro del `try` lanza ese error, el programa no se corta y ' +
          'sigue en el `except`.',
        '',
        '```python',
        'try:',
        '    years = age("mucho")',
        'except ValueError:',
        '    years = None',
        '```',
        '',
        'Define `safe_reading(line)`, que devuelva lo mismo que `parse_reading(line)`, o `None` si `parse_reading` lanza ' +
          'un `ValueError` (la línea sin `=`, o un valor que no es número, como `presion=mucha`).',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `safe_reading` con un parámetro.', hint: '`def safe_reading(line):`', check: (run) => isFunction(run, 'safe_reading', 1) },
        {
          text: '`safe_reading("presion=99")` devuelve `("presion", 99.0)`.',
          hint: 'Dentro del `try`, devuelve lo que da `parse_reading(line)`.',
          check: (run) => same(returned(run, 0), ['presion', 99]),
        },
        {
          text: '`safe_reading("presion=mucha")` devuelve `None`.',
          hint: '`float("mucha")` lanza un `ValueError`: atrápalo con `except ValueError:`.',
          check: (run) => returnedNone(run, 1),
        },
        { text: '`safe_reading("ruido")` devuelve `None`.', hint: 'Es el `ValueError` que lanzaste en el paso anterior.', check: (run) => returnedNone(run, 2) },
        {
          text: 'Atrapas el error con `except ValueError`.',
          hint: 'Un `except:` solo atraparía también los errores del programa, y los escondería.',
          check: (_run, code) => /^\s*try\s*:/m.test(py(code)) && /^\s*except\s+(?:ValueError\b|\([^)]*\bValueError\b[^)]*\))/m.test(py(code)),
        },
      ],
      solution: SENS_6,
      inspect: {
        vars: ['safe_reading'],
        calls: [
          { fn: 'safe_reading', args: ['presion=99'] },
          { fn: 'safe_reading', args: ['presion=mucha'] },
          { fn: 'safe_reading', args: ['ruido'] },
        ],
      },
    },
    {
      instructions: [
        'Ahora se juntan las piezas. `None` se pregunta con `is None`, y una función puede devolver apenas sabe la respuesta:',
        '',
        '```python',
        'if years is None:',
        '    return "sin edad"',
        '```',
        '',
        'Define `status(line)`, que devuelva un texto:',
        '',
        '- `"error"` si la línea no se puede leer (usa `safe_reading`);',
        '- `"desconocido"` si el sensor no está en `limits` (usa `limit_of`);',
        '- `"alarma"` si el valor pasa del límite (es **mayor**);',
        '- `"ok"` si no.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `status` con un parámetro.', hint: '`def status(line):`', check: (run) => isFunction(run, 'status', 1) },
        { text: '`status("temperatura=45")` devuelve `"alarma"`.', hint: 'El límite de la temperatura es 40.', check: (run) => returned(run, 0) === 'alarma' },
        { text: '`status("temperatura=40")` devuelve `"ok"`.', hint: 'Justo en el límite no es alarma: `>`, no `>=`.', check: (run) => returned(run, 1) === 'ok' },
        { text: '`status("ruido=3")` devuelve `"desconocido"`.', hint: '`limit_of("ruido")` da `None`.', check: (run) => returned(run, 2) === 'desconocido' },
        { text: '`status("presion=")` devuelve `"error"`.', hint: '`float("")` lanza un `ValueError`, y `safe_reading` da `None`.', check: (run) => returned(run, 3) === 'error' },
      ],
      solution: SENS_7,
      inspect: {
        vars: ['status'],
        calls: [
          { fn: 'status', args: ['temperatura=45'] },
          { fn: 'status', args: ['temperatura=40'] },
          { fn: 'status', args: ['ruido=3'] },
          { fn: 'status', args: ['presion='] },
        ],
      },
    },
    {
      instructions: [
        'Para **contar** con un diccionario, se suma 1 a la clave; `.get(clave, 0)` da `0` la primera vez, cuando la ' +
          'clave todavía no está:',
        '',
        '```python',
        'votes = {}',
        'for name in ["Ada", "Lin", "Ada"]:',
        '    votes[name] = votes.get(name, 0) + 1',
        '# {"Ada": 2, "Lin": 1}',
        '```',
        '',
        'Define `summary(lines)`, que devuelva un diccionario con cuántas líneas dieron cada estado de `status`.',
      ].join('\n'),
      tests: [
        { text: 'Hay una función `summary` con un parámetro.', hint: '`def summary(lines):`', check: (run) => isFunction(run, 'summary', 1) },
        {
          text: '`summary(["temperatura=45", "presion=100", "presion=90", "x"])` devuelve `{"alarma": 1, "ok": 2, "error": 1}`.',
          hint: 'Recorre las líneas, pide su `status` y suma 1 a esa clave.',
          check: (run) => same(returned(run, 0), { alarma: 1, ok: 2, error: 1 }),
        },
        { text: '`summary([])` devuelve `{}`.', hint: 'Sin líneas, el diccionario queda vacío: no pongas claves en `0`.', check: (run) => same(returned(run, 1), {}) },
      ],
      solution: SENS_8,
      inspect: {
        vars: ['summary'],
        calls: [
          { fn: 'summary', args: [['temperatura=45', 'presion=100', 'presion=90', 'x']] },
          { fn: 'summary', args: [[]] },
        ],
      },
    },
    {
      instructions: [
        'Llegó el registro de hoy. Crea `log` con estas tres líneas, en este orden: `"temperatura=38.5"`, `"presion=125"` ' +
          'y `"radiacion=alta"`.',
        '',
        'Después imprime `Alarmas: <cuántas>` con una f-string, contando con `summary(log)`. Si no hubiera ninguna, ' +
          'tendría que salir `Alarmas: 0`: usa `.get` con un valor por defecto.',
      ].join('\n'),
      tests: [
        {
          text: '`log` es `["temperatura=38.5", "presion=125", "radiacion=alta"]`.',
          hint: 'Una lista de textos, entre corchetes.',
          check: (run) => same(valueOf(run, 'log'), ['temperatura=38.5', 'presion=125', 'radiacion=alta']),
        },
        { text: 'Imprimes `Alarmas: 1`.', hint: 'Solo la presión pasa de su límite; `radiacion=alta` es un error.', check: (run) => logged(run, 'Alarmas: 1') },
        {
          text: 'Lo cuentas con `summary(log)` y `.get`, en una f-string.',
          hint: '`summary(log).get("alarma", 0)`, dentro de las llaves de `f"Alarmas: {…}"`.',
          check: (_run, code) => {
            const c = noComments(code);
            const direct = /\bsummary\(\s*log\s*\)\.get\(/.test(c);
            // También en dos pasos: `counts = summary(log)` y después `counts.get(…)`.
            const saved = /^(\w+)\s*=\s*summary\(\s*log\s*\)/m.exec(c);
            const viaName = saved !== null && new RegExp(`\\b${saved[1]}\\.get\\(`).test(c);
            return (direct || viaName) && /\bf(["'])Alarmas:/.test(c);
          },
        },
      ],
      solution: SENS_9,
      inspect: { vars: ['log'] },
    },
  ],
};

// ── Lab: Registro de averías ─────────────────────────────────────────────────

const AVERIAS_START = `# El registro de averías: cumple las historias de usuario.
`;
const AVERIAS_SOLUTION = `${AVERIAS_START}

def parse_fault(line):
    part, level = line.split(";")
    level = int(level)
    if not 1 <= level <= 5:
        raise ValueError(f"nivel fuera de rango: {level}")
    return {"part": part, "level": level}


def load_faults(lines):
    faults = []
    for line in lines:
        try:
            faults.append(parse_fault(line))
        except ValueError:
            pass
    return faults


def worst_by_part(faults):
    worst = {}
    for fault in faults:
        part = fault["part"]
        worst[part] = max(worst.get(part, 0), fault["level"])
    return worst


def urgent(faults):
    return sorted({fault["part"] for fault in faults if fault["level"] >= 4})


print("Averías registradas")
`;

const averias: WorkshopDef = {
  id: 'registro-de-averias',
  kind: 'lab',
  lang: 'python',
  trackId: 'python',
  title: 'Registro de averías',
  tagline: 'Leer los reportes de averías, dejar fuera los que llegan rotos y decir qué hay que arreglar primero. Sin guía.',
  topics: ['funciones', 'diccionarios', 'try y except', 'raise', 'sorted'],
  intro: 'Cada tripulante anota las averías que ve, y no siempre bien. Escribe las funciones que piden las historias: las pruebas les pasan reportes de verdad, también rotos.',
  start: AVERIAS_START,
  steps: [
    {
      instructions: [
        '**Historias de usuario**',
        '',
        '1. `parse_fault(line)` recibe un reporte `"<pieza>;<nivel>"`, como `"motor;3"`, y devuelve el diccionario `{"part": "motor", "level": 3}`, con el nivel como entero.',
        '2. El nivel va de 1 a 5: si no es un entero, si está fuera de ese rango o si falta el `;`, `parse_fault` lanza un `ValueError`.',
        '3. `load_faults(lines)` recibe una lista de reportes y devuelve la lista de las averías que se pudieron leer, en el mismo orden; los reportes rotos se saltan sin cortar el programa.',
        '4. `worst_by_part(faults)` recibe una lista de averías y devuelve un diccionario de cada pieza a su nivel más alto.',
        '5. `urgent(faults)` devuelve las piezas con alguna avería de nivel 4 o más, sin repetir y en orden alfabético.',
        '6. El programa imprime `Averías registradas`.',
      ].join('\n'),
      tests: [
        {
          text: '`parse_fault("motor;3")` devuelve `{"part": "motor", "level": 3}`.',
          hint: 'Corta con `split(";")` y convierte el nivel con `int`.',
          check: (run) => same(returned(run, 0), { part: 'motor', level: 3 }),
        },
        {
          text: '`parse_fault("antena;5")` devuelve `{"part": "antena", "level": 5}`.',
          hint: 'El 5 todavía vale: el rango incluye los dos bordes.',
          check: (run) => same(returned(run, 1), { part: 'antena', level: 5 }),
        },
        { text: '`parse_fault("motor;9")` lanza un `ValueError`.', hint: 'Revisa el rango y lanza el error con `raise ValueError(…)`.', check: (run) => raised(run, 2, 'ValueError') },
        { text: '`parse_fault("motor;0")` lanza un `ValueError`.', hint: 'El nivel más bajo es 1.', check: (run) => raised(run, 3, 'ValueError') },
        { text: '`parse_fault("motor;alto")` lanza un `ValueError`.', hint: '`int("alto")` ya lo lanza: no lo atrapes aquí.', check: (run) => raised(run, 4, 'ValueError') },
        { text: '`parse_fault("motor")` lanza un `ValueError`.', hint: 'Sin `;` no hay dos pedazos que separar.', check: (run) => raised(run, 5, 'ValueError') },
        {
          text: '`load_faults(["motor;3", "nada", "antena;5", "radio;7"])` devuelve las averías del motor y de la antena.',
          hint: 'Llama a `parse_fault` dentro de un `try` y salta el reporte en el `except ValueError`.',
          check: (run) =>
            same(returned(run, 6), [
              { part: 'motor', level: 3 },
              { part: 'antena', level: 5 },
            ]),
        },
        { text: '`load_faults([])` devuelve `[]`.', hint: 'Sin reportes, una lista vacía.', check: (run) => same(returned(run, 7), []) },
        {
          text: '`worst_by_part` con motor 3, antena 2 y motor 5 devuelve `{"motor": 5, "antena": 2}`.',
          hint: 'Guarda en el diccionario el mayor entre lo que había (`.get`) y el nivel nuevo.',
          check: (run) => same(returned(run, 8), { motor: 5, antena: 2 }),
        },
        {
          text: '`worst_by_part` con motor 5, antena 2 y motor 3 devuelve `{"motor": 5, "antena": 2}`.',
          hint: 'La última avería del motor no es la peor: quédate con el mayor (`max`), no con el último.',
          check: (run) => same(returned(run, 12), { motor: 5, antena: 2 }),
        },
        { text: '`worst_by_part([])` devuelve `{}`.', hint: 'Sin averías, un diccionario vacío.', check: (run) => same(returned(run, 9), {}) },
        {
          text: '`urgent` con motor 4, antena 2, casco 5 y motor 5 devuelve `["casco", "motor"]`.',
          hint: 'El motor va una sola vez: junta las piezas en un conjunto y ordénalas con `sorted`.',
          check: (run) => same(returned(run, 10), ['casco', 'motor']),
        },
        {
          text: '`urgent` con radio 4 y antena 2 devuelve `["radio"]`.',
          hint: '«4 o más»: el 4 cuenta (`>= 4`).',
          check: (run) => same(returned(run, 13), ['radio']),
        },
        { text: '`urgent([])` devuelve `[]`.', hint: 'Sin averías, nada urgente.', check: (run) => same(returned(run, 11), []) },
        { text: 'Imprimes `Averías registradas`.', hint: 'Un `print` fuera de las funciones.', check: (run) => logged(run, 'Averías registradas') },
        {
          text: 'Las cuatro funciones existen.',
          hint: 'Revisa los nombres: `parse_fault`, `load_faults`, `worst_by_part` y `urgent`.',
          check: (run) => ['parse_fault', 'load_faults', 'worst_by_part', 'urgent'].every((n) => defined(run, n)),
        },
      ],
      solution: AVERIAS_SOLUTION,
      inspect: {
        vars: ['parse_fault', 'load_faults', 'worst_by_part', 'urgent'],
        calls: [
          { fn: 'parse_fault', args: ['motor;3'] },
          { fn: 'parse_fault', args: ['antena;5'] },
          { fn: 'parse_fault', args: ['motor;9'] },
          { fn: 'parse_fault', args: ['motor;0'] },
          { fn: 'parse_fault', args: ['motor;alto'] },
          { fn: 'parse_fault', args: ['motor'] },
          { fn: 'load_faults', args: [['motor;3', 'nada', 'antena;5', 'radio;7']] },
          { fn: 'load_faults', args: [[]] },
          {
            fn: 'worst_by_part',
            args: [
              [
                { part: 'motor', level: 3 },
                { part: 'antena', level: 2 },
                { part: 'motor', level: 5 },
              ],
            ],
          },
          { fn: 'worst_by_part', args: [[]] },
          {
            fn: 'urgent',
            args: [
              [
                { part: 'motor', level: 4 },
                { part: 'antena', level: 2 },
                { part: 'casco', level: 5 },
                { part: 'motor', level: 5 },
              ],
            ],
          },
          { fn: 'urgent', args: [[]] },
          {
            fn: 'worst_by_part',
            args: [
              [
                { part: 'motor', level: 5 },
                { part: 'antena', level: 2 },
                { part: 'motor', level: 3 },
              ],
            ],
          },
          {
            fn: 'urgent',
            args: [
              [
                { part: 'radio', level: 4 },
                { part: 'antena', level: 2 },
              ],
            ],
          },
        ],
      },
    },
  ],
};

export const PYTHON_WORKSHOPS: WorkshopDef[] = [combustible, turnos, sensores, averias];
