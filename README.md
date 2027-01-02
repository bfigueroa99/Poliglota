# Políglota

Una app para aprender **Vim**, **mecanografía**, **IA y agentes** (con pistas de **asistentes de IA** e **ingeniería de agentes**), **Git**, **Docker**,
**Kubernetes**, **AWS**, lenguajes de programación (**Rust**, **Rattle**,
**Python**, **JavaScript**, **TypeScript**, **Go**, **C**, **C++**, **Java**, **Kotlin**, **SQL** y **Bash**), **PostgreSQL**, **HTML y CSS**, **React**, **Node.js**,
**Next.js**, **Django**, las bibliotecas de datos de Python (**NumPy**, **pandas**, **Matplotlib**, **scikit-learn** y **PyTorch**) y las áreas de la ingeniería en
**ciencias de la computación** (matemáticas, algoritmos, teoría de la computación, arquitectura de computadores,
sistemas operativos, Linux, redes, bases de datos, lenguajes y compiladores, ingeniería de software, seguridad, sistemas
distribuidos, desarrollo web, nube y DevOps, sistemas embebidos, computación gráfica, aprendizaje automático,
interacción humano-computador, y ética y profesión) jugando. Cada pista se divide en
mundos; cada mundo, en niveles con una lección corta y sus ejercicios; y cada mundo termina con un **jefe** que
mezcla todo lo del mundo. Hay XP, rangos, estrellas, vidas, combos, una racha diaria con protectores, una meta diaria,
misiones del día, un desafío del mes, un modo legendario, logros, un reto del día, un repaso espaciado de lo que
costó, práctica de tus teclas débiles en mecanografía, 160 puzzles que se abren al avanzar por las pistas (entre ellos, un bot que programas
y una fábrica que armas con código, en el lenguaje que quieras), talleres para armar programas paso a paso con sus
labs, una certificación por pista con examen y certificado verificable, temas, una mascota con accesorios para personalizarla,
medallas por pista, monedas con una tienda, cuentas y un ranking semanal.

Contenido: 51 pistas, 203 mundos, 799 niveles y 9167 ejercicios (158 de ellos, trampas), con más de 13 600 explicaciones
para las respuestas equivocadas típicas. El inicio agrupa las pistas en tres secciones: herramientas, lenguajes y
ciencias de la computación (19 pistas, 308 niveles y 3542 ejercicios).

## Cómo se juega

- **Lección**: una idea por nivel, explicada en pocas líneas y con un ejemplo, y arriba una **animación** que la
  muestra en movimiento: el editor Vim tecleando, el teclado marcando el dedo, el código corriendo línea a línea con
  sus variables, una terminal, una consulta filtrando su tabla, o piezas y mensajes que viajan (una red, un árbol, un
  autómata). Se reproduce sola, se pausa y se recorre paso a paso.
- **Ejercicios**: elegir la respuesta, completar el código, predecir la salida, ordenar líneas, emparejar cada término
  con su pareja (en el primer mundo de Git y en un nivel de cada mundo de Ética y profesión, IHC y Teoría de la
  computación), encontrar la línea con el error, **retos en un editor Vim de verdad** dentro de la app (con el par de teclas, como en el golf; resuelto
  sobre el par sin ver la solución, tus teclas se muestran junto a una solución y se marca dónde se separan) y
  **mecanografía** con un teclado en pantalla que muestra qué dedo usar, en la distribución de Latinoamérica o la de
  España (se elige junto al teclado o en los ajustes del perfil, y viaja con el progreso; las lecciones nombran las
  teclas del latinoamericano).
- **Trampas**: algunos niveles de los lenguajes cierran con una. Peuco, la mascota, está frente a un peligro (un
  abismo, láseres, una esclusa, un reactor, una compactadora o un teletransportador) y el código con que va a salir
  tiene un hueco. Eliges qué va en el hueco y Peuco lo corre: con un error clásico del lenguaje (`.sort()` que
  devuelve `None`, `||` con un `0`, `if (x = 2)`, `= NULL`…) la trampa se activa y la consola muestra qué hizo el
  código de verdad.
- **Rondas y dominio**: como en Duolingo, un nivel no se pasa de una vez. Se juega en hasta tres rondas:
  **Aprender** (la lección y sus ejercicios), **Practicar** (primero los del banco del nivel, que Aprender no mostró) y
  **Dominar** (los más difíciles del nivel). Cada ronda suma 1 al dominio del nivel, y una **limpia** (sin errores, sin pedir ayuda, dentro del par)
  suma 2. El nivel siguiente se abre con **2 de dominio**: quien lo hace perfecto avanza con una ronda; quien se
  equivoca juega otra, con lo que le costó, antes de seguir. El mapa muestra el dominio de cada nivel con tres marcas.
  Lo jugado antes de que hubiera rondas sigue abierto. Una ronda limpia ofrece un **desafío** de 3 ejercicios difíciles,
  el cierre de cada ronda ofrece **tarjetas de recuerdo** (sus preguntas sin opciones, como Duolingo desde octubre de
  2026) y en un nivel 5 aciertos seguidos devuelven una vida. Para esa cuenta sirve cualquier acierto, también uno con
  ayuda, sobre el par o bajo la meta; un error o ver la solución la empiezan de nuevo.
