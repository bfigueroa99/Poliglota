# Recon: sitios para practicar programación

Paso 1 del proceso `replica-*` (skill `replica-recon` de skillsf99). Como con el Invernadero y la Fábrica, **no** se
clona un sitio: se llevan a Políglota las ideas que funcionan en los sitios de práctica más usados, escritas de cero y
con la identidad de la app (el panel de una nave, con Termi). Las otras carpetas de `docs/replica/` son procesos
anteriores (las mecánicas de Duolingo, el Invernadero y la Fábrica).

Alcance: lo que hace que en esos sitios se practique **escribiendo código**, que es lo que Políglota todavía no tenía
en sus pistas: una función que pasa (o no) un banco de pruebas, y un acertijo cuya respuesta sale de correr tu propio
programa sobre tu propia entrada. Como tipos nuevos de la sección Puzzles, en cualquier lenguaje.
Para: quienes juegan Políglota y ya saben lo básico de una pista.
Fecha: 2026-12-01 (el mismo día en que empieza el calendario de diciembre de uno de los sitios).

El pedido llegó como una captura de una conversación que recomendaba los sitios por objetivo: algoritmos y
entrevistas (LeetCode, HackerRank), dominar un lenguaje (Exercism, Codewars), programación competitiva (Codeforces,
AtCoder), lógica y matemática (Project Euler), algo más entretenido (CodinGame, Frontend Mentor) y el calendario de
diciembre (Advent of Code).

## Fuentes

Solo páginas públicas, leídas como las lee una persona; ningún código de los sitios, ninguna API privada, ninguna
cuenta. Lo que se resume está con palabras propias.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| 1 | Advent of Code, «About» | https://adventofcode.com/about | dos partes por día, la segunda se abre con la primera; la entrada es de cada persona; se resuelve en cualquier lenguaje |
| 2 | Advent of Code, tabla | https://adventofcode.com/leaderboard | la edición 2026 no tiene tabla global (desde 2025) y dura 12 días, del 1 al 12 de diciembre |
| 3 | recapitulación de Scala | https://scala-lang.org/blog/2026/02/12/advent-of-code-recap.html | cómo la vivió una comunidad de un lenguaje |
| 4 | Codewars, después de resolver | https://docs.codewars.com/getting-started/kata-solved | ver las soluciones de otros al terminar |
| 5 | Codewars, soluciones | https://docs.codewars.com/concepts/kata/solutions/ | los votos «buenas prácticas» e «ingeniosa»; desbloquear las soluciones sin resolver renuncia a lo que se ganaría |
| 6 | Codewars, rangos | https://docs.codewars.com/gamification/ranks/ | los rangos por kyu y que resolver la misma kata en otro lenguaje cuenta para ese lenguaje |
| 7 | Exercism, interfaz del analizador | https://github.com/exercism/docs/blob/main/building/tooling/analyzers/interface.md | comentarios automáticos sobre la solución, que no bloquean |
| 8 | Exercism, corredor de pruebas | https://hexdocs.pm/exercism_test_runner | las pruebas se corren solas y el resultado dice cuál falló |
| 9 | LeetCode, ayuda: tiempo límite | https://support.leetcode.com/hc/en-us/articles/360011883714-What-is-the-difference-between-Time-Limit-Exceeded-TLE-and-Timeout | «Time Limit Exceeded»: un bucle infinito o un algoritmo demasiado lento |
| 10 | guía de LeetCode | https://labuladong.online/en/algo/intro/leetcode/ | «Run» prueba los ejemplos, «Submit» todas las pruebas ocultas |
| 11 | Project Euler en Wikipedia | https://en.wikipedia.org/wiki/Project_Euler | solo se entrega la respuesta; el foro de cada problema se abre al resolverlo |
| 12 | Codeforces, blogs | https://codeforces.com/blog/entry/97177 | rondas cronometradas con penalización; los tiempos límite por prueba |

