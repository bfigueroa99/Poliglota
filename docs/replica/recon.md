# Recon: Duolingo (web y móvil)

Alcance: el ciclo de constancia y dominio de Duolingo (camino, lecciones, vidas, XP, meta diaria, racha, misiones,
desafío del mes, legendario, guía, práctica, ligas), para llevar **su funcionamiento** a Políglota. No el contenido
de idiomas, ni la marca, ni el arte, ni los textos: Políglota ya tiene los suyos.
Para: Políglota (aprender Vim, mecanografía, IA y lenguajes de programación).
Fecha: 2026-11-30. Hecho con la skill `replica-recon` de skillsf99.

Reglas que se siguieron: solo páginas públicas, leídas una por una; nada de iniciar sesión, leer el código de la app
ni llamar a sus APIs internas; ninguna captura del original entra a Políglota.

## Fuentes

Confianza: **alta** = blog oficial de Duolingo; **media** = Wikipedia, prensa o el análisis de Deconstructor of Fun;
**baja** = guías de terceros o capturas. El centro de ayuda (`support.duolingo.com` → `duolingo.com/help`) es una
página que arma JavaScript sin texto: no se usó. La wiki de Fandom pidió un desafío de Cloudflare: no se leyó.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| S1 | blog oficial, jul 2025 | https://blog.duolingo.com/duolingo-energy/ | reglas de la energía |
| S2 | blog oficial, dic 2024 | https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo | vidas, bienvenida, prueba de nivel |
| S3 | blog oficial, may 2022 | https://blog.duolingo.com/new-duolingo-home-screen-design/ | camino, guía, legendario |
| S4 | blog oficial, 2020 | https://blog.duolingo.com/improving-the-streak | racha separada de la meta diaria |
| S5 | blog oficial, 2023 | https://blog.duolingo.com/how-to-keep-your-streak-on-vacation | 2 protectores, tienda |
| S6 | blog oficial, 2022 | https://blog.duolingo.com/tips-for-maintaining-streak | lección de 5 minutos, apuesta |
| S7 | Wikipedia | https://en.wikipedia.org/wiki/Duolingo | ligas de 30, críticas |
| S9 | blog oficial, dic 2025 | https://blog.duolingo.com/ways-to-practice-in-duolingo | XP por nivel, legendario (40 XP), repaso (5 XP): al tocar un nodo terminado, «una lección corta de repaso» con lo mismo, o el legendario (releída el 2026-12-03) |
| S10 | blog oficial, 2024 | https://blog.duolingo.com/time-spent-learning-well/ | misiones, desafío del mes por misiones |
| S12 | blog oficial, dic 2025 | https://blog.duolingo.com/product-highlights/ | cambios de 2025 |
| S13 | prensa (Android Authority), oct 2025 | https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/ | quejas sobre la energía |
| S14 | prensa (Android Authority), abr 2025 | https://www.androidauthority.com/reasons-give-up-duolingo-streak-3543009/ | quejas sobre la racha |
| S15 | blog oficial, feb 2026 | https://blog.duolingo.com/guide-to-duolingo-practice-hub/ | práctica |
| S16 | prensa (Kotaku), jun 2023 | https://kotaku.com/duolingo-app-cheats-hacks-leagues-xp-why-duohacker-1850506482 | trampas en las ligas |
| S17 | prensa (Android Authority), jun 2026 | https://www.androidauthority.com/duolingo-xp-boost-ux-trap-3674572/ | el «boost» con reloj empieza en el acto |
| S18 | blog oficial, 2022 | https://blog.duolingo.com/friends-quests/ | misiones con amigos |
| S19 | blog oficial, 2022 | https://blog.duolingo.com/how-duolingo-streak-builds-habit | protectores, hitos |
| S20 | prensa (NBC News), ago 2022 | https://www.nbcnews.com/tech/tech-news/duolingos-update-redesign-luis-von-ahn-interview-rcna44655 | quejas por el camino lineal |
| S21 | análisis (Deconstructor of Fun) | https://duolingo.deconstructoroffun.com/mechanics/streaks | fuentes de protectores, hitos |
| S23 | blog oficial, 2017 | https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals | amuleto de fin de semana, apuesta |
| S25 | blog oficial, ago 2024 | https://blog.duolingo.com/friend-streak/ | rachas con amigos |
| S26 | blog oficial, may 2023 | https://blog.duolingo.com/duolingo-leagues-leaderboards/ | ligas, torneo |
| S27 | catálogo de capturas | https://screensdesign.com/apps/duolingo-language-lessons/ | cierre de lección, bienvenida |
| S29 | análisis (Deconstructor of Fun) | https://duolingo.deconstructoroffun.com/mechanics/leagues | ascensos por división |
| S30 | blog oficial, dic 2023 | https://blog.duolingo.com/achievement-badges | logros |
| S31 | análisis (Choice Hacking), may 2023 | https://www.choicehacking.com/2023/05/25/how-duolingo-used-psychology-to-make-learning-addictive/ | meta de racha al empezar: 7, 14, 30 o 50 días, después de la meta diaria (vista el 2026-12-03) |
| S32 | prensa (Android Authority), jun 2026 | https://androidauthority.com/duolingo-revive-broken-streak-event-3673004/ | en junio de 2026, una racha cortada de 30 días o más se recuperaba gratis con 3 lecciones seguidas; fuera de eso, reparar cuesta gemas |

