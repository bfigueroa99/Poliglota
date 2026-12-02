# Paridad con Duolingo: el dominio

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/dominio/features.csv`, de skillsf99).
Solo la paridad de **funciones** de cómo se dosifica el avance; los hábitos están en [`../parity.md`](../parity.md).

**Veredicto: lista para probar.** Las 7 funciones imprescindibles están hechas. Lo que falta es un nodo de práctica
dentro del camino (la práctica libre ya elige a la medida) y el examen de cada unidad (el jefe de cada mundo y el
examen de la certificación hacen ese trabajo). La red de Birdbrain v2 queda fuera: pide un servidor que aprenda de
todos, y la app funciona sola.

**Revisión del 2026-12-02** (la vigencia está en [`recon.md`](recon.md)): con lo que Duolingo cambió en 2025 y 2026
entran cinco funciones más y el puntaje bajó de 92,6 a 87,1. Ese mismo día se construyeron el banco por nivel, el
desafío de una ronda limpia y la vida que devuelve una racha, y el primer mundo de cada pista recibió su banco: sube a
90,0. Lo que más falta es escribir el banco de los demás mundos.

## Diferencias de comportamiento

| flujo | el original | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| Avanzar en el camino | completar todas las lecciones del círculo (5 o 6 en el árbol de 2021; hoy no se publica) | 2 de dominio: una ronda limpia, o dos con errores | se queda: avanza lo necesario y no más lento a la fuerza |
| Saltar | «test out» de un nivel | la prueba del mundo (el jefe, con 1 error como máximo) | se queda |
| Dificultad a la medida | una red entrenada con todos (v2) | Elo por pista en el navegador (como la v1) | se queda |
| Probabilidad buscada | no se publica | 0,7, en `core/ability.ts` | se ajusta jugando |
| Ejercicios difíciles | desde 2025, una tanda después de una lección perfecta | marcados dentro de la ronda y un desafío de 3 al cerrar una ronda limpia | arreglado |
| Variedad entre pasadas | lecciones distintas en cada círculo; desde 2026, unidades más cortas | un banco por nivel: Practicar saca lo que Aprender no mostró | arreglado en el primer mundo de cada pista; falta el resto |
| Vidas | la Energía (2025): cada lección gasta un poco y una racha de aciertos la devuelve | vidas por nivel; 5 aciertos seguidos devuelven una | se queda sin energía diaria: no hay cobro ni límite por día |

### Puntaje

```
Parity: 90.0 / 100

features 90.0  (16 counted, must-haves 7 of 7 done)

By area, weakest first
- práctica                      50.0  (2 features)
- lección                       86.4  (5 features)
- camino                        88.9  (4 features)
- dificultad                   100.0  (5 features)

Missing, in build order
- [should] lección: Cada pasada trae ejercicios distintos (unidades cortas y no repetitivas), partial  (banco por nivel: Practicar saca primero lo que Aprender no mostró; el primer mundo de cada pista ya tiene 12 por nivel y los demás mundos todavía no)
- [could] camino: Examen de la unidad (checkpoint), no  (el jefe de cada mundo ya cierra el mundo; la certificación tiene examen)
- [could] práctica: Práctica personalizada en el camino, no  (la práctica libre ya elige a la medida; un nodo en el camino queda para después)
- [could] lección: Recordar sin opciones al final de la lección (tarjetas), partial  (la ronda 3 toma los más difíciles (escribir y producir); no hay tanda de recuerdo al cierre)

Left out on purpose (not scored)
- Habilidad con una red entrenada con todos (Birdbrain v2): sin servidor que aprenda de todos: la app funciona sola
```
