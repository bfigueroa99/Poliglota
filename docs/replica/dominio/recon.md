# Recon: cómo Duolingo dosifica el avance

Alcance: lo que hace Duolingo para que nadie avance más rápido de lo que aprende: varias lecciones por nivel con
dificultad creciente, ejercicios de repaso metidos dentro de las lecciones, dificultad ajustada a cada persona
(Birdbrain), ejercicios marcados como difíciles y la prueba para saltar. Es la segunda parte del recon de
[`../recon.md`](../recon.md), que cubrió los hábitos (racha, misiones, legendario).
Para: Políglota. Fecha: 2026-12-02. Hecho con la skill `replica-recon` de skillsf99.

Reglas que se siguieron: solo páginas públicas, leídas una por una; nada de iniciar sesión, leer el código de la app
ni llamar a sus APIs internas.

## Por qué

Benjamin: «cada persona avanza muy rápido». En Políglota un nivel se abre al **terminar una vez** el anterior, con
1 estrella o con 3: los errores vuelven al final de la cola hasta acertarlos, así que cualquiera termina, y el
siguiente nivel se abre igual. Una pista de 16 niveles con unos 7 ejercicios cada uno se recorre en una tarde, y lo
que costó solo vuelve al día siguiente en el repaso (si se abre el repaso).

## Fuentes

Confianza: **alta** = blog o paper de Duolingo; **media** = prensa.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| D1 | paper de Duolingo (Portnoff, Gustafson, Rollinson y Bicknell, EDM 2021) | https://research.duolingo.com/papers/portnoff.edm21.pdf | 5 niveles por habilidad, 5-6 lecciones por nivel, 12-15 ejercicios por lección; los niveles repasan lo mismo con ejercicios más difíciles (reconocer → producir); un ejercicio de repaso de 3 o 5 habilidades atrás metido en la lección, nunca entre los dos primeros ni los dos últimos; el examen de cada unidad (checkpoint); «test out» para saltar un nivel |
| D2 | blog oficial, 2020 | https://blog.duolingo.com/learning-how-to-help-you-learn-introducing-birdbrain | Birdbrain estima si cada persona acertará cada ejercicio y el generador de sesiones elige los que están «justo en su nivel»; en pruebas A/B se aprende más y se vuelve más |
| D3 | prensa (IEEE Spectrum) | https://spectrum.ieee.org/duolingo | Birdbrain v1: regresión logística inspirada en la teoría de respuesta al ítem; la dificultad de un ejercicio es la suma de la de sus rasgos (tipo, palabras); después de cada ejercicio, un paso de descenso de gradiente, «una generalización de Elo»: un error baja la habilidad y sube la dificultad, más cuanto más sorprende |
| D4 | blog oficial | https://blog.duolingo.com/duolingo-difficult-exercises | si te va bien, ejercicios algo más difíciles del nivel siguiente, marcados «este es un ejercicio difícil»; quienes los vieron estudiaron más y volvieron más |
| D5 | blog oficial | https://blog.duolingo.com/right-level-of-difficulty | la zona de desarrollo próximo: «i + 1», un poco más allá de lo que ya sabes; demasiado nuevo desanima, nada nuevo aburre |
| D6 | blog oficial, 2022 | https://blog.duolingo.com/new-duolingo-home-screen-design | en el camino, cada círculo es un nivel de una habilidad; la práctica va dentro del camino: «practicar también es avanzar» |
| D7 | blog oficial | https://blog.duolingo.com/how-to-review-lessons-on-duolingo | práctica personalizada en el camino, con lo que más te cuesta |

## Vigencia (revisado el 2026-12-02)

Benjamin preguntó qué tan al día está lo que se copió. Lo principal salió de fuentes de 2020 a 2023, y Duolingo
cambió bastante en 2025 y 2026.

