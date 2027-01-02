# Cómo se escribe el contenido

Cada pista (un lenguaje o una herramienta) es una **semilla JSON** en `backend/content/seeds/<id>.json`, y
`backend/content/seeds/order.json` lista los ids en el orden en que aparecen en la app. Las semillas son la
fuente: Django las carga en su base de datos (`python manage.py import_content`) y la app las empaqueta para
funcionar sin servidor. El modelo completo, con comentarios, está en `frontend/src/core/types.ts`.

El contenido se publica bajo CC BY-SA 4.0 (`backend/content/seeds/LICENSE`), así que todo texto es propio: nada
copiado de libros, tutoriales, documentación o canciones. Los textos de mecanografía también.

Hay dos formas de editar:

- **En el admin de Django** (`/admin/`): cómodo para retocar textos y ejercicios. Después, exporta las semillas
  (`python manage.py export_content`), corre la puerta y commitea el resultado: así el cambio queda en el repo y
  la puerta revisa los retos de Vim, que solo el motor en TypeScript puede ejecutar. Lo que no llegue al repo, el
  próximo despliegue con semillas nuevas lo reemplaza (lo guarda aparte: «El contenido en producción», en
  `backend/README.md`).
- **A mano en el JSON**: para cambios grandes o pistas nuevas (ver «Sumar una pista»).

## Sumar una pista

Lo que hay que tocar; si falta algo, la puerta lo dice:

1. La semilla, `backend/content/seeds/<id>.json`, con la forma de abajo.
2. Su id en `order.json`. Es el orden del inicio dentro de su sección (y el del admin y el del turno del reto del día).
3. Una etapa en el camino recomendado (`frontend/src/content/path.ts`), después de las pistas que supone.
4. Su insignia en `frontend/src/ui/TrackLogo.tsx`: el logo de `simple-icons` si es un lenguaje o una herramienta que
   tiene uno, o si no, un ícono propio de `frontend/src/ui/Icons.tsx`.
5. Si es un lenguaje que la app todavía no resalta, sumarlo en cuatro lugares: en `SYNTAXES`
   (`frontend/src/core/types.ts`) y su forma de resaltarlo en `frontend/src/ui/Code.tsx` (sin eso se ve como texto
   plano); y en el backend, en `SYNTAXES` de `backend/content/demo_rules.py` y en `Track.Syntax`
   (`backend/content/models.py`), con su migración (`python manage.py makemigrations content`). Una prueba de cada lado
   revisa que las listas coincidan.

Nada más. El índice de la app se arma al compilar desde `order.json`; la pista completa se baja aparte la primera vez
que se abre; su examen y su certificación salen de sus niveles; y el despliegue la importa al arrancar
(`import_content --if-changed`, en `backend/entrypoint.sh`). Los talleres van aparte y son opcionales (ver «Los
talleres»).

Al publicarla, una cosa cambia para todos: el reto del día turna las pistas en el orden de la app, un día cada una
(`dailyTrackId` en `frontend/src/core/daily.ts`), así que con una pista más el turno se corre desde ese día.

Y el progreso crece: cada nivel terminado es una entrada más, y todo sube al servidor en un solo guardado de hasta
640 KB. `frontend/src/core/budget.test.ts` arma el progreso más grande posible con el contenido de hoy (todo hecho, y
el repaso y lo aprendido llenos) y revisa que quepa. Si una pista nueva lo hace fallar, se baja el tope del repaso
(`MAX_REVIEW_ITEMS` en `frontend/src/core/review.ts`) o se sube el del servidor (`MAX_BODY_BYTES` en
`backend/progress/views.py`).

## La forma de una pista

```
Track    id, name, glyph (1-2 letras), color (#rrggbb), tagline, syntax, area, worlds
World    id, title, description, levels         ← un capítulo temático
Level    id, title, lesson, demo, boss?, exercises    ← una lección corta, su animación y sus ejercicios
```

- **Área** (`area`): la sección del inicio en que aparece la pista: `tools` (herramientas: Vim, mecanografía, IA),
  `languages` (lenguajes de programación) o `computing` (las áreas de las ciencias de la computación: algoritmos,
  redes, sistemas operativos…). Dentro de cada sección, las pistas van en el orden de `order.json`.
- **Ids**: kebab-case, sin tildes ni `--` (el doble guion separa pista y nivel en la URL). El id de un nivel es
  parte de la clave del progreso guardado: una vez publicado, no se renombra. Los ids de nivel no se repiten
  dentro de la pista.
- **Mundos**: capítulos temáticos. El último nivel de cada mundo es un **jefe** (`"boss": true`): un nivel que
  mezcla todo lo del mundo, más largo (8 a 10 ejercicios) y algo más difícil. El jefe vuelve sobre lo visto: no
  estrena temas. (En la app, «repaso» es solo el repaso espaciado: no lo uses para el jefe.)
