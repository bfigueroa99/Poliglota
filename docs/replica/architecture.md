# Arquitectura

Hecho con la idea de `replica-architect`, sobre el stack que Políglota ya tiene: no se agrega tecnología.

## Stack

| capa | qué | por qué |
| --- | --- | --- |
| app | React 19 + Vite + TypeScript (`frontend/`) | la que ya está; las reglas nuevas son funciones puras en `src/core/` |
| API | Django (`backend/`) | la que ya está; no hace falta ninguna ruta nueva |
| datos | el JSON del progreso (`Progress`), en el navegador y en `progress.Progress.data` | las mecánicas nuevas son del jugador, no compartidas: viajan en su progreso, validado de forma estricta |

## El modelo: campos nuevos del progreso

Todos opcionales, para que un progreso viejo siga siendo válido y un navegador viejo no rompa el guardado.

| campo | forma | lo escribe | validación (`backend/progress/validation.py`) |
| --- | --- | --- | --- |
| `quests` | `{ day, list: [{ metric, target }], counts: { métrica: n }, done: [métrica] }` | `finish` en `core/game.ts` | día real, hasta 3 misiones, métricas conocidas |
| `monthly` | `{ "AAAA-MM": { quests, badge? } }` | `finish` | mes real, 0 a 93 misiones |
| `boosts` | entero: partidas con XP doble que quedan | `finish` | 0 a 30 |
| `history` | `{ "AAAA-MM-DD": XP }`, el último año | `finish` | fechas reales, hasta 400 días |
| `frozenDays` | `["AAAA-MM-DD"]`: días cubiertos por un protector | `finish` | fechas reales, hasta 400 |
| `levels[k].legendary` | `true` | `applyLegendary` | booleano |

## Las reglas (todas puras, con tests)

- `core/quests.ts`: sorteo de las tres misiones del día (semilla del día: el mismo día da las mismas misiones en
  todos los dispositivos), avance, XP doble, desafío del mes, textos y la fusión de dos dispositivos.
- `core/history.ts`: historial de XP por día, días cubiertos, la semana y el calendario de un mes.
- `core/game.ts`: `finish` (el cierre común de toda sesión) aplica la XP doble, las misiones, el mes, el historial y
  la racha; `applyLegendary` y `canGoLegendary` para el modo legendario; logros nuevos.

## Rutas nuevas (hash)

| ruta | pantalla | para qué |
| --- | --- | --- |
| `#leyenda-<pista>--<nivel>` | `LevelPlayer` con `legendary` | el modo legendario de un nivel con 3 estrellas |
| `#guia-<pista>--<mundo>` | `screens/Guide.tsx` | todas las lecciones de un mundo |

## Lo que muerde

- **El día**: las misiones y el historial usan el día local (`dayOf`), como la racha. Una partida que termina pasada la
  medianoche cuenta para el día nuevo.
- **Dos dispositivos**: `mergeProgress` toma de cada día la XP mayor, une los días cubiertos y las misiones cumplidas,
  y de las partidas con XP doble toma las más (una gastada sin conexión puede volver una vez; perder un premio ganado
  sería peor).
- **Topes del servidor**: la XP doble duplica la de una partida (~300 XP como máximo); los topes de `store.py` (3.000
  por guardado, 6.000 por hora) siguen holgados.
- **Tamaño**: un año de historial son ~10 KB; el progreso tiene un tope de 512 KB.

## Orden de construcción

1. Reglas puras y sus tests (misiones, XP doble, mes, historial, legendario, fusión).
2. Validación del backend y sus tests.
3. Pantallas: inicio (misiones), cierre de la lección (precisión, tiempo, avisos), modo legendario, mapa, guía, perfil.
4. Pruebas de pantalla (Testing Library y axe) y la puerta.
