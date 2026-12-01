# Plan de pruebas

Paso 5 del proceso `replica-*` (skill `replica-test`), con los flujos de `recon.md`. Todo automatizado; nada toca la
red. Resultado: todo pasa (ver `bugs.md` para lo que se encontró en el camino).

| caso | qué | dónde |
| --- | --- | --- |
| F01-H1 | escribir un programa en JavaScript, correrlo y resolver | `Invernadero.test.tsx`, `Puzzles.test.tsx`, `puzzles.e2e.ts` |
| F01-H2 | lo mismo en TypeScript y en Python, en Chromium de verdad | `invernadero.e2e.ts` |
| F01-H3 | lo mismo en Python, Rust, Go, C, Bash, Ruby, JavaScript y TypeScript con el puente | `bridge.test.ts` |
| F01-E1 | un error de escritura (dirección, cultivo, función) explica qué y en qué línea | `run.test.ts`, `Invernadero.test.tsx` |
| F01-E2 | error de sintaxis en JavaScript, TypeScript y Python | `run.test.ts` |
| F01-E3 | un bucle infinito sin órdenes se corta y el siguiente programa corre igual | `invernadero.e2e.ts` |
| F01-E4 | un bucle que solo mira se corta por el tope de órdenes | `sim.test.ts` |
| F01-E5 | el programa sigue después de ganar: termina solo, sin error | `run.test.ts` |
| F01-E6 | salida enorme: se corta a las 2000 líneas | `run.ts` (tope), revisado a mano |
| F04-H1 | sembrar, esperar, regar, la plaga, cada puzzle con su solución de referencia en el par | `puzzles.test.ts` |
| F05-H1 | pausar, avanzar de a un paso, ir al final | `Invernadero.test.tsx` |
| F05-H2 | los choques y las plantas perdidas aparecen en la consola | `Invernadero.test.tsx` |
| F06-H1 | el par de «Ruta entre pilares» es el mínimo posible | `puzzles.test.ts` |
| F07-H1 | el puente se descarga desde el puzzle y es el de esta versión | `invernadero.e2e.ts` |
| F07-H2 | pegar el código de repetición (partido en líneas) resuelve el puzzle | `Invernadero.test.tsx` |
| F07-N1 | código de otro puzzle o cortado: se rechaza con el motivo | `Invernadero.test.tsx`, `sim.test.ts` |
| F07-N2 | el programa no manda nada, no se cierra, falla o no existe | `bridge.test.ts` |
| X-1 | cada lenguaje guarda su borrador; «Volver al inicial» | `Invernadero.test.tsx` |
| X-2 | teclado: Tab indenta, Enter mantiene la sangría, Esc y Tab salen | `Invernadero.test.tsx` |
| X-3 | axe en la pantalla y en el panel del puente | `Invernadero.test.tsx`, `Puzzles.test.tsx` |
| X-4 | 360 y 390 px sin desborde, con el panel del puente y los comandos abiertos | `invernadero.e2e.ts` |
| X-5 | el progreso con un puzzle del Invernadero se guarda en el backend | `backend/progress/tests/test_progress.py`, `e2e/django/progreso.e2e.ts` |
| X-6 | el backend acepta todos los tipos del catálogo | `core/puzzles.test.ts` |