## El ciclo central

Una lección corta al día sobre un camino que avanza solo: cada lección da XP, sostiene la racha y suma a las misiones
del día; la constancia se premia (protectores, insignia del mes) y el dominio también (legendario).

## Pantallas

| ID | pantalla | cómo se llega | para qué | piezas | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | Camino | inicio | elegir lo que sigue | unidades, niveles (nodos), guía, cofres, legendario | bloqueado, actual, terminado, legendario |
| S02 | Lección | tocar un nivel | ejercicios con corrección | barra de avance, vidas o energía, pie de corrección | correcto, incorrecto, sin vidas |
| S03 | Cierre de la lección | terminar | celebrar | XP, precisión, tiempo, racha, misiones | perfecta, con errores |
| S04 | Misiones | pestaña | las tres del día y el desafío del mes | barras, cofres, insignia | vacía, a medias, cumplida |
| S05 | Racha | tocar la llama | constancia | calendario, protectores, hitos | activa, cubierta por protector, perdida |
| S06 | Ligas | pestaña | competencia semanal | tabla de 30, zonas de ascenso y descenso | sin liga (perfil privado) |
| S07 | Perfil | pestaña | estadísticas y logros | XP total, racha, liga, logros | |
| S08 | Práctica | pestaña | repasar errores y palabras | errores, práctica personalizada | sin nada que repasar |
| S09 | Tienda | pestaña | gastar gemas | protectores, recargas, boosts | sin gemas |
| S10 | Bienvenida | primera vez | curso, motivo, meta, prueba de nivel | | |
| S11 | Guía de la unidad | botón en la cabecera de la unidad | consejos de la unidad | | |

## Flujos

```
F01 Alguien nuevo empieza
    S10 curso -> motivo -> meta diaria -> desde cero o prueba de nivel -> S02
    edge: la prueba no se puede deshacer
F02 Lección del día
    S01 -> S02 -> S03 (XP, precisión, tiempo) -> S01
    edge: sin vidas a mitad de la lección; error en el último ejercicio
F03 Misiones del día
    S02/S03 suman -> S04 cofre por misión -> las tres: premio (boost de XP)
    edge: el día cambia a mitad de una lección
F04 Racha con protector
    un día sin jugar -> el protector se gasta solo -> S05 muestra el día cubierto
F05 Legendario
    S01 nivel terminado -> legendario (sin ayudas) -> S03 -> el nodo cambia
    edge: un error en el legendario
F06 Desafío del mes
    misiones del mes -> insignia al llegar a la meta
F07 Semana de liga
    XP de la semana -> tabla -> ascenso, se mantiene o desciende el domingo
```

## Piezas

| pieza | variantes | estados | dónde |
| --- | --- | --- | --- |
| Nodo del camino | normal, jefe, legendario | bloqueado, abierto, actual, terminado | S01 |
| Barra de avance | lección, misión, desafío | vacía, a medias, llena | S02, S04 |
| Misión | XP, lecciones, seguidilla, tiempo, práctica | a medias, cumplida | S04 |
| Calendario | mes | jugado, protegido, perdido, hoy | S05 |
| Tarjeta de cierre | XP, precisión, tiempo | | S03 |

## Modelo de datos inferido

```
Misión del día  día, métrica, meta, avance, cumplida
                evidencia: S10 (ejemplos «Extend your streak», «Complete your next 5 lessons»), S12 (tres al día)
                confianza: alta (que existan); media (las métricas exactas)
Desafío del mes mes, misiones cumplidas, insignia
                evidencia: S10 (pasó de XP a misiones; un junio pidió 50)
                confianza: alta
Boost de XP     multiplicador, duración, cuándo empieza
                evidencia: S17 (3x por 10 minutos, empieza en el acto), S18 (poción 2x en un cofre)
                confianza: media
Racha           días, último día, protectores equipados (hasta 2), días cubiertos
                evidencia: S5, S19, S21
                confianza: alta
Nivel           estado, legendario
                evidencia: S3, S9 (el nodo se vuelve dorado; 40 XP)
                confianza: alta
Liga            división (10), cohorte (≤30), XP de la semana
                evidencia: S26, S7, S29
                confianza: alta
```

Relaciones: Jugador 1-n Nivel jugado, Jugador 1-1 Racha, Jugador 1-n Misión (por día), Jugador 1-n Mes.

## Matriz de funciones

Ver `features.csv`. Must: 13, should: 12, could: 5 (más 8 `skip` y 3 propias de Políglota).

## Fuera de alcance (no se puede o no se debe copiar)

- La marca: el nombre, la mascota, los personajes, los colores y los textos.
- Lo propio de idiomas: historias, audio, hablar y escuchar, el puntaje MCER.
- La red de jugadores y amigos que ya tiene.
- Pagos, gemas, energía que se compra y notificaciones insistentes: `docs/DISEÑO.md` los deja fuera a propósito.

## Tamaño

Pantallas que cambian en Políglota: 5 (inicio, nivel, cierre, mapa, perfil) y 2 nuevas (guía, legendario). Flujos:
7. Entidades nuevas en el progreso: 5 campos opcionales. Partes difíciles: fusionar el progreso de dos dispositivos,
el día local (las misiones cambian a medianoche) y los topes de XP del servidor con XP doble. Tamaño: **M**.
