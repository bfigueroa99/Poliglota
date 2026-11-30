# Paridad con Duolingo

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/features.csv`, de skillsf99). Solo la
paridad de **funciones**: no se comparó el diseño contra capturas del original, porque Políglota tiene su propia marca
y su aspecto no tiene que parecerse.

**Veredicto: lista para usar.** Las 13 funciones imprescindibles están hechas, el puntaje es 87,5 (el umbral es 80), y
no hay fallas abiertas (`test-plan.md`). Lo que falta es social (ligas, amigos) o se dejó fuera a propósito
(`fixes.md` y las no-metas de `docs/DISEÑO.md`). Además arregla cinco quejas documentadas sobre el original
(`fixes.md`).

Lo que conviene decidir primero: **las ligas**. Son la mitad de lo que falta en «social» y `docs/DISEÑO.md` las tiene
como no-meta. El ranking semanal ya suma la XP de cada semana, que sería su base.

## Diferencias de comportamiento

| flujo | el original | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| F02 Lección | la energía o las vidas son globales y se recargan en un día | 3 o 4 vidas por nivel; el ejercicio fallado vuelve al final | se queda: no corta el estudio |
| F03 Misiones | el premio de las tres es un cofre (gemas o un boost de XP de 10 a 15 minutos) | XP doble en las 3 partidas siguientes que den XP | se queda: sin reloj ni apuro |
| F05 Legendario | ejercicios más difíciles; se cobra en gemas sin suscripción | los mismos ejercicios en otro orden, sin lección ni ayudas, una vida y dentro del par | se queda |
| F06 Desafío del mes | un número de misiones que cambia cada mes (un junio pidió 50) | siempre 30 | se queda |
| F07 Semana de liga | divisiones con ascensos y descensos | ranking semanal y total | decisión pendiente |

### Puntaje: 87.5 / 100

features 87.5  (30 counted, must-haves 13 of 13 done)

### By area, weakest first
- social                        20.0  (3 features)
- práctica                      66.7  (3 features)
- racha                         83.3  (6 features)
- camino                        95.5  (5 features)
- lección                      100.0  (4 features)
- XP                           100.0  (1 features)
- meta                         100.0  (1 features)
- misiones                     100.0  (3 features)
- cuenta                       100.0  (1 features)
- bienvenida                   100.0  (1 features)
- logros                       100.0  (1 features)
- perfil                       100.0  (1 features)

### Missing, in build order
- [should] social: Ligas con ascensos y descensos, no  (DISEÑO.md las deja fuera (no-metas); queda a decisión de Benjamin)
- [should] práctica: Práctica personalizada por unidad, partial  (práctica libre por pista y repaso del día; no por mundo)
- [should] social: Ranking semanal, partial  (semanal y total; sin ligas por divisiones)
- [could] práctica: Desafíos contra reloj, no
- [could] racha: Meta de racha (comprometerse a 7 o 14 o 30 días), no
- [could] racha: Reparar una racha perdida, no
- [could] social: Amigos: seguir y rachas y misiones con amigos, no  (necesita relaciones entre cuentas en el backend)
- [could] camino: Repaso rápido de un nivel terminado, partial  (repetir un nivel da la mitad de XP la primera vez del día)

### Left out on purpose (not scored)
- Gemas y tienda: no-meta de DISEÑO.md: nada se compra; los premios se ganan jugando
- Vidas o energía globales que se recargan con el tiempo: es la queja más repetida del original (fixes.md); las vidas por nivel no cortan el estudio
- Apuesta de racha con gemas: depende de las gemas
- Recordatorios y notificaciones: no-meta de DISEÑO.md (notificaciones insistentes)
- Suscripción paga: no-meta de DISEÑO.md (pagos)
- Historias y audio y hablar y escuchar: son propios de aprender idiomas
- Puntaje y nivel MCER por sección: el MCER es de idiomas
- Mascota y personajes: son la marca del original

### Yours, not in the original (not scored)
- Retos en un editor Vim de verdad
- Mecanografía con teclado en pantalla
- XP doble que no se vence con el tiempo