- **Dificultad a tu medida**: cada pista lleva tu habilidad (un rating tipo Elo, como el primer Birdbrain de
  Duolingo) que se corrige con cada respuesta, y cada ejercicio una dificultad estimada (por su tipo, su lugar en la
  pista y si es de un jefe). Desde el cuarto nivel, cada ronda trae ejercicios de **repaso** de niveles ya jugados (1,
  2 o 3 según la ronda, nunca al principio ni al final), elegidos para que tengas cerca de un 70 % de probabilidad de
  acertarlos; la práctica libre elige igual. El **jefe** de cada mundo es su repaso: en cada ronda trae, además de lo
  suyo, uno de cada nivel del mundo. Un ejercicio que te va a costar dice «Ejercicio difícil».
- **Vidas**: 3 por nivel (4 en los jefes). Un error cuesta una vida y el ejercicio vuelve al final de la cola. Sin
  vidas se reintenta enseguida, sin espera ni nada que comprar, y lo fallado entra al repaso para mañana.
- **Estrellas**: 3 sin errores; cada error, cada reto de Vim sobre el par o cada texto de mecanografía bajo la meta
  quita una.
- **Repaso**: lo que costó (un error, pedir ayuda, ver la solución) vuelve al día siguiente, y después con
  intervalos que crecen.
- **Reto del día**: un reto de Vim, un texto para escribir y un ejercicio de la pista del día (las de lenguajes se
  turnan), el mismo para todos y sin servidor. Sale de los mundos que ya abriste, da 10 XP por parte que sale bien
  sin pedir ayuda (una vez al día; lo que costó vuelve al repaso) y se puede copiar el resultado para compartirlo:
  «Reto del día 30/11 · Vim: 7 teclas (par 9) · Mecanografía: 41 PPM, 98 % · Rust ✓». Si un día no lo juegas, no
  pierdes nada. La cuarta parte es opcional, aparte (`#reto-codigo`): un **reto de código**, una función corta con
  cinco pruebas, en JavaScript o en Python, elegida por fecha de un banco propio de 31 y corrida en el navegador,
  como los talleres. Pasar las cinco da 10 XP una vez al día y suma «Código ✓» al texto para compartir.
  «Días anteriores» guarda los de los últimos 30 días, para jugarlos sin XP ni racha.
- **Racha**: avanza con algo nuevo (un nivel, mejores estrellas, un repaso o una práctica de 5 ejercicios, o el reto
  del día). Cada 7 días seguidos se gana un protector, que cubre un día sin jugar. El perfil muestra la XP de la
  semana y el calendario de la racha, con los días que cubrió un protector y los que recuperaste jugando. Un día que
  dio XP sin sumar a la racha (por ejemplo, solo repetir un nivel ya jugado) cuenta en la XP de la semana, y el
  calendario lo marca aparte: jugaste, sin sumar a la racha. Al terminar una partida así, el resultado lo avisa.
- **Recuperar la racha**: si se corta una racha de 3 días o más (faltaste más días de los que cubren tus protectores,
  hasta 3), el día que vuelves el inicio te la ofrece: con 3 partidas que sumen a la racha ese mismo día, vuelve a
  contar como si no la hubieras cortado. Se gana jugando; nunca se compra.
- **Meta de racha**: en el inicio te pones una meta de 7, 14 o 30 días con un toque (en el perfil, también 50, 100 o
  365, o ninguna) y ves cuánto llevas. Al cumplirla se celebra y se ofrecen las siguientes. Si la racha se corta, la
  meta sigue: se vuelve a juntar. Con una cuenta, esta meta y la diaria valen en todos tus dispositivos: manda la última
  que elegiste (o que quitaste).
- **Racha con amigos**: con una cuenta, en el perfil, compartes la racha con hasta 5 personas que conozcas. Creas un código
  de un solo uso y se lo das, escrito o como enlace (abrirlo deja el código puesto; enviar la solicitud es un botón); cuando lo usa, ves quién es y decides si aceptas. Cada uno ve del otro solo su nombre de
  usuario y los días seguidos que llevan los dos, hasta ayer. Se puede dejar o bloquear cuando quieras, y no hay avisos. Con
  «No quiero compartir mi racha» sales del todo: se termina lo que compartías y nadie puede pedirte nada hasta que vuelvas.
- **Tarea por enlace**: en la guía de cada mundo, «Armar una tarea con estos niveles» deja marcar sus niveles, ponerle
  un título y copiar un enlace (`#tarea-…`). Quien lo abre ve cada nivel con su estado en su propio progreso (sin
  jugar, bloqueado, jugado con sus estrellas), un botón para jugar el que sigue y, al terminarla, un resumen para
  copiar sin su nombre («Tarea «Bucles»: 5 de 5, 13 estrellas»). Todo va en el enlace: no se guarda en ningún servidor
  y quien la armó no ve el avance de nadie. Lleva hasta 20 niveles; un nivel que ya no existe se muestra como «Nivel que
  ya no está». El título lo escribe quien manda el enlace: se muestra como cita, con esa aclaración, bajo un
  encabezado fijo «Tarea compartida», como texto y cortado en 60 caracteres.
- **Tu año en Políglota**: en diciembre y enero, el perfil muestra la tarjeta «Tu 2026 en Políglota»: días que
  jugaste, XP del año, el mes con más XP, la racha más larga del año, los niveles nuevos, las pistas que terminaste y lo
  más alto (una certificación de ese año o, si no hay, la medalla que subió de grado ese año). Un nivel saltado con la
  prueba cuenta como nuevo el año en que lo jugaste. El resto del año se abre desde el calendario de la racha, con lo
  que va. Se copia como texto para compartir, sin tu nombre. Se arma con el historial, que guarda 400 días (el 31 de
  enero todavía tiene entero el año anterior): sin días jugados ese año, no aparece.
