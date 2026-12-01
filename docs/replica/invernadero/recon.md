# Recon: juegos de programar un robot en una grilla (referencia: un juego de Steam del género)

Paso 1 del proceso `replica-*` (skill `replica-recon` de skillsf99), adaptado a lo que se pidió: **no** se clona una
app, se agrega a Políglota un juego **original** del mismo género. (La carpeta de arriba, `docs/replica/`, es otro
proceso: las mecánicas de Duolingo.) El recon sirve para saber qué esperan quienes
juegan este tipo de juegos y qué les molesta. No sirve para copiar nada.

Alcance: el ciclo central del género (programar un robot que trabaja una grilla, verlo correr y optimizar su
código), como un tipo nuevo de la sección Puzzles, que se pueda programar en **cualquier lenguaje**.
Para: quienes juegan Políglota y aprenden a programar.
Fecha: 2026-12-01.

## Fuentes

Solo fuentes públicas, leídas como las lee una persona: sin descargar el juego, sin leer su código, sin bucles de
descarga. Lo que se resume aquí está escrito con palabras propias; las citas de jugadores son textuales y tienen su
enlace.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| 1 | página de Steam | https://store.steampowered.com/app/2060160/ | la propuesta, las fechas (acceso anticipado en 2023, 1.0 en 2025), las tablas de Steam, el código guardado como archivos `.py` |
| 2 | noticia de la 1.0 en Steam | https://store.steampowered.com/news/app/2060160/view/521978797993492536 | solo el titular (varios drones, árbol de desbloqueos nuevo); el cuerpo no cargó |
| 3 | wiki de la comunidad | https://thefarmerwasreplaced.wiki.gg/wiki/Unlocks | los desbloqueos, sus costos y cómo crecen |
| 4 | wiki | https://thefarmerwasreplaced.wiki.gg/wiki/Operation_Costs | el modelo de tiempo |
| 5 | wiki | https://thefarmerwasreplaced.wiki.gg/wiki/Debug | la interfaz, la depuración, los primeros minutos |
| 6 | wiki | https://thefarmerwasreplaced.wiki.gg/wiki/Leaderboard | las tablas de tiempos |
| 7 | wiki | https://thefarmerwasreplaced.wiki.gg/wiki/Entities | cómo funciona el mundo |
| 8 | reseñas negativas de Steam | https://steamcommunity.com/app/2060160/negativereviews/?browsefilter=toprated | las quejas |
| 9 | reseñas positivas de Steam | https://steamcommunity.com/app/2060160/positivereviews/?browsefilter=toprated | lo que gusta |
| 10 | hilo de Steam | https://steamcommunity.com/app/2060160/discussions/0/682988284250467997/ | los problemas con varios drones |
| 11 | PCGamesN | https://www.pcgamesn.com/the-farmer-was-replaced/out-now-learn-to-code | cómo lo presentó la prensa en la 1.0 |

No se pudo leer: Reddit (la herramienta de lectura no llega), steamdb y gamespress (403).

## Ciclo central

Escribes código, el robot lo corre en la grilla y junta recursos en un tiempo simulado; cada acción cuesta tiempo, y
lo que juntas abre más cosas que usar. Al final el juego consiste en que el mismo trabajo tome menos tiempo.

## Pantallas (de la referencia)

| ID | pantalla | cómo se llega | para qué | componentes | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | el mundo | siempre de fondo | ver al robot trabajar | grilla, robot, plantas, cámara | quieto, corriendo |
| S02 | ventana de código | una por archivo | escribir y correr | editor, Ejecutar/Detener, Paso, puntos de quiebre, valores al pasar el mouse | editando, corriendo, en pausa, con aviso |
| S03 | salida | junto al código | ver lo que imprime y los errores | consola | vacía, con líneas, con error |
| S04 | documentación | menú | aprender cada función | índice, páginas, búsqueda | una página nueva por desbloqueo |
| S05 | desbloqueos | botón arriba a la derecha | gastar recursos | árbol con costos y niveles | bloqueado, disponible, comprado |
| S06 | menú principal | Esc | guardar, cargar, opciones | ranuras de guardado | — |

## Flujos

