# Plan de pruebas: el Banco de pruebas y las Transmisiones

Paso de `replica-test`. Los flujos salen de `recon.md` (F01 a F03); cada uno tiene su camino feliz y sus bordes, y
dónde se prueba. Las pruebas automáticas corren en la puerta (`npm run verificar`); lo que jsdom no ve (el worker de
verdad, el tope de tiempo, el diseño en 390 y 1280 px, los dos temas) se revisó en Chromium.

## F01 Resolver una kata (Banco de pruebas)

| caso | resultado esperado | dónde |
| --- | --- | --- |
| enunciado, temas, restricciones, ejemplos con lo esperado, función vacía | se ven; axe sin faltas | `banco/Banco.test.tsx` |
| Probar con una función equivocada | «Respuesta equivocada», cada ejemplo con ✓ o ✗, el caso que falló; no cuenta | `Banco.test.tsx` |
| Enviar una correcta a la primera | «Aceptada», 3 estrellas, soluciones y comentarios abiertos, «Resuelta en: JavaScript» | `Banco.test.tsx` |
| Enviar una que falla una oculta | el caso con «Se esperaba», «Devolvió» o «Qué pasó»; la siguiente aceptada da 2 | `Banco.test.tsx` |
| función con otro nombre, error de sintaxis | se explican y no cuentan como envío fallido | `Banco.test.tsx`, `judge.test.ts` |
| la prueba grande devuelve otra cosa | «La prueba grande no pasó», cuenta | `Banco.test.tsx` |
| la prueba grande no termina en 4 s | «Tiempo límite», «correcta con las pruebas chicas, pero lenta»; cuenta | navegador (abajo) |
| un bucle sin fin con las pruebas chicas | se corta a los 8 s y se explica como error; no cuenta | navegador |
| ver las soluciones antes | pide confirmar; después, a lo más una estrella | `Banco.test.tsx` |
| cambiar de lenguaje | cada lenguaje con su borrador; los ejemplos en su sintaxis | `Banco.test.tsx` |
| JavaScript, TypeScript y Python en el juez: correcta, equivocada, lanza, no está, sintaxis, modifica su entrada, devuelve algo raro | cada caso con su explicación | `banco/judge.test.ts` |
| todas las soluciones de referencia, en JavaScript y en Python, con ocultas y grande | pasan, sin imprimir y sin comentarios del banco | `banco/solutions.test.ts` |
| la función vacía de cada kata | no pasa los ejemplos | `banco/solutions.test.ts` |
| contenido de las katas | ids, nombres, pruebas válidas, referencia rápida, soluciones iguales a la referencia | `banco/katas.test.ts` |

## F02 Rendirse y aprender

Cubierto en F01 («ver las soluciones antes»). Las etiquetas Clara, Ingeniosa y Eficiente y la idea con su
complejidad se comprueban en `Banco.test.tsx` y en `katas.test.ts`.

## F03 Una Transmisión

| caso | resultado esperado | dónde |
| --- | --- | --- |
| primera parte, entrada con su tamaño, editor; sin segunda parte | se ven; axe sin faltas | `transmisiones/Transmisiones.test.tsx` |
| probar con el ejemplo | dice si da la respuesta del enunciado | `Transmisiones.test.tsx` |
| respuesta equivocada | se explica, cuenta, la línea de estado lo dice | `Transmisiones.test.tsx` |
| correr con la entrada y usar la última línea como respuesta | el campo se llena y toma el foco | `Transmisiones.test.tsx` |
| primera parte bien | se abre la segunda sobre la misma entrada | `Transmisiones.test.tsx` |
| las dos bien | el puzzle queda resuelto con sus estrellas | `Transmisiones.test.tsx`, `screens/Puzzles.test.tsx` |
| «Otro lenguaje» | sin editor; la respuesta a mano, con separadores si se quiere | `Transmisiones.test.tsx` |
| volver a un día a medio resolver | la segunda parte sigue abierta | `Transmisiones.test.tsx` |
| un día que no llegó | sin enlace en el índice, la ruta dice cuándo llega | `screens/Puzzles.test.tsx`, `core/puzzles.test.ts` |
| Python lee `INPUT`, `input()` y `sys.stdin` | los tres funcionan, cada corrida desde el comienzo | `codigo/script.test.ts` |
| contenido de los días | ejemplos con su respuesta, generador determinista que cambia con la semilla, entradas chicas, soluciones rápidas | `transmisiones/days.test.ts` |
| semilla, comparación de respuestas, estrellas, día guardado | | `transmisiones/rules.test.ts` |

## Integración

| caso | dónde |
| --- | --- |
| un puzzle de cada tipo resuelto desde la app (XP, estrellas, logros, misiones, «Todo terreno» con ocho tipos) | `screens/Puzzles.test.tsx` |
| el catálogo con 68 puzzles, los días por fecha, «siguiente» que se salta lo que no llegó | `core/puzzles.test.ts` |
| el backend acepta `banco/…` y `transmisiones/…` | `backend/progress/tests/test_progress.py` y `core/puzzles.test.ts` |

## En el navegador (Chromium con el build)

Ver `parity.md`, «Revisión en el navegador».
