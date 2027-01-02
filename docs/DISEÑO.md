# Diseño de Políglota

## Para qué

Aprender Vim, Rust y otros lenguajes de programación con algo que dé ganas de volver cada día: lecciones cortas,
práctica inmediata y un juego alrededor (niveles, XP, estrellas, rachas, logros). El pedido original: «una app para
aprender Vim, Rust y todos los lenguajes de programación, didáctica y gamificada, con niveles».

## Metas

- Didáctica primero: cada nivel enseña **una** idea, la practica enseguida y explica cada respuesta, acierte o no.
- Vim se aprende **escribiendo Vim**, no leyendo sobre Vim: los retos corren en un editor Vim dentro de la app.
- Gamificación que premia buenos hábitos: el par de teclas en Vim premia la forma eficiente, no solo llegar.
- Sumar un lenguaje es escribir datos (`src/content/<id>.ts`), no tocar la app.
- Funciona sin servidor, en el celular y en el computador.

## No-metas (por ahora)

- Ejecutar código en los ejercicios de las pistas: se corrigen sin compilar (elegir, completar, ordenar, encontrar
  el error). El código que se ejecuta vive en Práctica, en Puzzles (la zona de código, el Invernadero, la Fábrica, el
  Banco de pruebas y las Transmisiones) y en los Talleres, siempre en el navegador o en el computador de quien juega,
  nunca en el servidor. Ver «Lo que queda abierto».
- Cubrir «todos» los lenguajes desde el día uno: empezó con once pistas y el formato está pensado para sumar más.
  Ya suma 30: las de ciencias de la computación (algoritmos, redes, sistemas operativos…) y la de React son pistas
  como las demás, sin un motor aparte; el inicio las agrupa por área (`area` en cada semilla).
- Pagos, ligas, notificaciones insistentes o vidas que se compran: nada que presione a jugar por la razón equivocada.

## Enfoques considerados

1. **App web estática** (el primer paso): React + Vite, sin backend, progreso en `localStorage`. Corre en
   cualquier dispositivo y permite un editor Vim interactivo. Contra: el progreso no viaja entre dispositivos y no
   hay ranking.
2. **App de terminal (TUI)**: muy a tono con Vim, pero excluye el celular y complica la gamificación visual.
3. **Web con backend** (elegido después, a pedido): `frontend/` y `backend/` en Django, con cuentas, progreso
   sincronizado, ranking y el contenido editable en el admin. La app sigue funcionando sola (sin servidor) con el
   contenido empaquetado, así el primer enfoque no se pierde.

## Decisiones

- **Un Vim propio** (`frontend/src/vim/engine.ts`) en vez de embeber un editor con modo Vim: así cada reto se verifica en
  los tests con el mismo motor que usa la app (la `solution` de cada reto se ejecuta), se cuentan las teclas exactas
  y se pueden restringir teclas por reto. El costo es mantener la fidelidad con Vim: cada comportamiento tiene un
  test comparado con Vim real.
- **Estructura de Vim**: capítulos temáticos que cierran con un jefe que mezcla todo el capítulo, los modos presentados contrastando
  la misma tecla en modo normal y en insertar, y los comandos enseñados como gramática (operador + movimiento u
  objeto). Ideas tomadas de cursos interactivos de Vim como Vim Hero; el texto y los ejercicios son propios.
- **Vidas y cola de reintentos**: un error cuesta una vida y el ejercicio vuelve al final, para que nadie termine
  un nivel sin haber acertado todo al menos una vez.
- **Estrellas**: 3 − errores − retos de Vim sobre el par − textos de mecanografía bajo la meta (mínimo 1). Repetir un nivel ya dominado da la mitad de XP la
  primera vez del día y nada después, salvo que se mejoren las estrellas.
