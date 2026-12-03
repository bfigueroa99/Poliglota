# Paridad con Duolingo: el dominio

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/dominio/features.csv`, de skillsf99).
Solo la paridad de **funciones** de cómo se dosifica el avance; los hábitos están en [`../parity.md`](../parity.md).

**Veredicto: lista para probar.** Están hechas las 16 funciones que cuentan, las 7 imprescindibles entre ellas. La red
de Birdbrain v2 queda fuera: pide un servidor que aprenda de todos, y la app funciona sola.

**Revisión del 2026-12-02** (la vigencia está en [`recon.md`](recon.md)): con lo que Duolingo cambió en 2025 y 2026
entran cinco funciones más y el puntaje bajó de 92,6 a 87,1. Ese mismo día se construyeron el banco por nivel, el
desafío de una ronda limpia y la vida que devuelve una racha, y el primer mundo de cada pista recibió su banco: sube a
90,0. Al día siguiente, el 2026-12-03, todos los niveles comunes quedaron con su banco de 12: sube a 92,9 y ya no
falta nada imprescindible ni importante, solo tres funciones opcionales. Ese mismo día entraron las tarjetas de
recuerdo al cerrar la ronda (lo último de Duolingo, de octubre de 2026): sube a 94,3, y quedan dos opcionales. Con
la práctica en el camino (un nodo al final de cada mundo que abre su práctica) sube a 97,1, y con el jefe como
repaso de su mundo (el examen de la unidad), a 100.

## Diferencias de comportamiento

| flujo | el original | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| Avanzar en el camino | completar todas las lecciones del círculo (5 o 6 en el árbol de 2021; hoy no se publica) | 2 de dominio: una ronda limpia, o dos con errores | se queda: avanza lo necesario y no más lento a la fuerza |
| Cerrar la unidad | un repaso de toda la unidad al final (antes, el «checkpoint» del árbol) | el jefe: lo suyo más uno de cada nivel del mundo, en cada ronda | se queda: el jefe ya cerraba el mundo; ahora además lo repasa entero |
| Saltar | «test out» de un nivel | la prueba del mundo (el jefe, con 1 error como máximo) | se queda |
| Dificultad a la medida | una red entrenada con todos (v2) | Elo por pista en el navegador (como la v1) | se queda |
| Probabilidad buscada | no se publica | 0,7, en `core/ability.ts` | se ajusta jugando |
| Ejercicios difíciles | desde 2025, una tanda después de una lección perfecta | marcados dentro de la ronda y un desafío de 3 al cerrar una ronda limpia | arreglado |
| Variedad entre pasadas | lecciones distintas en cada círculo; desde 2026, unidades más cortas | un banco por nivel: Practicar saca lo que Aprender no mostró | arreglado: 12 ejercicios en cada nivel común |
| Practicar en el camino | nodos de práctica personalizada entre las unidades del camino | un nodo al final de cada mundo, después del jefe: lo jugado en ese mundo, a la medida y sin vidas | se queda: uno por mundo, abierto desde que se juega uno de sus niveles |
| Recordar | desde octubre de 2026, tarjetas al final de la lección: decir la palabra sin opciones | tarjetas al cerrar la ronda: sus preguntas de opciones sin las opciones, y uno dice si la sabía | se queda: sin voz, uno mismo juzga si la recordó |
| Vidas | la Energía (2025): cada lección gasta un poco y una racha de aciertos la devuelve | vidas por nivel; 5 aciertos seguidos devuelven una | se queda sin energía diaria: no hay cobro ni límite por día |

### Puntaje

```
Parity: 100.0 / 100

features 100.0  (16 counted, must-haves 7 of 7 done)

By area, weakest first
- camino                       100.0  (4 features)
- lección                      100.0  (5 features)
- dificultad                   100.0  (5 features)
- práctica                     100.0  (2 features)

Missing, in build order
- nothing. Every counted feature is done.

Left out on purpose (not scored)
- Habilidad con una red entrenada con todos (Birdbrain v2): sin servidor que aprenda de todos: la app funciona sola
```
