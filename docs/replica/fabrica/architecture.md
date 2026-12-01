# Arquitectura: la Fábrica

Paso 2 del proceso `replica-*` (skill `replica-architect`). Parte de `recon.md` y `features.csv`.

**El juego**: la cubierta de producción de la nave. El programa del jugador arma la fábrica (cintas, hornos, prensas
y mezcladoras) y, cuando termina, la fábrica corre sola hasta cumplir el pedido o quedarse sin tiempo. El puntaje es
lo que cuesta. Es el sexto tipo de la sección Puzzles, con ocho puzzles.

## 1. La pila

La misma que el Invernadero, que ahora es común (`frontend/src/puzzles/codigo/`):

| pieza | dónde | qué hace |
| --- | --- | --- |
| correr código | `codigo/run.ts` | JavaScript, TypeScript y Python contra cualquier juego que hable por líneas |
| Python | `codigo/python.ts` | la base (`_ask`, errores) sobre la que cada juego define su biblioteca |
| worker | `codigo/programs.worker.ts`, `codigo/games.ts` | un solo worker para los dos juegos: Python se carga una vez |
| puente | `codigo/bridge.ts`, `codigo/build-bridge.ts` | correr un programa en el computador del jugador; cada juego arma su `.mjs` |
| pantalla | `codigo/Programa.tsx`, `codigo/programa.css` | lenguaje, borrador, correr, reproducción, consola, puente y tabla de órdenes |

Lo propio de la Fábrica vive en `frontend/src/puzzles/fabrica/`: el simulador (`sim.ts`), el código de la fábrica
(`layout.ts`), sus bibliotecas (`api.ts`, `python.ts`), los puzzles, los iniciadores, el puente (`fabrica.mjs`) y su
tablero. El backend solo acepta el tipo nuevo en `PUZZLE_KINDS`.

## 2. El protocolo

Construir (el programa manda; cada orden tiene su respuesta):

| orden | respuestas |
| --- | --- |
| `place <edificio> <x> <y> <dirección> [receta]` | `ok`, `err occupied`, `err wall`, `err range`; mal escrito: `err kind`, `err direction`, `err recipe`, `err args` |
| `remove <x> <y>` | `ok`, `err empty`, `err range` |
| `tile <x> <y>` | `floor`, `wall`, `receiver`, `source <pieza> <dirección> <cada>`, `<edificio> <dirección> [receta]`, `err range` |
| `size` / `cost` / `goal` | `<ancho> <alto>` / el costo / `<pieza> <cantidad> <tics>` |

Edificios y recetas: cinta (1), horno (4: mineral → metal en 2 tics), prensa (4: metal → lámina en 2 tics),
mezcladora (6: metal + hielo → aleación, o lámina + aleación → módulo, en 3 tics).

## 3. Las reglas de un tic

1. **Mover**: lo que llevan las cintas y lo que terminaron las máquinas avanza una casilla hacia donde mira su
   edificio, si allí lo reciben (una cinta libre que no mira hacia de donde viene, una máquina que lo usa y no lo
   tiene, la bodega). Se repite hasta que nada más se mueva, en orden de lectura, para que una fila llena avance
   entera y dos caminos que se juntan se turnen siempre igual.
2. **Trabajar**: cada máquina descuenta un tic; si terminó y su salida está libre, deja lo hecho ahí; si está libre y
   tiene todo, empieza otra tanda.
3. **Entregar**: cada fuente, en su tic, deja una pieza adelante; si no la reciben, esa pieza se pierde (y se cuenta).

Determinista y sin azar: la fábrica es su lista de edificios. El código `fab1.<puzzle>.<n>.<edificios>` la lleva
del puente al navegador, que la vuelve a armar con las mismas reglas y la corre.

## 4. Los puzzles

| id | título | idea |
| --- | --- | --- |
| `primera-cinta` | Primera cinta | repetir |
| `doblar-la-esquina` | Doblar la esquina | funciones con parámetros |
| `el-primer-horno` | El primer horno | secuencia |
| `dos-minas` | Dos minas, una bodega | juntar caminos |
| `tres-minas` | Tres minas | recorrer con listas |
| `aleacion` | Aleación | dos cadenas que se juntan |
| `rodear-los-muros` | Rodear los muros | búsqueda en anchura |
| `linea-de-montaje` | Línea de montaje | diseño modular |

Cada uno trae su solución de referencia; las pruebas verifican que cumple a tiempo, que cuesta el par, que con una
mina sola no alcanza en «Dos minas», que un horno solo no da abasto en «Tres minas» y que el par de «Rodear los
muros» es el camino más corto que existe.

## 5. Lo que muerde

- **Construir sobre algo**: la queja del recon (#13). `place` dice por qué no pudo y la consola lo cuenta.
- **Esperar a las piezas**: la queja de shapez. La reproducción tiene «rápida» y «al instante».
- **Dos caminos que llegan juntos**: se resuelve en orden de lectura, siempre igual, para que una corrida se pueda
  repetir.
- **Una cinta que mira hacia atrás**: no recibe por su frente, así dos cintas enfrentadas no se pasan la pieza para
  siempre.