- **Racha** por días del calendario local; **meta diaria** de XP configurable.
- **Navegación por hash** con nombres simples (`#pista-rust`, `#nivel-rust--hola-mundo`): el build funciona abierto desde cualquier carpeta o servidor estático, y los enlaces a una pista o a un nivel se pueden compartir. La tarea (`#tarea-python/hola,python/bucles--Bucles`, #414) es la única que lleva una lista y un título libre: el título va al final, después del primer `--` (los ids no lo llevan), y `core/assignment.ts` lo limpia y lo corta.
- **Una página estática por pista, para los buscadores** (issue #168; `frontend/src/prerender/`): con la navegación por
  hash, un buscador ve una sola dirección. El build escribe `pistas/<id>.html` desde las semillas (nombre, lema, mundos y
  niveles, y el enlace a `#pista-<id>`), la lista `pistas.html`, `robots.txt` y `sitemap.xml`. La app y sus direcciones no
  cambian.
  - *Páginas aparte, no la app prerenderizada*: dibujar las pantallas de la app en el build y luego activarlas obligaba a
    cambiar las rutas de hash por rutas de verdad, con reglas en el servidor, y rompía que el build funcione desde
    cualquier carpeta.
  - *Archivos planos con enlaces relativos*: `pistas/rust.html` sirve igual en nginx, en un hosting estático o en una
    subcarpeta, sin configurar nada. Con el estilo en la misma página pesan unos 9 kB y no corren ningún programa.
  - *Sin dominio no hay sitemap*: las direcciones completas salen solo de `POLIGLOTA_PUBLIC_ORIGIN`. Un sitemap con un
    dominio inventado es peor que ninguno.
  - *Sin fechas* (`lastmod`): el build no sabe cuándo cambió cada pista.
- **Contenido como datos validados**: `validateTrack` revisa ids, respuestas y retos; los tests fallan si un nivel
  está roto.
- **Instalable y sin conexión** (issue #169; `frontend/src/pwa/`): un manifest y un service worker propio, sin Workbox:
  son unas 240 líneas que se leen enteras, y lo delicado (que nadie quede pegado en una versión vieja) queda a la vista.
  - *Todo o nada*: el build arma `sw.js` con la lista de sus archivos, y el navegador guarda la versión completa (la
    app y todas las pistas) o no guarda nada. Python queda fuera (13,5 MB): se guarda la primera vez que alguien lo usa,
    o entero cuando el jugador lo pide en los ajustes del perfil (issue #412), con el avance y la opción de quitarlo.
    Nunca sin que se pida: son 13,5 MB que quizá no use. Va al mismo caché que el de usarlo, con la versión de Pyodide en el
    nombre: una versión que cambie de Pyodide borra el anterior al tomar el control, y no quedan dos copias.
    El navegador igual puede borrarlo si le falta espacio, y en iPhone y iPad lo guardado en Safari no llega a la app
    instalada: la pantalla lo dice. Pedir almacenamiento persistente para esto queda pendiente.
    El build se corta si alguna pista de `order.json` no quedara en la lista.
    El nombre del caché sale de los archivos y del código del worker: ninguna versión se instala sobre la que está en uso.
  - *La página, primero de la red*: con conexión se ve siempre lo último que se publicó, aunque el worker a cargo sea el
    de una versión anterior o el nuevo no se haya podido instalar. Lo guardado se usa sin red, si el servidor falla o si
    no contesta en 4 segundos. Lo más común en otras apps, servir primero lo guardado, deja al jugador una versión
    atrás en cada visita.
  - *Sin recargar sola*: la versión nueva toma el control al instalarse y la página abierta sigue con la suya (su caché
    se borra recién con la siguiente). Un aviso ofrece «Actualizar», nunca en plena partida.
  - *Nada del servidor en el caché*: el worker solo contesta por los archivos de la app. La API, el admin y las cuentas
    siguen de largo, así que en un computador compartido no queda nada de nadie, salvo el progreso de siempre.
  - *Al volver la red*, la app abierta vuelve a preguntar por la sesión y fusiona con lo que tenga el servidor antes de
    subir lo jugado: otro dispositivo pudo avanzar entretanto. Si el servidor todavía no contesta (el wifi conecta antes
    de tener internet), insiste con esperas cada vez más largas durante unos dos minutos. El índice y las pistas del
    servidor llegan juntos, y una respuesta pedida antes de entrar o salir de una cuenta no vale para la siguiente.
- **Camino recomendado** (en el inicio; `content/path.ts` y `screens/RoadmapCard.tsx`): un orden para hacer las 30
  pistas, en 9 etapas, de las herramientas a la IA y el oficio. Cada pista va después de lo que supone, y eso se ve
  en sus ejemplos: Matemáticas, Algoritmos y Aprendizaje automático están escritos en Python; Sistemas operativos y
  Sistemas embebidos, en C; Redes, en Bash; Sistemas distribuidos, en Go; Bases de datos se apoya en SQL; Seguridad,
  en Redes y en Desarrollo web, y React, en JavaScript y en el DOM y los eventos de Desarrollo web, que la precede en
  la etapa de construir software. IA y agentes va al final, junto a Aprendizaje automático: usar agentes con criterio
  pide saber juzgar el código que escriben.
  - *Las herramientas, en paralelo* (2026-12-02): antes había que terminar los 63 niveles de Mecanografía, Vim y Bash
    para llegar a Python. Son destrezas que rinden más en ratos repartidos en los días que todas de una vez (el efecto
    del espaciado), y ninguna pista las supone. Ahora su etapa es de hábito: se hacen sus bases (el primer mundo de
    cada una) y el camino sigue con Programar, con la herramienta que va más atrás como «para calentar»
    (`recommendOnPath`). Las demás etapas siguen en orden: cada una supone las anteriores.
  - *No se mezclan pistas dentro de un nivel*: el intercalado ayuda cuando hay que distinguir cosas parecidas
    (tipos de problemas de un mismo tema); entre temas que no se parecen solo agrega cambios de contexto, y mezclar
    lenguajes parecidos al empezar los confunde. Lo que mezcla pistas es el repaso espaciado y el reto del día, con lo
    ya aprendido. Duolingo hace lo mismo: cada curso tiene su camino y el repaso se mezcla dentro del curso.
  - *Una recomendación, no un candado*: todas las pistas siguen abiertas. La que sigue es la primera del camino sin
    terminar, aunque haya otras empezadas más adelante, y lo que ya se sabe se salta con la prueba de cada mundo.
  - *Aparte de `order.json`*: ese orden también lo usan el backend y el turno de la pista del reto del día, y
    cambiarlo movería el reto de todos. El camino es una lista del frontend con su prueba, que exige que nombre cada
    pista una vez. Una pista que llegue del servidor sin lugar en el camino va a una última etapa, «Y además».
  - *Compacto*: todas las etapas se ven siempre; la que va en curso trae sus fichas (con el avance de cada pista y un
    enlace a su mapa) y las demás, los nombres de sus pistas en una línea, con un botón para abrirlas todas. Con las 29
    fichas a la vista, en el celular la tarjeta medía unos 2700 px y dejaba la lista de pistas muy abajo.
  - *En la bienvenida*: «Empezar», en el héroe, lleva directo a la lección del primer nivel de la primera pista del
    camino, con la meta «Normal» (issue #105); quien quiere otra pista la elige debajo, donde también hay un botón para
    seguir el camino.

- **Django como backend**, a pedido: cuentas con sesión y CSRF, progreso como JSON validado de forma estricta
  (el cliente fusiona dispositivos con `mergeProgress`; el servidor guarda), XP por eventos para el ranking
  semanal, y el contenido en la base de datos con su admin. El editor Vim y la corrección de ejercicios quedan en
  el navegador: tienen que responder a cada tecla.
- **Las semillas JSON son la fuente del contenido** (`backend/content/seeds/`): Django las importa y exporta
  idénticas, y la app las empaqueta. Lo que se edita en el admin vuelve al repo exportándolo, y la puerta del
  frontend valida los retos de Vim (solo el motor en TypeScript puede ejecutarlos).
- **Carga por pista**: la app arranca con un índice liviano (ids, títulos y cuántos ejercicios hay) y baja cada
  pista al jugarla. El índice crece apenas con cada nivel (su id, su título y cuántos ejercicios tiene); los
  ejercicios y las lecciones no entran al JavaScript inicial. Ese paso lo bajó de unos 330 KB comprimidos a 115.
  - *Presupuesto* (#544): lo que se baja antes de mostrar el inicio (el script de `index.html` y todo lo que importa de
    entrada, que Vite anuncia con `modulepreload`) pesaba 366 KB con gzip el 2027-01-02, sin que nada avisara: el
    catálogo de los puzzles traía los datos completos de cada tipo y todas las pantallas, con el editor Vim, iban en el
    paquete principal. Ahora el catálogo usa la lista liviana de cada tipo (`puzzles/<tipo>/list.ts`) y todas las
    pantallas menos el inicio se bajan aparte (`ui/lazyScreen.ts`), apenas el navegador queda libre después del primer
    dibujo; si una no pudo llegar (sin red), volver a ella la intenta de nuevo. Medido: 191 KB (66 de React y 125 del
    resto; de eso, unos 100 KB sin comprimir son el índice de las pistas). Se mide con gzip de nivel 6, el de
    `nginx.conf` (por omisión nginx usa el 1, y eran 221 KB). El build falla si pasa del tope de 200 KB o si los
    datos de un puzzle vuelven al inicial (`pwa/initial.ts`). Subir el tope lo decide una persona.
  - *El ritmo*: el índice de las pistas cuesta unos 30 bytes con gzip por nivel (con la parte de la descripción de su
    mundo), y del 3 de diciembre al 2 de enero se sumaron 277 niveles (de 518 a 795): unos 8 KB al mes, así que el
    margen de 9 KB alcanza para cerca de un mes. El paso siguiente para no tocar el tope
    es bajar el índice aparte: que el inicio lleve solo lo que muestra de cada pista y el resto llegue con la pista.
- **Repaso espaciado** (cajas de Leitner, 1-3-7-21-60 días): lo que costó vuelve al día siguiente y después cada vez más espaciado; sin esto, lo
  aprendido en un mundo no volvía nunca.
  Al acertar en la caja 5 sale del repaso, y queda anotado con el día (`learned`, 60 días): sin eso, fusionar con la
  copia vieja de otro dispositivo lo devolvía para hoy, porque nada lo distinguía de un ejercicio que el otro
  dispositivo tenía y este no. Un error del mismo día o posterior sí lo devuelve.
  El repaso guarda hasta 1.900 ejercicios (y lo aprendido, otros tantos): crecía con cada nivel hasta que el servidor
  rechazaba el progreso entero, por el número de entradas o por el tamaño del guardado. Lleno, sale primero lo casi
  aprendido (la caja más alta) y, a igual caja, lo que lleva más tiempo sin repasarse; con un orden fijo, para que
  dos dispositivos suelten lo mismo. `budget.test.ts` revisa que el progreso más grande quepa en un guardado.
  Era 2.000 hasta el cuarto mundo de Java (#436, Loop 303), que dejó ese progreso 226 bytes sobre los 512 KB
  de entonces. Con las nueve pistas del 2026-12-30 volvió a pasarse (532.525 bytes) y subió `MAX_BODY_BYTES`, a 640 KB
  (y `DATA_UPLOAD_MAX_MEMORY_SIZE` a 750), en vez de seguir bajando el repaso: quedan unos 120 KB, unos 500 niveles.
  El backend se publica antes que la app, o a la vez.
- **La racha pide aprender**: avanza con un nivel nuevo, mejores estrellas, un repaso o práctica de 5
  ejercicios, o el reto del día; repetir lo dominado no la sostiene y da poca XP. Los protectores de racha se ganan
  (uno cada 7 días, hasta 2), nunca se compran.
- **Meta de racha** (como la que Duolingo pide al empezar: 7, 14, 30 o 50 días; `core/streakGoal.ts`): se elige entre
  las que la racha todavía no alcanza (7, 14, 30, 50, 100 o 365), con un toque en el inicio o en el perfil, y viaja
  con el progreso (`streakGoal`). La cumple la partida que lleva la racha hasta ella y que cuenta para la racha; el
  cierre lo celebra y el inicio ofrece las siguientes. No se apuesta nada (el desafío de racha de Duolingo se apuesta en
  gemas) ni da premios: es un compromiso. Si la racha se corta, la meta sigue en pie y se junta de nuevo. Entre dos
  dispositivos vale la última que se eligió, también si fue quitarla; la meta diaria sigue la misma regla. Cuándo se
  eligió cada una va aparte (`goalsAt`, `core/goalTimes.ts`), porque de una meta quitada no queda dónde anotarlo. Entre
  dos metas de racha sin fecha queda la más larga.
- **Recuperar una racha perdida** (`core/streakRepair.ts`): Duolingo la vende en gemas o con Super, y en junio de 2026
  la regaló por tres lecciones seguidas. Aquí siempre es así: si se corta una racha de 3 días o más y faltaron 3 días o
  menos, el día de la vuelta (y solo ese) 3 partidas que cuenten para la racha la recuperan, como si un protector
  hubiera cubierto los días perdidos (la racha de antes más hoy). Antes de jugar, el inicio ya la ofrece (se calcula
  de la racha); con la primera partida se guarda la oferta (`streakRepair`) y cada cierre dice cuántas faltan. Los
  días recuperados quedan en `repairedDays` y el calendario los marca aparte de los del protector. Solo una ausencia
  corta: la racha mide un hábito, y una deuda que se paga cuando sea dejaría de medirlo.
- **Racha con amigos** (issue #181; diseño completo en
  `docs/superpowers/specs/2026-12-22-racha-con-amigos-design.md`): dos cuentas comparten los días seguidos en que las dos
  mantuvieron su racha, desde que aceptaron. Lo aprobó Benjamin el 2026-12-22.
  - *Lo más reservado*: la app no pide la edad y puede haber menores. No hay búsqueda, sugerencias ni mensajes: se invita
    con un código de un solo uso que se da fuera de la app, aceptan los dos, y quien usa un código no sabe de quién es
    hasta que lo aceptan. El enlace (`#amigos-<código>`) solo llena el campo: abrirlo no muestra el nombre de nadie ni pide
    nada, y el código, que va después del `#`, no llega a los registros de ningún servidor. Cada uno ve del otro su nombre de usuario y la racha compartida hasta ayer, nada más. Lo que se
    ve del otro no cambia durante el día: así, mirar seguido no dice a qué hora juega (provisional: decide Benjamin).
  - *Sin contador guardado*: es lo que las dos rachas tienen en común, calculado al mirarla (`backend/friends/streak.py`).
    Un contador se descuadraría con lo jugado sin conexión y con la fusión de dispositivos.
  - *Sin presión*: solo se ve en el perfil, sin avisos. Dejarla o bloquear no le avisa a nadie, y la racha propia no cambia.
    «No quiero compartir mi racha» deja la cuenta fuera del todo: termina sus rachas compartidas, sus solicitudes y su
    código, y nadie le puede pedir nada hasta que vuelva a querer (sin traer nada de antes). Para los demás es igual que si
    los hubiera dejado. Provisional: borra en vez de esconder, porque es la cuenta la que pidió quedar fuera.
    Los 7, 30 y 100 días se festejan en la fila de esa persona mientras la racha compartida vaya de N a N+6 días, para que
    nadie tenga que entrar justo ese día (`core/friendStreak.ts`). Si la racha se corta y vuelve a empezar, se festeja otra vez.
- **Reto del día** (como el reto diario de freeCodeCamp y VimGolf; `core/daily.ts`): un reto de Vim, un texto de
  mecanografía y un ejercicio de la pista del día, sin servidor. La fecha y un hash (el FNV-1a de las claves del
  repaso, con la mezcla final de MurmurHash3 porque sus bits bajos se repetían en días seguidos) eligen entre lo que
  ya está en las semillas validadas. La pista del día se turna entre las que no son Vim ni mecanografía, un día cada
  una y en el orden de la app: es la misma para todos y no se repite dos días seguidos.
  - *Dificultad*: cada parte sale de los dos mundos más avanzados que el jugador abrió en esa pista (el último y el
    anterior; quien empieza, del primero). Cuenta solo lo jugado antes de hoy: lo que se abra hoy cambia el reto de
    mañana, no el de hoy. Quienes van en el mismo punto ven el mismo reto.
  - *XP*: 10 por parte que sale bien (Vim dentro del par, mecanografía en la meta del texto, la pista al primer
    intento), lo mismo que un ejercicio de repaso (`REVIEW_XP`): más que la práctica libre (5), que se repite sin
    límite, y bastante menos que un nivel nuevo (unos 70), para que no reemplace aprender. Solo la primera vez del
    día: el progreso guarda el día en `challengeDay`.
  - *Racha*: terminarlo la sostiene aunque sean tres ejercicios y salgan mal, porque mezcla tres pistas y sale de lo
    que se está aprendiendo (pide lo mismo que un repaso que vacía la cola: terminarlo).
  - *Sin castigo*: perderse un día no quita nada y al volver vale lo mismo; lo que sale mal entra al repaso, como en
    un nivel. Para compartir hay un texto: «Reto del día 30/11 · Vim: 7 teclas (par 9) · Mecanografía: 41 PPM,
    98 % · Rust ✓».
  - *En la app*: `#reto`, con una tarjeta en el inicio (no en la bienvenida: el primer paso de alguien nuevo es su
    primera lección) y en Práctica. Se juega sin vidas y sin lección; el resultado dice con palabras cómo salió cada parte y
    cuánta XP dio. El texto para compartir queda guardado en el dispositivo para volver a copiarlo ese día: el
    progreso solo guarda el día, para no agrandar el contrato con el servidor por un detalle que no se sincroniza.
  - *El reto de código* (#235; `workshops/daily.ts`, `screens/DailyCode.tsx`, `#reto-codigo`): una cuarta parte,
    opcional y aparte de las otras tres, para quien hacía el reto diario de código de freeCodeCamp. Una función corta
    con cinco pruebas que son datos (argumentos y lo que devuelve), así que el mismo reto sirve en JavaScript y en
    Python; corre sobre el corredor de los talleres, en su worker. El banco es propio (31 retos, cada uno con su
    solución en los dos lenguajes, que las pruebas corren). Lo elige solo la fecha, sin mirar el progreso: el mismo
    para todos, y recorre el banco en orden, así que no se repite hasta pasar por todos. Pasar las cinco da 10 XP la
    primera vez del día (`codeDay`) y cuenta como jugar hoy, como un paso de un taller; no hay nada que fallar (se
    intenta hasta que pasa), así que no entra al repaso, no va con las otras tres (que no lo esperan) y en el texto
    para compartir solo suma «Código ✓».
  - *Días anteriores* (#313; `#reto-codigo-AAAA-MM-DD`): los retos de código de los últimos 30 días, como el archivo de
    freeCodeCamp. Cuál tocó sale de la misma cuenta que el de hoy, y se juega igual. No da XP, racha ni misiones: un
    mes entero se puede hacer en una tarde. Solo queda marcado (`codeDays`), también el que pasó recién cumplida la
    medianoche. El de un día que ya no está abre el de hoy y lo dice.
- **Rondas y dominio** (como los niveles de varias lecciones de Duolingo; recon en `docs/replica/dominio/`, diseño en
  `docs/superpowers/specs/2026-12-02-dominio-design.md`): Benjamin vio que todos avanzaban muy rápido, y era así: un
  nivel se abría al terminar una vez el anterior, y como el error vuelve al final de la cola, todos terminan, con 1
  estrella o con 3. Ahora un nivel se juega en rondas (Aprender, Practicar, Dominar) y el siguiente se abre con 2 de
  dominio.
  - *Avanzar lo necesario, no más lento a la fuerza*: una ronda limpia vale por dos. Quien lo sabe avanza con una;
    quien se equivoca juega otra antes de seguir. Se descartó pedir siempre todas las rondas (Duolingo lo hace): con
    unos 7 ejercicios por nivel, repetir lo que ya salió perfecto aburre, y lo que la prueba de cada mundo permite
    saltar no tendría sentido obligarlo. Si aun así se avanza rápido, `MASTERY_TO_UNLOCK` sube a 3.
  - *Nada se vuelve a cerrar*: lo jugado antes de las rondas y lo saltado con la prueba cuentan como 2. Al fusionar
    dos dispositivos queda el mayor dominio.
  - *La XP no se infla*: una ronda que sube el dominio da la XP de un nivel nuevo (enseñó algo); repetir lo dominado,
    la regla de siempre. Estrellas, monedas, medallas y certificación siguen mirando «terminado» y las mejores
    estrellas.
  - *Repaso dentro de la ronda*: desde el cuarto nivel, 1, 2 o 3 ejercicios de niveles ya jugados, nunca entre los dos
    primeros ni los dos últimos (como los «review exercises» de Duolingo), con su clave del repaso de origen: lo que
    sale mal vuelve al repaso de ese nivel.
  - *El jefe repasa su mundo* (como el repaso con que Duolingo cierra cada unidad, antes el «checkpoint»): en cada
    ronda, además de lo suyo, el jefe trae uno de cada nivel ya jugado de su mundo, a la medida y en el orden del mundo
    (2 a 4: cada mundo tiene de 2 a 4 niveles antes del jefe). No espera al cuarto nivel ni saca de otros mundos. Así,
    para cerrar un mundo hay que volver a todo lo que enseñó. La portada lo dice antes de empezar y el mapa lo anuncia
    («Jefe · repasa el mundo»). La prueba para saltar un mundo sigue siendo el jefe solo, con sus ejercicios.
  - *Un banco por nivel* (revisión del 2026-12-02 contra Duolingo 2025-2026): Duolingo acortó sus unidades en 2026
    porque repetir lo mismo aburría. Aprender muestra los primeros 8 ejercicios (10 en un jefe) y lo que pasa de eso es
    el banco: Practicar saca de ahí primero y Dominar lo prefiere entre los más difíciles. Con 12 por nivel, Practicar
    trae al menos 4 que no se vieron. Todos los niveles comunes tienen su banco: 12 ejercicios cada uno.
  - *El desafío de una ronda limpia* (como los ejercicios difíciles que Duolingo da desde 2025 después de una lección
    perfecta): 3 ejercicios cerca del 45 % de acierto, del banco del nivel o de lo ya jugado. Es opcional, sin vidas,
    y da la XP de una práctica: es un premio, no una puerta.
  - *Las tarjetas de recuerdo* (como las que Duolingo puso en octubre de 2026 al final de la lección): al cerrar una
    ronda se ofrecen hasta 3 de sus preguntas de opciones, sin las opciones (`core/recall.ts`). Se piensa la respuesta,
    se da vuelta la tarjeta y uno dice si la sabía; la que no, vuelve al final una vez, y al cierre se muestran las
    que costaron, con su respuesta. Reconocer entre opciones es más fácil que recordar sin ayuda, y recordar es lo que
    más fija. No dan XP ni quitan vidas, y no tocan el repaso: son para uno, y se juegan en un minuto. Solo sirven las
    preguntas que se responden sin mirar las opciones («¿qué imprime?», no «¿cuál de estas compila?») y con una
    respuesta corta.
  - *Una racha devuelve una vida* (como la Energía, que en 2025 reemplazó los corazones de Duolingo porque castigaban
    cada error): en un nivel, 5 aciertos seguidos devuelven una vida perdida. No en el legendario ni en las pruebas,
    que miden justamente los errores. Las vidas siguen siendo por nivel: nada de energía diaria ni de pagar por jugar.
    Un acierto que no es limpio (con ayuda, sobre el par, bajo la meta) también suma: lo eligió Benjamin (#158). Eso ya
    cuesta la ronda limpia, y los dos últimos una estrella; la vida premia seguir, no hacerlo perfecto.
- **Dificultad a la medida** (como la v1 de Birdbrain, `core/ability.ts`): una habilidad por pista que se corrige con
  cada respuesta al primer intento (Elo: θ ← θ + K·(acierto − p), con K que baja con las respuestas) y una dificultad
  por ejercicio, estimada con sus rasgos (tipo: reconocer es más fácil que producir; lugar en la pista; jefe). Con las
  dos, el repaso de las rondas y la práctica libre eligen lo que queda más cerca de un 70 % de acierto, y lo que baja
  de 45 % se marca «Ejercicio difícil». La habilidad viaja con el progreso (`ability`); el reto del día, el examen y la
  prueba de saltar no la mueven, porque tienen sus propias reglas. No hay una red que aprenda de todos (la v2): la app
  funciona sin servidor.
- **Práctica en el camino** (como los nodos de práctica personalizada del camino de Duolingo): al final de cada mundo
  del mapa, después del jefe, un nodo abre la práctica de ese mundo (`#practica-<pista>--<mundo>`): 10 ejercicios de
  sus niveles ya jugados, elegidos como en la práctica libre (`pickPractice` con `only`: lo que vence en el repaso
  primero, y cerca del 70 %), sin vidas y con la XP de la práctica. Se abre en cuanto se juega uno de sus niveles: antes
  no hay nada que practicar. No es un nivel: no da estrellas, no abre nada y no cuenta en el avance de la pista. Va al
  final y no entre los niveles para no cortar el trazo del camino, y vuelve al mapa.
- **Repaso rápido de un nivel terminado** (como el de Duolingo al tocar un nodo ya hecho: «review», junto al
  legendario): en el mapa, junto al nodo de cada nivel terminado, un enlace abre su repaso
  (`#repaso-rapido-<pista>--<nivel>`): `QUICK_SIZE` ejercicios de ese nivel (`pickPractice` con `only` de uno solo),
  sin vidas y con la XP de la práctica. Son 5, lo mismo que pide la racha (`SESSION_MIN_FOR_STREAK`): corto, pero cuenta.
  El que sigue no lo ofrece, porque ahí toca jugar la ronda que falta. Repetir el nivel entero sigue siendo su nodo.
- **Repasar por adelantado** (como la práctica personalizada de Codecademy): si el repaso de hoy está vacío, se
  ofrecen los 10 ejercicios que vencen antes (`upcomingExercises`), jugados como práctica: un acierto no los sube de
  caja, porque adelantar no debe estirar los intervalos de Leitner; un error los devuelve a la caja 1. Es lo que
  `applySession` ya hacía en modo práctica.
- **Teclas débiles** (el método de Keybr): la mecanografía cuenta, por cada carácter esperado, aciertos, errores y el
  tiempo desde la tecla anterior (no se cronometra la primera tecla ni la que corrige un error, y una pausa cuenta
  a lo más 2 s).
  - *Débil*: entra una tecla con 10 muestras o más, y hacen falta 3 teclas para comparar. Su costo es su tiempo
    medio dividido por el de todas, más 5 veces su tasa de error (un error pesa como cinco teclas a tu ritmo),
    dividido por el de una tecla promedio. Débiles son las que cuestan un 20 % más: salen hasta 5 y, si son menos de
    3, se completa hasta 3 con las que siguen, para que siempre haya algo que practicar.
  - *Práctica*: palabras de los textos de la pista de mecanografía que tienen esas teclas (limpias, sin la puntuación
    de alrededor, salvo que la tecla sea un signo, y primero las de verdad que los ejercicios de dedos como «ñpñ»), así
    todo se puede escribir en el teclado de la pantalla. En Práctica, la lista dice cada tecla con su tasa de error y
    su tiempo medio, y al practicarlas el teclado de la pantalla las raya (un patrón, no un color) y una leyenda las
    nombra.
  - *Dónde*: por dispositivo, en su propia clave de `localStorage` y fuera del progreso, porque depende del teclado
    de cada uno y así no toca el contrato con el backend. Cada vez que se vuelve a escribir una tecla, lo guardado de
    esa tecla pesa 0,9 (lo viejo pesa menos) y ninguna guarda más de 200 muestras.
- **Marcas personales de la mecanografía libre** (issue #178, como las de Monkeytype por modo): una marca por tipo
  de texto (palabras, código, tus textos y teclas débiles), porque el código se escribe más lento que la prosa y no
  se compara con ella. El código son los textos del mundo «para programadores»; las palabras, los de los demás. La
  marca es el PPM más alto, y a igual PPM, la precisión más alta, con las cifras redondeadas como se muestran. Solo
  cuenta con 95 % de precisión o más (premia escribir bien rápido, no rápido a secas) y en textos de 20 caracteres o
  más. Al terminar, una frase dice si es la primera marca, si la superaste (con la anterior), cuánto hiciste si no, o
  por qué no contó, en una región que el lector de pantalla anuncia. Se guarda como las teclas débiles: por
  dispositivo, fuera del progreso (`core/typing.ts`, `recordAttempt`), y al leerla se descarta una cifra de más de
  300 PPM. «Tus textos» es una sola marca para cualquier texto pegado, como pide el issue: un texto fácil da una marca
  alta, y es la del propio jugador.
- **Katas contra el reloj** (issue #316, como las rondas de Codeforces y AtCoder pero a solas; `core/kataRound.ts`,
  `screens/KataTimed.tsx` y `KataTurn.tsx`): en Práctica, «Código», tres katas del Banco de pruebas en JavaScript o en
  Python.
  - *Contra uno mismo*: como la de Vim, sin tope de tiempo, ranking, XP ni racha, y sin tocar el progreso. La marca es
    una por lenguaje y queda en el dispositivo.
  - *Qué katas*: las elige la fecha, las mismas para todos: dos fáciles y una media. El issue pedía tres fáciles, pero
    el banco tiene exactamente tres y saldrían siempre las mismas; con una media hay nueve rondas distintas.
  - *El reloj* corre desde la primera hasta pasar la tercera, sin pausas entre ellas, porque aquí no hay corrección que
    leer. Se detiene mientras se baja la kata o se carga Python: eso no es tiempo de quien juega (se puede seguir
    escribiendo mientras espera; es una marca contra uno mismo, no hay a quién hacerle trampa). Un lector de pantalla
    oye el tiempo solo al final.
  - *Rendirse* suma 10 minutos y pasa a la siguiente. Tiene que costar más que resolverla con calma; si no, la mejor
    marca sería la de rendirse. En las tres, no hay marca. Un envío que falla no suma nada: ya cuesta su tiempo.
  - *Aparte del Banco*: cada kata empieza en blanco, aunque tenga un borrador, y pasarla aquí no la da por resuelta. Las
    dos pantallas juzgan con el mismo código (`banco/judging.ts`).
- **Vim contra el reloj** (issue #176, como los desafíos de Vim Adventures y VimMaster; `core/vimRound.ts` y
  `screens/VimTimed.tsx`): en Práctica, «Vim libre», una ronda de 5 retos de los niveles ya jugados con un cronómetro. Lo
  aprobó Benjamin el 2026-12-22.
  - *Contra uno mismo*: el reloj cuenta hacia arriba y no hay tope de tiempo, vidas, ranking, XP ni racha: nada se pierde
    por ir lento, y apurarse solo sirve para mejorar la marca propia. El progreso no cambia, así que tampoco el contrato
    con el backend.
  - *Qué retos*: uno al azar de cada quinto de los disponibles ordenados por su par, de corto a largo (`pickRound`). Con
    5 al azar de todos, una ronda de retos cortos dejaría una marca inalcanzable. Al jugar niveles más avanzados los
    retos se alargan, así que una marca vieja puede costar más: la marca es una sola y no se reinicia.
  - *El reloj corre solo mientras se resuelve*: se detiene en cada corrección y sigue con «Siguiente reto». Así leer la
    solución, que es lo que enseña, no cuesta tiempo, y las teclas de más no caen en el reto siguiente.
  - *La marca*: gana el menor tiempo, en la décima que se muestra, y a igual tiempo la de menos teclas. Pedir una
    solución deja seguir, pero esa ronda no cuenta. Se guarda por dispositivo (`poliglota:vim-reloj:v1`), como las de
    mecanografía, porque depende del teclado.
  - *Accesible*: se juega entera con el teclado (el foco va del editor al botón que sigue y al resultado); una región
    anuncia el reto y su tiempo, y el reloj, que cambia cada segundo, no se anuncia solo. Sin tope, no hay tiempo que
    ajustar (WCAG 2.2.1).
- **El resultado de un texto, tecla por tecla** (issue #177, como el mapa de calor y la consistencia de Monkeytype):
  al terminar un texto de mecanografía (en un nivel, en la práctica libre o en la carrera contra el fantasma, debajo del
  resultado y su «Revancha»), el teclado de la pantalla deja de marcar la tecla que sigue y muestra cómo le fue a cada
  una en ese texto: con errores (borde grueso y una cruz), lenta (borde rayado y rayas: su tiempo medio es 1,5 veces el
  de las teclas del texto o más), bien (relleno liso) o sin escribir (sin relleno, borde de puntos). Debajo, una lista
  dice lo mismo en texto, contando teclas y no caracteres (a, A y á son una), y el teclado dibujado es decoración; la
  región viva del ejercicio anuncia un resumen (`heatSummary`). A diferencia de las teclas débiles, mira un solo texto,
  no pide un mínimo de muestras (`keyHeatmap`) e incluye el espacio y el salto de línea, que se guardan aparte
  (`TypingState.spaces`) para no entrar a las débiles. La *consistencia* es 1 menos la variación relativa (desviación
  sobre media) del tiempo entre aciertos, sin bajar de 0, con al menos 10 tiempos (`typingConsistency`): la fórmula más
  simple de explicar. Cuenta también los espacios, que marcan el ritmo, y como usa los tiempos de cada tecla y no la
  velocidad de cada segundo (Monkeytype), una sola pausa larga la baja mucho.
- **Mecánicas de hábito de Duolingo, sin lo que presiona** (recon y paridad en `docs/replica/`, con las skills
  `replica-*` de skillsf99): tres **misiones del día** (siempre una de XP; la semilla es el día, así que todos los
  dispositivos ven las mismas), un **desafío del mes** (30 misiones dan la insignia del mes), un **modo legendario**
  por nivel (se abre con 3 estrellas: sin lección ni ayudas, una vida y dentro del par), la **guía** de cada mundo, y
  en el perfil la XP de la semana y el **calendario de la racha** con los días que cubrió un protector o que se
  recuperaron jugando. Cumplir las
  tres misiones da **XP doble en las 3 partidas siguientes**, contadas en partidas y no en minutos: un premio con reloj
  empieza en el acto y empuja a apurarse (una queja documentada sobre el original). Las misiones cuentan solo niveles
  que dieron XP, para que repetir lo de hoy no las cumpla.
- **Accesible**: el editor Vim y la mecanografía anuncian lo que pasa a un lector de pantalla; nada se comunica
  solo con color; todo se puede jugar con teclado (revisión con WCAG 2.2).
- **El código en línea no se corta en su guion** (issue #536): el navegador puede cortar un renglón justo después de
  un `-` (es la regla de Unicode para el guion), y en un teléfono de 320 px `find ~/fotos -iname '*.jpg'` terminaba un
  renglón en `find ~/fotos -`. En código, un guion solo al final se lee como una opción sin nombre o un signo menos, y
  quien lo copia a mano escribe `-` e `iname` por separado. `Inline` (`ui/Markdown.tsx`, `joinDashes`) junta cada
  guion con la letra que lo sigue en un tramo que no se corta (`.code-join`): el código se corta en sus espacios y, si
  un tramo sin espacios no cabe en el renglón, en cualquier otra letra, como antes, para que la página no se desplace
  de lado. No se usa el guion que no corta (U+2011): al pegarlo en una terminal ya no es `-`, y lo que se copia tiene
  que ser lo que dice la semilla. Lo prueban `lectura.e2e.ts` (letra por letra, a 320 px, en los dos diseños y con la
  letra al 200 %) y `Markdown.code.test.tsx`. Los puzzles que escriben su `<code>` a mano no pasan por ahí.
- **Dos diseños: el de siempre y «Terminal»** (2026-12-30, a pedido). Benjamin pidió poder elegir en Ajustes un diseño que
  se vea «literal como si fuera una terminal», para que la app pase desapercibida mientras trabaja. El clásico sigue
  siendo el de entrada.
  - *Una capa, no otro tema* (`frontend/src/terminal.css`, bajo `:root[data-design='terminal']`): redeclara los tokens de
    Atlas y achata sus piezas. Una letra y un tamaño, fondo negro, sin tarjetas, logos, mascota ni movimiento; la
    barra de arriba es una línea de estado y cada pantalla empieza con su línea de comando. No toca los textos ni lo que
    hace cada control, así que una pantalla nueva sale bien si usa los tokens y las clases comunes.
  - *También la pestaña*: el título pasa a `bash: ~/rust/variables` y el ícono, a una consola (`themes/index.ts`). El
    nombre de la pantalla sigue ahí, para quien usa lector de pantalla o tiene varias pestañas.
  - *Es de cada navegador* (`poliglota:diseno:v1` en localStorage), como el modo claro u oscuro y no como el `look`: en el
    trabajo se quiere la terminal y en la casa no. No viaja con el progreso y el servidor no lo conoce.
  - *Siempre oscura y quieta*: «Modo» queda deshabilitado y el movimiento, reducido, con cualquier ajuste. El tamaño del
    texto y el alto contraste sí valen. Lo que se imprime (el certificado, la hoja de referencia) sale como siempre.
  - *La misma vara*: `temas.e2e.ts` pasa axe, contraste y desborde por las mismas pantallas, a 360 y a 1280 px.
- **Identidad visual: un tema, Atlas, sobre una base común** (`docs/superpowers/specs/2026-12-01-personalizacion-design.md`).
  El dueño pidió una sensación futurista y eligió Holograma entre tres maquetas (Holograma, Misión espacial y Cristal).
  Después pidió que la app fuera personalizable de punta a punta y hubo cuatro temas (**Cristal**, **Papel**,
  **Holograma** y **Misión espacial**), más **Atlas**, que llegó después como el de entrada. Hoy queda solo Atlas.
  - *Un solo tema: Atlas* (2026-12-11), a pedido. Puestos lado a lado con el fondo de caracteres nuevo, el dueño pidió
    «solo deja el diseño de abajo a la izquierda (Atlas), los demás bórralos». Se borraron las capas de los otros
    cuatro, el grupo «Temas» de la vitrina (con uno solo no hay nada que elegir) y la maquinaria que bajaba una capa a
    demanda: Atlas viene en el paquete principal y `index.html` ya trae su `data-skin`. Queda la base común
    (`styles.css`, solo con tokens) más la capa de Atlas (`themes/atlas.css` y `redesign.css`), así que un tema nuevo
    sigue siendo un archivo. El modo claro u oscuro no cambia.
    Lo guardado sigue valiendo, como con las mascotas retiradas: un `look` con `cristal`, `papel`, `holograma` o
    `mision` se lee como Atlas en el navegador (`isThemeId` al leer el progreso) y el servidor lo acepta y lo guarda
    como `atlas` (`RETIRED_THEMES`). Holograma se vendía por 150 monedas. Su compra guardada se conserva, pero ya no
    cuenta como gastada (`RETIRED_SHOP_ITEMS`, en los dos lados): quien lo compró recupera sus monedas, porque lo que
    pagó ya no existe. No se puede volver a comprar. El revisor de contraste y de desborde en el navegador
    (`temas.e2e.ts`) prueba Atlas en claro y en oscuro.
    Lo que sigue, hasta el detalle de Holograma, queda como registro de cómo fueron los cuatro temas.
  - *Cristal, el de por defecto* (2026-12-02): el dueño pidió cambiar la identidad, las vistas y la mascota, y entre los
    tres temas futuristas puestos lado a lado eligió Cristal (vidrio esmerilado sobre una aurora de menta, cielo y
    durazno, botones de tinta). Pasó a ser el de entrada para todos y su capa a venir en el paquete principal; Papel, el
    de entrada hasta entonces, se baja a demanda como los otros y sigue abierto para todos, así que quien lo tenía puesto
    lo conserva. «Perfeccionista», que abría Cristal, ya no abre nada: un tema que todos tienen no se gana. El revisor
    del contraste en el navegador (`temas.e2e.ts`) y el de la capa que no baja ahora prueban a Papel como la capa a
    demanda.
  - *Una base y una capa por tema* (`frontend/src/themes/`): la estructura y los componentes se escriben una vez en
    `styles.css`, solo con tokens; cada tema es un archivo (`papel.css`, `holograma.css`, `mision.css`, `cristal.css`)
    con su paleta, sus letras y sus detalles propios, todo bajo `:root[data-skin='<id>']`. Se descartaron dos caminos:
    una hoja completa por tema (cuatro copias de unas 5.000 líneas: cada pantalla nueva se dibujaría cuatro veces y
    alguna se quedaría atrás) y solo la paleta (Papel y Holograma serían la misma app con otra pintura).
  - *Qué viene en el paquete principal*: la capa de Papel, porque es la que no puede fallar (es lo que se ve si
    el tema elegido no tiene capa o su capa no cargó). Las otras tres se bajan la primera vez que se eligen
    (`import()` de un CSS): así la app no pesa más para quien no las usa, y las fuentes de cada tema viajan con su capa.
  - *Dos atributos, dos trabajos*: `data-skin` es el tema y `data-theme` sigue siendo solo claro u oscuro, porque el
    visor de artefactos donde se publica la app pone `data-theme` desde afuera. El modo (Automático, Claro u Oscuro)
    vive en `localStorage`, como los sonidos, porque el mismo jugador puede querer oscuro en el teléfono de noche y
    claro en el computador; el tema, en cambio, viaja con el progreso (`look`): lleva la hora en que se eligió
    (`look.at`) y, al fusionar dos dispositivos, gana la elección más nueva.
  - *Un tema no cambia los textos*: la navegación se llama igual en los cuatro (la maqueta de Misión espacial decía
    «Base» y «Tripulación»). Así nadie se pierde, el lector de pantalla dice lo mismo y las pruebas por rol sirven.
  - *Ocho paletas, todas con contraste*: cada tema pasa axe con el contraste en claro y en oscuro, en las pantallas
    principales, a 360 px, en el navegador real (`frontend/e2e/estatico/temas.e2e.ts`); jsdom no mide contraste.
  - *Geometría*: Papel conserva las medidas de la identidad anterior (el canto de los botones, las barras más altas, la
    letra de 16 px en los botones); Misión espacial y Cristal miden como Holograma. Lo que importa es que ninguna
    pantalla se desborde a 360 px en ningún tema, y eso lo mira la misma prueba.
  - *La mascota* (`frontend/src/ui/mascots/`): una ilustración SVG por mascota, con sus cinco caras y su banco de
    frases. Hoy es una sola, Peuco (ver *Peuco, la única mascota*, más abajo); hasta el 2026-12-03 fueron doce. La
    forma y los colores son suyos y están en su archivo; el tema pone solo el trazo y los efectos, así se ve bien en
    los cuatro temas sin dibujar una versión por tema. Siguen las reglas de siempre: decorativa (`aria-hidden`), frase
    por semilla y no por azar, español neutro sin adjetivos con género, poco movimiento y nada con «reducir
    movimiento».
  - *Lo que se abre con retos y lo que se compra*: el tema Misión espacial se abre con un logro (hasta el 2026-12-03,
    también cada mascota), para
    que cada reto empuje a probar una parte de la app (`core/cosmetics.ts`: `Unlock` por defecto, por logro o por
    tienda). Holograma y los accesorios se compran con monedas. Lo que ya se ganó se abre solo, porque todo sale del
    progreso: los logros que el progreso ya cumple se anotan sin festejo al abrir la app, al importar y al fusionar con
    otro dispositivo (`catchUpAchievements`), y la vitrina los marca «Nuevo». Los que se cuentan («7 de 10») se
    cumplen cuando su avance llega al objetivo: el umbral está en un solo lugar (`counted`, en `core/game.ts`).
  - *Medallas por pista* (`core/medals.ts`), una por cada pista del contenido, también las de ciencias de la
    computación: bronce, plata, oro y épica, calculadas con lo que el progreso ya guarda por nivel (estrellas,
    `legendary`, `skipped`) y con los jefes del contenido. No se guardan: quien ya jugó las recibe sola, y si el
    contenido cambia, la medalla cambia con él. Una partida que pasa de un grado a otro más alto festeja solo el más
    alto.
  - *Economía calculada, no guardada* (`core/coins.ts`): el saldo es lo ganado menos lo gastado. Lo ganado sale del
    progreso (1 por estrella de nivel jugado y de puzzle, 5 por misión cumplida, 10 por grado de medalla); lo gastado,
    de las compras guardadas con el precio que se pagó. No hay un contador que se pueda inflar a mano, quien ya jugó
    tiene monedas el primer día y, si más adelante cambia cuánto da algo, el saldo de todos se recalcula. Los niveles
    saltados con la prueba no dan monedas: no se jugaron. Los precios están en `SHOP_ITEMS`, uno en cada lado
    (`core/coins.ts` y `backend/progress/validation.py`), y la prueba compartida (`catalogo.json`, que corren las dos
    suites, con los temas y las mascotas y lo que abre cada uno) los ata: un precio cambiado en un lado solo la hace
    fallar.
  - *El servidor revisa las compras* (`backend/progress/economy.py`, `store.py`): repite la misma cuenta en Python
    (los dos lados corren los casos de `economia.json`, así que si una cambia sin la otra, alguna prueba falla).
    Rechaza un artículo desconocido; y al guardar, con la fila bloqueada, a cada compra nueva le cobra el precio de
    hoy si lo ganado alcanza, y si no la quita. Lo puesto que el jugador no tiene (un tema sin su logro o sin su
    compra) vuelve a lo de entrada. Nada de eso rechaza el progreso: un 400 por una compra dejaba sin guardar también
    la XP, los niveles y la racha de cada guardado siguiente. La respuesta trae lo guardado y el navegador lo adopta
    (`adoptSaved` en `core/game.ts`). Una compra ya guardada no se vuelve a revisar y conserva su fecha y su precio.
  - *Dónde se ve*: la vitrina («Tu estilo») y la tienda, en el perfil; el saldo, en la barra de arriba; la medalla destacada, junto al nombre en el
    ranking. En el celular, si la barra de arriba lleva números, se esconde «Políglota» y queda el logo, y si los chips
    no caben van en dos filas.
  - *El tema Holograma* (el primero de los futuristas, `themes/holograma.css`, borrado el 2026-12-11) se describe a
    continuación. Fue la identidad única de la app por poco tiempo y después uno de los cuatro temas; queda como
    registro.
  - *Oscura primero* (`themes/holograma.css`, la capa del tema sobre la base común de `styles.css`): el modo oscuro
    vive en `:root[data-skin='holograma']` y el claro lo redefine (según el sistema con `prefers-color-scheme: light`
    y forzado con `data-theme="light"`; `ui/styles.test.ts` exige que los dos bloques sean idénticos y que estén en su
    consulta). Fondo `#04070d` con un resplandor azul petróleo arriba y una cuadrícula técnica de 32 px que se
    desvanece hacia abajo, en una capa fija (`body::after`) que no se repinta al desplazarse ni al escribir. Cian
    `#3ee6ff` (`--accent`) para lo que se toca, el foco y las esquinas; magenta `#ff5bd6` (`--special`) para el reto
    del día, lo recomendado, lo legendario y el «¡Aquí!» del mapa.
  - *El tema claro, «laboratorio»*: no es una inversión. Superficie clara y fría (`#e9f1f5` y paneles `#f9fcfd`),
    tinta azul petróleo profunda (`#06293a`), y el cian y el magenta oscurecidos hasta cumplir el contraste (`#00758c`
    y `#b0138f`, con texto blanco encima); el brillo baja a un halo suave. Lo que es una pantalla (el editor Vim, la
    mecanografía, la consola de código, las insignias de pista y la escena de las trampas) sigue oscuro en los dos temas.
  - *Contraste*: cada par se midió en los dos temas. El texto que se lee pasa 7:1 (13 a 18 en el oscuro, 12 a 15 en
    el claro); los rótulos y el texto de estado, 4.5:1 (el gris `--muted` da 8.4 y 6.9 sobre los paneles, el cian como
    texto 12.1 y 6.2); los bordes de los campos y el foco, 3:1 (5.0 y 3.6). El brillo nunca cuenta como contraste. Los
    colores de las pistas no se tocaron (vienen del contenido): cada logo va en su color sobre la pantalla oscura de
    su insignia, con 3:1 o más en todas las pistas (el más justo, Nube y DevOps, 3.23; `ui/badge.test.ts`, que revisa
    cada semilla). axe completo sin
    faltas en el navegador, en los dos temas, en 1280 y 390 px.
  - *Letras*: tres familias, cada una con un trabajo. **Chakra Petch** 600 para títulos e interfaz (rótulos en
    mayúscula con espaciado, botones, navegación, nombres de tarjeta): la voz técnica del HUD. **Atkinson Hyperlegible
    Next** 400 y 600 para el texto corrido (lecciones, explicaciones, opciones, descripciones): se probó Chakra Petch en
    una lección y no sirve para párrafos, porque sus paréntesis parecen corchetes («(&mut)» se lee «[&mut]», grave en
    una app de código) y sus letras cuadradas cansan; Atkinson se dibujó para distinguir cada letra (I, l y 1; 0 y O)
    y pesa poco. **JetBrains Mono** variable para el código, el editor Vim, la mecanografía, las teclas y las cifras
    (los contadores del inicio, la XP, las líneas de estado). Todas de Fontsource con versión exacta y licencia OFL,
    empaquetadas (la CSP solo deja recursos del mismo origen), con `font-display: swap`, solo latin y latin-ext: unos
    114 KB entre los dos subconjuntos (una página en español baja solo los latin, unos 75 KB). JetBrains Mono mide
    0,6 em por carácter, como DM Mono, así que el editor y el teclado no cambiaron de geometría: se comparó caja por
    caja en el navegador (el editor de un nivel, el teclado de mecanografía y el editor libre de Práctica, en 1280 y
    390 px y en los dos temas). `font-synthesis-weight: none` sigue: lo que pide 700 usa el 600 de verdad.
  - *Componentes con el lenguaje del HUD*: los paneles (`.card`, las tarjetas de pista, los contadores y los mundos)
    son translúcidos sobre la cuadrícula, con borde fino y las esquinas marcadas en cian (una capa encima del borde,
    `::after`, así que cualquier fondo las conserva; en el reto del día van en magenta y en el mundo en curso, en el
    color de la pista). Los botones tienen dos esquinas cortadas (el cuerpo va en `::before` con `clip-path`, así el
    marco del foco no se recorta) y un halo que sigue la forma cortada (`drop-shadow`): el principal brilla apenas en
    reposo y todos se encienden al apuntar o enfocar. Rótulos y títulos de sección en mayúscula con espaciado, con un
    marcador cian y una línea hasta el borde. Barras de progreso con marcas cada 10 % y el relleno que brilla en su
    color. El foco es un marco cian de 2 px separado del control, que nunca se anima. Las líneas de estado del inicio
    y de Puzzles tienen aire de prompt («> Rango 7 · Programador…» con un cursor que parpadea unas veces), sin cambiar
    sus textos: la marca y el cursor son decorativos.
  - *El mapa como mapa de navegación*: cada nivel es un punto de ruta (un disco con un anillo interior) y entre uno y
    otro hay un trazo en ángulo recto, como una pista de circuito: lleno y en el color de la pista lo recorrido,
    punteado y apagado lo que falta. Cada fila pone su nodo en su lugar del zigzag y dibuja su tramo vertical y el
    horizontal que viene del nodo anterior, así el trazo no depende del alto de cada fila; a la derecha del centro el
    nombre va a la izquierda del nodo. En el teléfono, un camino recto.
  - *Consolas*: el editor Vim y la mecanografía son pantallas oscuras en los dos temas, con el cursor de bloque en
    cian que brilla, la selección en azul petróleo y el marco que se enciende con el foco. Solo cambiaron colores y
    brillo: bordes, rellenos, letra y alto de línea quedaron iguales.
  - *Resultados con aire de «misión cumplida»*: el rótulo es una etiqueta de estado, las estrellas brillan sobre un
    resplandor y una línea de escaneo recorre la tarjeta una vez al aparecer.
  - *Termi* (retirado el 2026-12-03 con las otras once, ver *Peuco, la única mascota*; queda como registro de su
    diseño) (`ui/mascots/termi.tsx`; gris en los cuatro temas, y el tema pone solo el trazo y los efectos): una terminal chica (un monitor con su soporte) con la cara dibujada en la pantalla: los
    ojos son barras y la boca, el prompt «>_» con su cursor magenta; pensando muestra «…», celebrando abre la boca y
    pone los ojos en «^ ^», sorprendido abre los ojos en anillos y durmiendo los cierra. La carcasa es opaca y gris
    en todos los temas (`--termi-gray`); la pantalla es oscura y la cara va en neón. En Holograma el tema le suma el
    contorno cian que brilla, una línea de escaneo que recorre la pantalla y el disco de luz del proyector debajo. Es
    una de las doce mascotas y puede acompañar los mismos lugares que las otras (la bienvenida, los resultados, «Te quedaste sin vidas», los estados vacíos, Puzzles y las pantallas de carga). Su
    voz es humor seco de terminal (códigos de salida, colas, barras de progreso), pero se alegra de verdad: «Proceso
    terminado con código 0. Es lo mejor que te puedo decir.» Habla en español neutro, tuteando y sin adjetivos con
    género, y su globo es una salida de la terminal, en monoespaciada. Es decorativo (`aria-hidden`), la frase sale de
    una semilla y no del azar, se mueve menos de 5 segundos (dos pasadas de escaneo, dos parpadeos, el cursor unas
    veces, un salto al celebrar) y nada con «reducir movimiento». Celebra o consuela, nunca apura. El ícono de la
    pestaña es su pantalla.
  - *Íconos propios* (`ui/Icons.tsx`): el mismo set, con trazo fino (1,75 px). Cada logro va en un medallón
    hexagonal de línea fina que brilla en el tono de su tipo (avance en cian, precisión en verde, constancia en
    naranja, retos en magenta, XP en dorado); bloqueado, el contorno va punteado y apagado, con candado. Un logro nuevo
    sin ícono hace fallar `ui/identity.test.tsx`.
  - *Con mesura*: el brillo está en lo que se toca, en lo que avanza y en lo especial, nunca en el texto corrido;
    `backdrop-filter` solo en la barra de arriba en pantallas anchas; nada se repinta en cada tecla salvo el cursor.
    Con «reducir movimiento», nada se mueve.
- **Las vistas, rediseñadas con Cristal** (2026-12-02), a pedido («mejorar o cambiar el diseño de sus vistas, de la
  mascota y etc.»). Antes de tocar nada se sacaron capturas de cada pantalla en escritorio y teléfono y se revisaron con
  las skills de diseño de skillsf99 (`design-critique`, `frontend-design` y `make-interfaces-feel-better`). Los cuatro
  temas tenían la misma distribución y solo cambiaban la pintura, así que los cambios van en la base (`styles.css`) y
  los reciben todos.
  - *Inicio*: lo principal de quien vuelve es seguir, y era un botón con el título del nivel entre otros dos. Ahora es
    una tarjeta con la pista, el mundo, el nivel y el avance de la pista, y su botón dice «Continuar» (el lector de
    pantalla oye también con qué nivel). Si hay repaso pendiente, el repaso sigue primero. La mascota recibe a quien ya
    juega con una frase de un momento nuevo, `saludo` (que no dice cuánto tiempo pasó: puede ser una hora o un mes), y
    celebra si la meta del día está cumplida. El reto del día y las misiones van lado a lado en una pantalla ancha.
    «En curso» junta hasta tres pistas empezadas y sin terminar (sin la de la tarjeta), de la jugada más hace poco a
    la más antigua; después va el camino recomendado (lo que ya empezaste antes de lo que propone la app) y al final la
    lista de las 29, que es más densa: cuatro por fila y la descripción en dos líneas.
    El escritorio pasó de 3.300 a 2.800 px de alto con más contenido arriba. El marco ancho creció a 1.120 px.
  - *Partida*: la mitad de abajo quedaba vacía y la mascota no estaba donde más tiempo se pasa. Ahora acompaña la
    consigna y reacciona a lo que pasa: contenta al llegar, pensando con una respuesta elegida, celebra el acierto y
    se sorprende con el error. No va en el examen (una prueba seria) ni en la trampa (la escena ya tiene a Peuco).
    El pie del veredicto lleva un disco con ✓ o ✗, decorativo: el título lo dice con palabras.
  - *Resultado*: la mascota más grande y las cifras (precisión, tiempo, combo) en fichas.
  - *Mapa*: la guía del mundo es una pastilla con su libro y la prueba para saltarlo, un enlace más discreto. La
    mascota espera junto al «¡Aquí!» del nivel que sigue (en un teléfono angosto no cabe y queda solo la etiqueta).
  - *Perfil*: 7.800 px en una columna angosta pegada a la izquierda. Desde 1.000 px va en dos columnas: lo que hiciste
    (rango, cifras, semana, insignias, logros, certificaciones) y cómo se ve tu app (vitrina, tienda, medallas), tus
    pistas y los ajustes. En el teléfono, una columna en el mismo orden.
  - *Una mascota más viva, sin moverse de más*: las animaciones siguen durando menos de 5 segundos (WCAG 2.2.2), así que
    la vida no viene de un movimiento en bucle sino de reaccionar: se sacude con un error, se ladea al pensar, salta al
    celebrar y al apuntarla con el mouse. Cada reacción dura menos de un segundo y con «reducir movimiento» no hay
    ninguna.
  - *Rulo*, la séptima mascota (retirada el 2026-12-03): un caracol con una @ por concha. En Vim, la arroba repite una macro (`@q`), y un
    caracol avanza un poco cada día sin saltarse pasos: por eso se abre con «Una semana» (siete días seguidos), la
    única que se gana con constancia y no con una parte de la app. Sus ojos van en la punta de las antenas y son lo que
    más cambia entre una cara y otra; los ojos felices quedan sobre el fondo, así que van en el trazo del tema.
  - *Cinco mascotas más, y Prisma de entrada* (2026-12-02; retiradas el 2026-12-03): el dueño pidió opciones de mascota; se le mostraron cinco
    bocetos con tres caras cada uno (Pulpi, el pulpo políglota; Moka, la taza de café; Axo, el ajolote que se
    regenera; Prisma, un cristal con cara; Semi, el punto y coma) y pidió todas, con Prisma por defecto. Prisma es de la
    familia del tema Cristal: la identidad y su mascota cuentan lo mismo. Cursi, la de entrada hasta entonces, sigue
    abierta para todos (quien la tenía puesta la conserva), como Papel con los temas. El ícono de la pestaña pasó a ser
    Prisma. Cada una se abre con un logro que ya existía y que le calza: Pulpi con «Políglota» (cinco pistas), Moka con
    «Día redondo» (las tres misiones de un día), Axo con «Perfeccionista» (volver a intentarlo hasta las 3 estrellas,
    que desde que Cristal es de todos no abría nada) y Semi con «Manos a la obra» (terminar el primer taller o lab).
    Las cinco comparten las piezas de la cara (`mascots/parts.tsx`: ojos, bocas, mejillas, chispas, burbujas, «z») y
    sus estilos (`.mz-*` en styles.css); cada una pone su cuerpo, sus colores (en el `fill` de cada forma, porque no
    cambian con el tema) y dónde va cada pieza. Los tentáculos de Pulpi, las branquias de Axo y el asa de Moka son tubos
    como la ola de Tilde: el borde del tema debajo y el color encima.
  - *Accesorios* (`ui/accessories.tsx`): lentes redondos, bufanda, gorro de lana y corona, de 40 a 120 monedas (un
    tema vale 150). La mascota puesta lleva uno a la vez (`look.accessory`, opcional: un look de antes no lo tiene y se
    lee como ninguno). Para no dibujar 28 combinaciones, cada mascota dice dónde tiene la cabeza, los ojos y el cuello
    con cada cara (`anchors`, en su archivo) y cada accesorio se dibuja ahí. El accesorio va en un grupo con la clase de
    la figura, así salta y se sacude con ella. Sus colores son propios en todos los temas; el marco de los lentes es
    azul para verse sobre el café oscuro de Peuco. El servidor valida el campo y, como con un tema o una mascota,
    guarda como ninguno un accesorio que no se compró (`wearable_look`).
  - *Peuco, la única mascota* (2026-12-03): el dueño pidió quitar todas las mascotas y dejar una sola, un peuco
    (*Parabuteo unicinctus*), la rapaz de Chile que caza en familia. Se quitaron las doce (Prisma, Cursi, Termi, Tilde,
    Patito, Bichi, Michi, Rulo, Pulpi, Moka, Axo y Semi) y Peuco quedó de entrada para todos, sin nada que ganar. Los
    logros que abrían una mascota («Gato en el teclado», «Fontanero», «Pato de goma»…) siguen siendo logros, con sus
    ids y su ícono, pero ya no abren nada; Misión espacial es lo único que abre un logro.
  - *Cómo se dibuja* (`ui/mascots/peuco.tsx`), rehecho el mismo día: del primer dibujo, el dueño dijo «se ve muy
    mal». La crítica (con `design-critique` de skillsf99, sobre las cinco caras a 64 px en los ocho fondos):
    de frente y con ojos blancos grandes se leía como búho o pollito; el contorno blanco grueso de cada pieza lo volvía
    un sticker y dejaba líneas cruzando el cuerpo; y a ese tamaño competían doce piezas (mejillas, escamas, lores,
    muslos, una pluma en la nuca…). Lo que quedó:
    - *De tres cuartos, mirando a la derecha*: el pico ganchudo de perfil es lo que dice «rapaz» a cualquier tamaño, y
      de frente no se puede mostrar. Los ojos son oscuros con su brillo, el lejano más chico, bajo una ceja gruesa que
      es lo que más cambia entre las caras (arqueada contento, levantada de sorpresa, una sola al pensar).
    - *Silueta de rapaz, no de huevo*: hombros anchos con el castaño del peuco, alas plegadas que se angostan hacia la
      cola larga con la punta blanca, y las patas amarillas a la vista. Se probó primero de frente con ojos de anillo
      amarillo: eran los de un búho.
    - *Un solo contorno*: la silueta se dibuja primero en el trazo del tema y más ancha (`.mz-outline`), y encima van
      los rellenos sin trazo; así queda una línea por fuera y ninguna por dentro. `identity.test.tsx` lo cuida.
    - *Solo sus marcas*: café oscuro, hombros castaños, la cola con la punta blanca y el amarillo de la cera y las
      patas. Se quitaron las mejillas y sus estilos (`.mz-cheek`, `.mz-shape` y los que solo usaban las de antes).
    Abre las alas al celebrar y un poco de sorpresa, y cierra los ojos en un arco claro al celebrar y al dormir. Su voz
    habla de mirar desde lo alto y de cazar en equipo, y sus frases pasan las mismas pruebas que las de cualquier
    mascota. El ícono de la pestaña es su cabeza de tres cuartos, con el pico.
  - *Lo guardado sigue valiendo*: un look con una mascota de antes se lee como Peuco en el navegador (`parseProgress`)
    y el servidor lo acepta y lo guarda como Peuco (`RETIRED_MASCOTS` en `progress/validation.py` y `wearable_look`).
    Así nadie pierde su progreso por un look viejo, y el resto del look (tema, medalla, accesorio) se conserva.
  - *El registro queda*: `MASCOTS` y `MASCOT_DEFS` siguen siendo listas y la vitrina dice «Mascota» en singular
    mientras haya una sola; sumar otra es escribir su archivo y su fila del catálogo (y del fixture que comparte con el
    backend).
- **Caracteres con un trabajo** (2026-12-11; `frontend/src/ui/ascii.ts`), a pedido: «actualizar el estilo y diseño
  teniendo en cuenta asciify-engine» (la skill está en `.claude/skills/asciify-engine`, de skillsf99). La portada de
  Atlas tiene un fondo de caracteres, con el kit de `asciify-engine` (versión fija), y el resto de la app no.
  - *Uno por página, y con un trabajo*: la portada es la pantalla que más se repite y la única con un héroe grande.
    Para alguien nuevo es un halo que respira alrededor de Peuco, escrito con símbolos de código (` .:;=+*{}#`), y el
    titular se descifra una vez pasando por varios alfabetos y por símbolos de código, porque la app es políglota. Para
    quien ya juega son curvas de nivel lentas y tenues, que se ven en los huecos entre las tarjetas. Los dos se encienden
    bajo el puntero y mandan un anillo al tocarlos. No hay caracteres en cada tarjeta ni en las pantallas de juego, que
    son para leer y escribir.
  - *Tintas de los tokens*: `--ascii-ink` y `--ascii-ink-strong` salen del texto y del fondo de cada tema (`styles.css`),
    así se ven en claro y en oscuro sin otra paleta. La bienvenida de Atlas usa la tinta clara de su héroe violeta
    (`--hero-muted`). El texto queda despejado (`clear`) y además tiene detrás un velo esmerilado del color del héroe.
  - *Pensado para Atlas*: su héroe violeta y alto deja lugar al halo al lado del texto. Mientras hubo otros temas, el
    fondo era solo de Atlas: los demás traían su propio fondo y un héroe bajo, casi todo texto, donde el campo no se veía.
  - *Sin romper nada*: el kit se baja con un `import()` aparte, solo en la portada (en el build, un paquete propio de unos
    117 KB comprimidos; el principal no lo lleva). Sin WebGL2 (y en jsdom) queda la portada de antes. Si la GPU es
    emulada, el kit dibuja en un canvas 2D a 12 cuadros por segundo. El titular es un `span` propio, para que React no
    escriba encima de lo que el kit está descifrando. Con movimiento reducido el kit deja una imagen quieta. La CSP no
    cambia (el campo corre en el hilo de la página, sin workers de `blob:`).
- **Puzzles** (`#puzzles`, `src/puzzles/`, `screens/Puzzles.tsx` y `screens/PuzzlePlay.tsx`): dieciocho juegos que usan
  lo aprendido en las pistas de otra forma, de ocho a doce puzzles cada uno: el Laberinto Vim, el Crucigrama de regex, las Tuberías de Bash, las Ramas de Git, la Carrera contra el fantasma,
  el Invernadero, la Fábrica, el Banco de pruebas, las Transmisiones, el Misterio SQL, Autómatas, Compuertas, Maquetar, Permisos, Selectores, Subredes, Planificador y Registros. Se abren
  avanzando por las pistas (abajo, «Dentro del camino»).
  - *Un contrato para todos* (`puzzles/types.ts`): cada tipo trae sus puzzles (id, título, dificultad de 1 a 3) y un
    componente que juega uno y avisa con `onSolved({ stars, detail })`. La sección los muestra todos igual: el
    índice, el «Cómo se juega» (el `howTo` del tipo, plegable; abierto la primera vez que se juega ese tipo, y una sola
    vez por pantalla: por eso el laberinto ya no trae el suyo), la pantalla de un puzzle (el tipo en el h1, el puzzle
    en un h2) y el aviso de resuelto. Si un tipo deja volver a jugar sin desmontarse (la revancha del fantasma, el
    «Reiniciar» del laberinto), avisa otra vez en cada vuelta; la sección se queda con lo mejor. «Jugar de nuevo»
    remonta el componente con otra `key`.
  - *Maquetar sin el navegador* (`puzzles/maquetar/`, #496): la bodega se dibuja con lo que calcula `layout.ts`, no con
    el CSS del jugador, así lo escrito nunca llega a la página y el modelo se prueba en Vitest. Acepta pocas
    propiedades, con valores acotados, y rechaza el resto con un mensaje en vez de saltarlo como el navegador. Manda
    Chromium, que es lo que el jugador ve en cualquier otra página: `layout.test.ts` trae un caso medido por cada
    valor, y la e2e `maquetar.e2e.ts` arma cientos de bodegas al azar en Chromium y exige la misma posición. Así se
    supo que con espacio de menos `space-around` y `space-evenly` se alinean al borde de arriba o de la izquierda
    (`safe`), no al centro, y que el acomodo automático de grid no baja de a una fila como dice css-grid-1 §8.5: si
    lo que le estorba a una caja empieza más abajo, salta a la primera línea en que termina una caja de la fila
    actual. La frontera: la grilla no agrega columnas más allá de su plantilla (una línea después de la última o un
    `span` más ancho se rechaza), porque con ellas el acomodo de Chromium no siempre coincidía y ningún puzzle
    las necesita; las filas sí crecen hacia abajo. El dibujo repite la tabla, que lo dice todo en texto (también en el
    diseño Terminal).
  - *Selectores con motor propio* (`puzzles/selectores/`, #519): el selector lo lee `selector.ts`, que dice qué toma
    de un árbol que es un dato, y la vista se arma con elementos de React: lo escrito nunca llega a la página como
    HTML ni como CSS. No usa el `querySelectorAll` del navegador por dos razones: las pruebas corren en jsdom, que no
    es Chromium, y el puzzle acepta menos que el navegador (sin `:hover`, `:has()`, pseudoelementos, escapes ni
    `[class…]`, que eligen por cosas que la bodega no muestra o por pedazos de palabras) y lo dice con un mensaje. Manda
    Chromium: `selector.test.ts` trae un caso medido por cada forma aceptada y `selectores.e2e.ts` compara miles de
    árboles y selectores al azar, también rotos, con `document.querySelectorAll`. Así se vio que `-->` no es un nombre
    para CSS, que Chromium se equivoca con `:nth-child` cerca de 2^31 (los números van hasta 999) y que `<html>` cuenta
    como primer y último hijo. El árbol vive en `<body>` de un documento sin modo
    quirks: las clases y los ids distinguen mayúsculas, las etiquetas y los nombres de atributos no. Las bodegas se
    armaron contra una fuerza bruta (`puzzles.test.ts`): cada selector que las resuelve hasta tres caracteres sobre el
    par tiene que tomar lo mismo que el de referencia en sesenta bodegas mutadas, o es una trampa.
  - *Subredes, un modelo que calza con Python* (`puzzles/subredes/`, #518): `net.ts` lee direcciones, prefijos,
    máscaras en puntos y redes de destino (estrictas: sin bits de equipo) igual que `ipaddress` de Python, salvo la máscara
    invertida, que no acepta: `casos_ipv4.py` saca con semilla unos 2500 casos, la mitad rotos (ceros a la izquierda,
    256, octetos de más, dígitos de otro alfabeto), y `net.test.ts` los compara, con tablas de rutas al azar para el
    prefijo más largo. La red es un modelo, no una simulación de Linux: un paquete se entrega directo si el destino está
    en la red de la interfaz y alguien en ese switch o cable tiene esa dirección, y si no va por la ruta de prefijo más
    largo (con empate, la de la interfaz) a un siguiente salto que tiene que estar en una red del que manda; solo los
    routers (y el del proveedor) reenvían, y un TTL de 16 saltos corta las vueltas. No hay ARP de verdad, rp_filter,
    cortafuegos ni NAT: «le llega» quiere decir que el paquete alcanza al equipo. Cada puzzle dice, además de quiénes se
    hablan, a quién no le debe llegar nada; sin eso, una máscara más ancha de la cuenta también cumplía (la prueba
    `puzzles.test.ts` lo muestra quitándole esa meta a uno). La búsqueda de trampas cambia uno y dos campos con todos
    sus valores cercanos (las direcciones de red y de broadcast, los vecinos, cada máscara de /1 a /30, las redes de cada
    dirección), recorre enteros los puzzles de uno o dos campos y prueba 4000 configuraciones al azar: todo lo que
    cumple las metas tiene que dejar igual quién le llega a quién. Lo escrito se lee con expresiones ancladas, hasta 40
    caracteres, y se muestra como texto de React.
  - *Planificador, un motor que calza con otro en Python* (`puzzles/planificador/`, #520): `model.ts` simula cada
    política por ms, en uno o dos núcleos, con reglas dichas en el «Cómo se juega» (empates por llegada y después por la
    lista; en round robin, el que agota su quantum vuelve detrás del que llega en ese ms; con dos núcleos, el 1 toma
    primero), y corre los planes escritos a mano. `casos_planificador.py` es una referencia escrita aparte, con otra
    forma: saca con semilla cientos de simulaciones y planes al azar, también rotos, y `model.test.ts` exige los mismos
    tramos, esperas, cambios de contexto y problemas; las esperas de los ejemplos de la pista van en su propia prueba. La
    espera es el retorno menos la duración, y el cambio de contexto se cuenta pero no cuesta tiempo: es un modelo, no
    Linux. La búsqueda por fuerza bruta (`puzzles.test.ts`, y la misma en Python) recorre todo lo que se puede escribir:
    cada política con cada quantum de 1 a 20, cada orden y reparto, y cada forma de partir los procesos en tramos de
    1 ms o más. Con eso, cada puzzle resuelve solo con lo que enseña (SJF, round robin con quantum 2 o 3, prioridad
    expropiativa, SRTF…), cada meta falla con alguna respuesta y hace falta (sin ella resuelven más), y donde la meta es
    la espera promedio de un plan, el tope es la mejor posible. Un plan que no se puede correr no cuenta como prueba
    fallida, y lo que escribe el jugador se lee con expresiones ancladas, hasta 60 caracteres, y se muestra como texto.
  - *Registros, una máquina de juguete con su gemela en Python* (`puzzles/registros/`, #517): `machine.ts` lee el
    programa (`assemble`) y lo corre de a una instrucción (`step`, sin DOM, que devuelve un estado nuevo). Tiene 32
    registros de 32 bits con signo, `x0` fijo en 0, 16 palabras de memoria y las instrucciones de la lección
    «Ensamblador» más `in` y `out`, que son del juguete: `in` con la entrada vacía termina el programa, así que un ciclo
    sin condición sirve para cualquier largo. Todo lo que arma texto tiene tope (2000 caracteres, 80 líneas, 5000 pasos y
    64 números de salida), lo escrito se muestra cortado en los errores y siempre como texto, y solo el espacio, el tab y
    el espacio duro separan palabras: una `х` cirílica o un dígito ancho no pasan por un registro. `casos_registros.py`
    es la referencia escrita aparte: 500 programas al azar, también rotos, y `machine.test.ts` exige la misma salida,
    pasos, registros, memoria y el mismo problema en la misma línea. Los dos pares salen de la referencia de cada puzzle.
    La misma referencia en Python busca por fuerza bruta: todos los programas de hasta 4 instrucciones en los cinco
    primeros (con los registros de la referencia; se llenan corriendo, y una salida equivocada corta la rama), y los que
    están a un cambio de cada referencia (una instrucción menos y otra cambiada, o una cambiada). A dos cambios (dos
    cambiadas, o una o dos menos y otra cambiada), en El mayor, Multiplicar, Al revés y El máximo, busca
    `dos_cambios.mjs`, aparte y en JavaScript porque en Python tardaría horas: lee la referencia de
    `registros.casos.json` y escribe `registros.dos-cambios.json`, unos 17 a 62 millones de programas por puzzle en
    unos 3 minutos. `puzzles.test.ts`
    exige lo que encontró: nada más corto, nada del mismo largo con menos pasos y ninguna trampa, un programa que pasa
    las entradas del juego sin hacer lo pedido, en 300 entradas al azar. Esa búsqueda mejoró dos referencias (El máximo
    bajó de 8 a 6 instrucciones, y Multiplicar sumando dio un paso menos por par) y obligó a sumar entradas con un 0 o
    un 1 a media cinta; la de dos cambios, que vino de la revisión, sumó un par (0, b) seguido de otro en Multiplicar y
    un valor igual a su dirección en Al revés. Los dos programas que pasaban antes quedan como pruebas que tienen que
    fallar. Nada de esto prueba que los pares de El mayor (6), Multiplicar, Al revés y El máximo sean los mínimos
    posibles: la búsqueda exhaustiva llega a 4 instrucciones, y lo demás solo dice que nada cerca de la referencia los
    mejora. El editor es un `textarea` sin autocorrector ni mayúsculas automáticas; la corrida se lee en
    una lista (la instrucción que sigue con `aria-current` y «← sigue» en texto) y en tablas, y cada paso se anuncia.
  - *Dentro del camino* (`puzzles/gates.ts`, `core/unlocks.ts`; pedido de Benjamin, 2026-12-30): cada puzzle y cada
    taller se abre al terminar un nivel que enseña lo que pide. Antes estaban todos abiertos y vivían aparte: nadie los
    encontraba desde una pista. La llave es una lista de niveles `pista/nivel` y basta **uno**: lo que se practica en
    cualquier lenguaje (el Invernadero, la Fábrica, el Banco) se abre desde varias pistas. Un nivel saltado con la
    prueba de un mundo también abre.
  - *Se calcula, no se guarda*: lo abierto sale de `progress.levels`, así que no hay campo nuevo ni migración, y quien ya
    avanzó encuentra abierto lo que le toca. Lo que ya se resolvió o se empezó nunca se cierra. Un puzzle no se abre
    resolviendo otro: uno que se resiste no tapa a los demás. Si las pistas que sirve el backend no traen ninguno de los
    niveles de la llave, queda abierto, para que un cambio de contenido no encierre nada.
  - *Dónde se ve*: en el mapa de la pista, una parada después del nivel que los abre; en la lección, qué se abre al
    terminarla; en el resultado, «Desbloqueaste en el camino»; en los índices, lo cerrado dice con qué nivel se abre y
    lleva a su pista. Cada juego sigue con su «recomendado», el siguiente abierto sin resolver. Tampoco hay vidas ni nada
    que se pierda al salir («Salir» está siempre arriba, sin preguntar).
  - *Un progreso aparte*: los puzzles y los talleres no cuentan en la barra de la pista. El mapa, el inicio y cada índice
    muestran el suyo: resueltos, estrellas y abiertos. La certificación sigue pidiendo los talleres de su pista, y no se
    puede trabar: la llave de cada taller es un nivel de esa misma pista (hay una prueba).
  - *XP* (`applyPuzzle` y `puzzleValue` en `core/game.ts`): un puzzle vale 10 × dificultad más 10 por cada estrella
    después de la primera (fácil 10–30, medio 20–40, difícil 30–50), bastante menos que un nivel nuevo, para que no
    reemplace aprender. La primera vez da su valor y mejorar da la diferencia: lo ganado con un puzzle es siempre su
    valor con las mejores estrellas, así que no conviene resolverlo mal a propósito para después mejorarlo (con la
    regla anterior, 1 estrella y después 3 daba más que 3 a la primera). Repetir sin mejorar no da nada. La XP doble y las misiones funcionan como en el resto: el puzzle cuenta como un acierto y su tiempo,
    con tope de dos ejercicios por punto de dificultad (4, 8 o 12 minutos).
  - *Racha*: la sostiene resolver un puzzle por primera vez o mejorar sus estrellas, porque eso es aprender; repetirlo
    no, como repetir un nivel dominado.
  - *Logros*: «Primer puzzle», «Todo terreno» (uno de cada tipo; el pedido decía «Puzzlero», que no es neutro en
    género) y «Mente maestra» (todos con 3 estrellas; el número sale del catálogo, y quien ya lo tiene no lo pierde cuando llega un juego nuevo).
  - *En el progreso*: `puzzles`, con clave `tipo/id` y valor `{ stars, at }` (las mejores estrellas y la fecha de la
    primera vez). La fusión entre dispositivos se queda con las mejores estrellas y la fecha más vieja; el servidor
    la valida estricta (tipos conocidos, ids en kebab-case, hasta 500 entradas) y `parseProgress` descarta solo las
    entradas que el servidor rechazaría. El récord del fantasma (la carrera tecla por tecla) se queda en el
    dispositivo, fuera del progreso, como las teclas débiles.
  - *Carga aparte*: la sección (los cuatro componentes, el simulador de coreutils y sus estilos) se baja al entrar con
    `React.lazy`: sumaba 28 KB comprimidos (un 20 %) al JavaScript inicial. En el inicial queda solo el catálogo
    (`puzzles/catalog.ts`, con la lista de cada tipo: id, título y dificultad), que usan los logros, el inicio y la
    lectura del progreso: medio KB sin comprimir por tipo. Hasta #544 traía los datos completos y pesaba unos 170 KB.
  - *En la app*: sin menú de secciones. Hasta el 2026-12-30 hubo una barra (a la izquierda en el escritorio, abajo en el
    teléfono); Benjamin pidió quitarla porque los puzzles y los talleres ya están en el camino. Práctica, Puzzles, Talleres y
    Ranking son tarjetas del inicio, antes de la lista de pistas; el logo vuelve al inicio desde cualquier pantalla; el
    perfil está arriba (en el inicio dice «Perfil»; en las demás, es el rango), junto al buscador. Práctica enlaza a
    Puzzles. La mascota acompaña el índice con una frase del día.
- **El Invernadero** (`src/puzzles/invernadero/`): programar al bot de la bahía de cultivo de la nave, en **cualquier
  lenguaje**. Benjamin pidió juegos del género de los que se programa un robot que trabaja una grilla, con el proceso
  `replica-*` de skillsf99 y que se pudiera usar cualquier lenguaje. El recon, la arquitectura, el diseño, las pruebas,
  la paridad y la marca están en `docs/replica/invernadero/` (la carpeta de arriba es la de las mecánicas de
  Duolingo).
  - *Original, no una copia*: del juego de referencia se tomó el género (un robot en una grilla, actuar cuesta tiempo,
    mirar no, las órdenes que aparecen de a poco, puntuar por el tiempo simulado) y nada de lo que es suyo: ni el
    nombre, ni el robot, ni el arte, ni sus puzzles característicos, ni los nombres de su API. El tema sale de la
    identidad Holograma: la bahía de cultivo de la nave, con un bot de mantenimiento. Lo que sus jugadores critican
    (errores que pasan callados, documentación incompleta, cambios que se pierden) está resuelto a propósito: cada
    error explica qué pasó y en qué línea, «Comandos del bot» documenta todas las órdenes en los tres formatos, y el
    borrador de cada puzzle y lenguaje se guarda en cada tecla.
  - *Un protocolo de líneas* (`sim.ts`): todo pasa por `Bay.handle(línea) → respuesta` («move east» → «ok»). Por eso
    cualquier lenguaje sirve: el que corre en el navegador usa una biblioteca chica que arma esas líneas (`api.ts`,
    `python.ts`), y el que corre afuera las escribe en su salida estándar. El simulador es determinista (sin azar ni
    reloj): una corrida es su lista de acciones.
  - *Tres caminos, ningún servidor que corra código*: JavaScript y TypeScript (Sucrase quita los tipos; no se
    revisan) corren en un worker, como la zona de código; Python corre en el mismo worker con Pyodide, que la app
    publica en `assets/pyodide-<versión>/` (13,5 MB que se bajan solo al elegir Python o al guardarlo desde el
    perfil, sin CDN: la CSP y la privacidad lo piden). Cualquier otro lenguaje corre en el computador del jugador con
    el puente (`invernadero.mjs`, armado con el mismo simulador y los mismos puzzles por `build-bridge.ts`), que al
    terminar imprime un **código de repetición** (`replay.ts`). El puzzle vuelve a correr esas acciones en su
    simulador: no tiene que creerle a nadie.
    Un servidor que corriera código de cualquiera se descartó: es lo más riesgoso que se le podía agregar al backend,
    que solo guarda progreso.
  - *Los iniciadores* (`starters.ts`): Python, JavaScript, TypeScript, Rust, Go, C, Bash y Ruby, cada uno con la
    biblioteca del bot para su lenguaje y un ejemplo que resuelve el primer puzzle. Las pruebas los compilan y los
    corren con el puente de verdad (`bridge.test.ts`); los que necesitan un compilador que no está instalado se
    saltan sin que la puerta lo exija.
  - *Los puzzles* (`puzzles.ts`): cada uno practica una idea (repetir, bucles anidados, condiciones, esperar,
    funciones, estado, recorrer con listas, búsqueda en anchura) y trae una solución de referencia en JavaScript que
    las pruebas corren: el par es lo que gasta. En «Ruta entre pilares» el par es el recorrido más corto que existe, y
    una prueba lo confirma probando todos los órdenes.
  - *Archivos de Pyodide con `.js`*: nginx sirve `/assets/` con `nosniff`, y un `.mjs` podría llegar con un tipo que
    el navegador no acepta como módulo. Los dos módulos se publican como `.js` y se cargan pasándole a Pyodide el
    suyo (`createPyodideModule`). El worker queda vivo entre corridas para no volver a cargar Python; solo se
    reemplaza cuando hay que cortarlo (8 segundos sin terminar, sin contar la carga).
  - *El editor*: un textarea con Tab que indenta (Python lo necesita), Enter que mantiene la sangría y Ctrl+Enter que
    corre. Para no atrapar el foco del teclado, Esc y después Tab sale, y la ayuda bajo el editor lo dice.
  - *El backend acepta el tipo*: `PUZZLE_KINDS` en `progress/validation.py` ahora incluye `invernadero`. Sin eso, el
    progreso de quien resolviera un puzzle del Invernadero se rechazaba entero al guardarse; una prueba del frontend
    compara las dos listas para que no se vuelvan a separar.
- **La Fábrica** (`src/puzzles/fabrica/`): el programa del jugador arma la cubierta de producción de la nave (cintas,
  hornos, prensas y mezcladoras) y, cuando termina, la fábrica corre sola hasta cumplir el pedido. Se pidió como
  «otro modo para crear una fábrica a partir de programación», en cualquier lenguaje. Recon, arquitectura, pruebas,
  paridad y marca en `docs/replica/fabrica/`.
  - *El código construye, no maneja*: en el Invernadero el programa maneja al bot paso a paso; aquí el programa es el
    plano. Por eso un puzzle se piensa como un diseño (funciones que arman módulos, bucles que tienden cintas, una
    búsqueda en anchura que traza el camino) y el puntaje es lo que cuesta, no el tiempo. El tiempo es un límite.
  - *Original*: de los juegos de fábricas se tomó lo que es del género (cintas, colas, recetas con tiempo, un pedido,
    puntaje por costo); no sus objetos, sus máquinas ni su arte (`docs/replica/fabrica/recon.md`, «Fuera de
    alcance»). Las piezas tienen forma además de color.
  - *Determinista*: un tic mueve lo que puede moverse (repitiendo hasta que nada cambie, en orden de lectura, para
    que una fila llena avance entera y dos caminos se turnen siempre igual), después trabajan las máquinas y al final
    entregan las fuentes. Una cinta no recibe por su frente. La fábrica es su lista de edificios: el código
    `fab1.…` la lleva del puente al navegador, que la arma con las mismas reglas y la corre.
  - *Lo que el recon pedía*: `place` dice por qué no pudo (ocupado, muro, fuera) y la consola lo cuenta, porque
    construir encima de algo es la falla más común de quien arma con código; la reproducción tiene «rápida» y «al
    instante», porque esperar a las piezas aburre; las máquinas que trabajan se marcan en verde.
- **Lo común de los juegos de programar** (`src/puzzles/codigo/`): al llegar la Fábrica, todo lo que no es de un
  juego salió del Invernadero: correr JavaScript, TypeScript y Python contra cualquier juego que hable por líneas
  (`run.ts`), la base de las bibliotecas de Python (`python.ts`), un solo worker para los dos juegos (Python se carga
  una vez y cada corrida vuelve a definir la biblioteca de su juego), el puente y su armado (un `.mjs` por juego) y la
  pantalla (`Programa.tsx`: lenguaje, borrador, reproducción, consola, puente, tabla de órdenes). Las pruebas del
  Invernadero siguieron pasando sin cambios de comportamiento.
- **La vista 3D de los puzzles** (`src/puzzles/mundo3d/`): Benjamin pidió mejorar los puzzles «para que sean juegos
  3D», con la skill `mundo-procedural` de skillsf99. Los cuatro que tienen un mundo (el Laberinto, el Invernadero, la
  Fábrica y la pista de la Carrera contra el fantasma) se ven como maquetas 3D; los de texto (regex, tuberías, banco,
  transmisiones) no tienen un mundo que mostrar y siguen igual.
  - *El 3D es otra forma de mirar el mismo estado*: cada puzzle tiene una función pura (`escena3d.ts`) que convierte
    su estado en piezas con una clave estable; el motor compara por clave y anima lo que cambió (deslizar, saltar en
    arco, crecer, encogerse, chispas de una vez). Las reglas, las teclas y las estrellas no cambian. El tablero en 2D
    sigue siendo el respaldo: sin WebGPU (o en jsdom), si el jugador elige «Ver en 2D» (se recuerda en el navegador) o
    si la GPU se cae, se ve el 2D de siempre.
  - *WebGPU directo, sin motor de terceros* (lo que pide la skill): mallas, materiales y el atlas de letras se generan
    por código, sin modelos ni imágenes. El motor (`motor.ts`, unos 17 KB comprimido) es un paquete aparte que se baja
    solo si hay un adaptador WebGPU. Dibuja solo cuando algo se mueve, no crea objetos por cuadro y ajusta la
    resolución con lo que mide la GPU (meta: 9 ms por cuadro en una GPU integrada).
  - *Que se lea antes que lindo*: paredes bajas, una cámara alta y un poco girada, y una prueba (`tapados`, en
    `camara.ts`) que tira un rayo desde la cámara a cada moneda, planta, pieza y máquina en cada paso de la solución de
    referencia de cada puzzle: nada puede quedar detrás de una pared. Los colores salen de los tokens `--vim-*`, que
    son oscuros en los dos temas, como el editor Vim.
  - *Accesible igual que el 2D*: el marco del lienzo lleva la misma descripción en palabras que el tablero (y es
    decorativo donde el tablero de verdad es el editor o el texto), la cámara se maneja también con botones, el foco
    del teclado se queda en el puzzle y con «reducir movimiento» nada se anima solo.
  - *Revisado con las dos puertas de la skill*: un banco de pruebas solo de desarrollo (`frontend/dev/mundo3d.html`,
    con el contrato `window.__mundo`) saca capturas de poses fijas que revisa un crítico visual que no vio el código.
    Hicieron falta 18 rondas para que no quedara nada bloqueante ni mayor, y 8 más para arreglar también los menores
    (cada arreglo destapaba otra cosa que mirar). Lo que más enseñó: medir la lectura desde la cámara de juego (un aro
    de pie se ve de canto, una bola café no es un hongo, una pieza rosada desaparece sobre una tapa rosada), que un
    bisel más fino que un píxel necesita bajar su brillo y que las letras chicas se mezclan con su alfa de verdad. Esas
    rondas también encontraron dos errores del motor: las piezas de una misma cosa flotaban cada una con su fase y se
    separaban (ahora comparten la fase con `grupo`), y las partículas avanzaban con el reloj recortado de la cámara y,
    si el motor estaba quieto, nacían ya caídas (ahora llevan su propio reloj). Los últimos puntos sueltos en las aristas
    tenían dos causas. Una era del shader: las derivadas (la grilla del piso, los galones, el brillo) salían de valores
    interpolados en el centroide, que salta de lugar en el borde de cada triángulo; ahora salen de copias interpoladas
    en el centro. La otra, del renderizador por software con que se sacan las capturas: SwiftShader evalúa corrida la
    profundidad de las 4 muestras, y lo que queda escondido a pocos centímetros bajo una superficie visible (la pared
    de la tierra bajo el borde de una bandeja, el muro detrás de una puerta, los brazos del dron dentro del cuerpo)
    asomaba en hileras de puntos a lo largo de las aristas. Se probó y se descartó la sombra, la precisión del búfer
    de profundidad y la interpolación; lo que lo arregla es que cada muestra escriba su propia profundidad desde el
    fragmento. Eso cuesta caro (el fragmento corre una vez por muestra y la GPU ya no descarta antes de sombrear),
    así que el motor lo hace solo cuando el adaptador es por software (`esPorSoftware`, en `gpu.ts`); una GPU de
    verdad calcula bien esa profundidad y usa el shader de siempre. Igual se dejó más holgura donde había poca: la
    puerta sale 3 cm del muro y los brazos del dron nacen en su cáscara. La puerta de rendimiento necesita una
    GPU de verdad: en la nube solo hay un renderizador por software, así que queda pendiente de correr en un equipo
    con GPU (el comando está en el PR que la trajo).
  - *Las piezas de la Fábrica tienen número*: para que una pieza se deslice por la cinta (y no desaparezca y aparezca
    en la casilla siguiente) el simulador le da a cada una un número que no cambia mientras viaja.
- **El Banco de pruebas y las Transmisiones** (`src/puzzles/banco/` y `src/puzzles/transmisiones/`): Benjamin mandó
  una lista de sitios para practicar programación (los de algoritmos y entrevistas, los de dominar un lenguaje, los de
  programación competitiva, los de acertijos matemáticos y el calendario de diciembre) y pidió llevar sus ideas a la
  app con el proceso `replica-*`. Recon, arquitectura, marca, pruebas y paridad en `docs/replica/retos/`. Lo que
  Políglota no tenía de esos sitios era practicar **escribiendo código que se ejecuta**: los ejercicios de las pistas
  se corrigen sin correr nada, y los juegos de programar (Invernadero, Fábrica) manejan un mundo, no resuelven un
  problema con datos. Se sumaron dos tipos de puzzles, sobre el worker que ya corría JavaScript, TypeScript y Python.
  - *El Banco de pruebas*: ocho katas (una función con su nombre, sus parámetros y lo que devuelve). «Probar» corre
    los ejemplos y no cuenta; «Enviar» corre también las pruebas ocultas y, en cinco katas, una **prueba grande**
    (200 000 datos o una grilla de 400 × 400) aparte y con 4 segundos de tope: una solución correcta pero cuadrática
    no llega, y el veredicto lo dice («correcta, pero lenta»). Un envío fallido muestra el caso que falló, con lo
    esperado y lo devuelto escritos en la sintaxis del lenguaje. Las estrellas premian probar antes de enviar: 3 a la
    primera, 2 con uno o dos envíos fallidos, 1 con más (un error de sintaxis o un nombre mal escrito no cuentan).
  - *Lo esperado lo calcula una referencia*: cada kata trae `reference` en TypeScript, y las pruebas pasan cada
    solución que se muestra (en JavaScript y en Python, por el mismo juez que el código del jugador) por todas las
    pruebas. En Python, lo devuelto viaja por JSON: tuplas y listas son iguales, un booleano nunca es un número y un
    conjunto se explica («devuelve una lista»).
  - *Aprender de otras soluciones sin comunidad*: los sitios muestran, al resolver, las soluciones de otras personas
    con votos. Políglota no tiene red social (no-meta), así que trae dos o tres soluciones de referencia con una
    etiqueta (**Clara**, **Ingeniosa**, **Eficiente**, como los votos de «buenas prácticas» e «ingeniosa»), su idea y
    su complejidad. Se pueden ver antes, avisando que dejan una estrella (los sitios hacen perder lo que se ganaría).
  - *Comentarios del banco* (`banco/analyzer.ts`): al aceptar, unas reglas chicas sugieren mejoras de estilo (`var`,
    `==`, `sort()` sin función, un `for` con índice o `range(len())` que solo leen esa lista, `== None`, `[]` por
    defecto…), como el analizador de los sitios por lenguaje. No quitan estrellas. Son pocas y seguras: una regla que se
    equivoca enseña algo falso, por eso `range(len())` y el `for` con índice no se comentan si el índice sirve para otra
    cosa (también dentro de una plantilla o una f-string, cuyo `${…}` o `{…}` se lee como código), si se escribe en la
    lista o, en JavaScript, si el `for` no lleva llaves o declara el índice con `var`. Las soluciones de referencia no
    pueden disparar ninguna (una prueba lo exige). Los Talleres usan las mismas reglas al pasar un paso
    (`workshopComments`), menos las de `print` y `console.log` (ahí imprimir es lo que se pide) y con dos como mucho; ni
    la partida ni la solución de un paso pueden disparar ninguna.
  - *Políglota también aquí*: resolver la misma kata en otro lenguaje es otra vuelta (no da XP de nuevo si no mejora)
    y la kata recuerda en qué lenguajes la resolviste, en el dispositivo, como las teclas débiles.
  - *Las Transmisiones*: un acertijo por día del 1 al 12 de diciembre (el formato del calendario de diciembre, que
    este año dura doce días y ya no tiene tabla global), en dos partes sobre la misma entrada. Se entrega **solo la
    respuesta**: por eso sirve cualquier lenguaje, sin puente. En el navegador hay un editor con JavaScript,
    TypeScript y Python, con la entrada en `INPUT` (y en Python también por la entrada estándar), «Probar con el
    ejemplo» y la última línea impresa propuesta como respuesta: en el teléfono no hay otro lugar donde correr código.
  - *Una entrada por dispositivo, sin servidor*: cada día tiene un generador y dos soluciones de referencia; la semilla
    se crea al azar la primera vez y queda en el navegador (`poliglota.transmisiones.semilla`), y la respuesta se
    calcula ahí mismo. Que alguien pueda leerla desde el navegador no importa: no hay tabla ni premio fuera de la XP de
    puzzles. Por eso tampoco hay espera después de una respuesta equivocada (el original la usa contra el que adivina):
    aquí cuesta una estrella (3 sin equivocarse, 2 con una o dos, 1 con más).
  - *La única espera de calendario*: los demás puzzles se abren avanzando; las Transmisiones, además, llegan
    una por día (`opensOn` en `PuzzleDef`, en hora local, como la racha). Es lo que hace volver cada día en el
    original y no castiga a nadie: los días pasados quedan abiertos para siempre (no se cierran en 2027) y no hay
    reloj. Antes de su día la casilla dice cuándo llega y no es un enlace; «Recomendado» y «Siguiente puzzle» se saltan
    lo que no llegó.
  - *Lo que no se llevó*: mentoría humana, foros, soluciones de otras personas, rating y rondas en vivo (comunidad y
    presión: no-metas), etiquetas por empresa y certificaciones. La ronda contra el reloj en solitario llegó después
    (#316, abajo); quedan abiertos los diseños para replicar en HTML y CSS (`docs/replica/retos/parity.md`).
- **Ramas de Git** (#315, como Learn Git Branching; `puzzles/ramas/`): escribir comandos hasta que el grafo de commits
  quede como el objetivo.
  - *Sin Git de verdad*: `repo.ts` es un modelo puro con `commit`, `branch`, `switch`, `checkout`, `merge` y `rebase`.
    `git.json` guarda 51 secuencias corridas con Git (11 a mano y 40 al azar; `generate-git.mjs` las rehace), y las
    pruebas exigen el mismo grafo y que falle lo mismo. No hay archivos, así que nunca hay conflictos. Un rebase sobre una
    historia con merges se rechaza y lo dice: Git elige un orden que aquí sería una sorpresa.
  - *Cuándo está resuelto*: los dos grafos se comparan por su forma (`compare`). No importan los ids nuevos, el orden en
    que se crearon ni lo que quedó sin rama; sí las ramas, `HEAD` y que una copia de un rebase sea copia de lo mismo.
  - *El dibujo* es el de `git log --graph`: un commit por fila, así las etiquetas nunca se pisan y cabe en un teléfono.
    Las filas son una lista con una frase por commit para el lector de pantalla, y el SVG solo pone las líneas.
  - *Estrellas* por comandos, contra la solución que se enseña. Un comando que falla no cuenta y «Deshacer» descuenta:
    probar es la forma de aprender esto. En dos retos hay un truco que baja del par, y vale.
- **Trampas** (`kind: "trap"`; `exercises/TrapView.tsx` y `exercises/TrapScene.tsx`), a pedido: el dueño mostró
  los videos de 99bugs.dev, donde un personaje cae en una trampa por un error sutil del código, y pidió puzzles así
  dentro de las lecciones. Se tomó el formato (código con un error clásico y su consecuencia a la vista) y no sus
  escenas: el personaje es Peuco (hasta el 2026-12-03, Termi) y los seis escenarios (puente de luz, láseres, esclusa, reactor, compactadora y
  teletransportador) son de una nave, como la identidad Holograma.
  - *Elegir y ver qué pasa, no adivinar el final*: el jugador elige qué va en el hueco y Peuco corre **esa**
    elección. Así la escena muestra siempre la consecuencia del código del jugador (con la correcta se salva, con
    otra cae), y cada opción equivocada trae su salida de consola, que es lo que enseña: qué valor salió y por qué.
    Se descartó la forma «¿se salva Peuco?»: con la respuesta correcta Peuco caería igual, y acertar se sentiría
    como perder.
  - *Un tipo de ejercicio, no una sección aparte*: vive en los niveles, al final y una por nivel, para que cierre la
    idea que el nivel acaba de practicar; por eso también entra en el repaso, el reto del día y la práctica, con las
    mismas vidas y estrellas. Se responde como una pregunta de opciones (el mismo valor `choice`, las mismas teclas
    1–9).
  - *Seis escenas fijas*: cada una sabe dibujar tres estados (antes, salvado y atrapado) y su frase para cada final.
    El contenido solo elige la escena, así sumar trampas es escribir datos. El estado final de cada pieza es un
    estilo fijo y la animación solo recorre el camino: con «reducir movimiento» se ve directo el final, y Peuco
    siempre termina a la vista. Lo que pasó lo dicen la consola (✓ o ✗ y texto) y el pie de la corrección, nunca
    solo el dibujo, que es decorativo.
  - *El personaje es de la historia, no del look*: las semillas lo nombran en las consignas, en los comentarios del
    código y en lo que imprime la consola («Peuco avanza sin puente»), y el contenido no se reescribe por el look de
    cada jugador. Hasta el 2026-12-03 era Termi, aunque la mascota puesta fuera otra; desde que Peuco es la única
    mascota, es también el de la historia, y la escena lo dibuja sin el accesorio puesto (la interfaz dice «Salva a
    Peuco»). La escena es una pantalla oscura en los cuatro temas, hecha con los tokens de cada uno (`--screen`,
    `--neon-cyan`, `--vim-*`); el trazo de Peuco sobre ella lo pone cada capa, y los brillos de lo que da luz son de
    Holograma.
- **Una animación en cada lección** (`Level.demo`; `ui/demo/` y `content/demo.ts`), a pedido: el dueño pidió «una
  animación para aprender de forma didáctica lo que hace, solo al mirarlo», en todas las lecciones.
  - *Seis escenas que leen datos, no 498 animaciones a mano*: `vim`, `typing`, `code`, `terminal`, `table` y `board`.
    Cada lección elige una y escribe sus pasos en la semilla; sumar o cambiar una animación es escribir datos, como
    un ejercicio. El tablero (piezas, flechas y mensajes que viajan) cubre lo que no es código ni texto: estructuras
    de datos, redes, autómatas, flujos y decisiones.
  - *Lo que se ve es lo que pasa*: la de Vim teclea con el mismo motor de los retos, así que la puerta la ejecuta y
    nadie puede mostrar una tecla que hace otra cosa. Las demás las revisa `validateDemo` (que lo que nombra cada paso
    exista y quepa en un teléfono de 360 px: el tablero llega a 4 columnas y 6 filas, y la letra de cada pieza se
    achica para que una palabra no se parta).
  - *Un paso, una cosa, una frase*: cada paso muestra un cambio y una frase corta dice qué pasó. Se reproduce sola
    una vez al quedar a la vista y se pausa sola si sale; «siguiente» y «anterior» reproducen ese paso y se detienen,
    para mirarlo con calma. Con «reducir movimiento» no arranca sola y los cambios aparecen sin transición.
  - *El dibujo es decorativo; la lista de frases, no*: la escena va aria-hidden y quien usa lector de pantalla tiene
    la animación entera como una lista ordenada de pasos, sin una frase nueva cada dos segundos mientras lee.
  - *Arriba del texto, dentro de la lección*: también en el cajón de la lección durante la partida y en la guía del
    mundo. No entra en el índice liviano: viaja con la pista completa.
- **Pista de React** (2026-12-03), a pedido: «cursos de React». Una pista más, no una sección aparte: React no es un
  lenguaje, pero se aprende igual (leer código, predecir lo que se ve, encontrar el error), así que va con los
  lenguajes, después de TypeScript, y en el camino después de Desarrollo web, porque supone JavaScript, el DOM y los
  eventos. Cinco mundos, de JSX y props a Context, hooks propios y memorizar; solo componentes de función y hooks, con
  lo de React 19 (`<Ctx value>`, `ref` como prop, `<form action>`) y React Compiler nombrado donde cambia la práctica.
  - *Comprobado con React de verdad*: los ejercicios no corren código, pero cada «¿qué se ve?», cada conteo de renders
    y cada salida de las trampas se comprobó con React 19.3.1 (el de la app) en jsdom antes de escribirlo. Los conteos
    suponen que no hay StrictMode, y lo dicen donde importa.
  - *El resaltado entiende JSX*: el de JavaScript y TypeScript pinta las etiquetas (`<div`, `</p`) y los bloques
    ```` ```jsx ```` de las lecciones se resaltan como JavaScript. Las demás pistas no cambian, salvo el HTML de
    Desarrollo web, que gana sus etiquetas.
- **Pista de Docker** (2026-12-04), a pedido: «curso de Docker». Va con las herramientas (Vim, mecanografía, IA): no es
  un lenguaje ni un área de las ciencias de la computación, sino algo que se usa todos los días. En el camino va en
  «Construir software», antes de Nube y DevOps: supone la terminal y un poco de Python, y Nube y DevOps supone saber
  qué es un contenedor. Cuatro mundos (imágenes y contenedores, el Dockerfile, puertos, volúmenes y redes, y Docker
  Compose) con un mismo ejemplo de punta a punta: la app `recetas`, que escucha en el 8000, y en Compose sus
  servicios `web`, `db` y `cache`.
  - *Comprobado con Docker de verdad*: cada salida que muestran las lecciones, las animaciones y los ejercicios
    (errores, códigos de salida, lo que reconstruye la caché, los nombres que pone Compose, lo que sobrevive a un `rm`
    o a un `down -v`) y cada salida de las trampas se corrió antes de escribirla, en Docker 29.9.3 con Compose 5.7.1.
    Las apps de prueba usan solo la biblioteca estándar de Python, así que lo que instala `pip` no se muestra.
  - *Resaltado de Dockerfile y YAML*: los bloques ```` ```dockerfile ```` y ```` ```yaml ```` y las animaciones de
    código con esos `syntax` pintan las instrucciones de un Dockerfile y las claves de un `compose.yaml`; los dos
    marcan los comentarios y las variables `${NOMBRE}`, como Bash.
- **Pista de Kubernetes** (2026-12-04), a pedido. Codex dejó en `dev` una primera versión (4 mundos y 16 niveles, con 5
  ejercicios por nivel); esta la amplía sin cambiar sus ids, que son claves del progreso. Los ejercicios reescritos
  llevan su clave vieja a la nueva en `renamedKeys.ts`. Va con las herramientas y, en el camino, en «Construir software»,
  entre Docker y Nube y DevOps: supone saber qué es un contenedor, y el nivel «Orquestar con Kubernetes» de Nube y DevOps
  queda como repaso. Seis mundos:
  - fundamentos del clúster;
  - Deployments;
  - conectividad y configuración;
  - tráfico desde afuera;
  - datos que duran;
  - operación y diagnóstico.

  Todos usan el ejemplo de la pista de Docker: la app `recetas`, que escucha en el 8000, en un Deployment de 3 réplicas
  detrás del Service `recetas`, con `recetas-config`, `db-secreto` y el StatefulSet `db` de Postgres.
  - *Comprobado en un Kubernetes de verdad*: cada salida que muestran las lecciones, las animaciones y los ejercicios, y
    cada opción de las trampas, se corrió antes de escribirla. Se usó un clúster kind de un nodo con Kubernetes v1.37.0,
    ingress-nginx y la StorageClass `standard`. Cosas que no se adivinan y que el contenido cuenta así:
    - `recetas:rota`, sin sondas ni `minReadySeconds`, no frena una actualización: alcanza a estar `Running` un instante,
      cuenta como lista y el rollout la termina con los 3 Pods rotos. `minReadySeconds` o una `readinessProbe` sí la
      frenan.
    - `kubectl port-forward svc/recetas 8080:80` dice que reenvía al 8000, el `targetPort`, y siempre va al mismo Pod.
    - Gana la ruta más larga de un Ingress.
    - `db-0.db` resuelve aunque el Service no sea headless, si `serviceName` lo nombra.
    - local-path solo da `ReadWriteOnce` y `ReadWriteOncePod`.
    - Las PVC de un StatefulSet quedan al escalar hacia abajo.
    - Un archivo de un ConfigMap montado cambia solo, en cerca de un minuto; una variable, no.
    - Borrar un Pod de `recetas` tarda unos 30 s, porque la app no atiende la señal de término.
  - *Lo que no se pudo comprobar*:
    - un clúster de varios nodos: el tablero de un nodo que se cae es conceptual;
    - una nube que entregue la IP de un LoadBalancer: en kind queda `<pending>`, y eso es lo que se muestra;
    - el mensaje de `ErrImagePull` con internet: el contenido nombra solo los estados y los motivos;
    - el plazo de 600 s de `progressDeadlineSeconds`: se vio con 40 s;
    - un clúster sin controlador de Ingress: se probó con una clase que nadie atiende;
    - `kubectl top`, que necesita metrics-server.
- **Pista de Git** (2026-12-07), a pedido: «haz Git». Va con las herramientas, como Docker: se usa todos los días y
  no es un lenguaje. En el camino va al final de «Programar»: supone la terminal (el primer mundo de Bash) y leer un
  poco de Python, y queda antes de Ingeniería de software, cuyo nivel de Git en equipo pasa a ser un repaso. Cuatro
  mundos (primeros commits, ramas, deshacer y trabajo en equipo) con el ejemplo de Docker y Kubernetes: el repositorio
  `recetas`, que Ana empieza en su computador y en el cuarto mundo sube a GitHub, donde se le suma Bruno.
  - *Un quinto mundo, «Investigar la historia»* (#437, Loop 302): buscar en la historia (`git log -S`, `-G`, `--grep`,
    `-p` y `git blame`), encontrar con `git bisect` el commit que rompió `test.py`, y traer un solo commit con
    `git cherry-pick` (`-x`, rangos, conflictos y `-m` para una fusión). El mismo `recetas`, con una historia armada
    con fechas fijas: un descuento que pasa de `0.1` a `10` es el error que busca `bisect`. Quedan fuera los hooks, los
    submódulos, los worktrees, las etiquetas anotadas con `git describe` y `cherry-pick` en el puzzle Ramas de Git.
    Cosas que no se adivinan y que el mundo cuenta así: `-S PUERTO` no lista el commit que cambió `8000` por `5000`
    (la cuenta no cambia, `-G` sí lo lista); `git bisect run` termina en el último commit que probó, que puede ser
    uno bueno, no en el primero malo; y `cherry-pick` conserva el autor y cambia quien hace el commit.
  - *Los comandos de hoy*: `git switch` y `git restore` primero. `git checkout` y `git reset HEAD <archivo>` se
    nombran una vez, como la forma antigua que sigue funcionando, y se aceptan en las respuestas donde hacen lo mismo.
  - *Mayúsculas donde Git las distingue*: las respuestas escritas no las miran, salvo en los ejercicios donde cambian
    el comando (`-d` y `-D` al borrar una rama, `-a` y `-A`, `HEAD`, que Git no reconoce como `head`), que llevan
    `caseSensitive`.
  - *Comprobado con Git de verdad*: cada salida que muestran las lecciones, las animaciones y los ejercicios, y cada
    opción de las trampas, se corrió antes de escribirla, en Git 2.43, con un repositorio `--bare` local en el papel
    de GitHub y un segundo clon en el de Bruno. Las fechas de los commits van fijas, así que los hashes son de verdad.
    Las salidas van en inglés, como las imprime Git, recortadas a las líneas que importan y con las tabulaciones como
    espacios. Cosas que no se adivinan y que el contenido cuenta así:
    - `git commit -a` deja fuera los archivos nuevos, y `git stash` también, si no lleva `-u`.
    - `.gitignore` no afecta a un archivo que Git ya sigue: hace falta `git rm --cached`.
    - `git restore` vuelve a lo preparado, no al último commit.
    - `git reset --hard` borra los archivos nuevos que estaban preparados, pero no los que nunca se prepararon.
    - Sin configurar nada, `git pull` con las historias separadas se detiene (`Need to specify how to reconcile
      divergent branches`): la lección enseña a fijarlo una vez, y `git pull --rebase` funciona sin configurar nada.
    - `git log` muestra `(HEAD -> main)` en una terminal; redirigido a un archivo, no.
  - *Lo que no se pudo comprobar*: GitHub. Abrir, revisar y fusionar un pull request se cuenta sin salidas, y las de
    `git clone` y `git push` van recortadas a lo que imprime Git, sin los mensajes del servidor.
- **Pruebas de pantallas con Testing Library, no instantáneas**: cada pantalla se juega en jsdom como la juega
  alguien (por rol y nombre, con teclas de verdad) y pasa axe. Lo que jsdom no ve (contraste, diseño, scroll) se
  revisa en un navegador. Las instantáneas del DOM se descartaron: se rompen con cada cambio de estilo y no dicen
  si algo funciona.
- **Seguridad del backend**: límites de intentos en el login y el registro (nginx y Django), claves de ejemplo
  rechazadas, tope de XP por envío, cabeceras de seguridad en nginx; para internet, ver `backend/README.md`.
- **Talleres con pruebas que miran lo que hace el programa**, no su texto: el worker de los programas corre el paso y
  devuelve lo que imprimió, el error, el valor de los nombres que el paso pide y lo que devuelven las llamadas que pide
  (`workshops/run.ts`); las pruebas, funciones del contenido, corren en la página con eso. Así el worker no carga el
  contenido, y una prueba de Vitest exige que cada paso falle con su código de partida y pase con su solución. Solo
  los pasos de sintaxis («usa una plantilla») miran el código, y sin comentarios ni textos (`codeOnly`).
  - *TypeScript con el compilador de verdad* (#309, `workshops/type-checker.ts`): Sucrase solo quita los tipos, y sin
    revisarlos quien aprende no vería nunca un error de tipos. Primero se revisa y, si algo no calza, el programa no
    corre: se dicen hasta tres errores, con su línea y los mensajes en español del propio compilador. Las pruebas miran
    los tipos y no cómo se escribieron: cada paso trae fragmentos (`Inspect.types`) que tienen que calzar, o dar error,
    puestos después del programa. El compilador con sus bibliotecas pesa 1,1 MB comprimido: lo baja solo el worker, la
    primera vez que se comprueba uno de estos talleres, y el service worker lo guarda entonces y no al instalar
    (`onDemand`). El Banco de pruebas y los juegos siguen sin revisar tipos.
  - *SQL en el worker de SQLite* (#310, `workshops/sql.ts`): el programa es un archivo que arma la base desde cero y termina
    en una consulta, que cambia de paso en paso; así no hay que contarle al jugador un estado que no ve. Las pruebas
    corren sus propias consultas sobre la base como quedó (`probes`, también intentos de guardar algo que las reglas de
    la tabla tienen que rechazar) y vuelven a correr la última consulta del jugador con otros datos (`again`): una
    respuesta escrita a mano no pasa. El orden de las filas cuenta solo si el paso lo pide.
  - *HTML y CSS sin correr nada* (#497, `workshops/html.ts`): la página del jugador se lee con `DOMParser`, que no
    ejecuta scripts, y un lector propio abre su CSS en propiedades largas (como el navegador: un valor que no vale se
    ignora, y un selector roto anula su regla). Las pruebas miran los elementos y lo que la cascada le da a cada
    propiedad, con cada `@media` a 390, 600 y 1024 px. Es la única vez que la app dibuja HTML que no armó ella: solo
    dentro de un `iframe` con `sandbox=""`, por `srcdoc` y con `PREVIEW_CSP`, sin un solo `allow-*`; los enlaces pasan
    a `data-href`, porque un `about:srcdoc` toma la dirección de la app como base y `#ruta` cargaría la app en el marco.
  - *React sin ejecutar el componente* (#525, `workshops/jsx-reader.ts`): el código del jugador nunca corre como
    JavaScript, ni en la página ni en un marco. Ejecutarlo pedía transformar el JSX y correrlo en algún lado: en la
    página, el jugador tendría la sesión y el almacenamiento de la app; en un marco, haría falta `allow-scripts`, que
    la vista previa no lleva (un `allow-*` no se suma), y aun aislado podría colgar la pestaña o pedir cosas a la red.
    Por eso se lee: el compilador de TypeScript (el mismo trozo de 1 MB de sus talleres, en el worker) arma el árbol
    del archivo, y un evaluador propio lo recorre con solo lo que un componente necesita para dibujar (props, `map`,
    `filter`, condiciones, `useState` y `useReducer` con su estado inicial, algunos métodos de texto, listas, `Math` y
    `JSON`). No hay `window`, `document`, `fetch`, temporizadores ni `eval`: nombrarlos da un error que lo explica, y un
    objeto solo deja leer lo suyo (ni `constructor` ni `__proto__`), así que no hay camino a nada del navegador. Se corta
    a 1.000.000 de pasos, con 120 llamadas anidadas y 200.000 letras de texto (también al pasar a texto o a JSON una
    lista que se repite adentro, que si no crecería el triple por nivel sin dar un paso): un bucle sin fin o una
    recursión da un error con su pista, no cuelga nada. Lo dibujado tiene su propio tope, 1.000.000 de letras, porque
    quien lo lee (las pruebas con `DOMParser` y la vista previa) está en el hilo de la página, fuera del tope del worker. Lo que dibuja se arma a texto con las reglas de `react-dom/server` (los
    atributos, `style`, `className`, los `on…` que no salen, las URL `javascript:` que se bloquean), que las pruebas
    comparan con React de verdad, solo sobre el contenido del repo. Las pruebas del paso miran ese dibujo (los
    elementos, los textos, las `key` de cada lista) y lo que devuelve el reductor. Un botón se toca una vez, ya dibujado:
    se llama a su `onClick` dentro del evaluador, con los mismos topes, y se anota lo que manda a `dispatch` o a un
    `set…`; no se vuelve a dibujar con el estado nuevo. La vista previa es la misma de HTML y CSS: lo dibujado, en el `iframe` con `sandbox=""` y `PREVIEW_CSP`.
    El precio: `useEffect` no corre, y algo del lenguaje que un componente rara vez usa (clases, `async`, `Date`,
    `Map`) no está; el error lo dice.
- **Una certificación que el servidor respalda**: el navegador decide cuándo se reclama, pero el código para
  comprobarla lo emite Django mirando el progreso guardado y el contenido de la pista. El examen se rinde en la app,
  sin vigilancia y con un compromiso de honestidad: Políglota no vigila a nadie, así que el certificado dice qué
  respaldaba el progreso, no que alguien lo controló. Ver `docs/replica/freecodecamp/architecture.md`.
- **Una partida a medias** (issue #240; `frontend/src/core/resume.ts`): el teléfono descarta pestañas en segundo plano,
  y antes recargar perdía el nivel entero. La partida de un nivel (también en modo legendario), del desafío de una
  ronda limpia, del repaso del día, de repasar por adelantado, del reto del día, de la práctica o de la prueba para saltar un mundo se guarda en el dispositivo en cada paso (los ejercicios por su
  clave, la cola, el ejercicio en curso y los contadores) y, al recargar, sigue en el mismo ejercicio sin la lección; el
  inicio la ofrece con «Seguir la partida» y «Descartar». Hay un solo lugar (empezar otra la reemplaza), vence a las
  24 h y se borra al terminar, al quedarse sin vidas o al salir con el botón. No es parte de `Progress`: no viaja al
  backend.
  - *El repaso y el reto son de su día*: la partida guarda el día de su lista. Al día siguiente ya no se ofrece ni se
    sigue (la lista de hoy es otra) y el repaso empieza de nuevo. La del reto se sigue solo si el reto de hoy trae las
    mismas partes, y guarda también lo que lo califica al cerrar (las teclas de Vim, los números del texto y dónde se
    pidió ayuda). Si el reto ya se hizo en otra pestaña o en otro dispositivo, lo que quedó a medias se olvida; el
    repaso, también, si sus ejercicios ya no vencen hoy (seguirlo daría XP otra vez y movería sus cajas de nuevo).
  - *Abrir no es jugar*: el repaso, el reto y la prueba no tienen lección, así que no ocupan el lugar hasta la primera
    respuesta (o la ayuda). Abrirlos para mirar no borra la partida a medias de un nivel.
  - *La prueba para saltar un mundo* guarda su pista y su mundo, y sigue con las vidas y los errores que llevaba:
    recargar no es otra vuelta con dos vidas. Si el jefe cambió (otros ejercicios), empieza de nuevo y lo guardado se
    olvida; también si el mundo ya no está o ya se terminó (en otra pestaña o en otro dispositivo), y el inicio no la
    ofrece. Descartarla desde el inicio sí la empieza de cero, como salir con el botón: la prueba se puede repetir
    cuando se quiera y fallarla no cambia el progreso.
  - *El modo legendario* guarda su pista y su nivel, aparte de la partida normal del mismo nivel: cada una la retoma
    solo su enlace, y el inicio la ofrece como «Modo legendario: …» mientras el nivel siga con sus 3 estrellas. Como el
    nivel, ocupa el lugar al dejar atrás sus reglas, y retomada sigue en el orden que traía. El primer error la cierra
    (como una terminada) y la borra: otra pestaña que la retomó no puede ganarla después. En un texto de mecanografía,
    el «primer error» es el que ya no deja llegar a la precisión de la meta ni escribiendo el resto sin errores (el
    largo del texto sobre el largo más los errores): ahí el intento termina enseguida, sin esperar al último carácter.
    Recargar a mitad de un texto tampoco esquiva quedar bajo la meta: el texto sigue con sus errores y su tiempo
    (abajo).
  - *Recargar no da ventaja*: un ejercicio ya corregido se guarda como si se hubiera pulsado «Continuar» (el error
    sigue en la cola y la vida, perdida), y la ayuda o la solución ya vistas siguen contando. Un texto de mecanografía
    empezado sigue en la misma letra, con sus teclas y sus errores; antes volvía a cero, y recargar antes de terminarlo
    esquivaba quedar bajo la meta. Su reloj sigue con el tiempo que llevaba más la pausa desde la última tecla hasta
    retomarlo (hasta 5 minutos, para que una partida retomada horas después no quede con unas PPM ridículas): sin esa
    pausa, recargar era una pausa gratis que subía las PPM. Si el texto cambió entre medio (otra huella), empieza de
    nuevo. En el repaso, el reto y
    la prueba, la primera tecla de un texto ya ocupa el lugar, como una respuesta. Un reto de Vim, en cambio, empieza
    de nuevo: «Reiniciar» ya lo hace sin costo (las teclas vuelven a cero y el par se mide en el intento que llega a la
    meta), así que recargar no da nada que el botón no dé. En el legendario, eso quiere decir que pasarse del par
    nunca llega a costar la vida: si «Reiniciar» debe costar ahí es una pregunta abierta para el dueño (en #240). Tampoco
    se guarda el tiempo desde el último paso guardado.
  - *Se cuenta una sola vez*: cada partida tiene un id, el mismo en las pestañas que la retoman. La que la cierra deja
    una marca (`poliglota:partidas-cerradas:v1`, 24 h); otra pestaña con esa partida, al terminarla, dice que ya se
    terminó en otra pestaña y no suma nada, ni la vuelve a guardar.
  - *No en la bienvenida*: quien todavía no la pasa (entró a un nivel por su enlace) no ve la tarjeta en el inicio,
    porque el héroe de la bienvenida tiene otro estilo y otra medida; el nivel la retoma igual por su enlace.
  - *El examen de una certificación no se reanuda*: cada pregunta se responde una vez y recargar no tiene que servir
    para mirar algo entre medio. Salir a medias ya no cuenta como intento, así que recargar es empezar otra vuelta.
  - *La práctica* guarda su lugar: la pista y, si es la de un mundo o el repaso rápido de un nivel, ese mundo o ese
    nivel. Cada una la retoma solo su enlace (la de un mundo no se sigue desde la de la pista entera), y el inicio la
    ofrece con ese enlace mientras su pista, su mundo o su nivel sigan. Retomada, la primera ronda trae los ejercicios
    que tenía; «Otra ronda» arma otra, como siempre. Como el repaso, no ocupa el lugar hasta la primera respuesta. Si su
    mundo o su nivel ya no está, o uno de sus ejercicios cambió, empieza de nuevo y lo guardado se olvida.
  - *La práctica no pisa lo que cuesta perder*: la práctica y repasar por adelantado se juegan cuando sea y empezarlas
    de nuevo no cuesta nada, así que no reemplazan la partida a medias de un nivel, de un legendario ni de una prueba:
    con una de esas guardada, se juegan sin guardarse. Otra práctica, el repaso o el reto, sí los reemplazan.
  - *Repasar por adelantado* es de su día, como el repaso: al día siguiente ya no se sigue ni se ofrece. Tampoco
    mientras haya repaso de hoy (la fusión con el servidor pudo traerlo), que va primero; el inicio lleva a él.
  - *El desafío* tiene su enlace, `#desafio-<pista>--<nivel>`: al aceptarlo, el nivel lo pone en la barra sin cambiar de
    pantalla (si quedó guardado), así que recargar lo sigue y «Atrás» no vuelve a la ronda. Se guarda desde que se acepta, sin esperar la
    primera respuesta, porque se gana con una ronda limpia y no se vuelve a ofrecer. Por lo mismo, una práctica no lo
    pisa, y él tampoco pisa la partida a medias de otro nivel. El enlace no arma un desafío nuevo: sin uno a medias de
    ese nivel, dice que no hay uno a medias y lleva al nivel. Si su nivel o uno de sus ejercicios ya no está, se olvida
    (también desde el inicio, que si no lo dejaría ocupando el lugar).

## Lo que queda abierto

- Las **ligas** del original (divisiones semanales con ascensos y descensos): están en las no-metas, así que no se
  hicieron. Si se quieren, el ranking semanal ya suma la XP por semana y es la base
  (`docs/replica/parity.md`).

- Ejercicios de las pistas que ejecuten código de verdad: el Banco de pruebas, las Transmisiones y los Talleres ya
  corren JavaScript, TypeScript y Python con pruebas; faltaría llevarlo a los niveles. SQL ya corre
  de verdad (sql.js) en el Misterio SQL de Puzzles; los ejercicios de la pista SQL todavía no.
- Del recon de freeCodeCamp (`docs/replica/freecodecamp/parity.md`): más talleres (Go y Rust), que piden correr esos
  lenguajes en el navegador.
- Del recon de los sitios de práctica (`docs/replica/retos/parity.md`): diseños para replicar en HTML y CSS.
- Más ejercicios `match` (emparejar, #439): hay uno por nivel en el primer mundo de Git y uno por mundo en los demás
  mundos de Git, en Docker, Kubernetes, Ética y profesión, IHC y Teoría de la computación (#440), en un nivel que no es
  el jefe. Las pistas de lenguajes no los llevan: ahí el `fix` y el `bug` cumplen mejor. Lo abierto es sumar más de uno
  por mundo.
- Más ejercicios `fix` (arreglar el error escribiendo la línea corregida, #311, #312 y #410): hay uno por mundo en Python,
  JavaScript, TypeScript, Go, Rust, C, SQL, Bash y React, en cada nivel de Java, de C++ y de Kotlin, y en Algoritmos,
  Matemáticas, Aprendizaje automático, Seguridad, Compiladores, Sistemas operativos, Sistemas distribuidos, Sistemas
  embebidos, Arquitectura, Bases de datos, Redes, Nube y DevOps, Desarrollo web, Computación gráfica e Ingeniería de
  software. Las pistas de prosa (Ética y profesión, IHC y Teoría de la computación) no los llevan: no tienen código
  que corregir. Lo abierto es sumar más de uno por mundo.
- Más retroalimentación por opción equivocada en el contenido (el formato ya existe: `feedback`).
- Más pistas (Haskell…), más mundos en las que tienen tres, los de Java después del cuarto (#436: hilos y concurrencia;
  en streams, `flatMap`, `reduce` y los `Collectors` más allá de `groupingBy`), los siguientes de C++ (la concurrencia,
  y la STL más allá de `map`, `sort`, `count_if` y `find_if`: `std::set`, los rangos de C++20) y los de Kotlin, que
  tiene cuatro (De Java a Kotlin; Clases y colecciones; Interfaces, sealed class y object; y Mapas, conjuntos y
  funciones de alcance): las corrutinas y `Flow`.
- La vista 3D: medir el recorrido en GPUs de verdad (integradas y de teléfono) con `capturar.mjs` de la skill
  `mundo-procedural`, y pensar si las Tuberías de Bash o las Transmisiones tienen un mundo que mostrar.