- **Lo que terminaste**: la línea de tiempo del perfil, de lo más nuevo a lo más viejo y con su fecha: cada mundo
  terminado (el día de su último nivel; un nivel saltado con la prueba lo termina el día en que lo jugaste), cada jefe
  vencido, los talleres y labs terminados, los puzzles resueltos y las certificaciones. Niveles sueltos no, para que no
  se llene. Se arma con lo que el progreso ya guarda y se ve de a 20, con «Ver más».
- **Misiones del día**: tres metas chicas que cambian cada día (ganar XP, terminar niveles, acertar seguidos…). Cada
  una da 10 XP; las tres, **XP doble en tus 3 próximas partidas**, sin reloj (se guardan hasta 30 partidas con XP doble). Con 30 misiones en un mes se gana la
  insignia de ese mes.
- **Modo legendario**: un nivel con 3 estrellas se puede jugar de memoria, sin lección ni ayudas, en otro orden y sin
  errores (en Vim, dentro del par). Superarlo lo marca en el mapa y da XP extra la primera vez.
- **Guía**: cada mundo tiene una guía con todas sus lecciones, para releerlas sin jugar. Su **hoja de referencia**
  (`#referencia-<pista>--<mundo>`, desde la guía o el mapa) deja por nivel solo el código, las viñetas con un comando o
  una tecla y los consejos de la lección, para consultarla rápido; «Imprimir» la saca en blanco y negro, a dos columnas
  (un nivel con código ancho, a todo el ancho) y sin la barra ni los botones.
- **Buscar en las lecciones**: la lupa de la barra de arriba (o `/`) busca en todas las lecciones, sin importar tildes
  ni mayúsculas, y encuentra los comandos tal cual (`ciw`, `:s`). Cada resultado abre la guía de su mundo en ese nivel.
  El índice se arma al compilar y se baja recién al abrir el buscador.
- **Práctica en el camino**: al final de cada mundo del mapa, después del jefe, su práctica: lo que ya jugaste en ese
  mundo, a tu medida y sin vidas. Se abre en cuanto juegas uno de sus niveles.
- **Repaso rápido**: cada nivel terminado tiene en el mapa, junto a su nodo, un repaso de 5 de sus ejercicios, a tu
  medida y sin vidas (lo justo para sumar a la racha). Repetir el nivel entero sigue estando ahí.
- **Práctica**: el reto del día, el repaso del día (y, si está vacío, repasar por adelantado los 10 que vencen antes:
  acertar no cambia su fecha y fallar los trae mañana), práctica libre de cada pista (sin vidas, a tu medida), un editor Vim libre
  con guía rápida, retos al azar y una ronda contra el reloj (5 retos de lo ya jugado, sin vidas ni ranking, con tu
  mejor marca en el dispositivo), mecanografía libre (con tus propios textos y con tus teclas débiles: las que más
  errores y lentitud te dan, con palabras para practicarlas, y con tu marca personal por tipo de texto), una zona de código donde JavaScript corre de verdad y
  una ronda de tres katas contra el reloj, en JavaScript o Python, también solo contra tu propia marca.
