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

- Ejecutar código de los lenguajes: los ejercicios se corrigen sin compilar (elegir, completar, ordenar, encontrar
  el error). Ver «Lo que queda abierto».
- Cubrir «todos» los lenguajes desde el día uno: hay once pistas y el formato está pensado para sumar más.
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
- **Navegación por hash** con nombres simples (`#pista-rust`, `#nivel-rust--hola-mundo`): el build funciona abierto desde cualquier carpeta o servidor estático, y los enlaces a una pista o a un nivel se pueden compartir.
- **Contenido como datos validados**: `validateTrack` revisa ids, respuestas y retos; los tests fallan si un nivel
  está roto.

- **Django como backend**, a pedido: cuentas con sesión y CSRF, progreso como JSON validado de forma estricta
  (el cliente fusiona dispositivos con `mergeProgress`; el servidor guarda), XP por eventos para el ranking
  semanal, y el contenido en la base de datos con su admin. El editor Vim y la corrección de ejercicios quedan en
  el navegador: tienen que responder a cada tecla.
- **Las semillas JSON son la fuente del contenido** (`backend/content/seeds/`): Django las importa y exporta
  idénticas, y la app las empaqueta. Lo que se edita en el admin vuelve al repo exportándolo, y la puerta del
  frontend valida los retos de Vim (solo el motor en TypeScript puede ejecutarlos).
- **Carga por pista**: la app arranca con un índice liviano (ids, títulos y cuántos ejercicios hay) y baja cada
  pista al jugarla. El JavaScript inicial no crece con el contenido (de unos 330 KB comprimidos a 115).
- **Repaso espaciado** (cajas de Leitner, 1-3-7-21-60 días): lo que costó vuelve al día siguiente y después cada vez más espaciado; sin esto, lo
  aprendido en un mundo no volvía nunca.
- **La racha pide aprender**: avanza con un nivel nuevo, mejores estrellas, un repaso o práctica de 5
  ejercicios, o el reto del día; repetir lo dominado no la sostiene y da poca XP. Los protectores de racha se ganan
  (uno cada 7 días, hasta 2), nunca se compran.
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
  - *En la app*: `#reto`, con una tarjeta en el inicio (no en la bienvenida: el primer paso de alguien nuevo es elegir
    pista) y en Práctica. Se juega sin vidas y sin lección; el resultado dice con palabras cómo salió cada parte y
    cuánta XP dio. El texto para compartir queda guardado en el dispositivo para volver a copiarlo ese día: el
    progreso solo guarda el día, para no agrandar el contrato con el servidor por un detalle que no se sincroniza.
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
- **Mecánicas de hábito de Duolingo, sin lo que presiona** (recon y paridad en `docs/replica/`, con las skills
  `replica-*` de skillsf99): tres **misiones del día** (siempre una de XP; la semilla es el día, así que todos los
  dispositivos ven las mismas), un **desafío del mes** (30 misiones dan la insignia del mes), un **modo legendario**
  por nivel (se abre con 3 estrellas: sin lección ni ayudas, una vida y dentro del par), la **guía** de cada mundo, y
  en el perfil la XP de la semana y el **calendario de la racha** con los días que cubrió un protector. Cumplir las
  tres misiones da **XP doble en las 3 partidas siguientes**, contadas en partidas y no en minutos: un premio con reloj
  empieza en el acto y empuja a apurarse (una queja documentada sobre el original). Las misiones cuentan solo niveles
  que dieron XP, para que repetir lo de hoy no las cumpla.
- **Accesible**: el editor Vim y la mecanografía anuncian lo que pasa a un lector de pantalla; nada se comunica
  solo con color; todo se puede jugar con teclado (revisión con WCAG 2.2).
