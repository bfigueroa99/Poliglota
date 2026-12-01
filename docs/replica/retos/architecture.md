# Arquitectura: el Banco de pruebas y las Transmisiones

Paso 2 del proceso `replica-*` (skill `replica-architect`). Parte de `recon.md` y `features.csv`.

Dos tipos nuevos de la sección Puzzles, sobre lo que ya existe para los juegos de programar
(`frontend/src/puzzles/codigo/`: el worker, Python con Pyodide, TypeScript con Sucrase, el editor y la consola):

- **Banco de pruebas** (`banco`, `src/puzzles/banco/`): escribir una función y pasarla por las pruebas. Ocho katas.
- **Transmisiones** (`transmisiones`, `src/puzzles/transmisiones/`): un acertijo por día del 1 al 12 de diciembre,
  en dos partes, con una entrada propia; se entrega solo la respuesta. Doce días.

## 1. La pila

No hay pila nueva.

| capa | elección | por qué |
| --- | --- | --- |
| juego | React 19 + TypeScript, dentro de la sección Puzzles (`puzzles/types.ts`) | el contrato ya resuelve el índice, la pantalla, la XP, la racha, las misiones y los logros |
| progreso | `Progress.puzzles` (`banco/<id>`, `transmisiones/<id>`) | ya existe, se valida en el backend y se fusiona entre dispositivos |
| correr el código | el worker de los juegos de programar (`codigo/programs.worker.ts`), con dos juegos más en `codigo/games.ts` | JavaScript, TypeScript y Python ya corren ahí, aislados de la página; Python se carga una vez para todos los juegos |
| cualquier otro lenguaje | en las Transmisiones, la entrada se copia o se baja y la respuesta se escribe a mano | no hace falta un puente: solo se compara el resultado |
| base de datos | ninguna nueva | el backend solo suma los dos tipos a `PUZZLE_KINDS` |

Igual que con el Invernadero, un servidor que corra código de cualquiera queda descartado (`docs/DISEÑO.md`).

## 2. Datos

No hay tablas nuevas. Lo que se guarda:

| qué | dónde | por qué ahí |
| --- | --- | --- |
| una kata o un día resuelto, con sus mejores estrellas | `Progress.puzzles` | es progreso: viaja entre dispositivos |
| el borrador de cada kata (o día) y lenguaje | `localStorage` (`poliglota.banco.<id>.<lenguaje>`, `poliglota.transmisiones.<id>.<lenguaje>`) | comodidad de ese navegador, como en el Invernadero |
| en qué lenguajes se resolvió cada kata | `localStorage` (`poliglota.banco.langs`) | comodidad; no cambia el contrato con el servidor |
| la semilla de las entradas | `localStorage` (`poliglota.transmisiones.semilla`) | la entrada es «de este dispositivo»; ver §4 |
| un día a medio resolver (parte 1 hecha, respuestas equivocadas) | `localStorage` (`poliglota.transmisiones.<id>`), con la semilla | se pierde solo si se pierde la semilla, y entonces la entrada también cambia |

## 3. La API: lo que corre en el worker

`codigo/games.ts` suma dos juegos y un parámetro, `data`, que viaja con el pedido:

| juego | `data` | qué hace | devuelve |
| --- | --- | --- | --- |
| `banco` | la tanda: `examples`, `submit` o `big` | `banco/judge.ts`: carga el código, busca la función por su nombre, la llama con cada caso (una copia de los argumentos) y compara con lo que da la referencia | `JudgeOutcome`: lo impreso, el error de carga o la falta de la función, y cada caso como textos ya cortados |
| `transmisiones` | la entrada (o el ejemplo) | `codigo/script.ts`: corre el programa con la entrada en `INPUT` (y en la entrada estándar de Python) | lo impreso y el error |

`runner-client.ts` acepta además un tope propio (`limitMs`) y avisa si la corrida se cortó por tiempo
(`failed(mensaje, timedOut)`): así la prueba grande del Banco tiene 4 segundos y su propio mensaje.

En Python, la función se llama desde un arnés (`PYTHON_JUDGE`) y lo devuelto pasa por `json.dumps`: tuplas y listas
llegan iguales, un conjunto o un diccionario se explican («un valor de tipo set: devuelve una lista…») y un booleano
nunca es igual a un número. JavaScript pasa por `checkJs`, que dice por qué no sirve un `undefined` (¿falta el
`return`?), un `NaN` o un objeto.

## 4. Lo que muerde

- **Una solución lenta, sin congelar nada**: la prueba grande corre en una corrida aparte, después de que pasaron las
  chicas, con un tope de 4 s que corta el worker desde la página. Los tamaños (200 000 datos) hacen que una solución
  cuadrática tarde decenas de segundos y una lineal o n·log n, décimas, en JavaScript y en Python. Pasar el tope con
  las pruebas chicas es casi siempre un bucle sin fin: se explica como error y no cuenta como envío fallido.
- **Que la referencia y lo que se muestra no se separen**: lo esperado de cada prueba lo calcula `reference` (TypeScript)
  y las pruebas comprueban que cada solución mostrada, en JavaScript y en Python, dé lo mismo en todas las pruebas.
- **Entradas propias sin servidor**: cada día tiene un generador (`generate(rng)`) y dos soluciones de referencia. La
  semilla es `semilla del dispositivo | id del día`; la respuesta se calcula ahí mismo. Que se pueda leer la
  respuesta desde el navegador no importa: no hay tabla ni premio fuera de la XP de puzzles, que tiene su tope.
- **Los días en hora local**: `opensOn` (`AAAA-MM-DD`) se compara con `dayOf(new Date())`, como la racha. Antes de su
  día, la casilla se ve con la fecha y sin enlace, y la ruta directa dice cuándo llega. Después del 12 todos quedan
  abiertos para siempre (no se vuelven a cerrar en 2027).
- **La entrada estándar de Python**: Pyodide corta en 8 KB el texto que devuelve `stdin` en una llamada; la entrada
  se le pasa con `read(buffer)`, de a un búfer y en bytes (UTF-8), hasta devolver 0.
- **Una respuesta numérica escrita para leerse** («1 234 567»): se aceptan espacios y guiones bajos, no puntos ni
  comas (pueden ser decimales).
- **El contrato de los puzzles**: `onSolved` se llama al aceptar una kata o al acertar la segunda parte. Resolver la
  misma kata en otro lenguaje es otra vuelta: vuelve a llamar con sus estrellas y la sección se queda con la mejor.

## 5. Orden de construcción

1. Contrato: `opensOn` en `PuzzleDef`, los tipos de cada juego, `Rng`.
2. El juez y el corredor de entradas, con sus pruebas en Node (JavaScript, TypeScript y Python con el Pyodide de
   `node_modules`).
3. El contenido: 8 katas y 12 días, con pruebas que corren todas sus soluciones.
4. Las pantallas (`Banco.tsx`, `Transmisiones.tsx`) y el índice (casillas cerradas, «recomendado» y «siguiente» que
   se saltan lo que no llegó).
5. Backend: `PUZZLE_KINDS`. Pruebas de pantalla con axe.
