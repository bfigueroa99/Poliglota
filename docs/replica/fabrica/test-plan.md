# Plan de pruebas

Paso 5 del proceso `replica-*` (skill `replica-test`). Todo automatizado; nada toca la red. Resultado: todo pasa.

| caso | qué | dónde |
| --- | --- | --- |
| F01 | armar la primera cinta en JavaScript y verla cumplir | `Fabrica.test.tsx`, `Puzzles.test.tsx`, `puzzles.e2e.ts` |
| F01 | lo mismo en Python, en Chromium de verdad | `fabrica.e2e.ts` |
| F01 | lo mismo en Python, JavaScript, TypeScript, Rust, Go, C, Bash y Ruby con el puente | `fabrica/bridge.test.ts` |
| F02 | un nombre mal escrito (edificio, dirección, receta, número) explica qué y en qué línea | `fabrica/run.test.ts`, `Fabrica.test.tsx` |
| F02 | construir sobre algo, fuera de la cubierta o en un muro: la consola dice por qué | `Fabrica.test.tsx`, `sim.test.ts` |
| F03 | las cintas: una pieza por tic, las filas llenas avanzan enteras, esperan, no reciben por el frente, se juntan | `fabrica/sim.test.ts` |
| F03 | las máquinas: horno, prensa que no recibe lo que no usa, mezcladora que espera sus dos entradas | `fabrica/sim.test.ts` |
| F04 | cada puzzle con su solución de referencia, a tiempo y en el par; lo que dicen las historias | `fabrica/puzzles.test.ts` |
| F05 | pausar y avanzar de a un tic, ir al final | `Fabrica.test.tsx` |
| F06 | el código de la fábrica: ida y vuelta, partido en líneas, cortado, ajeno o imposible | `sim.test.ts`, `Fabrica.test.tsx` |
| X-1 | el Invernadero y la Fábrica comparten Python sin pisarse | `fabrica/run.test.ts` |
| X-2 | axe en la pantalla y en el panel del puente | `Fabrica.test.tsx` |
| X-3 | 360 y 390 px sin desborde | `fabrica.e2e.ts` |
| X-4 | el backend acepta el tipo nuevo; las dos listas iguales | `test_progress.py`, `core/puzzles.test.ts` |
| X-5 | el Invernadero sigue igual después de sacar lo común a `codigo/` | sus 84 pruebas, sin cambios de comportamiento |
