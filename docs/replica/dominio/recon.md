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
