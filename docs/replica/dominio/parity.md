# Paridad con Duolingo: el dominio

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/dominio/features.csv`, de skillsf99).
Solo la paridad de **funciones** de cómo se dosifica el avance; los hábitos están en [`../parity.md`](../parity.md).

**Veredicto: lista para probar.** Las 7 funciones imprescindibles están hechas. Lo que falta es un nodo de práctica
dentro del camino (la práctica libre ya elige a la medida) y el examen de cada unidad (el jefe de cada mundo y el
examen de la certificación hacen ese trabajo). La red de Birdbrain v2 queda fuera: pide un servidor que aprenda de
todos, y la app funciona sola.

**Revisión del 2026-12-02** (la vigencia está en [`recon.md`](recon.md)): con lo que Duolingo cambió en 2025 y 2026
entran cinco funciones más y el puntaje baja de 92,6 a 87,1. Lo más importante que falta es que cada ronda traiga
ejercicios distintos: hoy las rondas 2 y 3 reusan los del nivel. Después, los difíciles como premio al cerrar una
ronda limpia.

## Diferencias de comportamiento

| flujo | el original | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| Avanzar en el camino | completar todas las lecciones del círculo (5 o 6 en el árbol de 2021; hoy no se publica) | 2 de dominio: una ronda limpia, o dos con errores | se queda: avanza lo necesario y no más lento a la fuerza |
| Saltar | «test out» de un nivel | la prueba del mundo (el jefe, con 1 error como máximo) | se queda |
| Dificultad a la medida | una red entrenada con todos (v2) | Elo por pista en el navegador (como la v1) | se queda |
| Probabilidad buscada | no se publica | 0,7, en `core/ability.ts` | se ajusta jugando |
| Ejercicios difíciles | desde 2025, una tanda después de una lección perfecta | marcados dentro de la ronda | se arregla: una tanda al cerrar una ronda limpia |
| Variedad entre pasadas | lecciones distintas en cada círculo; desde 2026, unidades más cortas | las rondas reusan los ejercicios del nivel | se arregla con más ejercicios por nivel |

### Puntaje

```
Parity: 87.1 / 100

features 87.1  (16 counted, must-haves 7 of 7 done)

By area, weakest first
- práctica                      50.0  (2 features)
- lección                       86.4  (5 features)
- camino                        88.9  (4 features)
- dificultad                    92.3  (5 features)

Missing, in build order
- [should] dificultad: Ejercicios difíciles como premio tras una lección perfecta, partial  (se marcan los difíciles dentro de la ronda; falta la tanda extra al cerrar una ronda limpia)
- [should] lección: Cada pasada trae ejercicios distintos (unidades cortas y no repetitivas), partial  (las rondas 2 y 3 reusan los 6 a 10 ejercicios del nivel (unos 7 de media); faltan más ejercicios por nivel)
- [could] camino: Examen de la unidad (checkpoint), no  (el jefe de cada mundo ya cierra el mundo; la certificación tiene examen)
- [could] práctica: Práctica personalizada en el camino, no  (la práctica libre ya elige a la medida; un nodo en el camino queda para después)
- [could] lección: Recordar sin opciones al final de la lección (tarjetas), partial  (la ronda 3 toma los más difíciles (escribir y producir); no hay tanda de recuerdo al cierre)

Left out on purpose (not scored)
- Habilidad con una red entrenada con todos (Birdbrain v2): sin servidor que aprenda de todos: la app funciona sola
```
