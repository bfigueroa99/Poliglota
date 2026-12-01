# Personalización: temas y mascotas que se ganan jugando

Diseño, 2026-12-01. Estado: implementado (aprobado por Benjamin el 2026-12-01, «Si a todo»; lo decidido distinto al construirlo está en «Lo que cambió al construirlo»).

## Para qué

Benjamin quiere que Políglota sea personalizable de punta a punta: que cada jugador elija el estilo de la app y la
mascota que lo acompaña. Y quiere que eso sea **parte del juego**: los temas y las mascotas no vienen todos abiertos,
se ganan con retos. La recompensa no es solo cosmética: cada reto empuja a probar una parte de la app que quizá no
conocías (el repaso, los puzzles, la mecanografía…).

Lo que dijo Benjamin, tal cual:

- «Que sea 100% personalizable, y se puedan elegir otros temas y otras mascotas y etc».
- Personalizar es parte del juego, y entran **las seis mascotas** de la hoja de mascotas: Cursi, Tilde, Patito,
  Termi, Bichi y Michi.
- Se ganan con **retos temáticos** (eligió esa opción frente a una tienda con monedas y frente a desbloquear por
  rango).
- **Por defecto**, el estilo de cuaderno («Papel») con **Cursi**: la captura que mandó es esa identidad (ab74eee;
  su última versión, con Puzzles y logos, es 43238ca).
- «También incluye **medallas épicas de cada lenguaje**».
- «La temática de **holograma** que se pueda **comprar en una tienda**», pagada con **monedas del juego** (eligió esa
  opción frente a dinero real y frente a pagar con XP).

## Metas

1. Cuatro temas: **Papel** (por defecto), **Holograma**, **Misión espacial** y **Cristal**.
2. Seis mascotas: **Cursi** (por defecto), **Termi**, **Tilde**, **Patito**, **Bichi** y **Michi**, cada una con sus
   cinco caras (contento, celebrando, pensando, sorprendido, durmiendo) y su propia voz.
3. Cada tema y cada mascota que no viene de entrada se abre con un reto temático; el reto es un logro nuevo.
4. Una vitrina en el perfil: lo que tienes, lo que falta (con candado, el reto y cuánto te falta) y lo que tienes
   puesto. Elegir es un toque.
5. El modo claro u oscuro (o automático, según el sistema) es un ajuste aparte y siempre libre.
6. La elección viaja con la cuenta, como el resto del progreso.
7. Medallas épicas: una por pista (todas las de `order.json`; al aprobarse eran 11: Vim, Mecanografía, Rust, Python,
   JavaScript, TypeScript, Go, C, SQL, Bash e IA), que sube de Bronce a Plata, Oro y Épica. Se exhiben en el perfil, y
   una, la que elijas, junto a tu nombre en el ranking.
8. Una tienda con monedas que se ganan jugando. Al salir vende Holograma; queda lista para vender más cosas después.

## Lo que no es (no-metas)

- No hay dinero real: nada se paga con tarjeta. La tienda vende con monedas del juego.
- Al salir, la tienda vende solo Holograma. Las mascotas y los otros dos temas se ganan con retos, no se compran.
- No hay editor de colores libre, ni nombres propios para la mascota, ni mascota «invitada» junto a la principal.
- Un tema no cambia los textos ni los nombres de la navegación (la maqueta de Misión espacial decía «Base» y
  «Tripulación»): en los cuatro temas se llama igual cada cosa. Así nadie se pierde, el lector de pantalla dice lo
  mismo y las pruebas por rol siguen sirviendo.
- No se toca cómo se gana XP, la racha ni los logros que ya existen.

## Lo que haría que fracase aunque funcione (anti-metas)

- Un tema que se lee mal: cualquier tema, en claro y en oscuro, tiene que pasar el contraste de axe en todas las
  pantallas. Un tema bonito pero ilegible es un fallo.
- Que la app pese más para todos: las fuentes y la capa de un tema se descargan **solo si ese tema está puesto**.
- Que elegir sea un trámite: si cuesta encontrar la vitrina o probar algo nuevo, se pierde la gracia.
- Que una pantalla nueva tenga que dibujarse cuatro veces (ver «Enfoques»).
- Que un jugador con progreso sienta que perdió algo: lo que su progreso ya ganó se le abre solo.

## Restricciones (de CLAUDE.md y del proyecto)

