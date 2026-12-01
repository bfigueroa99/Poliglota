# Arquitectura: el Invernadero

> Desde la Fábrica, lo que no es del Invernadero (correr código, Python, el worker, el puente, la pantalla común)
> vive en `frontend/src/puzzles/codigo/` (ver `../fabrica/architecture.md`). Lo de abajo sigue valiendo; cambiaron
> los archivos: `bot.worker.ts` es `codigo/programs.worker.ts` y `build-bridge.ts`, `codigo/build-bridge.ts`.

Paso 2 del proceso `replica-*` (skill `replica-architect`). Parte de `recon.md` y `features.csv`.

**El juego**: la bahía de cultivo de la nave (la identidad Holograma de Políglota: la app es el panel de una nave).
Un bot de mantenimiento trabaja una grilla de bandejas: se mueve, siembra, riega y cosecha lechugas, tomates y
hongos. El jugador lo programa en el lenguaje que quiera. Es el quinto tipo de la sección Puzzles, con ocho puzzles.

## 1. La pila

No hay pila nueva: es un tipo más de la sección Puzzles, con su contrato (`puzzles/types.ts`).

| capa | elección | por qué |
| --- | --- | --- |
| juego | React 19 + TypeScript, en `frontend/src/puzzles/invernadero/` | es donde viven los demás puzzles |
| progreso | `Progress.puzzles` (clave `invernadero/<id>`) | ya existe, ya se valida en el backend y ya se fusiona entre dispositivos |
| JavaScript | un worker, con `new Function` | como la zona de código: el worker no ve la página ni el progreso, y `/assets/` va sin CSP justo para esto (nginx.conf) |
| TypeScript | Sucrase en el mismo worker, cargado solo al elegirlo | quita los tipos en milisegundos y pesa poco; no revisa tipos (se dice en la pantalla) |
| Python | Pyodide 314.0.8, servido por la misma app y cargado solo al elegirlo | Python de verdad (CPython en WebAssembly), sin servidor y sin depender de un CDN |
| cualquier lenguaje | un puente de Node (`invernadero.mjs`) que se descarga desde el puzzle | corre el programa del jugador en su computador y le habla por entrada y salida estándar |
| base de datos | ninguna nueva | el backend no cambia |

Un servidor que corriera código de cualquiera se descartó: es la superficie de ataque más grande que se le puede
agregar a la app, y el backend de Políglota solo guarda progreso. El código del jugador corre en su navegador o en su
computador, nunca en el servidor.

## 2. Datos

No hay tablas nuevas. Un puzzle resuelto se guarda como los demás: `puzzles["invernadero/<id>"] = { stars, at }`. El
borrador del código de cada puzzle y lenguaje va en `localStorage` (`poliglota.invernadero.<id>.<lenguaje>`): es una
comodidad de ese navegador, no progreso. Se guarda en cada tecla, para que un cambio no se pierda nunca (una queja del
recon).

## 3. La API: el protocolo del bot

Todo pasa por una sola puerta, `Bay.handle(línea) → respuesta` (`sim.ts`). El programa manda una orden por línea y
espera una línea de respuesta antes de mandar la siguiente.

Acciones (gastan 1 de batería y dejan pasar un tic):

| orden | respuestas |
| --- | --- |
| `move north\|south\|east\|west` (o `n`, `s`, `e`, `w`) | `ok`, `blocked` |
| `harvest` | `ok <cultivo>`, `lost` (no estaba madura), `pest` (tenía plaga), `empty` |
| `plant lettuce\|tomato\|mushroom` | `ok`, `err floor`, `err occupied` |
| `water` | `ok`, `err tank-empty`, `err no-tank` |
| `refill` (en el muelle) | `ok`, `err not-at-dock`, `err no-tank` |
| `wait` | `ok` |

Lecturas (gratis, sin tiempo):

| orden | respuesta |
| --- | --- |
| `look` | `<piso> <cultivo> <estado> <agua> <faltan>`, por ejemplo `tray tomato growing 3 4` |
| `cell <x> <y>` | lo mismo para cualquier casilla, o `err range` |
| `pos` / `size` | `<x> <y>` / `<ancho> <alto>` |
| `battery` / `tank` | lo que queda |
| `count <cultivo>` / `need <cultivo>` | lo cosechado / lo que falta para la meta |

