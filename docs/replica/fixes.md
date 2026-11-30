# Lo que se arregla del original

Hecho con la idea de `replica-entrepreneur` (una copia tal cual no tiene razón de existir), pero **sin** su muestra de
reseñas: no se armó `reviews.csv` ni se leyeron tiendas de apps. Las quejas de abajo salen de cinco artículos de
prensa y de la sección de críticas de Wikipedia, **parafraseadas** (no son citas textuales). Es una muestra chica: cada
tema tiene una o dos fuentes, así que cuenta como indicio, no como tendencia.

## Lo que molesta a quienes lo usan

| # | queja (parafraseada) | fuentes | qué hace Políglota |
| --- | --- | --- | --- |
| 1 | La energía se gasta aunque se acierte y empuja a pagar | S13 | Vidas **por nivel**: se llenan al empezar cada nivel y el ejercicio fallado vuelve al final. Nunca bloquean el estudio ni se compran (ya era así). |
| 2 | Perseguir la racha y la XP reemplaza aprender (una lección de 42 segundos salva la racha) | S14 | La racha pide algo **nuevo**: repetir lo dominado no la sostiene y da poca XP (ya era así). Las misiones solo cuentan niveles que dieron XP. |
| 3 | Las ligas invitan a hacer trampa y a farmear XP | S16, S7 | Sin ligas (ver «Lo que queda abierto»); el servidor topa la XP por guardado y por hora. |
| 4 | El camino lineal quitó la libertad de elegir | S20 | Once pistas para elegir, una prueba por mundo para saltar lo sabido y la **guía** de cada mundo para leer cualquier lección sin jugar. |
| 5 | El boost de XP con reloj empieza en el acto y obliga a apurarse | S17 | La **XP doble se cuenta en partidas** (las 3 siguientes que den XP), no en minutos: se usa cuando uno quiera. |

## Plan

| arreglo | tamaño | dónde | evidencia |
| --- | --- | --- | --- |
| XP doble por partidas, sin reloj | S | `core/quests.ts`, `core/game.ts` | queja 5 |
| Misiones que no se cumplen repitiendo lo de hoy | S | `levelActivity` en `core/game.ts` | queja 2 |
| Guía de cada mundo, con enlace a jugar cualquier lección abierta | S | `screens/Guide.tsx` | queja 4 |
| Legendario sin costo: se abre con 3 estrellas, no se paga | S | `canGoLegendary` | el original lo cobra en gemas sin suscripción (fuente de confianza baja) |

## El ángulo

Para quienes quieren aprender a programar con la constancia de una app de idiomas pero sin que la app les cobre por
equivocarse, Políglota usa las mismas mecánicas de hábito (racha, misiones, desafío del mes, legendario) y deja
afuera todo lo que presiona a jugar por la razón equivocada: nada se compra, nada vence con un reloj y las vidas
nunca cortan una sesión de estudio.