| fuente | fecha | ¿sigue vigente? |
| --- | --- | --- |
| D1 | 2021 | **en parte.** Los números (5 niveles por habilidad, 5 o 6 lecciones por nivel) son del árbol de coronas, que desapareció el 1 de noviembre de 2022. Lo que se tomó de ahí (varias pasadas por nivel, de reconocer a producir, repaso metido en la lección) sigue siendo la idea del camino, pero ya no hay cifras públicas |
| D2 | 2020 | **superada.** Describe la v1 de Birdbrain |
| D3 | marzo de 2023 | **es lo último publicado.** La v2 (una red recurrente que resume la historia de cada persona en 40 números) está en producción; no hay anuncio de otra versión en 2025 ni 2026 |
| D4 | septiembre de 2021 | **cambió.** Desde 2025 los ejercicios difíciles salen **después de una lección perfecta**, con un personaje (Eddy) que anima (D9) |
| D5 | sin fecha | **vigente** (es el principio de la zona de desarrollo próximo) |
| D6 | mayo de 2022 | **vigente como estructura**: cada círculo del camino equivale a un nivel de corona. En 2026 las unidades intermedias se acortaron (D11) |
| D7 | octubre de 2026 | **vigente**: lo terminado se repasa cuando uno quiere |

Lo nuevo, con su fuente (todas del blog de Duolingo menos D15, que es prensa, y D16, una reseña):

| # | fecha | URL | qué cambió |
| --- | --- | --- | --- |
| D8 | 2021-12-02 | https://blog.duolingo.com/review-exercises-help-measure-learner-recall | el ejercicio de repaso dentro de la lección sale de una parte anterior del curso, elegido al azar; acertarlo cuenta como recordar |
| D9 | 2025-12-10 | https://blog.duolingo.com/product-highlights/ | difíciles tras una lección perfecta; unidades intermedias en trozos más chicos; tocar palabras perdona errores pequeños; tarjetas de recuerdo activo; Duolingo Score en todos los cursos |
| D10 | 2025-07-03 | https://blog.duolingo.com/duolingo-energy/ | la Energía reemplaza a los corazones: los corazones castigaban cada error y los principiantes tenían el doble de probabilidad de quedarse sin ellos a mitad de lección; cada lección gasta un poco, varias respuestas seguidas bien la devuelven y repasar los errores al final no gasta |
| D11 | 2026-03-04 | https://blog.duolingo.com/intermediate-mini-units/ | mini-unidades: las unidades largas «se sentían repetitivas y abstractas»; ahora pocas palabras nuevas, usadas al tiro en historias, radio y videollamada |
| D12 | 2026-02-18 | https://blog.duolingo.com/guide-to-duolingo-practice-hub/ | práctica de errores y de palabras, gratis para todos |
| D13 | 2026-10-19 | https://blog.duolingo.com/october-2026-update/ | tarjetas al final de la lección: decir la palabra sin opciones; la que se falla vuelve más tarde y al cierre se muestran las que costaron |
| D14 | 2025-04-10 | https://blog.duolingo.com/duolingo-updates/ | cursos rehechos según el MCER, con más escuchar y hablar en el camino, y el Duolingo Score |
| D15 | 2026-04-01 | https://www.itechguides.com/duolingo-app-update-with-path-ui-facing-backlash-from-users-but-the-2026-controversy-is-bigger-than-the-redesign/ | al migrar a los cursos nuevos, hubo quejas de palabras nunca vistas; Duolingo anunció «catch-up lessons» y pausó la migración (confianza media) |
| D16 | sin fecha (vista el 2026-12-03) | https://theatlasheart.com/duolingo-review/ | al final de cada unidad, un repaso de todo lo aprendido en ella, que hay que hacer para pasar a la siguiente; en el camino reemplaza al «checkpoint» del árbol (D1). Lo confirma a medias el blog (D6: los desafíos legendarios van al final de cada unidad). Confianza media |

Qué significa para Políglota:

- **Sigue al día**: varias pasadas antes de abrir lo siguiente, el repaso dentro de la lección, la dificultad a la
  medida y el aviso de ejercicio difícil. La habilidad por pista equivale a la v1; la v2 sigue fuera por la misma
  razón de antes.
