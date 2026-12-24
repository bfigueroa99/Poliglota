# Recon: freeCodeCamp

Paso 1 del proceso `replica-*` (skill `replica-recon` de skillsf99). Como con Duolingo, el Invernadero, la Fábrica y
los sitios de práctica, **no** se clona el sitio: se llevan a Políglota las ideas que hacen funcionar a freeCodeCamp,
escritas de cero, con los textos, los proyectos y la identidad de la app (el panel de una nave, con Termi). Ningún
proyecto, enunciado, prueba ni nombre de freeCodeCamp pasa a la app.

Pedido: «Haz réplica a https://www.freecodecamp.org/, saca ideas e impleméntalas en la app».
Alcance: el ciclo central de freeCodeCamp que Políglota todavía no tiene: **aprender armando un proyecto paso a paso,
con pruebas en cada paso**, y **ganar una certificación verificable** al terminar un currículo.
Para: quienes juegan Políglota y quieren pasar de responder ejercicios a escribir programas.
Fecha: 2026-12-01.

## Fuentes

Solo páginas públicas, leídas una por una como las lee una persona (el sitio se dibuja con JavaScript: se abrieron en
un navegador, sin cuenta). Ningún código del sitio, ninguna API privada. Lo que se resume está con palabras propias.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| 1 | portada | https://www.freecodecamp.org/ | la promesa («aprende gratis, arma proyectos, gana certificaciones»), testimonios, el currículo recomendado, el reto del día, preguntas frecuentes: «para cada certificación hay que armar sus proyectos y pasar todas sus pruebas» |
| 2 | currículo | https://www.freecodecamp.org/learn | las certificaciones como columna del currículo, el reto del día y su archivo, el currículo de entrevistas |
| 3 | certificación de JavaScript | https://www.freecodecamp.org/learn/javascript-v9/ | la estructura: módulos con «0 de 101 pasos», y dentro de cada uno, en orden: teoría, **taller**, **lab**, **repaso** y **quiz**; cinco **proyectos de certificación** repartidos y un **examen** al final. Para la certificación: los cinco proyectos y el examen |
| 4 | un paso de un taller | https://www.freecodecamp.org/learn/javascript-v9/workshop-greeting-bot/step-1 | instrucciones a la izquierda, editor y consola a la derecha; «Check Your Code» (también Ctrl+Enter); con un error, la pista de la prueba que falla y lo que imprimió el código; al pasar, «Congratulations. Your code passes», el avance del taller («0 % complete») y «Submit and continue» |
| 5 | el paso 2 del mismo taller | https://www.freecodecamp.org/learn/javascript-v9/workshop-greeting-bot/step-2 | el código de partida de un paso es el del paso anterior ya resuelto: el programa crece de a una línea |
| 6 | un lab | https://www.freecodecamp.org/learn/javascript-v9/lab-javascript-trivia-bot/lab-javascript-trivia-bot | un proyecto sin guía: «cumple las historias de usuario y pasa todas las pruebas»; las historias y quince pruebas numeradas, todas «Waiting» hasta correr el código |
| 7 | un quiz | https://www.freecodecamp.org/learn/javascript-v9/quiz-javascript-variables-and-data-types/quiz-javascript-variables-and-data-types | veinte preguntas de opción múltiple; se aprueba con dieciocho |
| 8 | el examen | https://www.freecodecamp.org/learn/javascript-v9/exam-javascript-certification/exam-javascript-certification | el examen de la certificación es gratis y se rinde en una aplicación aparte |
| 9 | el reto del día | https://www.freecodecamp.org/learn/daily-coding-challenge/12-01 | una función corta con cinco pruebas, en JavaScript o Python |
| 10 | el archivo del reto | https://www.freecodecamp.org/learn/daily-coding-challenge/archive | un calendario por mes con el número del reto, su título y si se aprobó |
| 11 | un perfil público | https://www.freecodecamp.org/quincylarson | racha actual y más larga, puntos totales, un mapa de actividad de seis meses, las certificaciones y una línea de tiempo de lo completado con su fecha y su solución |