- **Puzzles** (`#puzzles`): dieciocho juegos para usar lo aprendido de otra forma, con ocho a doce puzzles cada uno, de fácil a difícil. El **Laberinto Vim** (recoger monedas y salir moviéndose solo con teclas de Vim), el **Crucigrama de
  regex** (llenar una cuadrícula para que cada fila y columna calce con su expresión regular), las **Tuberías de
  Bash** (encadenar `grep`, `sort`, `cut`, `uniq` y compañía hasta que la salida calce), las **Ramas de Git** (escribir `git switch`, `merge` o
  `rebase` hasta que el grafo de commits quede como el objetivo), la **Carrera contra el
  fantasma** (escribir un texto antes que el fantasma, que después es tu mejor carrera), el **Invernadero**
  (programar al bot de la bahía de cultivo para que siembre, riegue y coseche gastando poca batería) y la **Fábrica**
  (escribir el programa que arma la fábrica de la nave, con cintas, hornos y mezcladoras, para cumplir un pedido
  gastando poco). Los dos últimos se programan en **cualquier lenguaje**: JavaScript, TypeScript y Python corren en
  el navegador (Python con Pyodide, servido por la misma app), y cualquier otro corre en tu computador con el puente
  (`invernadero.mjs` o `fabrica.mjs`), que se descarga desde el puzzle (ver [`docs/replica/invernadero/architecture.md`](docs/replica/invernadero/architecture.md)
  y [`docs/replica/fabrica/architecture.md`](docs/replica/fabrica/architecture.md)). El **Banco de pruebas** es
  escribir una función y pasarla por las pruebas, como en los sitios de práctica de algoritmos: «Probar» con los
  ejemplos no cuenta, «Enviar» corre también las ocultas y, en algunas katas, una prueba grande con tope de tiempo que
  solo pasa un algoritmo rápido; al resolverla se abren otras soluciones con su idea y su complejidad, y comentarios
  sobre el estilo. Las **Transmisiones** son un acertijo por día del 1 al 12 de diciembre, en dos partes y con una
  entrada propia de cada dispositivo: se resuelve en el navegador o en cualquier lenguaje, y se entrega solo la
  respuesta (ver [`docs/replica/retos/`](docs/replica/retos/), con el recon de los sitios de práctica). El
  **Misterio SQL** son casos por resolver con consultas sobre una base SQLite de verdad (sql.js, en un worker y
  servido por la misma app, sin red): se escriben consultas, se ven sus filas y se acusa a alguien por su nombre; la
  respuesta solo sale uniendo tablas (son ocho casos: del primero, con dos tablas, a los que piden contar con
  `GROUP BY`, buscar lo que falta con `LEFT JOIN` o `NOT EXISTS` y ordenar con ventanas), consultar no cuesta nada y cada acusación
  equivocada quita una estrella. **Autómatas** es armar un autómata finito determinista que acepte un lenguaje dicho en
  palabras («terminan en `ab`», «múltiplos de 3 en binario»), con una tabla de transiciones que se usa con el teclado
  y su diagrama al lado: «Probar» corre los ejemplos o una cadena paso a paso, «Enviar» lo compara con el de referencia
  y, si no calza, da la cadena más corta en que difieren, y el par es el mínimo de estados (sin contar un estado
  trampa). La lección «Autómatas finitos deterministas» de Teoría de la computación lleva a él. **Compuertas** es
  cablear circuitos con piezas: al comienzo solo una NAND, y lo que se arma en cada puzzle (NOT, AND, OR, XOR, un
  multiplexor, un medio sumador y un sumador completo) queda como pieza para los siguientes, hasta un sumador de 2
  bits. Cada pieza es una tarjeta con una lista por entrada, que se usa con el teclado, y el diagrama va al lado;
  «Probar» corre la tabla de verdad entera, marca las filas que fallan y rechaza un ciclo, y el par es el mínimo de
  piezas. La lección «Compuertas y álgebra booleana» de Arquitectura lleva a él. **Maquetar** es acomodar las cajas
  de una bodega en sus marcas escribiendo CSS: cinco puzzles de flexbox (`justify-content`, `align-items`,
  `flex-direction`, `gap`, `order`, `flex-wrap` y `align-content`) que abre «Flexbox y Grid» de HTML y CSS, y tres de
  grid (`grid-template-columns`, `grid-template-rows`, `grid-column` y `grid-row`) que abre su jefe. Un modelo propio
  calcula dónde cae cada caja, como Chromium dentro de lo que acepta el tablero (un caso medido por cada valor, y la
  e2e lo compara en cientos de bodegas al azar); la grilla no agrega columnas más allá de su plantilla, y eso también
  se rechaza. La bodega y una tabla con la posición de cada caja cambian mientras se escribe, lo que el tablero no
  acepta se rechaza con un mensaje, y el par es la solución más corta que se conoce, en declaraciones. **Permisos** es dejar que cada cuenta
  de un servidor Linux pueda justo lo que le toca: se ven los usuarios con sus grupos, los archivos como en `ls -l` y
  una lista de reglas («`bruno` lee `informe.txt`», «`carla` no entra en `privado/`») que se marcan al cumplirse, con
  el porqué de cada una; se escriben `chmod` (en octal o con letras), `chown` y `chgrp`, con `-R`, hasta cumplirlas
  todas, y el par es el mínimo de comandos. El modelo sigue a Linux (el dueño va antes que el grupo, pasar por una
  carpeta pide `x`, borrar depende de la carpeta), sin ACL, umask ni setuid. Se abre con «Permisos» y con el jefe de
  «El sistema» de Linux. **Selectores** es escribir el selector de CSS que toma justo lo marcado en la bodega de la
  nave, un árbol de HTML que se ve dibujado y escrito; cada puzzle dice también qué no debe tomar. Son diez: de la
  etiqueta y la clase a «dentro de», `>`, `+`, `~`, atributos, `:first-child` y la coma, que abre «Selectores» de HTML
  y CSS, y `:nth-child(…)` y `:not(…)`, que abre su jefe. Lo tomado cambia mientras se escribe y el par es el selector
  más corto que se conoce, en caracteres. Un motor propio dice qué toma (el selector nunca se aplica a la página), como
  `querySelectorAll` de Chromium: un caso medido por cada forma que acepta, y la e2e lo compara en miles de árboles y
  selectores al azar; lo que el navegador acepta y el puzzle no (`:hover`, `:has()`, pseudoelementos, `[class…]`) se
  rechaza con un mensaje. Una búsqueda por fuerza bruta cerró las trampas: los selectores que acertaban por casualidad
  en una bodega. **Subredes** es llenar IP, máscaras (en CIDR o en puntos), puertas de enlace y rutas en una red de
  switches, PCs y routers hasta que se cumplan sus metas: quiénes se hablan (el paquete llega y la respuesta vuelve) y a
  quién no le debe llegar nada. Probar marca cada meta y dice por qué falla («no está en su red», «es el broadcast»,
  «la respuesta no vuelve»); probar con algo vacío no cuenta, y son 3 estrellas sin pruebas fallidas. Son ocho: cuatro
  de una sola red, que abre «Direcciones IPv4 y subredes» de Redes, tres con uno o dos routers, que abre «Enrutamiento»,
  y la salida a internet, que abre su jefe. El motor lee las direcciones como `ipaddress` de Python (la prueba lo
  compara con miles de casos que sacó Python) y sigue cada paquete con la ruta de prefijo más largo; una búsqueda por
  fuerza bruta comprobó que todo lo que cumple las metas deja la red como la de referencia. Sin NAT, VLAN, DHCP ni IPv6. El
  **Planificador** es armar la línea de tiempo de una CPU de uno o dos núcleos: en unos se elige la política (FIFO, SJF,
  SRTF, round robin con su quantum o por prioridad) y en otros se escribe el plan a mano (`C A B`, o `A2 B A` donde se
  puede interrumpir), hasta cumplir metas de espera promedio, espera seguida, cambios de contexto, prioridades y plazos.
  Probar dibuja un diagrama de Gantt y lo repite en tablas, y marca cada meta con su porqué; un plan que no se puede
  correr no cuenta, y son 3 estrellas sin pruebas fallidas. Son ocho: cuatro que abre «Planificar la CPU» de Sistemas
  operativos (FIFO, SJF, round robin, cambios de contexto y prioridad con y sin expropiar) y cuatro que abre su jefe,
  que repasa la inanición y suma SRTF, plazos y dos núcleos. El motor se compara con una referencia
  escrita aparte en Python, en cientos de casos al azar, y una búsqueda por fuerza bruta recorre entero lo que se puede
  escribir en cada puzzle: solo resuelve lo que enseña, cada meta falla con alguna respuesta, y donde se pide la espera
  promedio de un plan, el tope es la mejor posible. Sin entrada y salida ni colas multinivel. En
  **Registros** se programa un procesador de juguete en un ensamblador tipo RISC-V (`li`, `add`, `sub`, `addi`, `lw`,
  `sw`, `beq`, `bne`, `blt`, `j` y etiquetas, más `in` y `out` para leer la entrada y escribir la salida), hasta que la
  salida sea la pedida: copiar, sumar de a pares, quitar ceros, el mayor de cada par, contar hacia atrás, multiplicar
  sumando, invertir con la memoria y el máximo de cada grupo. Probar corre el ejemplo, entero o de a un paso, con la
  instrucción que sigue marcada y los registros y la memoria en tablas; Enviar corre también otras entradas y dice en
  cuál falla. Dos pares, instrucciones y pasos: 3 estrellas dentro de los dos. Son ocho: cuatro que abre «Ensamblador e
  ISA» de Arquitectura de computadores y cuatro que abre su jefe, «El procesador». La máquina se compara con una referencia escrita
  aparte en Python, en 500 programas al azar, también rotos y con unicode raro; una búsqueda por fuerza bruta de los
  programas de hasta 4 instrucciones (en los cinco primeros), de los que están a un cambio de cada referencia y, en los
  cuatro de referencia más larga, a dos cambios, no encontró nada más corto, nada del mismo largo con menos pasos ni
  trampas. Eso no prueba que los pares de El mayor (6), Multiplicar, Al revés y El máximo sean los mínimos posibles. Sin multiplicación, segmentación, cachés ni interrupciones. Cada
  puzzle **se abre en el camino**, al terminar un nivel que enseña lo que pide (las Transmisiones, además, desde su
  día): el mapa de la pista lo muestra como una parada, la lección y el resultado lo avisan, y lo cerrado dice con qué
  nivel se abre. Lo ya resuelto nunca se cierra. Tienen su propio progreso (resueltos, estrellas y abiertos), aparte del
  de la pista; no hay vidas, y cada tipo recomienda el siguiente sin resolver. El Laberinto, el Invernadero, la Fábrica y la Carrera contra el fantasma se ven en **3D** si el
  navegador tiene WebGPU (con botones para la cámara y «Ver en 2D» para volver al tablero de siempre). Un puzzle vale según
  su dificultad y sus mejores estrellas (de 10 a 50 XP): la primera vez da su valor y mejorar las estrellas da la
  diferencia, así que resolverlo perfecto a la primera rinde lo mismo que mejorar de a poco; repetirlo no da nada.
  Resolver por primera vez o mejorar suma a la racha.
