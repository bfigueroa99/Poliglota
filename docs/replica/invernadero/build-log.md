# Bitácora del build

Paso 4 del proceso `replica-*` (skill `replica-build`).

| pantalla | fecha | estado | qué faltó o costó |
| --- | --- | --- | --- |
| S01 el puzzle (bahía, marcador, editor, consola, comandos) | 2026-12-01 | hecho | La reproducción se separó de la corrida: el programa corre de un tirón en el worker y la pantalla reproduce las acciones. Así la pausa y el paso funcionan igual para los tres lenguajes y para el puente. |
| S02 otro lenguaje (puente, iniciadores, código de repetición) | 2026-12-01 | hecho | Más grande de lo que parecía: un iniciador por lenguaje, cada uno probado con su compilador de verdad. |

Lo que costó más de lo esperado: servir Pyodide sin depender de un CDN y sin chocar con `nosniff` (los módulos se
publican como `.js`), y que el puente quedara en un solo archivo con el mismo simulador que la app (`build-bridge.ts`
con rolldown, que ya traía Vite).

Capturas: `clone-screens/` (escritorio, 1280 px; el teléfono lo revisan las e2e en 360 y 390 px). No hay capturas de la referencia: es un juego
de escritorio en 3D y el nuestro no busca parecerse, así que la comparación de diseño de `replica-diff` no aplica
(ver `parity.md`).