No se leyó: las páginas de ayuda de HackerRank, CodinGame y Frontend Mentor (se tomó de ellas solo lo que dicen sus
portadas públicas, y de CodinGame lo que ya estaba en `docs/replica/invernadero/recon.md`).

## Ciclo central de cada sitio

| sitio | ciclo central | lo que Políglota ya tenía |
| --- | --- | --- |
| LeetCode | lees el enunciado con ejemplos y restricciones, escribes una función, la pruebas con los ejemplos, la envías y el juez dice Aceptada, Respuesta equivocada (con el caso), Error o Tiempo límite | nada parecido: los ejercicios se corrigen sin ejecutar código |
| HackerRank | lo mismo, más guiado y por lenguaje; la entrada llega por la entrada estándar | idem |
| Exercism | una pista por lenguaje con conceptos; cada ejercicio trae sus pruebas; un analizador comenta la solución; mentoría humana | las pistas por lenguaje con mundos y niveles |
| Codewars | katas por rango (8 kyu a 1 kyu); al resolver ves cómo lo hicieron otros, con votos; resolver en otro lenguaje cuenta | la XP y los logros |
| Codeforces / AtCoder | rondas cronometradas con problemas de A a F, penalización por envío fallido y rating | el ranking semanal |
| Project Euler | un problema matemático, cualquier lenguaje, solo se entrega el número | nada |
| CodinGame | programar un bot en un juego | el Invernadero y la Fábrica |
| Frontend Mentor | un diseño que se replica en HTML y CSS | nada |
| Advent of Code | cada día de diciembre un acertijo en dos partes con una entrada propia; se corre en cualquier lenguaje y se entrega la respuesta | el reto del día (sin código) |

## Pantallas (de las referencias, las que importan para el alcance)

| ID | pantalla | cómo se llega | para qué | componentes | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | problema con editor (LeetCode, HackerRank, Codewars, Exercism) | la lista de problemas | resolver | enunciado, ejemplos, restricciones, etiquetas, dificultad, editor con lenguaje, Probar / Enviar, resultados por prueba | sin tocar, probando, aceptada, respuesta equivocada (entrada, esperado, obtenido), error con su línea, tiempo límite |
| S02 | soluciones (Codewars, el foro de Project Euler, la explicación de LeetCode) | al resolver, o renunciando | aprender de otras formas | lista de soluciones con votos, explicación con complejidad | bloqueada, abierta |
| S03 | comentarios automáticos (Exercism) | junto a la solución | mejorar el estilo | comentarios con su tipo (sugerencia, informativo) | sin comentarios, con comentarios |
| S04 | calendario (Advent of Code) | la portada del evento | ver qué días hay | doce casillas, una por día, con sus estrellas | bloqueado hasta su día, abierto, con una o dos estrellas |
| S05 | acertijo del día (Advent of Code, Project Euler) | una casilla | resolver | enunciado con un ejemplo, enlace a tu entrada, campo de respuesta, la segunda parte que aparece después | parte 1, parte 2, resuelto, respuesta equivocada |
| S06 | ronda (Codeforces, AtCoder) | la lista de rondas | competir | reloj, problemas A a F, tabla | antes, durante, después |
| S07 | diseño para replicar (Frontend Mentor) | la lista de retos | maquetar | capturas del diseño, archivos de partida | — |

## Flujos

```
F01 Resolver un problema con pruebas (LeetCode, Codewars, Exercism, HackerRank)
    S01 leer -> escribir la función -> Probar (los ejemplos) -> Enviar (las pruebas ocultas) -> aceptada -> S02
    clics del camino feliz: 2 (Probar y Enviar); el envío fallido muestra el caso que falló
    borde: la función se llama distinto, devuelve otro tipo, lanza un error, nunca termina, es correcta pero lenta
F02 Rendirse y aprender (Codewars)
    S01 -> desbloquear soluciones -> S02; ya no se gana lo de esa kata
F03 Acertijo del día (Advent of Code, Project Euler)
    S04 elegir el día -> S05 leer -> bajar la entrada -> correr tu programa donde quieras -> escribir la respuesta
    -> parte 2 -> otra respuesta -> dos estrellas
    clics del camino feliz: 4 (el día, la entrada, enviar, enviar)
    borde: respuesta equivocada (y una espera antes de volver a intentar), el día todavía no se abre
F04 Ronda (Codeforces, AtCoder)
    S06 entrar -> resolver A, B, C contra el reloj -> la tabla
```