No se pudo leer: la página de un certificado (sin una cuenta con certificaciones, la dirección vuelve a la portada) y
los ajustes (piden cuenta). De ellos se anota lo que dice la portada («certificaciones verificables») y nada más.

## Ciclo central

**Lees una idea, la usas enseguida en un programa que crece y las pruebas te dicen si ya está.** Un taller guía cada
paso (una o dos líneas nuevas por paso); el lab que viene después pide lo mismo sin guía, solo con las historias de
usuario y sus pruebas. Al final de un currículo, los proyectos y el examen dan una certificación que otra persona
puede comprobar.

Lo que Políglota ya tenía de esto: las lecciones cortas con ejercicios (la teoría y el quiz), la guía de cada mundo
(el repaso), el reto del día, la racha y su calendario, un editor de código con JavaScript, TypeScript y Python que
corren en el navegador (los puzzles de programar) y el Banco de pruebas (una función contra pruebas). Lo que no
tenía: **un programa que se arma paso a paso** y **una certificación**.

## Pantallas

| ID | pantalla | cómo se llega | para qué | componentes | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | currículo de una certificación | la lista del currículo | ver el camino y seguir | módulos con «n de m pasos», bloques con su tipo (teoría, taller, lab, repaso, quiz, proyecto, examen) y su estado | sin empezar, a medias, aprobado |
| S02 | paso de un taller | el bloque del taller | escribir el cambio del paso | instrucciones, editor con el código de partida, consola, «Comprobar», pista de la prueba que falla, avance del taller | sin tocar, con error, aprobado (con «Enviar y seguir») |
| S03 | lab | el bloque del lab | armar el proyecto sin guía | historias de usuario, pruebas numeradas, editor, consola | pruebas esperando, algunas pasan, todas pasan |
| S04 | quiz | el bloque del quiz | comprobar lo aprendido | veinte preguntas, el mínimo para aprobar | sin responder, aprobado, reprobado |
| S05 | examen de la certificación | el final del currículo | rendir la certificación | aviso, aplicación aparte | — |
| S06 | certificado | el perfil o un enlace | mostrar y comprobar la certificación | nombre, certificación, fecha, enlace de verificación (no verificado) | — |
| S07 | reto del día y su archivo | el currículo | una función por día | enunciado, pruebas, editor; calendario del mes | sin aprobar, aprobado |
| S08 | perfil público | la dirección del usuario | mostrar el avance | racha actual y más larga, puntos, mapa de actividad, certificaciones, línea de tiempo | sin certificaciones, con certificaciones |

## Flujos

```
F01 Armar un programa en un taller
    S01 elegir el taller -> S02 paso 1: leer, escribir, Comprobar -> pasa -> Enviar y seguir -> paso 2 (el código
    de partida es el del paso 1) -> ... -> último paso -> el taller queda completo
    clics del camino feliz por paso: 2 (Comprobar, seguir), o Ctrl+Enter y seguir
    borde: el código no corre (error de sintaxis), pasa una prueba y otra no, se borra todo (reiniciar el paso)
F02 Hacer el lab sin guía
    S03 leer las historias -> escribir -> Comprobar -> ver qué pruebas pasan -> corregir -> todas pasan
F03 Rendir la certificación
    S01 terminar los proyectos -> S05 el examen -> aprobado -> S06 el certificado con su enlace
    borde: el examen reprobado (se vuelve a rendir más adelante), faltan proyectos (el examen no se abre)
F04 Comprobar un certificado ajeno
    un enlace -> S06 -> el certificado existe (de quién, de qué y cuándo) o no existe
```

## Componentes

Bloque con tipo y estado, barra de avance de un taller, instrucciones en markdown, editor de código, consola, lista de
pruebas numeradas con ✓ / ✗ y su pista, botón Comprobar con Ctrl+Enter, aviso de aprobado con «seguir», historias de
usuario, cuestionario de opción múltiple con mínimo para aprobar, certificado con enlace de verificación.

