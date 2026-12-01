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
- **A mano en el JSON**: para cambios grandes o pistas nuevas. Sumar una pista es escribir su semilla y agregar su
  id a `order.json`; la app no se toca.

## La forma de una pista

```
Track    id, name, glyph (1-2 letras), color (#rrggbb), tagline, syntax, area, worlds
World    id, title, description, levels         ← un capítulo temático
Level    id, title, lesson, boss?, exercises    ← una lección corta + sus ejercicios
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
  error clásico que la merezca (ver `trap`). Empiezan fácil y suben.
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
| bloque con ```` ```rust ```` … ```` ``` ```` | un bloque de código resaltado |

## Los ejercicios

Todos llevan `prompt` (la consigna) y `explain` (por qué la respuesta es esa: se muestra siempre después de
responder, así que enseña, no solo confirma). `hint` es opcional: en la app se llama «ayuda» (no «pista»,
que es el nombre de cada lenguaje o herramienta) y se ve si el jugador la pide; pedirla manda el ejercicio al repaso.

- **`choice`**: `options` y `answer` (índice). Opcional `code`. Opciones creíbles: los errores típicos, no relleno.
  Las opciones se muestran como texto plano (sin markdown). Opcional **`feedback`**: un objeto que a una opción
  equivocada (su índice, como texto: `"1"`) le asocia una explicación propia, que se muestra antes de `explain`
  cuando el jugador elige esa opción. Úsalo en los errores típicos: «Incluiste a Carla: `>` es estricto».
- **`input`**: el jugador escribe. `answers` es la lista de respuestas aceptadas. Al comparar no importan las
  mayúsculas (salvo `caseSensitive: true`, que hace falta en Vim: `G` no es `g`) ni los espacios alrededor de
  símbolos (`x=5` vale por `x = 5`). En `code`, el hueco se marca con `___`. Pon todas las variantes razonables.
- **`order`**: `lines` en el orden correcto; la app las baraja. Las líneas no pueden repetirse y tiene que haber un
  solo orden válido. La indentación se conserva y se muestra.
- **`bug`**: `code` es una lista de líneas y `answer` el índice (desde 0) de la que tiene el error. Opcional
  **`lineFeedback`**, como `feedback` pero por línea.
- **`trap`**: una trampa. Termi está en peligro y el código con que va a salir tiene un hueco. `scene` es la escena
  (`puente`, `laser`, `esclusa`, `reactor`, `compactadora` o `teletransporte`), `code` el código con **un solo**
  `___`, `options` lo que puede ir en el hueco (fragmentos de una línea), `answer` la que salva a Termi y `outputs` lo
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
  - Cada `outputs` se comprueba corriendo el código en el lenguaje de verdad antes de publicarlo.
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
insertar, visual (`v`, `V`) y línea de comandos; `h j k l w b e W B E ge 0 ^ $ g_ gg G f F t T ; , % { } n N * #`;
operadores `d c y > < g~ gu gU` con movimientos, conteos y objetos de texto (`iw aw iW aW i" a" i' a' i( a( ib
i[ i{ iB i< ip ap`…); `x X D C s S Y p P J r ~ u <C-r> . <C-a> <C-x>`; inserción con `i a I A o O` y conteo;
registros `"a`…`"z`, `"A` (agrega), `"0`, `"_`; marcas `m` + `` ` `` y `'`; macros `q` y `@` (`@@`; un comando que
falla corta la macro); búsqueda `/ ?`; y `:s` (con rangos `%`, `N,M`, `'<,'>`, grupos `\(\)`, `\1`, `&`, `\<\>`,
banderas `g` `i`), `:g`/`:v` con `d` o con otro comando, `:normal`, `:sort`, `:d` y `:N`. La sangría es de 4
espacios. `cc`, `o` y Enter conservan la sangría. Si un reto necesita algo más, primero hay que sumarlo al editor
con su test.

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
(las pruebas de los dos lados lo exigen). `frontend/src/workshops/content.test.ts` corre cada paso de verdad: tiene que
fallar con su código de partida y pasar con su solución.

## La puerta

`npm run verificar` en la raíz. Los tests del frontend (`frontend/src/content/content.test.ts`) corren
`validateTrack` sobre cada semilla: ids únicos, respuestas que existen, textos de mecanografía que se pueden escribir, y cada reto de Vim
ejecutado con su `solution`, que tiene que llegar a la meta dentro del par y sin usar teclas fuera de `allowed`. Los
del backend comprueban que las semillas se importen y se exporten idénticas. Para revisar una sola pista:

```bash
cd frontend && npx vitest run src/content -t rust
```