```
F01 Primer programa
    S02 escribir una orden -> Ejecutar -> S01 el robot actúa -> S03 la salida
    clics del camino feliz: 2 (escribir y Ejecutar)
F02 Aprender una orden nueva
    S05 desbloquear -> S04 leer su página -> S02 usarla
F03 Recorrer la grilla
    S02 bucles anidados con el tamaño de la grilla -> S01
F04 Sembrar, esperar y cosechar
    S02 sembrar, preguntar si está madura, cosechar -> S01
F05 Depurar
    S02 imprimir, pausar, avanzar de a un paso -> S03
F06 Optimizar
    S02 medir el tiempo usado -> cambiar el algoritmo -> volver a correr
F07 Programar en un editor externo
    abrir la carpeta de guardado -> editar en otro editor -> el juego recarga el archivo
```

## Mecánicas, en lo funcional

- **Lenguaje**: un subconjunto de Python que se va abriendo de a poco (bucles, condiciones, variables, funciones,
  listas, diccionarios).
- **Tiempo**: actuar cuesta mucho más que mirar o calcular; fallar una acción cuesta poco. La puntuación es el tiempo
  simulado, no el del reloj.
- **Mundo**: una grilla que crece con los desbloqueos; plantas que maduran con el tiempo; tipos de suelo; agua que
  acelera el crecimiento.
- **Progresión**: un árbol de desbloqueos pagado con lo cosechado, con costos que crecen mucho.
- **Varios robots** al final, que comparten el inventario.

## Lo que gusta y lo que molesta (fuentes 8 y 9)

Gusta:

- Enseña a quien nunca programó: «Had no experience with coding at all when I first played. The game taught me
  almost everything I needed to know to get through it.»
- Cada cultivo es un problema clásico de computación: «These crops grow in particular ways that lead to classic
  computer science problem solving»
- Premia el código eficiente: «rewards you for clever, efficient code.»

Molesta:

- La dificultad salta: «The tutorial stops being helpful, or a tutorial far too soon.»
- Falta documentación: «Game has absent manual - there is litterly no manual on how to write code»
- Los errores pasan en silencio: «Leaving off parentheses for a function does not throw an error»
- La mitad del juego se vuelve idle: «it quickly turns into an idle game where you write one piece of code (or use
  someone elses)»
- El editor pierde cambios: «all my changes got deleted»
- El agua casi no importa: «water and fertilizer didn't really matter in the current balancing»

## Modelo de datos inferido (lo que usa el nuestro)

```
Bahía      ancho, alto, casillas (piso, cultivo, edad, agua, plaga), muelle
           evidencia: S01, fuente 7 · confianza: alta (es el género, no la referencia)
Robot      posición, tanque de agua, batería gastada
Corrida    lista de acciones, estado (corriendo, ganada, sin batería)
           evidencia: fuentes 4 y 6 · confianza: media
```

## Matriz de funciones

Ver `features.csv`. Debe: 11, debería: 7, podría: 6, fuera (`skip`): 6. Las filas que la referencia no tiene
(`original = no`) no entran en el puntaje de `parity.py`.

## Fuera de alcance (no se puede o no se debe tomar)

- El título, los nombres, el robot con sombreros, el arte 3D, las bromas cosméticas y los nombres exactos de su API.
- Sus puzzles característicos, tal como están diseñados: los cactus que se ordenan, las calabazas que se funden, el
  girasol de más pétalos, el laberinto que crece de un arbusto, el juego de la serpiente, los cultivos que piden
  compañía. El nuestro tiene los suyos (ver `architecture.md`).
- Sus tablas de costos y sus números de tiempo.
- El árbol de desbloqueos pagado con recursos: en Políglota todos los puzzles están abiertos desde el comienzo
  (`docs/DISEÑO.md`, «Sin bloqueo»), y lo que se gana es XP y estrellas.
- Las tablas de tiempos en línea: el ranking de Políglota es semanal y por XP.

Lo que sí es del género y vale usar: un robot en una grilla que se mueve, siembra y cosecha; acciones que cuestan
tiempo; mirar gratis o casi gratis; las órdenes que aparecen de a poco; puntuar por el tiempo simulado.

## Tamaño

Pantallas 1 (el puzzle, dentro de la sección Puzzles), flujos 7, entidades 3. Lo difícil: correr cualquier lenguaje
sin servidor, que la corrida se pueda verificar, y que Python funcione sin conexión. Tamaño: M.