- Todo en español; identificadores en inglés.
- La puerta (`npm run verificar`) en verde antes de cada commit que se publique.
- Un campo nuevo de `Progress` también va a `backend/progress/validation.py`, con su prueba.
- Las reglas del juego (`frontend/src/core/`) son funciones puras, con su prueba.
- Las pantallas se prueban con Testing Library (consultas por rol, teclas de verdad) y pasan axe.
- La mascota es decorativa (`aria-hidden`): lo importante nunca lo dice solo ella.
- Se respeta «reducir movimiento».
- La vista previa en artefactos pone `data-theme="light"` desde afuera: el atributo del tema visual no puede ser
  `data-theme` (ese sigue siendo el de claro u oscuro).
- Las e2e (`npm run e2e`) siguen pasando; hoy son 25.

## Enfoques

Se consideraron tres maneras de hacer los temas (las mascotas y los retos salen igual con cualquiera):

1. **Base común + una capa por tema (elegido).** La estructura de todas las pantallas se escribe una vez. Cada tema
   es su paleta (tokens), sus fuentes y una capa corta con sus detalles propios: las esquinas cortadas y el brillo de
   Holograma, la cuadrícula y la esquina doblada de Papel. La capa y las fuentes de cada tema se cargan solo cuando
   está puesto. Una pantalla nueva se hace una vez y sale bien en los cuatro.
2. **Una hoja de estilos completa por tema.** Lo más fiel a cada maqueta, pero son cuatro copias de unas 5.000 líneas:
   cada pantalla nueva se dibuja cuatro veces y tarde o temprano una se queda atrás. De Papel a Holograma cambiaron
   unas 1.900 líneas de `styles.css`, así que la deriva sería real.
3. **Solo la paleta.** Lo más barato, pero Papel y Holograma serían la misma app con otra pintura.

Benjamin dejó el cómo en manos de Claude; se eligió el 1 por ser el único que escala a cuatro temas sin cuadruplicar el
trabajo de cada pantalla.

## Cómo es

### Los temas

| Tema | De dónde sale | Fuentes | Detalles propios |
|---|---|---|---|
| Papel (por defecto) | La identidad «cuaderno de programador» tal como estaba en 43238ca (con Puzzles y logos) | Bricolage Grotesque, DM Mono | Cuadrícula de cuaderno, borde a mano, esquina doblada, resaltador amarillo |
| Holograma | La identidad actual (ad0fb40) | Chakra Petch, Atkinson Hyperlegible Next, JetBrains Mono | Esquinas cortadas, brillo cian, línea de escaneo |
| Misión espacial | La maqueta B de `futuro.html` | Las de la maqueta | Panel de nave, «combustible» y «órbita» solo como dibujo, nunca como texto |
| Cristal | La maqueta C de `futuro.html` | Las de la maqueta | Vidrio esmerilado, capas translúcidas |

- Cada tema tiene **claro y oscuro**: son ocho paletas y las ocho pasan el contraste.
- El ajuste de modo tiene tres valores: Automático (el sistema, como hoy), Claro y Oscuro. Se guarda en el navegador,
  como los sonidos: el mismo jugador puede querer oscuro en el teléfono de noche y claro en el computador.
- La geometría (tamaños, márgenes, alto de líneas) es la misma en los cuatro temas, como ya se hizo al pasar a
  Holograma con los ajustes de `ascent`/`descent` de las fuentes. Así ninguna pantalla se desborda en 360 px en un
  tema y no en otro.
- Las insignias de las pistas muestran el **logo del lenguaje** (43238ca) en los cuatro temas, no las letras «Vi»,
  «Rs» de la captura de Papel: el logo lo pidió Benjamin después.

### Las mascotas

- Una sola ilustración por mascota, en SVG, con sus cinco caras. La forma y los colores propios de la mascota
  (Cursi amarilla, Tilde coral, Patito amarillo, Termi gris, Bichi roja, Michi atigrada) son suyos; el trazo y los
  efectos los pone el tema (trazo a mano en Papel, contorno que brilla en Holograma…). Así las seis se ven bien en
  los cuatro temas sin dibujar 24 versiones.
- Cursi y Termi ya existen (43238ca y ad0fb40); las otras cuatro salen de la hoja de mascotas.
- Cada mascota habla como dice la hoja: Cursi tierna, Tilde juguetona y orgullosa del idioma, Patito calmo y de
  pocas palabras («cuac»), Termi con humor seco de terminal, Bichi irónica y cómplice, Michi relajada y presumida.
  Cada una tiene su banco de frases para los mismos momentos que hoy tiene Termi (bienvenida, celebra, anima, sin
  vidas, legendario fallido, prueba fallida, sesión, repaso vacío, sin servidor, puzzles): unas 30 frases por mascota.