- **Identidad visual: un cuaderno de programador.** La app se veía correcta pero genérica: el violeta de acento de
  cualquier app, solo `system-ui`, emojis que cada sistema dibuja distinto y una franja de color en cada tarjeta. La
  dirección elegida es la de un cuaderno hecho por y para gente que programa: cálido, con humor y con guiños a la
  terminal y al editor, sin el verde fosforito sobre negro. Lo que ya tenía carácter se quedó: los botones con canto,
  los niveles como monedas, el camino en zigzag y las insignias de pista en monoespaciada.
  - *Papel, tinta y resaltador* (`styles.css`, tokens en `:root`): el fondo es papel crema con una cuadrícula de 24 px
    (dos degradados, sin imagen), el texto un grafito cálido, lo que se toca va en tinta azul de lápiz pasta
    (`--accent`, fuera del violeta a propósito) y el resaltador amarillo (`--marker`) es el cursor del editor, la
    mascota y el «¡Aquí!» del mapa. El tema oscuro es una pizarra de grafito cálido, no azul marino; el editor y la
    consola siguen oscuros en los dos, en ese mismo grafito. Cada par de texto y fondo se midió: 4.5:1 el texto y 3:1
    los bordes y gráficos de los controles, y axe sin faltas en el navegador. Los colores de las pistas no se tocaron:
    vienen del contenido.
  - *Letras*: Bricolage Grotesque (variable, 200 a 800) para títulos e interfaz, cálida y con trampas de tinta; DM Mono
    (400 y 500) para el código, las teclas, el editor y la mecanografía. Las dos van empaquetadas (la CSP solo deja
    recursos del mismo origen), con `font-display: swap`, solo latin y latin-ext: unos 109 KB en total. DM Mono mide
    0,6 em por carácter, como la monoespaciada de antes, así que el editor Vim y el teclado no cambiaron de geometría
    (se comparó caja por caja en el navegador). Como la mono no trae negritas, `font-synthesis-weight: none` usa su 500
    en vez de inventar una.
  - *Cursi* (`ui/Mascot.tsx`): la mascota es el cursor de bloque del editor, con ojos y patas, dibujado como un
    garabato en el margen. Pocos estados (contento, celebrando, pensando, sorprendido, durmiendo) y aparece donde hace
    compañía: la bienvenida, los resultados (celebra lo impecable, anima lo demás), «Te quedaste sin vidas», los estados
    vacíos (repaso, ranking sin servidor, Práctica) y las pantallas de carga. Habla poco, con humor y en español
    neutro; la frase sale de una semilla (el día, la XP), no del azar en cada render. Es decorativa (`aria-hidden`) y
    nunca dice sola algo importante. Se mueve menos de 5 segundos (dos parpadeos, un salto) y nada con «reducir
    movimiento». Celebra o consuela, nunca apura: nada que presione a jugar.
  - *Íconos propios* (`ui/Icons.tsx`): un set de trazo de 2 px en lugar de los emojis de logros, misiones e insignias;
    cada logro va en un medallón con forma de tecla con canto, del tono de su tipo (avance, precisión, constancia,
    retos, XP), y bloqueado lleva candado y borde punteado. Un logro nuevo sin ícono hace fallar `ui/identity.test.tsx`.
  - *Guiños, sin recargar*: la esquina doblada de un archivo en las tarjetas de pista (en vez de la franja), un `//`
    antes de los títulos de sección, los rótulos en monoespaciada como el nombre de un archivo, el consejo de la
    lección como nota adhesiva, el reto del día como cupón recortable, la selección pintada con resaltador, todos los
    botones con canto y el ícono de la pestaña con la cara de Cursi.