## Componentes

Enunciado con ejemplos (bloques de código), restricciones (lista), etiquetas (fichas), dificultad, selector de
lenguaje, editor de código, botones Probar / Enviar, resultado por prueba (✓ / ✗ con entrada, esperado y obtenido),
consola, soluciones con su etiqueta y explicación, comentarios del analizador, calendario de casillas, campo de
respuesta, bloque de entrada para copiar o bajar.

Políglota ya tiene casi todos: el editor de código y el selector de lenguaje de los juegos de programar
(`puzzles/codigo/`), la consola, los bloques de código resaltados, las fichas y la dificultad de la sección Puzzles.

## Modelo de datos inferido

```
Problema    id, título, dificultad, enunciado, ejemplos, restricciones, etiquetas, firma de la función por lenguaje,
            pruebas (visibles y ocultas), soluciones
            evidencia: S01 y S02 · confianza: alta
Envío       problema, lenguaje, código, veredicto (aceptada | respuesta equivocada | error | tiempo límite), caso que falló
            evidencia: S01, fuente 9 y 10 · confianza: alta
Acertijo    día, enunciado de cada parte, ejemplo, generador de entradas, respuesta de cada parte
            evidencia: S05, fuente 1 · confianza: media (el generador es una suposición: solo se ve que cada persona
            tiene la suya)
Avance      persona, problema, estrellas o partes resueltas, fecha
```

En Políglota todo esto ya tiene dónde vivir: un problema es un puzzle de la sección (`puzzles/types.ts`) y el avance
es `Progress.puzzles` (`tipo/id → { stars, at }`), que el backend valida y fusiona entre dispositivos.

## Lo que no se lleva

| qué | por qué |
| --- | --- |
| Los problemas, enunciados, nombres y la historia de cada sitio | son suyos: aquí todo es propio y en la nave |
| Mentoría humana (Exercism), foros y discusiones | piden una comunidad y moderación; Políglota no tiene red social (no-meta de `docs/DISEÑO.md`) |
| Soluciones de otras personas con votos (Codewars) | lo mismo; en su lugar, soluciones de referencia con su etiqueta y su idea |
| Etiquetas por empresa y planes pagos (LeetCode) | datos ajenos y pagos (no-meta) |
| Rating y rondas en vivo contra otras personas (Codeforces, AtCoder) | presionan a jugar por la razón equivocada (no-meta); queda como «a decidir» la ronda contra el reloj en solitario |
| Diseños para replicar (Frontend Mentor) | necesita un HTML del jugador dibujado en la página y compararlo con una imagen; queda como idea abierta |
| La espera después de una respuesta equivocada (Advent of Code) | aquí ya cuesta una estrella, que es lo que desalienta adivinar |
| Correr el código en un servidor (todos) | el backend de Políglota solo guarda progreso: el código corre en el navegador del jugador o en su computador |

## Tamaño

Dos tipos nuevos de puzzles (8 problemas con pruebas y 12 acertijos de diciembre), un juez en el worker que ya existe,
dos pantallas que se montan sobre la de los puzzles. Tamaño **M**.

Lo difícil:

1. **Saber que una solución es lenta sin congelar la página**: el código corre en un worker; la prueba grande va en
   una corrida aparte con su propio tope, y el tope corta el worker.
2. **Comparar lo que devuelve Python con lo que espera la prueba**: tuplas contra listas, `True` contra `1`; todo
   pasa por JSON y se compara igual en los dos lenguajes.
3. **Entradas propias sin servidor**: un generador por acertijo con una semilla de cada dispositivo, y la respuesta
   se calcula ahí mismo con la solución de referencia.

Siguiente paso: `architecture.md`.