- Siguen las reglas de hoy: decorativas, español neutro, tuteo, sin adjetivos con género, poco movimiento y nada con
  «reducir movimiento».

### Los retos (propuesta de Claude, para que Benjamin la corrija)

Cada reto es un **logro**: si ya hay uno que encaja, se usa ese; si no, se agrega uno nuevo. Así se aprovecha lo que
ya existe: el logro se anota con su fecha en el progreso, aparece en el aviso de fin de partida como cualquier otro y
queda en la grilla de logros. Abierto = el logro está ganado.

| Se abre | Reto | Por qué ese |
|---|---|---|
| Michi | Termina 10 niveles de Vim | Se sienta en `Esc`, la tecla de Vim |
| Tilde | Termina 5 niveles de Mecanografía | Es la tilde de la ñ: vive en el teclado |
| Termi | Resuelve 3 puzzles de Tuberías de Bash | Una terminal chica |
| Patito | Acierta 20 ejercicios en el repaso | El pato de goma: repasar en voz alta |
| Bichi | Encuentra 15 errores en los ejercicios «Encuentra el error» | Un bug de los buenos |
| Misión espacial | El logro que ya existe «Explorador» (`mundo`): juega todos los niveles de un mundo | Explorar |
| Cristal | El logro que ya existe «Perfeccionista» (`perfeccionista`): 3 estrellas en 10 niveles | Pulido como el vidrio |

Los de Michi, Tilde, Termi, Patito y Bichi son logros nuevos; Misión espacial y Cristal se abren con logros que ya existen (no se
duplica un logro que se ganaría al mismo tiempo). Holograma no tiene reto: se compra en la tienda (ver abajo).

- Michi, Tilde, Termi y los tres temas se calculan con lo que el progreso ya guarda (niveles por pista, `puzzles` y los
  logros existentes). Por eso un jugador con progreso los gana solos en su próxima partida.
- Patito y Bichi necesitan contadores nuevos, porque hoy nada los mide bien: los aciertos en el repaso (`review` no
  sirve: un error devuelve el ejercicio a la caja 1, la caja 5 lo borra y «ya me lo sé» lo pone en la caja 2 sin
  repasarlo) y los aciertos en ejercicios de tipo `bug`. Cuentan desde que salga esta versión: lo que no se midió no se
  puede devolver. Son campos nuevos del progreso y van a la validación del backend.
- La vitrina muestra cuánto falta en cada reto («7 de 10 niveles de Vim»): cada reto necesita, además de «¿se
  cumplió?», una función que diga el avance.

### La vitrina y elegir

- En el perfil, una sección nueva arriba de «Ajustes», con dos grupos: Temas y Mascotas. Cada uno es una tarjeta con
  una vista chica (el tema, en miniatura; la mascota, con su cara contenta y su frase de presentación). Lo que falta
  aparece con candado, el reto y el avance.
- Tocar una tarjeta abierta la pone al instante; la puesta se marca. El modo claro/oscuro/automático queda en
  «Ajustes», junto a los sonidos.
- Al abrirse algo nuevo, el aviso de fin de partida lo dice como cualquier logro, con un enlace «Probarla» (o
  «Probarlo») que lleva a la vitrina. La primera vez que se ve en la vitrina lleva la marca «Nuevo».
- Se navega con el teclado de punta a punta; cada tarjeta dice su estado con texto (no solo con el candado).

### Las medallas épicas (propuesta de Claude, para que Benjamin la corrija)

Una medalla por pista, que sube de grado. Todo se calcula con lo que el progreso ya guarda por nivel (estrellas,
`legendary`, `skipped`) y con los jefes del contenido (`boss`), así que quien ya jugó las recibe sola.

| Grado | Cómo se gana en una pista |
|---|---|
| Bronce | Vence al jefe del primer mundo |
| Plata | Termina todos los niveles de la pista (jugados, no saltados con la prueba) |
| Oro | 3 estrellas en todos los niveles de la pista |
| Épica | Además del oro, vence a todos los jefes de la pista en modo legendario |

- **Cómo se ven**: grandes y con peso, no un ícono más. El logo del lenguaje al centro (los de `TrackLogo`) sobre un
  disco del material del grado (bronce, plata, oro; la épica con un brillo que la recorre y el color de la pista),
  con su cinta. Cada tema las dibuja a su manera (en Papel, una calcomanía con borde a mano; en Holograma, un holograma
  que brilla), con la misma forma.
- **El momento de ganarla** es un festejo propio, más grande que el de un logro: la medalla aparece al terminar la
  partida que la dio, con su grado y su lenguaje, y la mascota puesta la celebra con su voz. Una sola vez por medalla y
  grado. Con «reducir movimiento», aparece sin animación.