Una orden mal escrita responde `err command`, `err args`, `err direction` o `err crop` y no gasta batería. Cuando la
corrida termina (meta cumplida o sin batería), toda acción responde `end` y el programa debe terminar.

Los nombres son propios: ninguno es el de la API de la referencia (recon, «Fuera de alcance»).

## 4. Los tres caminos de un programa

1. **En el navegador (JavaScript, TypeScript, Python)**: `bot.worker.ts` arma el simulador, corre el programa con una
   biblioteca propia de cada lenguaje (`clients.ts`: `move('east')`, `harvest()`, `look().state`…) que solo traduce
   a líneas del protocolo, y devuelve la lista de acciones y lo impreso. La página corta el worker si tarda demasiado.
2. **En tu computador (cualquier lenguaje)**: `node invernadero.mjs <puzzle> -- <comando>` corre el programa, le
   contesta por su entrada estándar, deja pasar lo que escriba en la salida de errores y al final imprime un código
   de repetición. Los iniciadores de `clients.ts` (Python, JavaScript, TypeScript, Rust, Go, C, Bash y Ruby) traen la
   biblioteca para hablar el protocolo.
3. **El código de repetición**: `inv1.<puzzle>.<acciones>.<lista comprimida>`. Se pega en el puzzle y el navegador
   vuelve a correr las acciones en su simulador: como el simulador es determinista, la corrida se verifica sola.

Los tres terminan igual: una lista de acciones que la pantalla reproduce paso a paso.

## 5. Los puzzles

Cada uno practica una idea; las órdenes aparecen de a poco, aunque todas funcionan desde el primero.

| id | título | idea | lo nuevo |
| --- | --- | --- | --- |
| `primera-fila` | Primera fila | repetir | `move`, `harvest` |
| `bandeja-completa` | La bandeja completa | bucles anidados | `size`, `pos` |
| `sembrar-y-esperar` | Sembrar y esperar | condiciones | `plant`, `look` |
| `solo-lo-maduro` | Solo lo maduro | condición y espera | `wait`, `need` |
| `hongos-a-la-sombra` | Hongos a la sombra | funciones | el piso de sombra |
| `turno-de-riego` | Turno de riego | estado (el tanque) | `water`, `refill`, `tank` |
| `plaga-en-la-bahia` | Plaga en la bahía | recorrer la grilla con listas | `cell`, la plaga |
| `ruta-entre-pilares` | Ruta entre pilares | búsqueda en anchura | los pilares |

Cada puzzle trae una solución de referencia en JavaScript que las pruebas corren: el par es lo que gasta esa
solución, y en el último lo da un buscador que prueba todos los órdenes posibles.

## 6. Lo que muerde

- **Bucles infinitos**: los que solo miran se cortan a las 500 000 órdenes; los que no llaman al bot, con un tope de
  tiempo en la página (el worker se termina).
- **Salida con búfer** en el puente: Python y C guardan lo que escriben si no es una terminal. El puente pone
  `PYTHONUNBUFFERED=1` y los iniciadores vacían la salida después de cada orden.
- **Python pesa** (~12 MB la primera vez): se carga solo al elegirlo, con un aviso, y queda en la caché del navegador.
- **Tipos de archivo**: nginx sirve `/assets/` con `nosniff`; los archivos de Pyodide se publican con extensión `.js`
  (no `.mjs`) para que lleguen como JavaScript.
- **El código de repetición puede ser largo**: va comprimido por tramos (`E5H`), y el puente también lo guarda en un
  archivo que el puzzle acepta.

## 7. Orden del build

1. Simulador y protocolo, con sus pruebas.
2. Los ocho puzzles, con su solución de referencia.
3. El worker con JavaScript; después TypeScript y Python.
4. La pantalla: grilla, editor, consola, reproducción.
5. El puente y los iniciadores, probados con programas de verdad en cada lenguaje.
6. El código de repetición en la pantalla.