- **Niveles**: una idea por nivel. 5 a 7 ejercicios (al menos 3), más una **trampa** al final si el tema tiene un
  error clásico que la merezca (ver `trap`). Empiezan fácil y suben. Después de esos puede ir un **banco**: más
  ejercicios de la misma idea, hasta 12 en total, para que cada ronda traiga otros (ver «Cómo se usan en las
  rondas»). Un nivel con el banco lleno puede llegar a 13 cuando suma su `fix` (#311, #312 y #410): va al final,
  después del `bug` de la misma idea. También puede llegar a 13 por un `match` (#439), que va después de los que
  había y antes de la trampa; un jefe, a 10.
- **Un mundo o un nivel nuevo en una pista publicada** lleva su `since`, porque la certificación pide los niveles de
  la pista: `WORLD_SINCE` (`pista/mundo`) o `LEVEL_SINCE` (`pista/nivel`, para uno suelto en un mundo que ya estaba)
  en `frontend/src/core/certification.ts` y en `backend/progress/certification.py`, y `worlds` o `levels` en
  `backend/progress/tests/fixtures/certificacion.json`; las pruebas de los dos lados los atan. En `dev` va **sin fecha**
  (`null` en TypeScript y en el fixture, `None` en Python): no se le pide a nadie, porque no se sabe cuándo llegará a
  `master`. Al promover, `python3 loop/loop.py fechar AAAA-MM-DD` (el día de la promoción) les pone a todos la
  medianoche UTC del día siguiente, en los cuatro archivos a la vez, y rehace `publicado.json`. Desde ahí, quien aprobó
  el examen antes de esa fecha no lo necesita para su certificado, y quien aprueba después, sí. Sin eso, quien aprobó y
  aún no tenía su código recibía del servidor un 409 por niveles que no existían cuando rindió (#254); con una fecha
  fija escrita en `dev`, una promoción tardía volvía a dejarlo así. `backend/progress/tests/fixtures/publicado.json` (lo
  que está en `master`) hace fallar la puerta si un mundo o un nivel nuevo llega sin su `since`. Una pista nueva no lo
  necesita: nadie aprobó todavía su examen.
- **Idioma**: todo en español neutro, tuteando. El código y los nombres en el código, como se escriben de verdad
  en ese lenguaje (en inglés si es lo idiomático).
- **Formato del archivo**: el que escribe `export_content` (2 espacios de sangría, claves en el orden de la API).
  La puerta del backend comprueba que importar y exportar dé los mismos bytes.

## La lección (`lesson`)

Se lee antes de los ejercicios (y se puede reabrir durante la partida). Corta: 80 a 250 palabras. Explica una idea
con un ejemplo y deja algo para que el jugador descubra en los ejercicios. Usa este mini-markdown:

| Escribes | Se ve |
|---|---|
| `### Título` | un subtítulo |
| un párrafo, línea en blanco, otro párrafo | párrafos |
| `- algo` | una lista |
| `` `codigo` `` | código en línea |
| `**negrita**`, `*cursiva*` | énfasis |
| `[[Esc]]`, `[[d]][[w]]` | teclas dibujadas como teclas |
| `> Consejo…` | un recuadro de consejo |
| bloque con ```` ```rust ```` … ```` ``` ```` | un bloque de código resaltado (```` ```jsx ```` y ```` ```tsx ````, como JavaScript y TypeScript con sus etiquetas; ```` ```dockerfile ```` y ```` ```yaml ```` para un Dockerfile y un `compose.yaml`) |

## La animación (`demo`)

Cada lección lleva una animación arriba del texto: la idea en movimiento, para entenderla **con solo mirarla**. Se
reproduce sola una vez cuando queda a la vista (con «reducir movimiento», espera a que la pidan), se puede pausar y se
recorre paso a paso. En cada paso pasa **una** cosa (una tecla, una línea que corre, un mensaje que viaja) y una frase
corta (`say`) dice qué pasó. Quien usa un lector de pantalla oye la lista de frases, en orden: tienen que contar la
animación entera sin verla. Las revisa `validateDemo` (`frontend/src/content/demo.ts`) y la dibuja `frontend/src/ui/demo/`.

Para todas:

- `kind`: la escena (abajo). `steps`: de 2 a 10 pasos (lo normal son 3 a 6).
- `say`: una línea, de a lo más 180 caracteres, con el mini-markdown de una línea (`` `código` ``, `**negrita**`,
  `[[tecla]]`). Un trozo de código de más de unos 28 caracteres se parte en un teléfono: mejor más corto. Dice lo que se ve y por qué, en presente: «`ciudad = 'Lima'` deja pasar solo las filas de Lima». No
  repite la lección: la muestra.
- Usa el ejemplo de la lección (sus datos, sus nombres, su código) para que el texto y la animación se reconozcan.
  No estrena ideas: lo nuevo va en la lección.
- Lo que muestra tiene que ser verdad: la salida que imprime ese código, el resultado de esa consulta, lo que hace ese
  protocolo. La de Vim la ejecuta el motor; las demás, nadie: revísalas como revisarías una respuesta.
- El **jefe** también lleva la suya: un repaso en movimiento de 3 a 6 ideas del mundo, una por paso.

Hay seis escenas. Elige la que muestra mejor la idea:

| `kind` | Para | Se ve |
|---|---|---|
| `vim` | Vim | el editor de los retos, tecleando |
| `typing` | mecanografía | el teclado de la pantalla, con el dedo de cada tecla |
| `code` | un programa que corre | el código con la línea que se ejecuta, las variables y la salida |
| `terminal` | comandos | una terminal: el comando se escribe y aparece la respuesta |
| `table` | SQL, datos en filas | la consulta y la tabla, con las filas y columnas que importan |
| `board` | todo lo demás | piezas y flechas: estructuras de datos, redes, autómatas, flujos, decisiones |

### `vim`

`start` (el texto, de a lo más 10 líneas de 44 caracteres), `cursor` (`[fila, columna]`, por omisión `[0, 0]`) y en
cada paso `keys`, en la notación de los retos (`dw`, `ciwhola<Esc>`, `:s/a/b/<CR>`). Un paso sin `keys` solo muestra
el estado. Ningún paso termina con un comando a medias (`d` solo) y la animación termina en modo normal.

```json
{ "kind": "vim", "start": "una eb", "steps": [
  { "keys": "w", "say": "En modo **normal**, [[w]] es una orden: el cursor salta a la palabra siguiente." },
  { "keys": "iw", "say": "[[i]] entra a insertar y ahí la misma [[w]] se escribe: queda `web`." },
  { "keys": "<Esc>", "say": "[[Esc]] vuelve al modo normal." } ] }
```

### `typing`

En cada paso, `text` (de 1 a 60 caracteres que se puedan tipear en el teclado de la pantalla). Se tipea letra a letra
y el teclado marca la tecla y el dedo.

### `code`

`code` (de a lo más 18 líneas de 64 caracteres) y, opcional, `syntax` (por omisión, el de la pista; `dockerfile` o
`yaml` para recorrer un Dockerfile o un `compose.yaml`). En un teléfono caben unos 38 caracteres por línea y lo que
pasa de ahí se parte: el código de una animación es más corto que el de la lección (sin comentarios, que los dice la
frase). En cada paso:

- `line`: la línea que corre, desde 1; `hi`: un trozo de esa línea para destacar (lo que se evalúa ahora).
- `vars`: las variables que toman un valor (`{"x": "5"}`); siguen a la vista en los pasos que vienen, y `null` quita
  una (salió de alcance). Los valores son texto, como los mostraría el lenguaje: `"[3, 1]"`, `"'Ana'"`, `"None"`.
- `out`: lo que se imprime, que se suma a la consola; `err`: un error (de compilación o en ejecución), en rojo.

### `terminal`

En cada paso, `cmd` (una línea) y `out` (lo que responde, de a lo más 10 líneas), o uno de los dos. Como en el
código, en un teléfono caben unos 38 caracteres por línea: una salida ancha (una tabla de `kubectl`) se lee mejor en un
tablero. `prompt` cambia
el indicador (por omisión `$`; `>>>` para Python, `>` para un REPL).

### `table`

`table` (`name`, `columns` y `rows`: de 1 a 6 columnas, a lo más 8 filas y celdas de hasta 24 caracteres, todas como
texto) y, opcional, `code` arriba (la consulta). En cada paso: `line` (la línea de `code`), `rows` (las filas que se
destacan, desde 0; las demás quedan tachadas), `cols` (las columnas que se destacan) y `table` (desde ese paso se ve
otra tabla: el resultado, la otra tabla de un JOIN, la misma después de un UPDATE).

### `board`

Piezas sobre una cuadrícula de **4 columnas y 6 filas** como máximo (en un teléfono, el tablero mide unos 300 px):

- `nodes`: `id`, `label`, `x` (columna) e `y` (fila), desde 0 y con medios si hace falta (`1.5`); `w`, el ancho en
  columnas (por omisión 1; `0.5` para casillas angostas); `shape`; y `hidden` para que aparezca en un paso. Tiene que
  caber: `x + w` hasta 4 e `y` hasta 5.
- `shape`: `box` (por omisión, un recuadro), `round` (un círculo: un estado, un nodo de un grafo), `cell` (una casilla
  de un arreglo o de la memoria: las de un arreglo van juntas, `x` de a `w`), `tag` (una etiqueta chica: un índice, un
  puntero; con `w` mayor que 1 crece a lo ancho) y `note` (una tarjeta de texto, para frases: dale `w` de 2 o más).
- Textos cortos: en un recuadro de ancho 1 caben una o dos palabras; en un círculo, una palabra corta. Una frase va
  en una `note` ancha. Una pieza lleva hasta 48 caracteres; una `note`, hasta 90. Una palabra nunca se parte: si no cabe, la letra se achica.
- `edges`: flechas `from` → `to`, con `label` opcional, `dir` (`to` por omisión, `both` o `none`), `dashed`, y `id` si
  un paso la nombra. De una pieza a sí misma es un lazo; una ida y una vuelta entre las mismas piezas se dibujan
  separadas.

En cada paso, lo que **cambia** el tablero queda para los pasos que siguen: `set` (nuevos textos: `{"id": "texto"}`),
`move` (piezas que se mueven: `{"id": [x, y]}`; dos que cambian de lugar es un intercambio), `show` y `hide` (piezas o
flechas que aparecen o desaparecen). Lo que se **destaca** vale solo en ese paso: `on` (activo), `good` (bien), `bad`
(mal) y `dim` (atenuado), con ids de piezas o de flechas. Y `send`: mensajes que viajan de una pieza a otra
(`[{"from": "pc", "to": "router", "label": "SYN"}]`).

```json
{ "kind": "board",
  "nodes": [
    { "id": "pc", "label": "Tu PC", "x": 0, "y": 0 },
    { "id": "dns", "label": "DNS", "x": 3, "y": 0, "shape": "round" },
    { "id": "ip", "label": "ejemplo.com → 93.184.216.34", "x": 0, "y": 1.2, "w": 4, "shape": "note", "hidden": true } ],
  "steps": [
    { "send": [{ "from": "pc", "to": "dns", "label": "¿ejemplo.com?" }], "say": "Tu PC pregunta la IP del nombre." },
    { "send": [{ "from": "dns", "to": "pc", "label": "93.184.216.34" }], "show": ["ip"], "say": "El DNS responde." } ] }
```

En las semillas hay ejemplos de cada escena: `vim` › `modos`, `mecanografia` › `postura`, `rust` › `variables`,
`bash` › `moverse`, `sql` › `select-y-where`, `redes` › `enlace`, `algoritmos` › `arreglos-y-listas` y
`etica-y-profesion` › `marcos-eticos`.

## Los ejercicios

Todos llevan `prompt` (la consigna) y `explain` (por qué la respuesta es esa: se muestra siempre después de
responder, así que enseña, no solo confirma). `hint` es opcional: en la app se llama «ayuda» (no «pista»,
que es el nombre de cada lenguaje o herramienta) y se ve si el jugador la pide; pedirla manda el ejercicio al repaso.

- **`choice`**: `options` y `answer` (índice). Opcional `code`. Opciones creíbles: los errores típicos, no relleno.
  La correcta no se tiene que notar por el largo: el detalle va en `explain`, y un error típico lleva también su
  porqué. La prueba de contenido pone un tope por pista a cuántas veces la correcta es la más larga.
  Las opciones se muestran como texto plano (sin markdown). Opcional **`feedback`**: un objeto que a una opción
  equivocada (su índice, como texto: `"1"`) le asocia una explicación propia, que se muestra antes de `explain`
  cuando el jugador elige esa opción. Úsalo en los errores típicos: «Incluiste a Carla: `>` es estricto».
- **`input`**: el jugador escribe. `answers` es la lista de respuestas aceptadas. Al comparar no importan las
  mayúsculas (salvo `caseSensitive: true`, que hace falta en Vim: `G` no es `g`) ni los espacios alrededor de
  símbolos (`x=5` vale por `x = 5`). En una pista de terminal (`syntax: "bash"`), las opciones de una letra (`-l`, `+x`)
  sí se comparan con sus mayúsculas: `ls -A` va aparte de `ls -a`, si vale. Lo que no es una opción (`%h`, que no es `%H`)
  sigue necesitando `caseSensitive`. En una pista de prosa (`syntax: "plain"`), en una respuesta de solo palabras
  (letras, números y espacios), sin `code` ni `caseSensitive` y sin punto en ninguna respuesta, tampoco el punto final
  que pone el teclado del teléfono con el doble espacio (`negarte.` vale por `negarte`). Por eso, en una pista de prosa,
  una tecla u orden de Vim lleva `caseSensitive: true` (`dd.` borra dos líneas); `validateTrack` lo exige cuando la
  consigna nombra Vim y ninguna respuesta lleva espacios. En las demás pistas, y en los demás
  casos, escribe tú las variantes con punto que valgan. En `code`, el hueco se marca con `___`. Pon todas las variantes razonables.
- **`order`**: `lines` en el orden correcto; la app las baraja. Las líneas no pueden repetirse y tiene que haber un
  solo orden válido. La indentación se conserva y se muestra.
- **`bug`**: `code` es una lista de líneas y `answer` el índice (desde 0) de la que tiene el error. Opcional
  **`lineFeedback`**, como `feedback` pero por línea. En lo que se publica no faltan: una prueba pide `feedback` en cada
  opción equivocada de `choice` y `trap`, y `lineFeedback` en
  cada `bug` y `fix`, al menos en una línea y nunca en una en blanco.
- **`fix`**: arreglar el error. `code` y `answer`, como en `bug`, y `answers` las líneas corregidas que se aceptan. El
  jugador elige la línea y la escribe bien, en una caja que parte con lo que la línea dice. Se compara como `input` (los
  espacios no importan), pero las mayúsculas sí, salvo en SQL, donde solo importan dentro de un texto (`'Ana'`). También lleva `lineFeedback`. Reglas para escribirlos:
  - La consigna dice qué tiene que hacer el código y qué hace ahora («Tiene que imprimir `11`, pero lanza
    `TypeError`»): sin eso, una corrección razonable puede no ser la esperada.
  - Se arregla cambiando **una sola línea**, y una sola: si también vale cambiar otra, el ejercicio está mal elegido. No
    sirve para lo que se arregla agregando o borrando una línea, ni para un error de sangría (no se escribe).
  - `answers` lleva **todas** las formas razonables, con la más común primero (es la que se muestra al fallar): `total +=
    p`, `total = total + p`. Cada una se corre antes de publicarla, y el código con el error también.
  - Va después de un `bug` de la misma idea y en un nivel donde el error ya se enseñó: pide encontrar y escribir.
- **`match`**: emparejar. `pairs` lleva de 3 a 5 pares `[izquierda, derecha]` en el orden correcto; la app baraja cada
  columna por su lado (nunca las dos en el mismo orden). El jugador toca un texto y después su pareja en la otra columna,
  y comprueba con «Comprobar» y todos unidos (Enter y Espacio hacen lo mismo que tocar); un par cruzado es un error, como en cualquier ejercicio: cuesta una vida y el ejercicio
  vuelve sin las uniones. Los dos textos admiten el mini-markdown de una línea (`código`). Reglas para escribirlos:
  - Sirve para unir cosas de la misma clase con lo que hacen o lo que son: un comando con lo que hace, una regla con lo
    que ignora, un concepto con su definición. En vez de tres o cuatro `choice` sueltos que preguntan lo mismo.
  - Cada derecha vale para **una sola** izquierda: si «muestra lo que va a entrar en el commit» vale para `git status`
    y para `git diff --staged`, se escribe de modo que solo una calce («muestra, línea por línea, …»). La validación
    rechaza un texto repetido en su columna, pero no puede ver dos que digan lo mismo.
  - La derecha no se adivina por el largo ni por una palabra que repite la izquierda: todas de la misma forma.
  - Va en un nivel donde la lección ya enseñó cada par; no lleva `feedback` (el error es la unión entera, no una
    opción), así que `explain` repasa los pares que más se confunden.
- **`trap`**: una trampa. Peuco está en peligro y el código con que va a salir tiene un hueco. `scene` es la escena
  (`puente`, `laser`, `esclusa`, `reactor`, `compactadora` o `teletransporte`), `code` el código con **un solo**
  `___`, `options` lo que puede ir en el hueco (fragmentos de una línea), `answer` la que salva a Peuco y `outputs` lo
  que imprime la consola con cada opción, en el mismo orden: el valor que salió y por qué («ruta = None → TypeError:
  …»); la app le antepone ✓ o ✗. Opcional `feedback`, como en `choice`. Va **una por nivel, al final**, cuando la
  idea ya se practicó: es el cierre del nivel, no un ejercicio más. Reglas para escribirlas:
  - Un error **clásico** del lenguaje, de los que pasan de verdad (devolver `None`, `||` con un `0`, `string(42)`,
    `= NULL`, `>` en lugar de `>>`), que la lección del nivel ya nombró o que se deduce de ella.
  - La escena tiene que cuadrar con **todas** las opciones equivocadas: cada escena termina siempre igual cuando
    falla (el puente no llega, los láseres siguen, se abre la compuerta exterior, el reactor se recalienta, las
    paredes se cierran, el salto sale mal; las frases están en `exercises/TrapScene.tsx`). Elige la escena según
    lo que haría el código equivocado.
  - Opciones que **compilan y corren**: si una no compila, nada se ejecuta y la escena no tendría qué mostrar.
  - Cada `outputs` se comprueba corriendo el código en el lenguaje de verdad antes de publicarlo. En JavaScript,
    TypeScript y Python (las pistas `javascript`, `nodejs`, `typescript` y `python`, más `ia` e
    `ingenieria-de-agentes`, cuyas trampas no llaman a ninguna API: el modelo y sus herramientas son de mentira, escritos en
    el mismo fragmento) parte lo hace la puerta:
    `frontend/src/content/traps.test.ts` corre cada opción con el corredor de los programas del jugador (Sucrase y el
    revisor de tipos para TypeScript, Pyodide para Python, sin red), con los objetos de la escena (`reactor`,
    `teletransportar`) como grabadoras que anotan cada llamada. Exige:
    - que la correcta corra sin error y cumpla la **meta** de la trampa (`goal` en `FIXTURES` de esa prueba: las
      llamadas a la escena que pide el enunciado, como `escotilla.abrir(49)`), y que ninguna equivocada la cumpla. Una
      trampa nueva de esas pistas lleva su meta ahí, escrita a partir del enunciado, y lo que el código toma de afuera y
      el enunciado da (`process.env.LIMITE`) va en su `prelude`;
    - que cada equivocada termine distinto de la correcta: otras llamadas a la escena, u otro error;
    - que el valor con que **empieza** la salida sea el que hay. Se leen solo dos formas: `expr = valor` o
      `expr → valor`, y `imprime valor` (que puede seguir con «, pero expr → valor»), donde `valor` es un literal (un
      número, un texto entre comillas, `None`, `undefined`, `NaN`, `true`… o una lista de eso) seguido de « → », «: »,
      «, » o el fin de la frase. `expr` se evalúa justo antes de la primera instrucción de nivel cero que toca la
      escena. Cualquier otra forma («0 es falsy → else»), un número que no va al principio («baja a 350 °C») o un
      segundo valor no se leen: esos se revisan a mano;
    - que cada llamada con argumentos que nombra la salida (`fijar(100)`) sea una que llegó a la escena, o una función
      del código (`clave(7)`); un nombre que no está en ningún lado falla;
    - que nombre un error (`TypeError`) si y solo si la corrida terminó en ese, y, en TypeScript, que cada opción
      compile.

    Sigue siendo a mano: que la meta escrita sea la que pide el enunciado, la frase del porqué, y las trampas de los
    demás lenguajes. Entre ellas están las de pistas de JavaScript o Python que no corren solas, que la prueba nombra y
    cuenta en `UNCHECKED` con su motivo: Next.js y React (JSX), HTML y CSS (el hueco es CSS), Django y las bibliotecas
    de datos. Una pista nueva de JavaScript, TypeScript o Python con trampas entra en `RUNNERS` o en `UNCHECKED`.
- **`vim`**: un reto en el editor Vim de la app. `start` es el texto inicial, `cursor` dónde empieza el cursor
  (`[fila, columna]` desde 0), y la meta es `target` (el texto final), `targetCursor` (dónde tiene que quedar el
  cursor) o ambas. `solution` es una solución en notación de Vim (`dw`, `ciwhola<Esc>`, `:s/a/b/g<CR>`, `<C-r>`) y
  `par` las teclas para las 3 estrellas: al menos las de `solution`; lo normal es exactamente esas o una o dos más.
  `allowed` (opcional) restringe las teclas en modo normal y visual: útil en los primeros niveles para que se
  practique lo que se enseña (los dígitos de un conteo también son teclas: si el reto los permite, inclúyelos). En
  los jefes, que el cursor empiece donde lo dejaría alguien que llega al texto (no ya sobre la palabra).
- **`typing`**: mecanografía. `text` es lo que hay que escribir (1 a 400 caracteres; los saltos de línea se escriben
  con Enter; sin tabulaciones ni espacios al final de una línea). `targetWpm` (palabras por minuto, de 5
  caracteres) y `minAccuracy` (opcional, de 0 a 1; por omisión 0.95) son la meta para las 3 estrellas. Cada
  carácter tiene que poder escribirse en el teclado de la pantalla (Español, Latinoamérica).

El editor de la app es un Vim propio (`frontend/src/vim/engine.ts`, con tests en `engine.test.ts`): modos normal,
insertar, reemplazar (`R`, con conteo y `.`; Retroceso devuelve lo pisado), visual (`v`, `V`, con cuenta para `>` y `<`:
`V3>`; `I` y `A` escriben al principio de la primera línea y después del cursor; `gv` vuelve a la última selección, y `p` en visual deja lo borrado en el registro sin nombre; `<C-a>` y `<C-x>` suman en cada línea, y `g<C-a>` y `g<C-x>`, una vez más en cada una), bloque visual
(`<C-v>`, o `<C-q>` en las soluciones y en `:normal`: el editor de la app deja Ctrl+q al navegador, que puede cerrarse, así que un reto no puede exigirlo; con `o O d x X D y Y r ~ u U g? <C-a> <C-x> g<C-a> g<C-x>`, `I A` para escribir en cada línea, `c s C` para cambiar el bloque,
`p P gp gP` sobre él y `p`/`P` de un bloque, `> <` desde su columna, `J gJ S R` con las líneas enteras y objetos de texto) y línea de comandos;
`h j k l <BS> <Space> w b e W B E ge 0 ^ $ g_ gg G gj gk g0 g^ g$ gM go H M L f F t T ; , % 50% [( [{ ]) ]} [[ ]] [] ][ 4| ( ) { } n N * # g* g#`; operadores `d c y > < g~ gu gU g?` (`g?` es rot13: corre 13 lugares las letras de la a a la z, y deja la ñ y las vocales con tilde) con movimientos (también `dv`, `dV` y `d<C-v>`, que toma el bloque de donde estaba el cursor a donde lo deja el movimiento: `d<C-v>j` borra una columna de dos líneas, y con `$` o `g_` llega al final de cada una), conteos y objetos de texto (`iw aw iW aW i" a" i' a' i( a( ib
i[ i{ iB i< ip ap is as it at`…, también con cuenta: `d2aw`, `c2i(`, `y3ip`); `x X D C s S Y p P gp gP ]p [p J gJ gi gI r ~ u <C-r> . <C-a> <C-x>` (`=` todavía no: avisa; `]p` y `[p` pegan con la sangría de la línea del cursor);
inserción con `i a I A o O` y conteo, y dentro `<C-r>{registro}`, `<C-w>` y `<C-u>` (se detienen donde empezó lo
escrito, como Vim), `<C-o>` (un comando de normal y se vuelve a escribir), `<C-t>` y `<C-d>` (más o menos sangría; `0<C-d>` y `^<C-d>` la quitan), `<C-y>` y `<C-e>` (copian el carácter de arriba o de abajo) y `<C-a>` (vuelve a escribir lo último; en el navegador, Ctrl+t abre una pestaña: un reto no puede exigirlo), y `<C-v>` (o `<C-q>`), que escribe la tecla que sigue tal cual (`<C-v><Esc>` deja un `^[`) o un carácter por su código (`<C-v>065`, `<C-v>x41`, `<C-v>u00e9`), también al reemplazar (en el navegador, Ctrl+v pega: un reto no puede exigirlo); `<C-m>` y `<C-j>` valen por Enter, `<C-h>` por Backspace y `<C-i>` por Tab (tecleado al insertar, Ctrl+i sigue siendo del navegador); registros `"a`…`"z`, `"A` (agrega), `"0`, `"_`, `"1`…`"9` (lo borrado por líneas o de varias
líneas; `.` después de `"1p` pone `"2`) y `"-` (lo borrado dentro de una línea), y `":` y `"/` (el último comando y la última búsqueda: solo se leen); `U` devuelve la última línea que cambió a como estaba; marcas `m` + `` ` `` y `'` (también con mayúscula; siguen a su línea
aunque se agreguen o borren otras), `` ` `` o `'` con `<` y `>`, y `` `` `` y `''` para volver del último salto, y `<C-o>` y `<C-i>` para recorrerlos todos (Tab sale del editor); `` `. ``, `` `[ `` y `` `] `` (lo último cambiado, puesto o copiado) y `g;` y `g,` por la lista de cambios;
macros `q` y `@` (`@@`; un comando que falla corta la macro; se graban en el mismo registro de `y` y `p`: `"ap` la pega, con Esc como `^[`, y `qA` le agrega), y `@:` repite la última línea de `:`; búsqueda `/ ?` (con cuenta: `2/x`; con desplazamiento: `/x/e` queda al final de lo encontrado y `/x/+1`, una línea más abajo; y encadenada: `/x/;/y/`), también como movimiento de un operador
(`d/patrón<CR>`, `c?x<CR>`) y en visual; `gn` y `gN` seleccionan la próxima coincidencia (o agrandan la selección hasta ella), y
con un operador la toman entera (`cgn` y `.` cambian una por una); y `:s` (con rangos `%`, `N,M`, `N;M`, `'<,'>` y direcciones con patrón, `/x/` y `?x?`, `&`, `\u \U \l \L \e` en el reemplazo,
opciones `g c i I n e r &` y cuenta; con `c` pregunta en cada coincidencia: `y n a l q`, salvo dentro de `:g`; `:s` y `:&&` solos, `&` y `g&` la repiten, y `~` es el reemplazo anterior), `:g`/`:v` con `d` o con otro comando, `:normal`, `:sort` (con `!`, `i`, `n` y `u`), `:d` e `:y` (con registro y cuenta), `:m`, `:t` (o `:co`), `:j`, `:pu`, `:k`, `:<` y `:>` (repetidos, `:>>`, y con cuenta, `:> 3`), `:left`, `:center` y `:right`, `:undo` y `:redo`, y `:N`; en los patrones, `\v \m \M \V`, `\c \C`, `\(\)`, `\%(\)`, `\1`, `\|`, `\&`, `\+ \= \{n,m} \{-}`, `\< \>`, `\zs \ze`, `\@= \@! \@<= \@<!`, `[]` (también `[[:alpha:]]`), las clases como `\d \w \s \a \u` y `\%[]`, y `\n`, `\_s`, `\_.` y `\_[]`, que pasan a la línea siguiente (`:%s/\n/, /` las une; sin `c`), pero no `\@>` ni `\%^`; al escribir en `:`, `/` o `?`, ↑ y ↓ traen lo escrito antes (lo que empieza igual; `<C-p>`, todo), ← y →, `<C-b>` y `<C-e>` mueven el cursor, `<C-w>` y `<C-u>` borran hacia atrás, `<C-r>` pega un registro, o con `<C-w>` la palabra bajo el cursor del texto, y `<C-v>` (o `<C-q>`) escribe la tecla que sigue tal cual, o un carácter por su código (`<C-v>065`, `<C-v>x41`, `<C-v>u00e9`): así `:normal <C-v><C-a>` suma; `<C-a>` y `<C-x>` también entran solos después del nombre del comando (`:normal <C-a>`). En el navegador, Ctrl+v en la línea de comandos pega y Ctrl+q puede cerrar el navegador: un reto no puede exigir `<C-v>` ni `<C-q>` ahí; varios en una línea se separan con `|` (`:g` y `:normal` se quedan con todo lo que sigue); una cuenta antes de `:` es
un rango desde el cursor (`3:` abre `:.,.+2`). La sangría es de 4
espacios. `cc`, `o` y Enter conservan la sangría. Si un reto necesita algo más, primero hay que sumarlo al editor
con su test.

### Cómo se usan en las rondas

Cada nivel se juega en hasta tres rondas (`frontend/src/core/rounds.ts`), y eso pide cuatro cosas de los ejercicios:

- **Aprender** muestra los primeros 8 (en un jefe, 10) en el orden en que están en la semilla: escríbelos de lo más
  fácil a lo más difícil, con el de reconocer (`choice`) antes que el de producir (`input`, `vim`). La trampa va
  siempre al final de la semilla y de la ronda.
- Lo que pasa de esos es el **banco**: los de la misma idea que Aprender no muestra. **Practicar** saca primero de
  ahí y completa con los de Aprender; **Dominar** se queda con los más difíciles de todos (por su tipo: `choice` es el
  más fácil, después `match`, `trap`, `order`, `bug`, `typing`, `input` y `vim`, y `fix` el más difícil), y entre iguales prefiere
  los que Aprender no mostró. Por eso un banco rinde más con ejercicios de producir: con 12 en total, Practicar trae
  al menos 4 que no se vieron. Los ejercicios nuevos de un nivel ya publicado van después de los que tenía (y antes
  de la trampa); la clave del repaso es el contenido del ejercicio, no su lugar, así que sumar no mueve nada.
- Al cerrar una ronda se ofrecen **tarjetas de recuerdo**: sus preguntas de opciones, sin las opciones. Sirve la que se
  responde sin mirarlas, con una respuesta corta (hasta 60 caracteres, de una línea): «¿Qué imprime?», «¿Qué tecla
  vuelve al modo normal?». No sirven «¿cuál de estas…?», «¿cuál es falsa?», «¿qué línea no compila?» ni una respuesta
  como «Sí» o «Ninguna» (`core/recall.ts`). No hace falta escribir para las tarjetas: basta con que las consignas de
  opciones pregunten algo que se pueda recordar.
- Al cerrar una ronda sin errores se ofrece un **desafío**: 3 ejercicios difíciles del banco del nivel o de los
  anteriores. Un banco con ejercicios exigentes (los que piden escribir) le da de dónde sacar.
- Desde el cuarto nivel, las rondas traen ejercicios de **niveles anteriores** como repaso, igual que el repaso
  espaciado. Cada ejercicio tiene que entenderse solo, sin la lección de al lado: si nombra algo, que lo diga.
- **Reescribir un ejercicio publicado** (su consigna o su material: `code`, `options`, `lines`, `start`, `text`)
  le cambia la clave del repaso. Para que nadie pierda lo que tenía, la clave vieja va a la nueva en
  `frontend/src/core/renamedKeys.ts`, y la prueba de contenido revisa que cada clave nueva sea de un ejercicio que
  existe. `hint`, `explain`, `feedback` y `lineFeedback` no son parte de la clave: se corrigen sin más.

## Los talleres

Los talleres y labs (`#talleres`) no son semillas: viven en `frontend/src/workshops/content/<lenguaje>.ts`, porque sus
pruebas son funciones. Un taller es una lista de pasos; un lab, un solo paso con las historias de usuario. Cada paso
trae:

- `instructions`: una idea, en mini-markdown, con un ejemplo que no sea la respuesta, y qué escribir.
- `tests`: cada una con `text` (lo que se pide, como una oración que se cumple o no), `hint` (una pista, no la
  respuesta: se muestra si es la primera que falla) y `check`, que recibe lo que hizo el programa. Las ayudas de
  `workshops/grade.ts` leen lo impreso (`logged`, `printed`), los nombres (`valueOf`, `isFunction`, `defined`) y las
  llamadas (`returned`, `callPrinted`). Mira lo que el programa hace; el código como texto, solo en los pasos de
  sintaxis, y sin comentarios ni textos (`codeOnly`).
- `inspect`: los nombres que las pruebas leen (`vars`) y las llamadas que hacen (`calls`, con sus argumentos, que
  viajan como JSON). Un nombre de JavaScript no puede ser uno que ya exista en la página o en el worker (`name`,
  `status`, `describe`…): se vería aunque el programa no lo declare.
- `solution`: el código completo después del paso. Es el de partida del paso siguiente.

Los ids son claves del progreso: no se renombran. Un taller nuevo se suma también a `workshops/list.ts` y, si es de una
pista con certificación, a `backend/progress/certification.py` y a `backend/progress/tests/fixtures/certificacion.json`
(las pruebas de los dos lados lo exigen). Si la pista ya tenía certificación, lleva además su `since`, sin fecha en `dev`
(`since: null` en `list.ts` y en el fixture, `None` en `WORKSHOP_SINCE` del servidor), como un mundo nuevo (ver «La
forma de una pista»): no se le pide a nadie hasta que `loop.py fechar` le pone la fecha de la promoción.
`frontend/src/workshops/content.test.ts` corre cada paso de verdad: tiene que
fallar con su código de partida y pasar con su solución. Los de HTML los corre `frontend/src/workshops/html.test.ts`, en
jsdom (necesitan un `DOMParser`), que además exige un error típico por prueba (`frontend/src/test/html-errores.ts`).
Los de React, `frontend/src/workshops/jsx-reader.test.ts`: también exige un error típico por prueba y prueba las otras
formas correctas del paso (`frontend/src/test/react-errores.ts`), comparando lo que dibujan con `react-dom/server`.

## La puerta

`npm run verificar` en la raíz. Los tests del frontend (`frontend/src/content/content.test.ts`) corren
`validateTrack` sobre cada semilla: ids únicos, respuestas que existen, textos de mecanografía que se pueden escribir, cada reto de Vim
ejecutado con su `solution`, que tiene que llegar a la meta dentro del par y sin usar teclas fuera de `allowed`, y la
animación de cada lección (`validateDemo`: que esté, que cada paso nombre lo que existe y quepa en un teléfono, y las
de Vim ejecutadas en el motor). Los
del backend comprueban que las semillas se importen y se exporten idénticas. Para revisar una sola pista:

```bash
cd frontend && npx vitest run src/content/content.test.ts -t "^contenido > rust$"
```