Políglota ya tiene el editor (`puzzles/codigo/CodeEditor.tsx`, con Ctrl+Enter), la consola, el worker que corre
JavaScript, TypeScript y Python (`puzzles/codigo/`), el mini-markdown, los bloques de código resaltados y el
reproductor de ejercicios con todas las clases de pregunta (`screens/Player.tsx`).

## Modelo de datos inferido

```
Taller        id, título, lenguaje, pasos (instrucciones, código de partida, pruebas con su texto y su pista)
              evidencia: S02 y fuentes 4 y 5 · confianza: alta
Lab           id, título, historias de usuario, pruebas, código de partida (vacío)
              evidencia: S03 y fuente 6 · confianza: alta
Avance        persona, bloque, pasos completados, fecha; el código de cada paso
              evidencia: «n de m pasos» en S01 · confianza: media (el código guardado es una suposición: se ve que
              vuelve al abrir el paso en el mismo navegador)
Examen        certificación, preguntas, mínimo para aprobar, intentos
              evidencia: S04 (el quiz: 18 de 20), S05 · confianza: media (el examen de verdad no se pudo ver)
Certificado   persona, certificación, fecha, código o dirección para verificarlo
              evidencia: la portada («verificables») y S08 · confianza: media
```

En Políglota: un taller y un lab son datos en TypeScript (`frontend/src/workshops/`), como las katas del Banco; el
avance es un campo nuevo del progreso, `Progress.workshops`, que el backend valida y fusiona entre dispositivos; el
código de cada paso queda en el navegador; el examen y el certificado son `Progress.exams` y `Progress.certificates`,
y la verificación es un modelo nuevo del backend con su código público.

## Lo que no se lleva

| qué | por qué |
| --- | --- |
| Los talleres, labs, enunciados, pruebas y preguntas de freeCodeCamp | son suyos: aquí todo es propio y en la nave |
| HTML y CSS dibujados en la página (los talleres de diseño web) | pide dibujar el HTML del jugador en la página: queda abierto, como el diseño para replicar de los sitios de práctica |
| El examen en una aplicación aparte que vigila la pantalla | Políglota corre en el navegador y no vigila a nadie: el examen se rinde en la app, con un compromiso de honestidad |
| Videos de teoría y el foro («pedir ayuda») | piden una comunidad y moderación (no-meta de `docs/DISEÑO.md`) |
| Donaciones, la tienda de ropa, los cursos de inglés y de otros idiomas | fuera del alcance de una app para aprender a programar jugando |
| El perfil *público* con su línea de tiempo (la línea de tiempo en el perfil propio sí está: «Lo que terminaste», #314) | el perfil de Políglota es de cada uno; un certificado sí se puede mostrar con su enlace |
| Agregar el certificado a LinkedIn | es de una empresa ajena: el certificado trae su enlace y un texto para copiar |

## Tamaño

Una sección nueva (Talleres) con su reglamento, su contenido (cuatro talleres y dos labs en JavaScript y Python) y un
corredor de pruebas sobre el worker que ya existe; un modo nuevo del reproductor (el examen); una pantalla de
certificación con su certificado; un modelo y tres rutas del backend. Tamaño **M**.

Lo difícil:

1. **Probar un paso sin ver el código como texto**: las pruebas tienen que mirar lo que el programa hace (lo que
   imprime, lo que valen sus variables, lo que devuelven sus funciones), en JavaScript y en Python, desde el mismo
   worker que ya corre los puzzles.
2. **Que el contenido no se rompa**: cada paso tiene que fallar con su código de partida y pasar con su solución, y
   la solución de un paso es la partida del siguiente. Lo revisa una prueba que corre todos los talleres.
3. **Un certificado que se pueda comprobar sin creerle al navegador entero**: el servidor solo lo emite si el
   progreso que tiene guardado cumple los requisitos, y la verificación pública muestra solo el nombre elegido, la
   certificación y la fecha.

Siguiente paso: `architecture.md`.
