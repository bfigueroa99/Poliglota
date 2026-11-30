# Cómo se escribe el contenido

Cada pista (un lenguaje o una herramienta) es un archivo `src/content/<id>.ts` que exporta un `Track` con el
mismo nombre que su id (`export const rust: Track = {…}`). El modelo completo, con comentarios, está en
`src/core/types.ts`. Sumar un lenguaje es escribir ese archivo y agregarlo a `src/content/index.ts` y a la lista
`IDS` de `src/content/content.test.ts`; la app no se toca.

## La forma de una pista

```
Track    id, name, glyph (1-2 letras), color (#rrggbb), tagline, syntax, worlds
World    id, title, description, levels         ← un capítulo temático
Level    id, title, lesson, exercises, boss?    ← una lección corta + sus ejercicios
```

- **Ids**: kebab-case, sin tildes ni `--` (el doble guion separa pista y nivel en la URL). El id de un nivel es parte de la clave del progreso guardado: una vez
  publicado, no se renombra. Los ids de nivel no se repiten dentro de la pista.
- **Mundos**: capítulos temáticos. El último nivel de cada mundo es un **jefe** (`boss: true`): un repaso que
  mezcla todo lo del mundo, más largo (8 a 10 ejercicios) y algo más difícil.
- **Niveles**: una idea por nivel. 5 a 7 ejercicios (al menos 3). Empiezan fácil y suben.
- **Idioma**: todo en español neutro, tuteando. El código y los nombres en el código, como se escriben de verdad
  en ese lenguaje (en inglés si es lo idiomático).

## La lección (`lesson`)

Se lee antes de los ejercicios. Corta: 80 a 250 palabras. Explica una idea con un ejemplo y deja algo para que el
jugador descubra en los ejercicios. Usa este mini-markdown:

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
responder, así que enseña, no solo confirma). `hint` es opcional y se ve si el jugador la pide.

- **`choice`**: `options` y `answer` (índice). Opcional `code`. Opciones creíbles: los errores típicos, no relleno.
- **`input`**: el jugador escribe. `answers` es la lista de respuestas aceptadas. Al comparar no importan las
  mayúsculas (salvo `caseSensitive: true`, que hace falta en Vim: `G` no es `g`) ni los espacios alrededor de
  símbolos (`x=5` vale por `x = 5`). En `code`, el hueco se marca con `___`. Pon todas las variantes razonables.
- **`order`**: `lines` en el orden correcto; la app las baraja. Las líneas no pueden repetirse (si dos líneas son
  iguales, el orden es ambiguo). La indentación se conserva y se muestra.
- **`bug`**: `code` es una lista de líneas y `answer` el índice (desde 0) de la que tiene el error.
- **`vim`**: un reto en el editor Vim de la app (solo para la pista de Vim). `start` es el texto inicial, `cursor`
  dónde empieza el cursor (`[fila, columna]` desde 0), y la meta es `target` (el texto final), `targetCursor`
  (dónde tiene que quedar el cursor) o ambas. `solution` es una solución en notación de Vim (`dw`, `ciwhola<Esc>`,
  `:s/a/b/g<CR>`, `<C-r>`) y `par` las teclas para las 3 estrellas: al menos las de `solution`; lo normal es
  exactamente esas o una o dos más. `allowed` (opcional) restringe las teclas en modo normal y visual: útil en
  los primeros niveles para que se practique lo que se enseña (los dígitos de un conteo también son teclas: si
  el reto los permite, inclúyelos).

El editor de la app es un Vim propio (`src/vim/engine.ts`, con tests en `engine.test.ts`): modos normal,
insertar, visual (`v`, `V`) y línea de comandos; `h j k l w b e W B E ge 0 ^ $ g_ gg G f F t T ; , % { } n N * #`;
operadores `d c y > < g~ gu gU` con movimientos, conteos y objetos de texto (`iw aw iW aW i" a" i' a' i( a( ib
i[ i{ iB i< ip ap`…); `x X D C s S Y p P J r ~ u <C-r> . <C-a> <C-x>`; inserción con `i a I A o O` y conteo;
registros `"a`…`"z`, `"A` (agrega), `"0`, `"_`; marcas `m` + `` ` `` y `'`; macros `q` y `@` (`@@`); búsqueda
`/ ?`; y `:s` (con rangos `%`, `N,M`, `'<,'>`, grupos `\(\)`, `\1`, `&`, `\<\>`, banderas `g` `i`), `:g`/`:v`
con `d` o con otro comando, `:normal`, `:sort`, `:d` y `:N`. La sangría es de 4 espacios. `cc`, `o` y Enter
conservan la sangría. Si un reto necesita algo más, primero hay que sumarlo al editor con su test.

## La puerta

`npm run verificar` (tipos, tests y build). Los tests de `src/content/content.test.ts` corren `validateTrack`
sobre cada pista: ids únicos, respuestas que existen, y cada reto de Vim ejecutado con su `solution`, que tiene
que llegar a la meta dentro del par y sin usar teclas fuera de `allowed`. Para revisar una sola pista:

```bash
npx vitest run src/content -t rust
```