- **Personalizar**: en el perfil, la vitrina «Tu estilo» (`#perfil-estilo`) deja elegir qué lleva puesto Peuco, con
  un toque. El modo claro, oscuro o automático está aparte, en los ajustes del mismo perfil, y siempre es libre. Lo que no tienes sale con candado, el reto que lo abre y cuánto te falta. Al ganar algo, el aviso de
  fin de partida lo dice y trae un enlace «Probarlo» a la vitrina.
- **Ajustes de lectura**: en los ajustes del perfil, el **tamaño del texto** (normal, grande o muy grande) agranda la
  letra de toda la app sin el zoom del navegador (también la del editor Vim, el teclado en pantalla y el texto de
  mecanografía, que a 360 px siguen sin desbordarse), y **reducir movimiento** (según el sistema, sí o no) deja quietas
  las animaciones y transiciones aunque el sistema no lo pida, o las deja moverse aunque lo pida. **Alto contraste** (según el sistema, sí o no)
  oscurece o aclara los textos y los bordes hasta 7:1 y 3:1, en claro y en oscuro. Viajan con el
  progreso: con una cuenta, valen en todos tus dispositivos.
  - **Escuchar**: la lección de cada nivel y la de cada nivel en la guía del mundo traen un botón «Escuchar» que la
    lee en voz alta, sin los bloques de código (dice «Ejemplo de código») y con las teclas por su nombre («a a
    Escape», «punto y coma»), y «Detener» la calla; también se calla al pasar a los ejercicios o al salir de la
    pantalla. Al cambiar de pestaña sigue leyendo, como cualquier audio (hasta que se detiene, se sale o se cierra
    la pestaña). Nunca suena sola, y el lector de pantalla anuncia cuando empieza y cuando se detiene. Usa solo las
    voces en español que el navegador marca como del dispositivo (`localService`): la del idioma del sistema y, si no
    hay, en este orden: es-CL, es-419, es-US, es-MX, las demás de América y es-ES. Esa marca la pone el navegador:
    en Chrome para Android todas las voces dicen ser del dispositivo, y el motor de voz del sistema podría usar la
    red (no comprobado). El botón no aparece si el navegador no tiene `speechSynthesis` o ninguna voz así: por
    ejemplo, en Linux sin voces instaladas, en Windows sin el paquete de voz en español, o cuando las únicas voces en
    español son de servidor, como las de Google en Chrome de escritorio. Con un lector de pantalla encendido, las dos voces pueden pisarse:
    conviene pausar el lector mientras escuchas.
  - **Tema**: uno solo, Atlas, en claro y en oscuro: una barra arriba con el logo, el buscador y tus números, sin menú de secciones (están en las
    tarjetas del inicio y en el camino), y una portada violeta con
    un fondo de caracteres de código que respira alrededor de Peuco (con
    [asciify-engine](https://github.com/ayangabryl/asciify-engine)). Hasta diciembre de 2026 hubo cuatro más (Cristal,
    Papel, Holograma y Misión espacial). Un progreso guardado con uno de ellos se ve con Atlas, y quien compró Holograma
    recupera sus monedas.
  - **Mascota**: Peuco, un peuco (*Parabuteo unicinctus*), la rapaz de Chile que caza en familia. Es la única y viene
    puesta desde el comienzo; hasta diciembre de 2026 hubo doce (un look guardado con una de ellas se lee como Peuco).
    Tiene su voz y sus frases, te recibe en el inicio, te acompaña en cada ejercicio (pensando mientras eliges, celebra
    el acierto, se sorprende con el error), te espera en el mapa, junto al nivel que sigue, y es el personaje de las
    trampas.
  - **Accesorios**: lentes redondos, bufanda, gorro de lana y corona, que se compran en la tienda y le quedan a
    Peuco (uno a la vez). Se ponen y se sacan en la vitrina.
  - **Medallas**: una por pista, que sube de grado. **Bronce**, al vencer al jefe del primer mundo; **plata**, al
    terminar todos los niveles (los saltados con la prueba no cuentan); **oro**, con 3 estrellas en todos; **épica**,
    además del oro, venciendo en modo legendario a todos los jefes de la pista. Se exhiben en el perfil, y la que
    elijas va junto a tu nombre en el ranking. Ganar la primera épica da además el logro «Épica».
  - **Monedas y tienda**: el saldo está en la barra de arriba. Se ganan jugando: 1 por cada estrella de un nivel (la
    mejor marca de cada nivel; repetirlo no da más, y los niveles saltados con la prueba no dan), 1 por cada estrella
    de un puzzle, 5 por cada misión del día cumplida y 10 por cada grado de medalla. No se guardan como un saldo: se
    calculan con tu progreso, así que quien ya jugó tiene monedas desde el primer día. En la tienda, los accesorios
    cuestan de 40 a 120 monedas; comprar pide confirmación, lo comprado se pone al tiro y queda para
    siempre. No hay dinero real.
- **Talleres** (`#talleres`): armar un programa de verdad (o una página, en HTML y CSS, o un componente, en React), paso a paso, en JavaScript, TypeScript, Python o SQL. Se abren
  en el camino, como los puzzles, y también llevan su progreso aparte. Cada paso trae sus
  instrucciones (una idea, con un ejemplo), el código del paso anterior ya resuelto y sus **pruebas**, que miran lo que
  hace el programa: lo que imprime, lo que valen sus variables y lo que devuelven sus funciones. «Comprobar» (o
  Ctrl+Enter) corre el código en el navegador y marca cada prueba con ✓ o ✗, con la pista de la primera que falla y la
  consola con lo que imprimió; al pasar, «Seguir al paso n» (o Ctrl+Enter otra vez) y, si hay algo que mejorar en el
  estilo, uno o dos comentarios que no bloquean («Para escribirlo mejor»: `var`, `==`, un `for` con índice que solo lee
  la lista y podría ser `for…of`, `range(len())`, `== None`…, las reglas de los comentarios del banco). Después de cada
  taller viene su **lab**: un programa parecido, sin guía, solo con las historias de usuario y todas sus pruebas. Hay
  dos talleres y dos labs de JavaScript (la bitácora de a bordo, la ficha de un tripulante, el inventario de la bodega,
  las raciones del viaje), un taller y un lab de TypeScript (el manifiesto de carga y el control de acoplamiento, donde
  se revisan los tipos antes de correr y un error de tipos se lee en español) y dos talleres y dos labs de Python (la calculadora de combustible, los turnos de guardia,
  las lecturas de los sensores, con `try`, `except` y `raise`, y el registro de averías) y un taller y un lab de SQL (la bodega en
  tablas y las horas de vuelo, sobre SQLite de verdad) y un taller y un lab de HTML y CSS (la ficha de la nave y el tablero
  de la bahía): ahí nada corre, la página se lee con `DOMParser` y las pruebas miran sus elementos y lo que la cascada
  le da a cada propiedad, también con cada `@media`; la vista previa va en un `iframe` con `sandbox` vacío y una CSP que
  no deja bajar nada, así que un `<script>` o un `onerror` del jugador no corren. También un taller y un lab de React (el
  panel de la tripulación y el botiquín de a bordo): el componente tampoco corre, se lee, y las pruebas miran lo que
  dibuja con ciertas props (sus elementos, sus `key`, qué manda cada botón al tocarlo) y lo que devuelve su reductor; lo
  dibujado se ve en el mismo marco aislado. Cada paso nuevo da 5 XP y sostiene la racha; terminar un taller da 20 más, y un lab, 40. Lo escrito en cada paso queda como
  borrador en el navegador, y el avance viaja con la cuenta. La idea viene de los currículos que enseñan construyendo
  proyectos (ver [`docs/replica/freecodecamp/`](docs/replica/freecodecamp/)); los talleres y sus pruebas son propios.
- **Certificación**: cada pista tiene la suya (`#certificacion-<pista>`; el mapa de la pista dice qué falta). Pide
  terminar todos sus niveles (los saltados con la prueba de un mundo cuentan) y, en las pistas que los tienen (JavaScript, TypeScript, Python, SQL, HTML y CSS, y React), sus talleres
  y labs (un mundo, un nivel o un taller que llegó después de que aprobaste el examen no se te pide); después, aprobar el **examen**: 20 preguntas de todos los mundos, sin vidas ni ayudas, cada una se responde
  una vez y se aprueba con 18. Al final dice cuántas salieron bien en cada mundo, del más flojo al mejor (sin las
  respuestas) y, si no se aprobó (también si el intento no contó por ser el segundo del día), lleva a la práctica
  del mundo más flojo. Se vuelve a rendir al día siguiente, y lo que costó va al repaso (con
  cuenta, también en otro dispositivo: antes de cerrar el examen se trae el progreso del servidor; sin red o sin
  cuenta, cuenta lo de ese dispositivo). Aprobado, se reclama el **certificado** con el nombre que quieras y un
  compromiso de honestidad; se puede imprimir o guardar como PDF. Con una cuenta, el servidor lo emite (solo si el
  progreso guardado lo respalda) con un **código y un enlace** (`#verificar-<código>`) con que cualquiera comprueba el
  nombre, la pista y la fecha; con ese enlace, **Agregar a LinkedIn** abre el formulario de LinkedIn para sumar la
  certificación al perfil, con el emisor, la fecha y el código ya llenos (es un enlace: Políglota no le manda nada).
  El perfil lista las certificaciones ganadas.
- **Saltar lo que ya sabes**: en el mapa, cada mundo tiene una prueba para saltarlo (su jefe, con dos vidas); con
  un error como máximo, ese mundo y los anteriores quedan como sabidos.
- **Camino recomendado**: en el inicio, un orden para hacer todas las pistas, en 9 etapas (de las herramientas a la
  IA y el oficio), con lo que llevas y la pista que sigue a un clic. Las herramientas no bloquean: hechas sus bases, el
  camino sigue con Programar y la que va más atrás queda para calentar.

## Estructura

```
frontend/   la app (React 19 + Vite + TypeScript): el juego, el editor Vim, la mecanografía
backend/    la API (Django): cuentas, progreso sincronizado, ranking y el contenido con su admin
backend/content/seeds/   el contenido: una semilla JSON por pista (lo carga Django; la app lo empaqueta)
compose.yaml             todo junto: PostgreSQL, Django y nginx sirviendo la app
compose.supabase.yaml    lo mismo, con la base en Supabase en vez del PostgreSQL local
```

El build publica además una **página estática por pista** (`pistas/<id>.html`, con sus mundos y niveles, y la lista en
`pistas.html`): es lo que puede leer un buscador, o quien tiene JavaScript apagado, porque la app vive entera en una
sola dirección (`#pista-rust` no cuenta como otra). Con el dominio público definido (`POLIGLOTA_PUBLIC_ORIGIN`, ver
[`backend/README.md`](backend/README.md)) escribe también `sitemap.xml` y las direcciones completas; sin él, no.

La app funciona también sola, sin backend: entonces usa el contenido empaquetado y guarda el progreso solo en el
navegador (se puede exportar desde el perfil).

Un nivel, el repaso del día o el reto del día que se recarga a medias (o que el teléfono cerró en segundo plano) sigue
donde iba: el mismo ejercicio, con las mismas vidas y los mismos errores, y el inicio ofrece «Seguir la partida» o
descartarla. Se guarda solo en ese dispositivo y vence a las 24 h; el repaso y el reto, al cambiar el día.

También se **instala** desde el navegador y se juega **sin conexión**: al abrirla la primera vez queda guardada entera
en el dispositivo (unos 3 MB comprimidos, con todas las pistas). Python (13,5 MB) se guarda al usarlo, o antes, con
«Guardar Python para usarlo sin conexión» en los ajustes del perfil; el navegador puede borrarlo si le falta espacio,
y en iPhone y iPad lo guardado en Safari no queda en la app instalada. Sin red, un aviso dice
qué funciona y qué tiene que esperar, y con cuenta lo jugado se sube cuando vuelve la conexión. Hace falta `https` (o
`localhost`): es lo que piden los navegadores.

## Correrla con Docker

```bash
cp .env.example .env
```

Completa las dos claves del `.env` (las instrucciones están en el mismo archivo). Para tener la base en
[Supabase](https://supabase.com) en vez del PostgreSQL del contenedor, completa también sus líneas: los pasos están
en «Con Supabase», en [`backend/README.md`](backend/README.md). Después:

```bash
docker compose up --build
```

La app queda en http://localhost:8080 y el admin de Django en http://localhost:8080/admin/. Para entrar al admin,
crea un superusuario:

```bash
docker compose exec backend python manage.py createsuperuser
```

Para actualizar, `git pull` y `docker compose up -d --build`: el backend migra y carga el contenido nuevo solo. En el
servidor, `git config core.hooksPath scripts/hooks` hace que baste con `git pull` (respalda la base y levanta la
versión nueva; ver «Actualizar y volver atrás» en [`backend/README.md`](backend/README.md)).

## Desarrollo

La app (necesita Node 22 o más nuevo):

```bash
npm --prefix frontend install
```

```bash
npm run dev
```

El backend (Python 3.13), en otra terminal; `npm run dev` le deriva `/api` y `/admin`:

```bash
python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt
```

```bash
cd backend && .venv/bin/python manage.py migrate && .venv/bin/python manage.py import_content && DJANGO_DEBUG=1 .venv/bin/python manage.py runserver
```

Más sobre el backend (API, variables de entorno, despliegue): [`backend/README.md`](backend/README.md).

## La puerta

```bash
npm run verificar
```

Corre el validador del loop de mejora continua y sus pruebas (`loop/`, ver `LOOP.md`), los tipos, los tests y el
build del frontend, y los tests, las migraciones y el chequeo de Django. Termina
con `verificar: VERDE` o `verificar: ROJO (…)`. Los tests del frontend validan **todo el contenido**: cada pista
pasa por `validateTrack`, que ejecuta la solución de cada reto de Vim en el editor y comprueba que llegue a la
meta dentro del par. Además juegan las pantallas como un jugador (Testing Library: botones, teclas, vidas, la
cuenta con un servidor simulado) y pasan [axe](https://github.com/dequelabs/axe-core) en cada una.

## Pruebas en el navegador

Lo que jsdom no ve se prueba en Chromium con [Playwright](https://playwright.dev) (`frontend/e2e/`): el build de
producción con la CSP de nginx, el teclado de verdad en el editor Vim y en la mecanografía, el Web Worker de la zona
de código, el diseño a 390 px, el tema en claro y en oscuro (axe con el contraste y el diseño a 360 px), los ajustes
de lectura (la letra muy grande a 360 px y reducir movimiento contra lo que pide el sistema) y las
cuentas, el progreso y el ranking contra Django. No entran a la puerta, porque necesitan un navegador y el backend:

```bash
npm run e2e
```

Tarda alrededor de un minuto. Levanta sus servidores y los apaga al terminar (puertos 5205, 5206 y 8005):

- **`estatico`**: `vite preview` del build (en `frontend/e2e/dist`) sin backend, con las cabeceras de
  `frontend/nginx.conf`. La app tiene que funcionar sola.
  `sinconexion.e2e.ts` levanta aparte un servidor con una copia del build, para apagarlo de verdad y publicar otra
  versión de la app; es la única que deja correr el service worker (en las demás está bloqueado).
- **`django`**: el mismo build con `/api` derivado a un Django con `runserver`, sobre una base SQLite nueva en una
  carpeta temporal (`migrate` e `import_content` en cada corrida; nunca toca `backend/db.sqlite3`). Necesita
  `backend/.venv`.

Necesita Chromium para Playwright 1.63.0 (en una máquina nueva, desde `frontend/`: `npx playwright install chromium`).
Algunas variantes:

- Un proyecto o un archivo: `npm run e2e -- --project=estatico`, `npm run e2e -- e2e/django/ranking.e2e.ts`.
- Para depurar: `npm run e2e -- --trace on` y después `npx playwright show-report`, en `frontend/`. Cada falla deja
  una captura en `frontend/test-results/`.

Cada prueba falla además si la página escribe un error o un aviso en la consola, lanza una excepción o viola la CSP
(`frontend/e2e/fixtures/prueba.ts`). Lo que la consola puede decir sin que sea un error de la app está en
`consolaEsperada` de `frontend/playwright.config.ts`: el 404 de `/api/auth/me/` sin backend. Las e2e corren sin la API
de WebGPU (`webgpu` en `prueba.ts`), tenga o no GPU la máquina: los puzzles con mundo muestran el tablero 2D, que es el
que prueban. `e2e/estatico/vista3d.e2e.ts` dice que con la API y sin adaptador se ve el 2D y no se ofrece el 3D.

**Pruebas inestables.** No hay reintentos: una prueba que falla a veces se arregla, no se repite hasta que pase.
Para encontrarla: `npm run e2e -- --project=estatico --repeat-each=10`. Las de Django se repiten corriendo la suite
entera varias veces, porque cada corrida levanta un Django nuevo y el backend no deja crear más de 10 cuentas por
hora desde la misma IP. Si no se puede arreglar enseguida, se pone en cuarentena con
`test.fixme(true, 'inestable: …')` y el motivo.

## Contenido

Las semillas de `backend/content/seeds/` son la fuente. Se editan en el admin de Django (y se exportan con
`python manage.py export_content`) o a mano; la puerta las valida. Cómo se escribe una pista:
[`docs/CONTENIDO.md`](docs/CONTENIDO.md). Por qué la app está hecha así: [`docs/DISEÑO.md`](docs/DISEÑO.md).

## Ramas

`dev` es la rama de integración; `master` es el release y solo recibe `dev` cuando se promueve.

**Al promover** `dev` a `master`, antes del merge: `python3 loop/loop.py fechar AAAA-MM-DD`, con el día de la
promoción, y commit del resultado en `dev` (por PR, con la puerta). Les pone fecha (la medianoche UTC del día
siguiente) a los mundos, niveles y talleres nuevos de pistas que ya certificaban, que en `dev` van sin fecha y no se le
piden a nadie, y rehace `backend/progress/tests/fixtures/publicado.json`. `python3 loop/loop.py fechar --revisar` lista
lo que sigue sin fecha y sale con 1 si queda algo. Ver «La forma de una pista» en [`docs/CONTENIDO.md`](docs/CONTENIDO.md).

## Licencia

El código va bajo la licencia MIT ([`LICENSE`](LICENSE)). El contenido de las pistas (lecciones, ejercicios y
explicaciones, en `backend/content/seeds/`) va bajo Creative Commons Atribución-CompartirIgual 4.0
([`backend/content/seeds/LICENSE`](backend/content/seeds/LICENSE)): se puede copiar y adaptar citando a Políglota
y publicando lo que se derive con la misma licencia.