- **Ya coincide sin haberlo copiado**: un error no corta el avance (sin vidas se sigue con lo que falta, con todas
  las vidas), que es el porqué de la Energía; y lo jugado antes de las rondas no se volvió a cerrar, que es lo que
  a Duolingo le faltó al migrar (D15).
- **Lo que quedó atrás**: (1) las rondas 2 y 3 reusan los ejercicios del nivel, que son entre 6 y 10 (unos 7 de
  media; 226 de los 498 niveles tienen 6). Es justo lo que Duolingo corrigió en 2026 por repetitivo (D11): hace
  falta un banco más grande por nivel para que cada ronda saque otros. (2) Los difíciles como premio al cerrar una
  ronda limpia (D9). (3) Una tanda de recuerdo sin opciones al cierre (D13), de menor prioridad.
- **Lo que se hizo el mismo día**: el banco por nivel en las rondas, con 12 ejercicios en cada nivel común
  de las 29 pistas (el primer mundo ese día y los demás el siguiente); el desafío de 3 difíciles al cerrar una ronda limpia; y 5
  aciertos seguidos devuelven una vida, la idea de la Energía sin su límite diario.
- **No aplica**: la Energía como límite diario (no hay vidas globales ni cobro), el Duolingo Score (no hay una escala
  como el MCER para estas pistas) y las lecciones para ponerse al día (los ids no cambian, así que no hay migración).

## Lo que hace Duolingo

1. **Un nivel son varias lecciones** (D1, D6). El nodo del camino se llena de a poco (1/4, 2/4…) y el siguiente se
   abre al completarlo. Cada pasada vuelve sobre lo mismo.
2. **Dificultad creciente dentro del nivel** (D1). Primero ejercicios de reconocer (elegir), después de recordar y
   producir (escribir).
3. **Repaso metido en la lección** (D1). Un ejercicio de unas habilidades atrás, en un lugar al azar que no es el
   principio ni el final: lo viejo vuelve sin una sesión aparte.
4. **Dificultad a la medida** (D2, D3, D5). Un modelo estima la habilidad de la persona y la dificultad de cada
   ejercicio, predice la probabilidad de acertar y el generador elige los que están en el borde de lo que sabe.
   Cada respuesta corrige las dos cosas, como Elo. No publica la probabilidad que busca.
5. **Ejercicio difícil, dicho** (D4). Al que va bien le llegan algunos más difíciles, con un aviso.
6. **Saltar se gana** (D1). Para saltar hay que aprobar una prueba; Políglota ya lo tiene (la prueba de cada mundo).

## Modelo de datos inferido

```
Nivel del camino   lecciones hechas / lecciones del nivel
                   evidencia: D1 (5-6 lecciones por nivel), D6 (el nodo se llena)   confianza: alta
Habilidad          un número por persona (v1), un vector de 40 (v2), que se corrige con cada ejercicio
                   evidencia: D3                                                    confianza: alta
Dificultad         suma de la dificultad de los rasgos del ejercicio (tipo, contenido)
                   evidencia: D3                                                    confianza: alta
Objetivo           «justo en su nivel»: el número exacto no es público
                   evidencia: D2, D3                                                confianza: alta (que no se publica)
```

## Fuera de alcance

- La v2 de Birdbrain (una red recurrente entrenada con millones de personas): Políglota no tiene servidor que aprenda
  de todos, y la app funciona sin backend. Basta la v1: una habilidad por pista que se corrige en el navegador.
- Aprender la dificultad de cada ejercicio con los datos de todos: se estima con sus rasgos (tipo, lugar en la pista,
  jefe), como la v1 hacía con sus heurísticas.
- Cobrar por practicar, energía, vidas globales: `docs/DISEÑO.md` los deja fuera.

## Tamaño

Pantallas que cambian: nivel, cierre del nivel, mapa, práctica libre. Entidades: 2 campos opcionales en el progreso
(`mastery` en cada nivel y `ability` por pista), con su validación en el backend y su fusión entre dispositivos.
Partes difíciles: no volver a cerrar niveles que alguien ya tenía abiertos, la fusión, y no dar XP por repetir.
Tamaño: **M**.