- **En el perfil**, un estante con todas las pistas: las ganadas con su grado; las que faltan, en silueta, con el grado
  que sigue y cuánto falta («Plata: 12 de 28 niveles de Rust»).
- **En el ranking**, junto al nombre, la medalla que el jugador elija destacar (o ninguna). Elegirla es parte de la
  personalización: se hace en la vitrina, como el tema y la mascota.
- El servidor no muestra en el ranking una medalla que el progreso guardado no respalde: la valida con los niveles del
  progreso y el contenido que ya tiene.
- La primera medalla épica (en cualquier pista) también es un logro nuevo, «Épica», para que aparezca en la grilla de
  logros. Las medallas mismas no son logros: tienen su estante.

### La tienda y las monedas (propuesta de Claude, para que Benjamin la corrija)

Las monedas **no se guardan como un saldo que se suma y se resta**: se calculan con el progreso, igual que las
medallas. Lo ganado sale de lo que el progreso ya registra; lo gastado, de las compras guardadas. Saldo = ganado −
gastado. Así quien ya jugó tiene monedas desde el primer día, y el servidor puede comprobar que nadie compre sin saldo
con la misma cuenta, sin un contador que se pueda inflar a mano.

| Se gana | Monedas |
|---|---|
| Cada estrella de un nivel (la mejor marca de cada nivel; repetirlo no da más) | 1 |
| Cada estrella de un puzzle (igual) | 1 |
| Cada misión del día cumplida (sale de `monthly`, que cuenta las misiones de cada mes) | 5 |
| Cada grado de medalla (Bronce, Plata, Oro y Épica de cada pista) | 10 |

Los niveles dados por sabidos con la prueba para saltar mundos (`skipped`) no dan monedas: no se jugaron.

- **Holograma cuesta 150 monedas.** Con la meta diaria Normal (50 XP, unos 2 o 3 niveles y alguna misión) se ganan
  unas 15 a 20 monedas al día: Holograma queda a una semana y media de juego. Los precios viven en un solo lugar del
  código, para equilibrarlos sin tocar nada más.
- **Dónde se ve**: el saldo va en la barra de arriba, junto a la XP y la racha, con un ícono de moneda propio. La
  tienda es una sección de la vitrina del perfil (no una entrada nueva en la navegación: en el teléfono la barra de
  abajo ya tiene cuatro destinos que apenas caben en 360 px). El saldo en la barra de arriba tampoco puede desbordarla en 360 px.
- **Comprar** pide confirmación («¿Comprar Holograma por 150 monedas? Te quedan 40.»), porque no se deshace. Sin saldo,
  el botón dice cuánto falta en vez de comprar. Lo comprado se pone al tiro, y queda para siempre en la vitrina.
- **Al ganar monedas**, el aviso de fin de partida dice cuántas, junto a la XP.
- Si más adelante se cambia cuánto da algo, el saldo de todos se recalcula: por eso las compras guardan el precio que
  se pagó, no se descuentan del saldo de nuevo.

### Dónde se guarda

- En el progreso, un campo nuevo y opcional con el tema, la mascota y la medalla destacada. Sin él, Papel, Cursi y
  ninguna medalla. Las medallas ganadas no se guardan: se calculan.
- Las compras, en otro campo nuevo y opcional: qué se compró, cuándo y a qué precio. El servidor rechaza un artículo
  que no existe y una compra que deja el saldo bajo cero (calculado como arriba).
- El backend lo valida: solo ids conocidos y, para lo que no viene de entrada, que su logro esté en `achievements` (o,
  para Holograma, que esté en las compras).
- El modo claro/oscuro, en `localStorage`, como los sonidos.
- Cuando se juega sin cuenta, todo vive en el navegador, como el resto del progreso.

### Quien ya juega

- Todos pasan a ver Papel y Cursi, también quien hoy ve Holograma con Termi (salió el mismo 2026-12-01, así que son
  pocos y por poco tiempo). Como las monedas salen de su progreso, quien ya jugó bastante puede comprar Holograma de
  inmediato.
- Lo que su progreso ya ganó se abre en su próxima partida, con su aviso.

## Lo que cambió al construirlo

El diseño de arriba se deja como se aprobó; esto es lo que se decidió distinto durante la implementación.

1. **La geometría no es la misma en los cuatro temas.** Papel conserva las medidas de 43238ca (el canto de los
   botones, las barras más altas y la letra de 16 px en los botones), porque Benjamin pidió ese Papel con su captura.
   Misión espacial y Cristal miden como Holograma. El propósito sigue en pie: que nada se desborde a 360 px en ningún
   tema. Lo vigila `frontend/e2e/estatico/temas.e2e.ts` en las ocho paletas.
