# Paridad con Duolingo: el dominio

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/dominio/features.csv`, de skillsf99).
Solo la paridad de **funciones** de cómo se dosifica el avance; los hábitos están en [`../parity.md`](../parity.md).

**Veredicto: lista para probar.** Las 7 funciones imprescindibles están hechas. Lo que falta es un nodo de práctica
dentro del camino (la práctica libre ya elige a la medida) y el examen de cada unidad (el jefe de cada mundo y el
examen de la certificación hacen ese trabajo). La red de Birdbrain v2 queda fuera: pide un servidor que aprenda de
todos, y la app funciona sola.

## Diferencias de comportamiento

| flujo | el original | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| Avanzar en el camino | completar todas las lecciones del nivel (5 o 6) | 2 de dominio: una ronda limpia, o dos con errores | se queda: avanza lo necesario y no más lento a la fuerza |
| Saltar | «test out» de un nivel | la prueba del mundo (el jefe, con 1 error como máximo) | se queda |
| Dificultad a la medida | una red entrenada con todos (v2) | Elo por pista en el navegador (como la v1) | se queda |
| Probabilidad buscada | no se publica | 0,7, en `core/ability.ts` | se ajusta jugando |

### Puntaje

```
Parity: 92.6 / 100

features 92.6  (11 counted, must-haves 7 of 7 done)

By area, weakest first
- práctica                       0.0  (1 features)
- camino                        88.9  (4 features)
- lección                      100.0  (2 features)
- dificultad                   100.0  (4 features)

Missing, in build order
- [could] camino: Examen de la unidad (checkpoint), no  (el jefe de cada mundo ya cierra el mundo; la certificación tiene examen)
- [could] práctica: Práctica personalizada en el camino, no  (la práctica libre ya elige a la medida; un nodo en el camino queda para después)

Left out on purpose (not scored)
- Habilidad con una red entrenada con todos (Birdbrain v2): sin servidor que aprenda de todos: la app funciona sola
```