- **Puzzles** (`#puzzles`, `src/puzzles/`, `screens/Puzzles.tsx` y `screens/PuzzlePlay.tsx`): cuatro juegos que usan
  lo aprendido en las pistas de otra forma, ocho puzzles cada uno: el Laberinto Vim, el Crucigrama de regex, las
  Tuberías de Bash y la Carrera contra el fantasma.
  - *Un contrato para todos* (`puzzles/types.ts`): cada tipo trae sus puzzles (id, título, dificultad de 1 a 3) y un
    componente que juega uno y avisa con `onSolved({ stars, detail })`. La sección los muestra todos igual: el
    índice, el «Cómo se juega» (el `howTo` del tipo, plegable; abierto la primera vez que se juega ese tipo, y una sola
    vez por pantalla: por eso el laberinto ya no trae el suyo), la pantalla de un puzzle (el tipo en el h1, el puzzle
    en un h2) y el aviso de resuelto. Si un tipo deja volver a jugar sin desmontarse (la revancha del fantasma, el
    «Reiniciar» del laberinto), avisa otra vez en cada vuelta; la sección se queda con lo mejor. «Jugar de nuevo»
    remonta el componente con otra `key`.
  - *Sin bloqueo*: todos los puzzles están abiertos desde el comienzo. Los niveles se abren en orden porque cada uno
    enseña lo que pide el siguiente; los puzzles no enseñan, practican, y un puzzle que se resiste no debería tapar
    a los demás. En vez de un candado hay un «recomendado» por tipo, el siguiente sin resolver, que sugiere sin
    obligar. Tampoco hay vidas ni nada que se pierda al salir («Salir» está siempre arriba, sin preguntar).
  - *XP* (`applyPuzzle` y `puzzleValue` en `core/game.ts`): un puzzle vale 10 × dificultad más 10 por cada estrella
    después de la primera (fácil 10–30, medio 20–40, difícil 30–50), bastante menos que un nivel nuevo, para que no
    reemplace aprender. La primera vez da su valor y mejorar da la diferencia: lo ganado con un puzzle es siempre su
    valor con las mejores estrellas, así que no conviene resolverlo mal a propósito para después mejorarlo (con la
    regla anterior, 1 estrella y después 3 daba más que 3 a la primera). Repetir sin mejorar no da nada. La XP doble y las misiones funcionan como en el resto: el puzzle cuenta como un acierto y su tiempo,
    con tope de dos ejercicios por punto de dificultad (4, 8 o 12 minutos).
  - *Racha*: la sostiene resolver un puzzle por primera vez o mejorar sus estrellas, porque eso es aprender; repetirlo
    no, como repetir un nivel dominado.
  - *Logros*: «Primer puzzle», «Todo terreno» (uno de cada tipo; el pedido decía «Puzzlero», que no es neutro en
    género) y «Mente maestra» (los 32 con 3 estrellas).
  - *En el progreso*: `puzzles`, con clave `tipo/id` y valor `{ stars, at }` (las mejores estrellas y la fecha de la
    primera vez). La fusión entre dispositivos se queda con las mejores estrellas y la fecha más vieja; el servidor
    la valida estricta (tipos conocidos, ids en kebab-case, hasta 500 entradas) y `parseProgress` descarta solo las
    entradas que el servidor rechazaría. El récord del fantasma (la carrera tecla por tecla) se queda en el
    dispositivo, fuera del progreso, como las teclas débiles.
  - *Carga aparte*: la sección (los cuatro componentes, el simulador de coreutils y sus estilos) se baja al entrar con
    `React.lazy`: sumaba 28 KB comprimidos (un 20 %) al JavaScript inicial. En el inicial queda solo el catálogo de
    datos (`puzzles/catalog.ts`), que usan los logros, el inicio y la lectura del progreso: crece unos 8 KB.
  - *En la app*: «Puzzles» en la navegación principal (en el teléfono, la barra de abajo pasa a cuatro destinos, con
    la letra un punto más chica para que quepan en 360 px), una tarjeta en el inicio junto a Práctica y un enlace en
    Práctica. Cursi acompaña el índice con una frase del día.
- **Pruebas de pantallas con Testing Library, no instantáneas**: cada pantalla se juega en jsdom como la juega
  alguien (por rol y nombre, con teclas de verdad) y pasa axe. Lo que jsdom no ve (contraste, diseño, scroll) se
  revisa en un navegador. Las instantáneas del DOM se descartaron: se rompen con cada cambio de estilo y no dicen
  si algo funciona.
- **Seguridad del backend**: límites de intentos en el login y el registro (nginx y Django), claves de ejemplo
  rechazadas, tope de XP por envío, cabeceras de seguridad en nginx; para internet, ver `backend/README.md`.

## Lo que queda abierto

- Las **ligas** del original (divisiones semanales con ascensos y descensos): están en las no-metas, así que no se
  hicieron. Si se quieren, el ranking semanal ya suma la XP por semana y es la base. Tampoco hay amigos, meta ni
  reparación de racha, ni desafíos contra reloj (`docs/replica/parity.md`).

- Ejercicios que ejecuten código de verdad (la zona de código de la Práctica ya corre JavaScript en un Web Worker): Python con Pyodide; SQL con sql.js.
- Ejercicios de arreglar el error escribiendo la línea corregida, no solo encontrándola.
- Más retroalimentación por opción equivocada en el contenido (el formato ya existe: `feedback`).
- Más pistas (Java, C++, Haskell, Kotlin…) y más mundos en las que tienen tres.
