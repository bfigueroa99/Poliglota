# Plan de pruebas

Hecho con `replica-test`. Las pruebas de cada flujo están en el repo y corren en la puerta (`npm run verificar`) o
en Chromium (`npm run e2e`).

| caso | qué se prueba | dónde |
| --- | --- | --- |
| F02-H1 | cerrar un nivel muestra precisión y tiempo | `frontend/src/screens/Player.test.tsx` |
| F03-H1 | el inicio muestra las tres misiones de hoy con su avance y el desafío del mes | `frontend/src/screens/Constancia.test.tsx` |
| F03-H2 | cumplir una misión la celebra y su XP va aparte de la de la partida | `Constancia.test.tsx` |
| F03-H3 | las tres dan XP doble y la partida siguiente lo muestra | `Constancia.test.tsx`, `core/quests.test.ts` |
| F03-E1 | el mismo día da las mismas misiones; al cambiar el día se reemplazan | `core/quests.test.ts` |
| F03-E2 | repetir un nivel ya jugado hoy (0 XP) no cuenta como nivel ni gasta la XP doble | `core/quests.test.ts` |
| F03-E3 | sin niveles terminados no sale la misión de practicar | `core/quests.test.ts` |
| F03-E4 | el tiempo de una sesión tiene tope (una pestaña olvidada no suma) | `core/quests.test.ts` |
| F04-H1 | un protector deja anotados los días que cubrió y el calendario los muestra | `core/quests.test.ts`, `Constancia.test.tsx` |
| F05-H1 | el legendario se abre con 3 estrellas; sin ellas, por enlace directo, lo explica | `Constancia.test.tsx`, `core/quests.test.ts` |
| F05-H2 | sin errores marca el nivel y da XP extra solo la primera vez | `Constancia.test.tsx`, `core/quests.test.ts` |
| F05-N1 | un error termina el intento sin tocar el progreso; pasarse del par no lo supera | `Constancia.test.tsx`, `core/quests.test.ts` |
| F05-E1 | en el legendario no hay lección, ayudas ni ver la solución, y hay una sola vida | `Constancia.test.tsx` |
| F06-H1 | con 30 misiones en el mes se gana la insignia, una sola vez | `core/quests.test.ts` |
| F07 | sin ligas: el ranking semanal sigue igual | `frontend/e2e/django/ranking.e2e.ts` |
| Guía | reúne las lecciones del mundo y abre solo los niveles abiertos; un mundo que no existe lo dice | `Constancia.test.tsx` |
| Dos dispositivos | se fusionan misiones, meses, historial, días cubiertos, XP doble y legendarios | `core/quests.test.ts` |
| Servidor | el backend acepta los campos nuevos y rechaza cada forma mala con su mensaje | `backend/progress/tests/test_progress.py` |
| Accesibilidad | axe en cada pantalla nueva | `Constancia.test.tsx` |

## Paso a mano en el navegador (2026-11-30)

Chromium, 390 px y 1440 px, con un progreso sembrado: inicio, perfil, mapa, guía y la entrada al legendario. Sin
desplazamiento horizontal y sin errores de la app en la consola (solo los 502 del proxy `/api`, porque en ese paso
no corría el backend). Las pruebas en Chromium (`npm run e2e`) pasan: 17 sin servidor y 4 con Django.

## Fallas

Ninguna abierta. Lo que se encontró durante la construcción se corrigió con su prueba:

- **S2**: pasarse del par en el legendario tenía que costar la vida al momento, y no recién en el resultado.
- **S1**: al fusionar dos dispositivos con historiales de épocas distintas, la unión podía pasar los 400 días que
  acepta el servidor, y desde ahí todo guardado fallaba. Ahora la fusión deja solo el último año
  (`mergeHistory` y `mergeFrozenDays`, con su prueba en `core/quests.test.ts`).