2. **Termi es gris en los cuatro temas.** Los colores propios de cada mascota están en su archivo
   (`frontend/src/ui/mascots/`); el tema pone solo el trazo y los efectos.
3. **Grados saltados.** Si una partida pasa de bronce a oro, se festeja solo el grado más alto. Las monedas cuentan
   todos los grados (10 por cada uno), se hayan festejado o no.
4. **«Probarla» lleva a la vitrina misma.** La ruta `#perfil-estilo` le da el foco al título de la vitrina.
5. **En el celular**, cuando la barra de arriba lleva números (XP, racha, monedas), se esconde «Políglota» y queda
   el logo. Si los chips no caben, van en dos filas.
6. **El servidor no rechaza el progreso por una compra ni por lo puesto.** A una compra nueva le cobra lo que cuesta
   hoy si lo ganado alcanza, y si no, la quita; lo puesto que el jugador no tiene vuelve a lo de entrada. El resto del
   progreso se guarda igual y el navegador adopta lo guardado. Un 400 dejaba sin guardar también la XP, los niveles y
   la racha, en ese guardado y en todos los siguientes. Los precios no viven «en un solo lugar»: están en el navegador
   y en el servidor, y una prueba que corren los dos (`catalogo.json`) los ata.
7. **Lo que el progreso ya ganó se abre al abrir la app, sin aviso.** No espera a la partida siguiente: los logros que
   el progreso ya cumple se anotan al abrir la app, al importar un archivo y al fusionar con otro dispositivo, sin
   festejo, y la vitrina los marca «Nuevo». Esperar a la partida dejaba ver «10 de 10» con candado a quien ya
   jugaba.
8. **Lo puesto lleva la hora en que se eligió** (`look.at`). Al fusionar dos dispositivos gana la elección más nueva;
   un look guardado sin hora pierde contra uno que la tiene. Así se cumple la meta 6: lo elegido en el teléfono se ve
   en el computador, y abrir un dispositivo ya no cambia la medalla que los demás ven en el ranking.
9. **La medalla destacada se elige en el estante de medallas, no en la vitrina.** El estante va justo debajo de la
   vitrina, y cada medalla ganada lleva su botón «Destacar» (otro toque la quita). Ahí se ve cada medalla con su grado,
   que es lo que se elige; en la vitrina habría que repetirlas.
10. **Las medallas son de todas las pistas, no de 11.** Mientras se construía, dev sumó 18 pistas de ciencias de la
   computación (29 en total). Cada una tiene jefes en todos sus mundos y su ícono propio (`ui/TrackLogo.tsx`), así que
   gana su medalla con las mismas reglas y la muestra con su ícono; el estante las muestra todas, en el orden del
   contenido.
11. **Las trampas de dev son de Termi, no de la mascota puesta.** Las semillas lo nombran en la historia de las
   trampas (en la consigna, el código o la consola de 8 de las 17), y el contenido no se toca: la escena dibuja siempre
   a Termi y dice «Salva a Termi», con cualquier mascota puesta.

## Referencias

Las maquetas están en `docs/referencias/`, copiadas de donde se mostraron:

- `futuro.html`: las tres direcciones futuristas (A Holograma, B Misión espacial, C Cristal).
- `mascotas.html`: la hoja de las seis mascotas, con qué es cada una, cómo habla y sus caras.
- Papel: `frontend/src/styles.css` y `frontend/src/ui/Mascot.tsx` en 43238ca. Holograma: los mismos en ad0fb40.
- Ojo: ad0fb40 no cambió solo el CSS, también el marcado (`Icons.tsx`, `common.tsx`, `TrackMap.tsx`, `Home.tsx`).
  Ese marcado tiene que quedar en una base común que sirva a los cuatro temas.

## Lo que queda para quien construya

- Cómo se escribe cada capa de tema y cómo se carga (CSS por tema importado a demanda, atributo en `<html>`, etc.),
  respetando que el atributo no sea `data-theme`.
- La paleta exacta de Misión espacial y Cristal a partir de las maquetas, y sus fuentes (de `@fontsource`, versión
  exacta, como las de hoy).
- El dibujo de cada mascota y sus frases, siguiendo la hoja y las reglas de arriba.
- El nombre del campo del progreso y del contador de Bichi.
- Cómo se prueban las ocho paletas contra axe (en el navegador real, como la revisión de Holograma).
- El orden del trabajo y cómo se reparte.
