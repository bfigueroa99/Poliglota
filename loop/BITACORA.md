# Bitácora del loop

Una entrada por iteración, al final de «Iteraciones», con este formato (el que imprime
`python3 loop/loop.py formato`; `loop.py check` falla si este bloque y el script dicen otra cosa). Se lee
por la cola (`tail -n 60`) o con `grep`, nunca entera. El REPOSO no escribe aquí.

```text
## Loop N · MODO · AAAA-MM-DD   (MODO: REPARAR | TERMINAR | ISSUE | CONTENIDO | JUEGO | VIM | QA | BACKEND | META)
- Qué: …
- Por qué: …
- Verificación: …   (cada orden con su salida)
- Rinde: …   (producto | ruta | evidencia | borde | loop | nada)
- Revisión: …   (subagente | propia, y qué encontró)
- Modelos: …   (paso: modelo · esfuerzo, al primer intento sí o no)
- Skills: …
- Issues: …   (Refs #K, o sin pedidos)
- PR: …   (#K)
- Siguiente: … (opcional)
```

## Lecciones

Formato: `L-n · visto k · disparador → regla · evidencia (iteración, archivo)`. Vista dos veces, se
promueve a una prueba o a una guarda de `loop/loop.py`, y la entrada que lo hace lo dice.

L-1 · visto 1 · la línea base sale roja por tiempo (`Test timed out in 5000ms`, `findByRole` sin encontrar) con la máquina compartida por otros 12 loops (carga 25 a 31 en 4 CPU), y la repetición aislada también cae → bajar a `VERIFICAR_HILOS=1` (`loop/PROGRAMADOR.md`, «Carga») y repetir la base antes de tomar REPARAR: el conjunto de archivos rojos cambia de una corrida a otra · tres bases rojas (12, 15 y 3 archivos) y la cuarta verde con un rojo de carga (Loop 1, `loop/loop.py puerta --base`)

## Iteraciones

## Loop 1 · CONTENIDO · 2026-12-07
- Qué: `feedback` para las 12 opciones de `choice` que no lo tenían en el primer mundo de IA («Qué es un modelo de lenguaje»: `tokens-y-prediccion`, `ventana-de-contexto` y `entrenamiento-y-alucinaciones`, 4 por nivel); 36 explicaciones, una por opción equivocada. Sin tocar consignas, opciones, respuestas ni ids.
- Por qué: directiva §1, punto 2. IA era la pista con menos cobertura: 93 de 175 ejercicios de opciones o trampas con `feedback` (53 %; Rust, la siguiente, 72 %), contado con un script sobre las semillas; ahora 105 de 175.
- Verificación: `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → 1 passed. Línea base: tres rojas por carga (`verificar: ROJO (frontend: tests)`, 12, 15 y 3 archivos rojos por tiempo, distintos cada vez) y la cuarta, con `VERIFICAR_HILOS=1`, `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1642, backend: tests: 265` con un rojo de carga (`src/screens/Puzzles.test.tsx` pasa aislado). Puerta: `VERIFICAR_HILOS=1 loop.py puerta` → `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`, rojo de carga en `src/screens/Puzzles.test.tsx` (pasa aislado).
- Rinde: producto
- Revisión: propia (la corrida es un subagente sin la herramienta Agent): cada `feedback` leído contra su consigna, su opción y su `explain`; ninguno contradice la explicación ni habla de la respuesta correcta; el diff solo agrega claves `feedback` y el archivo conserva el formato de `export_content`. Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento sí; revisión: propia, en la sesión (opus) · high
- Skills: `elegir-modelo` y `elegir-skills` de skillsf99 (el catálogo no trae una skill de contenido didáctico; manda `docs/CONTENIDO.md`); `.claude/skills/engineering-code-review/SKILL.md` en la revisión propia
- Issues: sin pedidos
- PR: #49
- Siguiente: el mismo `feedback` en el mundo «Escribir buenos prompts» de IA (10 ejercicios sin él)

## Loop 2 · JUEGO · 2026-12-08
- Qué: «Primer paso», «Bilingüe» y «Políglota» cuentan solo niveles jugados (`playedKeys` en `frontend/src/core/game.ts`): los saltados con la prueba de un mundo ya no los dan. Lo ya ganado se queda (un logro anotado no se vuelve a revisar).
- Por qué: directiva §1, punto 1 (una regla del juego que no hace lo que promete). Los tres dicen «Termina…», pero contaban cualquier entrada de `levels`: pasar la prueba de cinco pistas daba «Políglota» sin terminar un nivel. Contradice la regla escrita en `game.ts` («para los logros, un nivel saltado con la prueba no cuenta como jugado»), el título de la prueba de saltar mundos («sin contar para los logros») y lo que ya hacen «Gato en el teclado», «Dedos con tilde», «Explorador», las medallas y las monedas.
- Verificación: prueba nueva en `game.test.ts` («saltar mundos no da…»): sin el cambio, `npx vitest run src/core/game.test.ts -t "saltar mundos no da"` → `AssertionError: t1: expected [ 'primer-paso' ] to deeply equal []`; con solo `primer-paso` arreglado → `t2: expected [ 'bilingue' ] to deeply equal []`; con el cambio, `npx vitest run src/core/` → 18 archivos, 350 pruebas verdes. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1642, backend: tests: 265`, con un rojo de carga (`src/screens/Puzzles.test.tsx` y `src/puzzles/transmisiones/days.test.ts` pasan aislados). Puerta: `loop.py puerta` → `PUERTA VERDE · sello guardado (con 10 archivos repetidos aislados por carga)`, rojo de carga: `src/App.test.tsx`, `src/state.test.tsx`, `src/screens/Constancia.test.tsx`, `src/screens/MetaDeRacha.test.tsx`, `src/screens/Profile.test.tsx`, `src/screens/Puzzles.test.tsx`, `src/workshops/run.test.ts`, `src/puzzles/transmisiones/days.test.ts`, `src/screens/profile/MedalShelf.test.tsx` y `src/screens/profile/Showcase.test.tsx` (aislados: 10 archivos, 164 pruebas verdes).
- Rinde: ruta
- Revisión: propia (la corrida es un subagente sin la herramienta Agent): el diff entero contra las reglas del revisor; la prueba falla sin cada mitad del cambio; ningún otro uso de `Object.keys(p.levels)` decide un logro; las pruebas de pantalla y las e2e no esperan esos logros tras saltar un mundo; nada toca `Progress` ni el backend. Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión · high, al primer intento sí; revisión: propia, la sesión · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` sin abrir el archivo (la prueba vista fallar por la razón esperada antes del cambio, y otra vez con cada mitad revertida); `.claude/skills/engineering-code-review/SKILL.md`, leída, en la revisión propia (seguridad, rendimiento: `playedKeys` es lineal en los niveles y corre solo mientras el logro falta; bordes: un registro nulo ya rompía `played`, así que no es nuevo)
- Issues: sin pedidos
- PR: #50
- Siguiente: el mismo repaso de «saltado no cuenta» en lo que no es logro: `daily.ts` filtra por `firstAt`, y jugar hoy un nivel saltado ayer le pone `firstAt` de hoy (puede mover el reto de hoy)

## Loop 3 · CONTENIDO · 2026-12-09
- Qué: `feedback` para las 30 opciones equivocadas de los 10 ejercicios de opciones que no lo tenían en el segundo mundo de IA («Escribir buenos prompts»: `claridad-y-contexto` 3, `ejemplos-y-roles` 3, `formato-y-razonamiento` 4). Sin tocar consignas, opciones, respuestas ni ids.
- Por qué: directiva §1, punto 2, y el «Siguiente» del Loop 1. IA sigue siendo la pista con menos cobertura: opciones, trampas y bugs con `feedback` o `lineFeedback` pasan de 105 a 115 de 175 (66 %; Rust, la siguiente, 124 de 172), contado con un script sobre las semillas.
- Verificación: `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → 1 passed. El JSON se edita con `json.dumps(indent=2, ensure_ascii=False)`, que reproduce los bytes del original (`True 357717 357717`); el diff solo agrega claves `feedback`. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1643, backend: tests: 265` (2 workers, máquina sin carga). Puerta: `loop.py puerta` → `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de las correcciones, sin rojos de carga.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio): dos hallazgos menores, corregidos en el segundo commit. La explicación de «Una tabla decorada con emojis» decía que el código tendría que adivinar las columnas, pero la lección del nivel pone la tabla entre los formatos que un programa puede leer; y «una palabra menos no cambia nada» exageraba en una pista que enseña que el costo se cuenta en tokens. Comprobó además un import/export real con Django (mismos bytes) y que el JSON sin `feedback` es idéntico al de `dev`.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (dos textos corregidos tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido (manda `docs/CONTENIDO.md`, como dice la tabla de la skill); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor
- Issues: sin pedidos
- PR: #51
- Siguiente: el mismo `feedback` en el mundo «IA para programar» de IA (11 ejercicios de opciones sin él)

## Loop 4 · VIM · 2026-12-09
- Qué: `{` y `}` con una cuenta mayor que los párrafos que quedan fallan, como en Vim: `4}` con tres párrafos por delante ya no salta al final del archivo y `d4}` ya no lo borra entero (el cursor no se mueve y el operador no hace nada). Con la cuenta justa (`3}`) el último paso sigue llegando al borde.
- Por qué: directiva §1, punto 1 (un comando de Vim que no se comporta como Vim). Lo encontró una comparación aleatoria del motor contra `vim -Nu NONE -Es` (9.1): en 3000 casos de `{`/`}` con cuenta y operadores, las diferencias bajan de 1229 a 52, sin ninguna nueva (las que quedan, como `gU{` en la primera columna, ya estaban).
- Verificación: prueba nueva en `engine.test.ts` con lo esperado sacado de `vim -Nu NONE -Es -c 'call cursor(1,1)' -c "exe 'normal! KEYS'"` sobre `a\nb\n\nc\nd\n\ne` (`3}` → 6,0; `4}` → 0,0 sin cambio; `d3}` → vacío; `d4}` → sin cambio; `G3{` → 0,0; `G4{` → 6,0; `Gd3{` → `e`; `y4}P` → sin cambio). Sin el cambio: `npx vitest run src/vim/engine.test.ts -t "cuenta mayor que los párrafos"` → `AssertionError: expected [ 6, +0 ] to deeply equal [ +0, +0 ]`; con el cambio, `npx vitest run src/vim/` → 87 passed. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1643, backend: tests: 265`. Puerta: `loop.py puerta` → `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio): sin hallazgos en el cambio. Comparó 1976 casos (14 textos, blancos al borde, archivo vacío, operadores, `c`, `gU`, `.`, `u`) contra vim 9.1 con 0 diferencias, el visual (`v4}`, `V3}`, `v3{`) igual a Vim, y vio la prueba fallar con el `engine.ts` de `dev`. Anotó dos diferencias previas: `'paragraphs'`/`'sections'` de nroff y `>` con 4 espacios en vez de tab.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada antes del cambio); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor
- Issues: sin pedidos
- PR: #53
- Siguiente: `gugu` (y `gUgU`, `g~g~`) deja el cursor donde estaba y Vim lo lleva a la columna 0 (`wgugu` en `a.b,c;d`: Vim 0,0, motor 0,1)

## Loop 5 · QA · 2026-12-11
- Qué: la medida de contraste de las e2e (`frontend/e2e/paginas/contraste.ts`) ahora lee `oklab(…)` y `oklch(…)`, también con un componente `none`. Las dos e2e de temas que estaban rojas en `dev` vuelven a verde, y el texto de la portada sobre su velo se mide y pasa WCAG en light y en dark.
- Por qué: directiva §1, punto 3 (la app probada como la usa un jugador). La portada nueva (5d045c8) pinta el velo de detrás del título con `color-mix(in oklab, …)`, y la medida, que solo leía `rgb()` y `color(srgb …)`, lo daba por «un color que no sé leer». Como las e2e no entran en la puerta, `dev` quedó con dos rojas que nadie vio.
- Verificación: en `dev`, `npm run e2e -- --project estatico` dio `2 failed · 49 passed` («Atlas en light/dark: axe sin faltas…», con `un color que no sé leer: oklab(0.268602 0.0177679 -0.0574108 / 0.62)` en `a[href$="#repaso"]`). La conversión se comparó con el canvas de Chromium en 5 colores (el del velo incluido) y dio igual píxel por píxel; el `none` también se probó, con `color-mix(in oklch, #333 50%, #eee)` → `oklch(0.635102 0.0000315913 none)` → 139,138,139. Con el cambio, `npx playwright test e2e/estatico/temas.e2e.ts --project=estatico` da `6 passed` y `npm run e2e` (los dos proyectos) da `57 passed`. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1617, backend: tests: 267`. Puerta: `PUERTA VERDE · sello guardado`.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Vio la prueba fallar con el `contraste.ts` de `dev` y comparó 8 colores más contra Chromium (exactos, o ±1 por el redondeo del alfa). Encontró dos menores: un comentario que todavía nombraba Oklab y Oklch entre lo que no se mide, y el `none` de Oklch sin leer. Los dos quedaron arreglados en el segundo commit.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor. No hubo cambio de pantalla, así que `accessibility-review` no aplicó.
- Issues: sin pedidos
- PR: #57
- Siguiente: las e2e no entran en la puerta, y un rediseño las dejó rojas sin que nadie lo viera. QA podría correr `npm run e2e` cada vez, antes de buscar otra cosa.

## Loop 6 · CONTENIDO · 2026-12-11
- Qué: `feedback` para las 33 opciones equivocadas de los 11 ejercicios de opciones que no lo tenían en el mundo «IA para programar» de IA (`asistentes-de-codigo` 3, `dar-contexto` 4, `agentes-en-la-terminal` 4). Sin tocar consignas, opciones, respuestas ni ids.
- Por qué: directiva §1, punto 2, y el «Siguiente» del Loop 3. En IA, las opciones, trampas y bugs con `feedback` o `lineFeedback` pasan de 115 a 126 de 175 (72 %). Lo conté con un script sobre las semillas de `dev` y de la rama.
- Verificación: `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → 1 passed. El JSON se escribe con `json.dumps(indent=2, ensure_ascii=False)`, y el script comprueba antes de escribir que eso reproduce el original. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1617, backend: tests: 267`. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de las correcciones.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó que, sin `feedback`, el JSON es idéntico al de `dev` y que las claves 1 a 3 no tocan la respuesta. Hubo cuatro hallazgos menores; tres quedaron corregidos en el segundo commit:
  - Tres textos repetían casi palabra por palabra el `explain`, que se muestra justo debajo.
  - Uno decía que `CLAUDE.md` se escribe «a mano», y `/init` lo genera.
  - Uno afirmaba que todo número es igual a sí mismo, y `NaN` no lo es.
  - El cuarto (mayúsculas en `dar-contexto` #3) no necesitó cambio.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (cinco textos corregidos tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`, como dice la tabla de la skill. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #58
- Siguiente: el mismo `feedback` en los mundos «Agentes y herramientas», «Construir con la API» y «Riesgos y buen uso» de IA (30 ejercicios de opciones sin él)

## Loop 7 · JUEGO · 2026-12-11
- Qué: jugar hoy un nivel que se saltó con la prueba ya no cambia el reto del día de hoy. Al jugarlo, el nivel conserva el `firstAt` del salto (`applyOutcome` en `frontend/src/core/game.ts`) en vez de tomar la fecha de hoy, así que el reto (`daily.ts`, que cuenta lo abierto antes de hoy) ya no baja de mundo a mitad del día. Además, el campo `firstAt` queda documentado.
- Por qué: directiva §1, punto 1, y el «Siguiente» del Loop 2. El README y `docs/DISEÑO.md` dicen que lo que se abre hoy cambia el reto de mañana, no el de hoy. Con un salto ayer de los mundos 1 y 2, jugar hoy el último nivel saltado bajaba la parte de Vim de `vim-m3-n2` a `vim-m2-n2`. También dejaba distinto el progreso local del fusionado con el servidor (`mergeProgress` toma el `firstAt` más antiguo).
- Verificación: prueba nueva en `daily.test.ts` («jugar hoy un nivel saltado ayer con la prueba no cambia el reto de hoy», 20 días seguidos). Sin el cambio, `npx vitest run src/core/daily.test.ts -t "saltado ayer"` → `1 failed`, con la parte de Vim en `vim-m2-n2` en vez de `vim-m3-n2`. Con el cambio, `npx vitest run src/core/` → `Test Files 18 passed (18)`, `Tests 353 passed (353)`. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1617, backend: tests: 267`, con un rojo de carga en `src/screens/Puzzles.test.tsx`, que pasa aislado. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de la documentación.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Vio la prueba fallar con el `game.ts` de `dev` y comprobó que ningún otro código lee `firstAt`. Lo revisó en el frontend, en el backend (`validation.py` solo exige texto) y en las pantallas. El único hallazgo fue menor: faltaba documentar el campo, y quedó corregido en el segundo commit.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md`: la prueba se vio fallar por la razón esperada antes del cambio. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #62

## Loop 8 · VIM · 2026-12-11
- Qué: `i(`, `a(` y los demás objetos de paréntesis (`[`, `{`, `<`, `b`, `B`) con el cursor fuera de todo par buscan el siguiente que abre, también en otras líneas, como Vim 9.1: `di(` desde el comienzo de `foo(bar) x` deja `foo() x` (antes no hacía nada). Con cuenta, cada búsqueda parte de la apertura anterior (`d2i(` en `f(a(b)c)` → `f(a()c)`), y un `)` suelto en el camino empareja la próxima apertura. `vi(` sobre un par vacío falla y deja la selección como estaba. Los cinco textos de la pista de Vim que decían «el cursor tiene que estar adentro o encima» ahora dicen que Vim busca el siguiente.
- Por qué: directiva §1, punto 1 (un comando de Vim que no se comporta como Vim). El último «Siguiente» de VIM (`gugu`) ya estaba resuelto en `dev` (#63). Una comparación aleatoria del motor contra `vim -Nu NONE -Es` (9.1.0016), 1500 secuencias de 1 a 5 comandos cada uno en su `:normal`, bajó de 204 diferencias a 52, sin ninguna nueva; `engine.test.ts` ya anotaba esta falta («`i(` fuera de todo paréntesis (Vim 9.1 busca el siguiente)»).
- Verificación: 21 casos nuevos en `engine.test.ts`, lo esperado sacado de `vim -Nu NONE -i NONE -Es -c 'call cursor(L,C)' -c "silent! exe \"norm KEYS\""` (p. ej. `foo(bar) x` `di(` → `foo() x` 0,4; `f(a(b)c)` `d2i(` → `f(a()c)` 0,4; `x) f(a)` `di(` → sin cambio; `x) f(a)` `ldi(` → `x) f()` 0,5; `foo() x` `vi(d` → `oo() x`). Sin el cambio: `npx vitest run src/vim/engine.test.ts` → `AssertionError: di(: expected 'foo(bar) x' to be 'foo() x'` y, para el par vacío, `expected 'foo x' to be 'oo() x'`; con el cambio, `npx vitest run src/vim/` → 88 passed. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 267`. Puerta: `loop.py puerta` → `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio): comparó 3600 casos de objetos de paréntesis contra vim 9.1 (105 arreglados respecto de `dev`) y vio los casos nuevos fallar en `dev`. Encontró cinco textos de `vim.json` que quedaban falsos y `vi(` sobre `()` desde afuera borrando los paréntesis: los dos arreglados en esta rama. Anotó, previos: nueve retos que ahora se resuelven 2 teclas bajo su `par` sin el `f(`, el emparejamiento que no respeta comillas (`x f(")") y`) y `di(` que junta líneas cuando el `(` termina una línea y el `)` no está solo.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar por la razón esperada antes del cambio); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor
- Issues: sin pedidos
- PR: #66
- Siguiente: `i(` y `%` no respetan las comillas al emparejar, como Vim (`x f(")") y` con `di(`: Vim `x f() y`, motor `x f()") y`)

## Loop 9 · TERMINAR · 2026-12-12
- Qué: rescate de `loop/9`, una iteración de CONTENIDO cuya corrida (2026-12-11, 20:30Z) se cortó después de empujar el cambio. El cambio agrega `feedback` a las 30 opciones equivocadas de los 10 ejercicios de opciones del mundo «Construir con la API» de IA (`primera-llamada` 3, `herramientas-en-codigo` 3, `costos-y-evaluaciones` 4). Sin tocar consignas, opciones, respuestas ni ids. En el rescate corregí dos textos: el de los `tool_result` repartidos y el del streaming. Anoté `loop/9 4c598ed RECUPERADO` en `loop/VEREDICTOS.md`.
- Por qué: el parte dio TERMINAR (`loop/9` [CONTENIDO] varada, sin fusionar ni veredicto). El cambio sigue la directiva §1, punto 2, y el «Siguiente» del Loop 6. Ahora todo ejercicio `choice` o `trap` de ese mundo tiene `feedback` (lo comprobó el revisor con un script).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 267`. Puerta: `PUERTA VERDE · sello guardado`, en el commit de rescate y en el de las correcciones de la revisión. El revisor corrió `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → 1 passed y `manage.py test content` → 93 OK.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó que, sin `feedback`, el JSON es idéntico al de `dev`, que volver a volcarlo da los mismos bytes y que ninguna clave apunta a `answer`. Encontró tres hallazgos, los tres corregidos:
  - El texto que yo había corregido repetía el `explain`.
  - Un texto del streaming negaba que existieran los lotes.
  - El motivo del veredicto decía «opción» en vez de `feedback`.
- Modelos: contexto, puerta y cierre: comando; TERMINAR/CONTENIDO: la sesión (opus) · medium, al primer intento no (un texto corregido antes de la revisión y dos después); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #67
- Siguiente: el mismo `feedback` en los mundos «Agentes y herramientas» y «Riesgos y buen uso» de IA

## Loop 10 · CONTENIDO · 2026-12-12
- Qué: `feedback` para las 33 opciones equivocadas de los 11 ejercicios de opciones del mundo «Riesgos y buen uso» de IA que no lo tenían (`privacidad-y-datos` 3, `inyeccion-de-prompts` 4, `sesgos-y-criterio` 4), sin tocar consignas, opciones, respuestas ni ids. Con esto, todo ejercicio `choice` o `trap` de la pista de IA tiene `feedback`.
- Por qué: directiva §1, punto 2, y el «Siguiente» del Loop 9. Un conteo sobre `ia.json` en `dev` dio «Agentes y herramientas» ya completo (20 de 20) y «Riesgos y buen uso» con 11 de 23 sin `feedback`.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 267`. `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → `Tests 1 passed | 40 skipped (41)`. Volcar `ia.json` con `json.dumps(…, ensure_ascii=False, indent=2)` da los mismos bytes. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de las correcciones de la revisión.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comparó los 273 ejercicios contra `dev`: solo cambia `feedback`, ninguna clave apunta a `answer`, y `manage.py test content.tests.test_seeds content.tests.test_rules` → 40 OK. Encontró seis textos menores, que repetían el `explain` o decían la respuesta correcta en vez de explicar el error, y los seis quedaron corregidos.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (seis textos corregidos tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #68
- Siguiente: `lineFeedback` en los ejercicios `bug` del mundo «Riesgos y buen uso» de IA (el índice 1 de `privacidad-y-datos`, `inyeccion-de-prompts` y `sesgos-y-criterio`)

## Loop 11 · QA · 2026-12-12
- Qué: el registro del perfil muestra mensajes propios, en el tú de la app, para el nombre inválido («solo puede tener letras (también con tilde o ñ), números y los caracteres @ . + - _, sin espacios»), el nombre de más de 150 y la contraseña de más de 256 («puede tener hasta N caracteres (tiene M)»). Antes salían los de Django en español: «Introduza un nombre de usuario válido…» (errata) y «Asegúrese de que este valor tenga menos de 150 caracteres», de usted y falso (150 sí vale).
- Por qué: directiva §1, punto 3, y LOOP.md §7 (un dato inválido por formulario, y leer el mensaje). Primero, el «Siguiente» del Loop 5: `npm run e2e` en `dev` dio `57 passed (2.2m)`, sin rojos escondidos.
- Verificación: recorrido propio en Chromium a 390 px contra `vite preview` + `e2e/servidores/django.mjs`, 7 envíos inválidos al formulario de cuenta, leídos antes y después (`["ana bad!","corta"] => El nombre de usuario solo puede tener letras…`; `scrollWidth 390`). Sin el cambio, `manage.py test accounts.tests.RegisterValidationTests` → `FAILED (failures=2)` con «Introduza…» y «Asegúrese…»; con él, `manage.py test accounts` → OK. Línea base `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 267`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Vio las dos pruebas fallar con el `forms.py` de `dev` y comprobó que los tres mensajes aplican por los dos caminos (validador del modelo y del campo). Encontró dos menores: el mensaje no decía que valen tildes y ñ (arreglado en el segundo commit) y «La contraseña es demasiado similar a la de nombre de usuario.», traducción torpe de Django que queda para otra pasada.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (el mensaje del nombre corregido tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor. Sin cambio de pantalla: `accessibility-review` no aplicó.
- Issues: sin pedidos
- PR: #69
- Siguiente: el validador de similitud de Django dice «demasiado similar a la de nombre de usuario»; un mensaje propio para él, como los de este loop

## Loop 12 · BACKEND · 2026-12-12
- Qué: el registro dice «La contraseña se parece demasiado a tu nombre de usuario.», en el tú de la app, cuando la contraseña se parece al nombre. Antes salía la traducción de Django, «La contraseña es demasiado similar a la de nombre de usuario.». Los demás errores del mismo envío (como «demasiado común») siguen saliendo.
- Por qué: el parte dio BACKEND (más deuda, 12). El cambio es el «Siguiente» del Loop 11 y la directiva §1, punto 3: un error se prueba por lo que lee la persona.
- Verificación: sin el cambio, `manage.py test accounts.tests.RegisterValidationTests` → `FAILED (failures=1)`, con 'La contraseña es demasiado similar a la de nombre de usuario.' != 'La contraseña se parece demasiado a tu nombre de usuario.'. Con el cambio, `manage.py test accounts` → OK. Línea base `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 267`. Puerta: `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos. Vio la prueba fallar con el `forms.py` de `dev` y comprobó que `validate_password` solo se llama en el registro. Nombró un caso que no es de este diff: si el nombre falla su propia validación (por ejemplo, porque ya existe), la similitud no se revisa.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #70

## Loop 13 · META · 2026-12-12
- Qué: el parte (`loop.py contexto`) deja de ofrecer un «Siguiente» que otra entrada ya tomó. `siguiente_pendiente` toma el último «Siguiente» del modo del turno y lo descarta si alguna entrada lo nombra como tomado, por su número («el «Siguiente» del Loop K») o por su modo («el último «Siguiente» de VIM»). LOOP.md §2 y el paso 6 de la skill piden decirlo así.
- Por qué: el parte dio META (más deuda, 13). Medido sobre la bitácora: el próximo JUEGO habría recibido el «Siguiente» del Loop 2 (hecho en el Loop 7) y el próximo QA el del Loop 11 (hecho en el Loop 12), y el Loop 8 gastó parte de su iteración en ver que el de VIM (`gugu`) ya estaba hecho. Convierte esa nota en una guarda del código (LOOP.md §10).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1629, backend: tests: 268`. Sin la función, `python3 -m unittest loop.test_loop -k siguiente` → `FAILED (errors=2)`; con ella, 5 OK. Con la bitácora real, `siguiente_pendiente` da CONTENIDO → Loop 10, VIM → Loop 8 y nada en JUEGO y QA (antes, Loop 2 y Loop 11). `loop.py check` → `check: ok`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Probó cuatro mutantes de la función (tres los matan las pruebas) y comprobó la regex contra las siete tomas reales de la bitácora. Encontró que no reconocía la forma del Loop 8 («el último «Siguiente» de VIM»), que el propio campo «Siguiente» contaba como toma y que la convención no estaba en la skill: los tres arreglados en el segundo commit, con el texto literal del Loop 8 como prueba.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (la forma «de MODO» se agregó tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar antes del cambio); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #71

## Loop 14 · JUEGO · 2026-12-13
- Qué: la ronda de hoy que abre un mundo ya no cambia el reto del día de hoy. Cada nivel guarda cuándo su dominio abrió el siguiente (`unlockedAt` en `frontend/src/core/game.ts`, en `applyOutcome` y `applyLegendary`; la fusión se queda con la primera vez y no inventa fecha para lo de antes o lo saltado), y `daily.ts` lee el nivel como estaba antes de hoy (`asBefore`). El backend valida el campo nuevo (`validation.py`, con su prueba) y `backend/README.md` lo documenta.
- Por qué: directiva §1, punto 1. El README y `docs/DISEÑO.md` dicen que lo que se abre hoy cambia el reto de mañana, no el de hoy. El reto filtraba por `firstAt` (Loop 7), pero miraba el dominio de ahora: una segunda ronda hoy (o el legendario) del último nivel de un mundo jugado ayer con dominio 1 lo subía a 2, abría el mundo siguiente y la parte de Vim pasaba de `vim-m1-n2` a `vim-m2-n2` a mitad del día.
- Verificación: prueba nueva en `daily.test.ts` («la ronda de hoy que abre el mundo siguiente…», 20 días, ronda normal y legendario). Sin el cambio, `npx vitest run src/core/daily.test.ts -t "abre el mundo siguiente"` → `1 failed`, `levelId` `vim-m1-n2` esperado y `vim-m2-n2` recibido; sin solo la parte del legendario, falla en su aserción (línea 137). Prueba nueva en `game.test.ts` (la fecha y la fusión). Con el cambio, `npx vitest run src/core/` → `Test Files 20 passed (20)`, `Tests 364 passed (364)`; `manage.py test progress` → `OK (skipped=2)`. Línea base: `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1629, backend: tests: 268`. Puerta: `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos ni arreglos. Revisó los cuatro caminos que escriben niveles, probó seis mutantes (todos los matan las pruebas) y corrió `vitest` entero (1631 verdes), `tsc -b` y el backend (129 OK). Una nota menor sin cambio: fusionar un saltado de hoy con un abierto hoy deja el registro sin fecha, como antes del cambio.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento no (la prueba del legendario pedía 3 estrellas con dominio 1); revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada, y con cada mitad revertida); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #72

## Loop 15 · CONTENIDO · 2026-12-13
- Qué: `lineFeedback` en los tres ejercicios `bug` del mundo «Riesgos y buen uso» de IA que no lo tenían (el índice 1 de `privacidad-y-datos`, `inyeccion-de-prompts` y `sesgos-y-criterio`, 10 líneas en total). Al elegir una línea sin el error, el jugador lee por qué esa línea está bien. Sin tocar consignas, código, respuestas ni ids. Con esto, todos los `bug` del mundo tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 15). Es el «Siguiente» del Loop 10 y la directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1631, backend: tests: 269`. `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → `Tests 1 passed | 40 skipped (41)`. Volcar `ia.json` con `json.dumps(…, ensure_ascii=False, indent=2)` da los mismos bytes. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de la corrección de la revisión.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó que ninguna clave apunta a `answer`, el formato de `export_content`, la numeración de pasos contra los índices, y corrió el contenido de IA (1 passed) y `manage.py test content.tests.test_seeds content.tests.test_rules` (40 OK). Un menor: el texto de las etiquetas del correo decía que «separa» los datos de las instrucciones, más de lo que la lección sostiene; corregido a «ayuda a separar».
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (un texto corregido tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #73
- Siguiente: `lineFeedback` en los `bug` de «Construir con la API» que no lo tienen (`primera-llamada` 1, `herramientas-en-codigo` 1 y 4, `costos-y-evaluaciones` 2)

## Loop 16 · VIM · 2026-12-13
- Qué: `%` y los objetos de paréntesis (`i(`, `a(`, `i[`, `i{`, `i<`) emparejan como Vim 9.1: lo que está entre comillas dobles no cuenta (si la línea tiene un número par; desde adentro de unas, lo de afuera no cuenta), los caracteres entre comillas simples (`'('`) se saltan y un `\(` solo empareja con otro escapado. `i(` busca la apertura sin mirar las comillas y el cierre como `%`, como `current_block`. `di(` en `x f(")") y` deja `x f() y` (antes `x f()") y`).
- Por qué: el parte dio VIM (más deuda, 16). Es el «Siguiente» del Loop 8 y la directiva §1, punto 1 (un comando de Vim que no se comporta como Vim).
- Verificación: lo esperado, de `vim -Nu NONE -i NONE -Es` (9.1). Sin el cambio, `npx vitest run src/vim/engine.test.ts` → `Tests 3 failed | 83 passed (86)` (`expected [ +0, 3 ] to deeply equal [ +0, 5 ]`, `di(: expected 'x f()") y' to be 'x f() y'`); con él, 87 passed. Comparación aleatoria contra vim con `( ) " ' \` y `%`, `%%`, `di(`, `da(`, `2di(`, `vi(d`, `di[`: 8000 casos, de 224 diferencias en `dev` a 22 (202 arregladas, 0 nuevas); las que quedan son de `i(` en varias líneas con el `(` al final de una línea. Cada mutación de las ramas nuevas (comilla escapada, línea que termina en `\` y la anterior, `atStart`, `\(` que no abre, avanzar sobre `\(`) hace caer al menos una prueba. Línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1631, backend: tests: 269`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, unos 19.000 casos contra vim). Sin bloqueos. Encontró un desvío nuevo (con el cursor sobre `\(` seguido de `(`, `di(` tomaba el `(` siguiente), seis mutaciones que las pruebas no mataban y una fila cuyo comentario no decía lo que probaba: los tres arreglados en el segundo commit, con casos de vim.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (el desvío sobre `\(` y las pruebas de cada rama, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar con el `text.ts` de `dev`); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #74
- Siguiente: el «Precisión quirúrgica» de la pista de Vim todavía dice que un objeto de paréntesis «no los busca más adelante» (falso desde el Loop 8); y `di(` en varias líneas cuando el `(` termina una línea y el `)` no está solo

## Loop 17 · QA · 2026-12-13
- Qué: en las pistas de prosa (ética, IHC, mecanografía y teoría de la computación), una respuesta escrita con el punto final que pone el teclado del teléfono cuenta como acierto: «negarte.» vale por «negarte». Antes salía «Uy, no» y costaba una vida. El doble espacio de iOS y de Gboard escribe «. », así que le pasaba a quien juega desde el teléfono. `checkInput` recibe la `syntax` de la pista y solo perdona ese punto en las de prosa, en respuestas de solo palabras, sin `code`, sin `caseSensitive` y sin punto en ninguna respuesta. En las demás pistas no cambia nada: `git merge buscar.`, `255.` (un float en Rust), `:w.` y `ls -a.` siguen siendo error. La semilla de `dd` en mecanografía lleva `caseSensitive: true`, como las teclas de la pista de Vim (`dd.` borra dos líneas). Esto cubre 91 ejercicios.
- Por qué: el parte dio QA (más deuda, 12). La directiva §1, punto 1, pide que lo que ve el jugador sea correcto, y LOOP.md §7 pide jugar a 390 px como un jugador. Las semillas ya agregaban a mano variantes con punto (`mutex.`).
- Verificación: recorrido propio en Chromium a 390 px contra `vite preview` (el build de las e2e). El reto del día se jugó por las tres partes, con teclas de Vim inválidas, errores de tecleo y un envío vacío y uno equivocado en el ejercicio de ética. Antes: «negarte.» → `Uy, no · Respuesta correcta: negarte`. Después: `¡Eso es!` y `scrollWidth 390`. Sin el cambio, `npx vitest run src/core/answers.test.ts src/screens/Player.test.tsx` → `Tests 2 failed | 31 passed`. Con el primer commit y las pruebas del segundo → `1 failed | 32 passed` (las órdenes y `255.`). Con el cambio, 132 passed en `answers`, `Player` y `content`, y `manage.py test content` → OK. Línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1634, backend: tests: 269`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, `checkInput` real sobre las 1704 semillas `input`), dos pasadas. La primera bloqueó: la regla miraba solo la forma de la respuesta y aceptaba 492 ejercicios, entre ellos 17 órdenes de git, docker y kubernetes, teclas de Vim sin `caseSensitive` (`dd.`, `Esc.`) y `255.` en Rust. Se arregló en el segundo commit: solo pistas `plain` y la semilla de `dd`. La segunda pasada no encontró hallazgos: quedan 91 ejercicios, todos de prosa, la semilla da los mismos bytes y cada prueba nueva mata su mutante. Dejó una nota menor: ningún validador impide una tecla de Vim nueva sin `caseSensitive` en una pista de prosa.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · high, al primer intento no (el alcance por pista, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar por la razón esperada); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor. Sin cambio visual: `accessibility-review` no aplicó (la prueba de pantalla pasa axe).
- Issues: sin pedidos
- PR: #75
- Siguiente: una guarda de contenido que exija `caseSensitive` a las respuestas de teclas de Vim en las pistas `plain`

## Loop 18 · CONTENIDO · 2026-12-13
- Qué: `lineFeedback` en los cuatro ejercicios `bug` de «Construir con la API» que no lo tenían (`primera-llamada` 1, `herramientas-en-codigo` 1 y 4, `costos-y-evaluaciones` 2; 11 líneas en total). Al elegir una línea sin el error, el jugador lee por qué esa línea está bien. Sin tocar consignas, código, respuestas ni ids. Con esto, todos los `bug` del mundo tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 9). Es el «Siguiente» del Loop 15 y la directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1637, backend: tests: 269`. `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → `Tests 1 passed | 40 skipped (41)`. `manage.py test content.tests.test_seeds content.tests.test_rules` → OK. Volcar `ia.json` con `json.dumps(…, ensure_ascii=False, indent=2)` da los mismos bytes. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de la corrección de la revisión.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó con un script los 38 `bug` con `lineFeedback` de ia.json (ninguna clave es `answer` ni cae fuera de `code`), cada texto contra la lección del nivel, el formato de `export_content` y las pruebas de contenido (1 passed; 40 OK). Un menor: la línea 4 de la caché sonaba a que el orden de la unión era la culpa; corregido a que `header` cambia en cada llamada.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (un texto corregido tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #76

## Loop 19 · JUEGO · 2026-12-14
- Qué: en el reto del día, pedir ayuda en la parte de Vim o en la de mecanografía ya no cuenta como «salió bien». Esa parte no da sus 10 XP y vuelve al repaso, como en un nivel y como la parte de la pista. Lo hace `gradeDaily` (`frontend/src/core/daily.ts`, con `vimHelp` y `typingHelp`), y `Player.tsx` anota en qué ejercicio se pidió ayuda. El resultado y el texto para compartir lo dicen («con ayuda»). El README lo explica.
- Por qué: directiva §1, punto 1 (una regla del juego que no hace lo que el README promete). El README dice que lo que costó (un error, pedir ayuda, ver la solución) vuelve al día siguiente, y el botón de ayuda dice «este ejercicio volverá en el repaso». En el reto del día, un Vim resuelto dentro del par después de pedir ayuda daba 10 XP y no entraba al repaso. La parte de la pista, en cambio, ya lo trataba como no salido.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1637, backend: tests: 269`. Prueba nueva en `daily.test.ts`: sin el cambio, `npx vitest run src/core/daily.test.ts -t "pedir ayuda"` → `1 failed` (`ok: true` donde se esperaba `false`). Prueba de pantalla nueva en `Daily.test.tsx` (pide ayuda en el reto de Vim y lo juega entero): sin el cambio de `Player.tsx` → `1 failed` en `toHaveTextContent`; con el cambio, `Tests 5 passed (5)`. `npx vitest run src/core/daily.test.ts src/screens/Daily.test.tsx` → `Tests 23 passed (23)`. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de la corrección de la revisión.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Con `daily.ts` y `Player.tsx` de `dev`, las dos pruebas nuevas fallan (`2 failed | 20 passed`). Dejó tres menores, los tres arreglados en el segundo commit: el texto para compartir no decía la ayuda (ahora tiene su prueba), el comentario de `DailyPartResult.ok` no nombraba la regla y `restart` no vaciaba `helped`.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md`: cada prueba se vio fallar por la razón esperada antes del cambio. `.claude/skills/engineering-code-review/SKILL.md` y `accessibility-review` las leyó el revisor (axe da `[]` en la prueba nueva).
- Issues: sin pedidos
- PR: #77
- Siguiente: el calendario de la racha marca como jugado un día que dio XP pero no sumó a la racha (por ejemplo, solo repetir un nivel de ayer); decidir si ese día cuenta como jugado

## Loop 20 · VIM · 2026-12-14
- Qué: `di(`, `ci(`, `yi(` y los demás objetos de par (`i{`, `i[`, `i<`) en varias líneas siguen a `current_block` de Vim 9.1: si el `(` termina su línea, lo de adentro empieza en la siguiente; si el `)` tiene delante solo sangría, termina antes de ella, y el rango se ajusta como un movimiento exclusivo. `x f(\n  a)` con `jdi(` deja `x f(\n)` (antes `x f()`, se comía el salto); `f(\n  a, b)` con `jci(Z<Esc>` deja `f(\nZ)`; `f(\n  \n  )` con `di(` ya no borra nada. En visual, `vi(` desde el comienzo de una línea sigue tomando líneas, y si no, llega hasta antes del cierre. El «Precisión quirúrgica» de la pista de Vim ya no dice que un objeto de paréntesis «no los busca más adelante»: dice que Vim busca el siguiente.
- Por qué: el parte dio VIM (más deuda, 8). Es el «Siguiente» del Loop 16 y la directiva §1, punto 1 (un comando de Vim que no se comporta como Vim, y un texto que dice algo falso).
- Verificación: lo esperado, de `vim -Nu NONE -i NONE -Es -c 'set ai'` (9.1; el motor emula `autoindent`). Comparación aleatoria de `di(`, `da(`, `ci(`, `yi(P`, `vi(d`, `d2i(`, `di{`, `ci{` sobre textos de 2 a 5 líneas: 3000 casos, de 248 diferencias en `dev` a 38, 0 nuevas (quedan `vi(d` desde una línea vacía o con el salto de línea, que la selección no puede tomar, y el cursor de `P` con un registro vacío). De las 12 filas nuevas de `engine.test.ts`, 7 fallan con el `engine.ts` de `dev` (p. ej. `jdi(: expected 'x f()' to be 'x f(\n)'`); la fila de la revisión falla con el primer commit (`llvi(a(d: expected 'x(a\n  g\n  ) x' to be 'x x'`). Con el cambio, `npx vitest run src/vim/` → `Tests 91 passed (91)`. Línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1640, backend: tests: 269`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, 4500 casos contra vim). Sin bloqueos: 317 casos arreglados respecto de `dev` y 1 roto, en la rama visual nueva (`vi(a(d` con el `)` tras sangría tomaba el par chico de la línea anterior), arreglado en el segundo commit con su prueba. Anotó que `vi(` por caracteres no incluye el salto de línea como Vim (`x(a\n  b\n  ) x` con `vi(d`: Vim `x(  ) x`, motor `x() x`, igual que `dev`) y desvíos previos del cursor tras `vi(<Esc>`, `Vi(d` y `gUi(` en varias líneas.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (la rama visual, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las filas nuevas vistas fallar con el `engine.ts` de `dev`); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #78
- Siguiente: que la selección visual pueda llegar al salto de línea (columna `lineLen`), para `vi(` multilínea por caracteres y `v$`, como Vim

## Loop 21 · CONTENIDO · 2026-12-14
- Qué: `feedback` en las ocho preguntas de opción de Mecanografía que no lo tenían (`postura` 2, `fila-base` 2, `primeras-palabras` 2, `e-i-r-u` 1, `t-y-o-p-q-w` 2, `frases-fila-superior` 3, `coma-punto-guion` 2, `lineas-de-codigo` 3; 24 textos). Al elegir una opción equivocada, el jugador lee qué dedo pulsa de verdad esa tecla, o por qué ese hábito frena el aprendizaje. Sin tocar consignas, opciones, respuestas ni ids. Con esto, las 38 preguntas de la pista tienen feedback.
- Por qué: el parte dio CONTENIDO (más deuda, 9). Directiva §1, punto 2. Mecanografía era la única pista con preguntas de opción sin feedback (30 de 38).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1640, backend: tests: 269`. `npx vitest run src/content/content.test.ts -t "mecanografia"` → `Tests 1 passed | 40 skipped (41)`. Volcar `mecanografia.json` con `json.dumps(…, ensure_ascii=False, indent=2)` da los mismos bytes. Puerta: `PUERTA VERDE · sello guardado`, en el commit del cambio y en el de la corrección de la revisión.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Nada que bloquee. Comprobó cada dedo y cada posición contra el mapa `ROWS` de `Keyboard.tsx`, cada texto contra la lección de su nivel, el formato de `export_content` y `npx vitest run src/content` (99 passed). Dejó tres menores, los tres corregidos en el segundo commit: un feedback repetía el `explain`, «Alt» donde el teclado de la pantalla dice AltGr, y «dos columnas» se podía contar de dos formas.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (tres textos corregidos tras la revisión); revisión: subagente `revisor-loop` (opus) · high
- Skills: ninguna para el contenido: manda `docs/CONTENIDO.md`. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #79

## Loop 22 · TERMINAR · 2026-12-14
- Qué: rescate de `loop/22`, una iteración de CONTENIDO cuya corrida (2026-12-14, 07:30Z) se cortó después de empujar el cambio. `validateTrack` exige `caseSensitive` a una pregunta escrita de una pista de prosa (`plain`) cuya consigna nombra Vim y cuyas respuestas no llevan espacios: sin eso, `DD` o `dd.` valdrían por `dd`, y en Vim son otra cosa. `docs/CONTENIDO.md` lo dice. Las dos semillas que hoy caen en la regla (mecanografía, `terminal-y-vim#11` y `jefe-programadores#8`) ya la cumplen. En el rescate agregué la prueba de que «vim» dentro de otra palabra («movimiento») no cuenta, y anoté `loop/22 88d7157 RECUPERADO` en `loop/VEREDICTOS.md`.
- Por qué: el parte dio TERMINAR (`loop/22` varada, sin fusionar ni veredicto). El cambio es el «Siguiente» del Loop 17 y la nota menor de su revisión; directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1640, backend: tests: 269`. Con el `validate.ts` de `dev`, `npx vitest run src/content/content.test.ts -t "teclas de Vim"` → `1 failed | 1 passed`; con el cambio, `npx vitest run src/content/` → `Tests 101 passed (101)`. Con `/vim/i` en lugar de `/\bvim\b/i`, la prueba nueva del rescate → `1 failed | 1 passed`; con el código de la rama, `Tests 43 passed (43)`. Puerta: `PUERTA VERDE · sello guardado`, en la punta rescatada y en el commit del rescate.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio, un script sobre las semillas reales y siete mutantes). Sin bloqueos. En las 4 pistas `plain` (169 `input`) la guarda marca 2 ejercicios, los dos ya con `caseSensitive`; ningún falso negativo con teclas de Vim. Dejó tres menores: sobrevivían los mutantes sin `\b` (arreglado con su prueba) y sin `trim` (no cambia nada con las semillas), y una respuesta de una sola palabra («normal») en una pregunta que nombra Vim también pediría `caseSensitive` (hoy no hay ninguna).
- Modelos: contexto, puerta y cierre: comando; TERMINAR: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `validate.ts` de `dev` y con el mutante); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #80
- Siguiente: que la guarda mire si la respuesta tiene forma de tecla (`:`, `<…>`, mayúsculas, una a tres letras) y no solo la falta de espacios, para no pedir `caseSensitive` a una palabra como «normal»

## Loop 24 · QA · 2026-12-14
- Qué: el login no distingue mayúsculas en el nombre, como ya hacía el registro (`username__iexact`). Quien creó «ana» entra escribiendo «Ana» (la mayúscula inicial que pone el teclado de iOS), y quien quedó como «Ana» por esa misma mayúscula entra escribiendo «ana»; la respuesta trae el nombre guardado. Antes, los dos recibían «Usuario o contraseña incorrectos.». Un backend de autenticación nuevo (`backend/accounts/backends.py`) busca con `iexact` en una sola consulta; si dos cuentas antiguas solo cambian en mayúsculas, manda el nombre exacto. `ModelBackend` sigue segundo en la lista para que no se cierren las sesiones abiertas al desplegar. Además, el campo Usuario del perfil apaga la mayúscula, el autocorrector y el corrector (`autocapitalize="off"`, como el resto de la app). Anoté `loop/23 3b58e92 MUERTO` en `loop/VEREDICTOS.md`: la corrida anterior solo alcanzó a reclamar.
- Por qué: el parte dio QA (más deuda, 12). Directiva §1, punto 3, y LOOP.md §7. `npm run e2e` en `dev`: `57 passed (1.9m)`. Recorrido propio a 390 px con Playwright: rutas rotas (pista, nivel, guía, taller, puzzle, certificado y examen que no existen), todas con su mensaje y sin desborde; un nivel de Python jugado con aciertos y errores, bien. El campo Usuario era el único de texto sin `autoCapitalize`, y el login comparaba el nombre exacto.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1642, backend: tests: 269`. La prueba de pantalla nueva, con el `Profile.tsx` de `dev`: `× … Expected the element to have attribute`; con el cambio, `npx vitest run src/App.test.tsx` → `Tests 28 passed (28)`. Con el `settings.py` de `dev`, `manage.py test accounts.tests.AuthFlowTests` → `FAILED (failures=3)` (subpruebas «Ana», «ANA» y «bruno») y, con el `settings.py` del segundo commit, la de la sesión abierta → `FAILED (failures=1)`; con todo, `manage.py test` → `OK (skipped=4)`. `QueryCountTests` sin cambios (9 consultas para entrar, 1 para un fallo). E2E con Django de verdad: `npx playwright test --project=django` → `6 passed (28.4s)`, con `cuenta.e2e.ts` entrando con el nombre en mayúsculas. Puerta: `PUERTA VERDE · sello guardado`, en los tres commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio), dos rondas. La primera vio que apagar la mayúscula solo arreglaba las cuentas en minúsculas y dejaba fuera a las guardadas como «Ana» (lo comprobó con una prueba: `LOGIN Ana 400`): por eso el backend nuevo. La segunda vio que, sin `ModelBackend` en la lista, desplegar cerraba todas las sesiones (`ME tras deploy {'user': None}`): arreglado en el tercer commit con su prueba. Probó el admin (`Admin` entra como `admin`) y PostgreSQL 16 (`Ran 32 tests … OK`, tildes y ñ incluidas). El tercer commit lo revisé yo (el `PermissionDenied` corta la lista de backends sin repetir el hash).
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (el arreglo del backend y el de las sesiones, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar sin su cambio); `.claude/skills/accessibility-review/SKILL.md` y `engineering-code-review` las leyó el revisor.
- Issues: sin pedidos
- PR: #81
- Siguiente: en SQLite, `iexact` solo pliega ASCII («Ñandú» y «ñandú» son nombres distintos en desarrollo, para el registro y el login); revisar el `datctype` de la base de producción, que en `C` haría lo mismo

## Loop 25 · BACKEND · 2026-12-15
- Qué: el registro avisa de que la contraseña se parece al nombre también cuando el nombre no pasó su revisión: ya existe, o está en otras mayúsculas, en letras de ancho completo o con un carácter nulo. Antes salía solo «Ya existe un usuario con ese nombre.», y el jugador se enteraba de la contraseña recién en el segundo envío. Ahora salen los dos errores juntos. El nombre escrito se normaliza como en `UsernameField` (NFKC) y no se compara si pasa de 150 caracteres.
- Por qué: el parte dio BACKEND (más deuda, 12). Es el caso que nombró la revisión del Loop 12 («si el nombre falla su propia validación, la similitud no se revisa»). Directiva §1, punto 3: un error se prueba por lo que lee la persona.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1643, backend: tests: 272`. Con el `forms.py` de `dev`, `manage.py test accounts.tests.RegisterValidationTests` → `FAILED (failures=4)` (subtests `caracolazul`, `Caracolazul`, `ｃａｒａｃｏｌａｚｕｌ` y `caracol\x00azul`). Con el del primer commit → `FAILED (failures=2)` (ancho completo y nombre largo). Con todo, `manage.py test accounts` → `Ran 30 tests … OK`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Hizo tres hallazgos, arreglados en el segundo commit. Uno, el nombre crudo no tenía tope: con un nombre de unos 590 KB, cada registro fallido tardaba 0,456 s, frente a 0,000 s en `dev`, y los fallidos no se limitan. Dos, no se normalizaba con NFKC, así que un nombre tomado en ancho completo no avisaba. Tres, dos casos de la prueba («caracol azul», «caracolazul!») ya pasaban en `dev`. El segundo commit lo revisé yo.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento no (el tope y el NFKC, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `forms.py` de `dev` y con el del primer commit); `engineering-code-review` la leyó el revisor.
- Issues: sin pedidos
- PR: #82
- Siguiente: el registro fallido no gasta cupo (`count_attempt` solo cuenta los exitosos); decidir si hace falta un límite aparte para los envíos fallidos

## Loop 26 · CONTENIDO · 2026-12-15
- Qué: `feedback` en la cuarta opción de las ocho preguntas de opción de IHC que no lo tenían (`que-es-usabilidad`, `heuristicas-nielsen` 2, `jefe-usabilidad`, `percepcion-visual`, `wcag-y-pour`, `diseno-inclusivo`, `jefe-accesibilidad`; 8 textos). Quien elegía esa opción leía solo la explicación general; ahora lee por qué esa opción no es. Sin tocar consignas, opciones, respuestas ni ids. Con esto, todas las preguntas de opción de IHC tienen feedback en cada opción equivocada.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Directiva §1, punto 2. Un recorrido de las semillas (feedback con menos claves que opciones equivocadas) dio IHC 8 de 75, teoría de la computación 3, ética 2, redes 2, bases de datos 1, computación gráfica 1, y 0 en las demás.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1643, backend: tests: 273`. `loop.py puerta` en la rama: `verificar: VERDE (97 s)`, `PUERTA VERDE · sello guardado`. El revisor corrió `manage.py test content.tests.test_seeds`: `Ran 18 tests ... OK`, y comprobó que el JSON vuelve a serializarse con los mismos bytes.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos; dos menores arreglados: el feedback de «Satisfacción» afirmaba que a Rosa no le molestaba la app (el enunciado no lo dice) y el de «la letra grande no ayuda a nadie» repetía `explain`.
- Modelos: contenido: la sesión · medium, al primer intento sí; revisión: opus · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #83
- Siguiente: el feedback incompleto que queda en teoría de la computación (3), ética (2), redes (2), bases de datos (1) y computación gráfica (1)

## Loop 27 · JUEGO · 2026-12-15
- Qué: el calendario de la racha ya no pinta como jugado un día que dio XP sin sumar a la racha (por ejemplo, solo repetir un nivel ya jugado, o una misión). Esos días se anotan en `offStreakDays` (campo nuevo de `Progress`, validado en `backend/progress/validation.py`), salen de ahí en cuanto algo suma a la racha ese día y el calendario los marca aparte: «jugaste, sin sumar a la racha», con su entrada en la leyenda. Su XP sigue contando en la semana. Al fusionar dispositivos, un día queda fuera solo si ninguno lo sumó (`mergeOffStreakDays`). El README y `backend/README.md` lo dicen.
- Por qué: el «Siguiente» del Loop 19. Directiva §1, punto 1: el README dice que la racha avanza solo con algo nuevo y que el perfil muestra «el calendario de la racha», pero ese calendario marcaba como jugado cualquier día con XP, también uno en que la racha se cortó. Decisión: el calendario es de la racha, así que un día así no se marca como jugado, pero tampoco como «sin jugar», porque sí se jugó.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1643, backend: tests: 273`. Pruebas nuevas en `quests.test.ts`: sin el cambio, `npx vitest run src/core/quests.test.ts` → `3 failed | 27 passed` (el día 3 salía `played`; faltaba `mergeOffStreakDays`). Con el cambio: `30 passed`. Prueba de pantalla nueva en `Constancia.test.tsx`: con el `History.tsx` de `dev` → `1 failed` (`Unable to find an element with the text: 14: jugaste, sin sumar a la racha, 15 XP`); con el cambio, `42 passed` entre los dos archivos. Backend: `manage.py test progress` → `OK (skipped=2)`. Puerta: `verificar: VERDE (89 s)`, `PUERTA VERDE · sello guardado` en los dos commits (frontend `Tests 1647 passed (1647)`, backend `Ran 275 tests`).
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Dejó dos para arreglar y un menor, arreglados en el segundo commit: el lector decía «sin jugar, 20 XP» de un día que sí se jugó (ahora tiene su estado `offstreak`), el cambio de pantalla no tenía su prueba (ahora la tiene y falla sin el cambio) y un último día de racha posterior a hoy (otro huso) anotaba el día como fuera de la racha (ahora no, con su prueba).
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente `revisor-loop` (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md`: cada prueba se vio fallar por la razón esperada antes del cambio. El revisor leyó `engineering-code-review` y `accessibility-review` (axe da `[]` en la prueba nueva).
- Issues: sin pedidos
- PR: #84
- Siguiente: la racha de una partida que solo completa misiones (XP de misión sin partida que sume) también da un día fuera de la racha; mirar si el inicio debería decir que esa partida no sumó a la racha

## Loop 28 · VIM · 2026-12-15
- Qué: la selección visual por caracteres llega al salto de línea, como Vim con 'selection' inclusive. El cursor puede quedar sobre él con `$`, con `l` o al seguir la columna deseada con `j`/`k`, y la selección lo incluye. `v$d` une la línea con la siguiente (antes dejaba una línea vacía). `vd` en una línea vacía la borra, y `vi(` en varias líneas por caracteres llega al salto como `di(`: `x(a\n  b\n  ) x` con `lvi(d` deja `x(  ) x`, antes `x() x`. `.` repite hasta el salto si la columna deseada era el final. Al pedir `i(` con una selección, Vim busca el par desde el extremo de arriba de la selección y no cuenta lo que hay en ese punto; si lo de adentro no agranda la selección, busca el par de afuera solo hacia atrás. Un objeto que falla deja la columna deseada en el cursor. `2$` falla en la última línea. `p` por caracteres con un registro por líneas parte la línea. En pantalla, el salto seleccionado se dibuja como una celda más, en el editor y en las animaciones.
- Por qué: el parte dio VIM (más deuda, 14). Es el «Siguiente» del Loop 20 y el punto 1 de la directiva §1: un comando de Vim que no se comporta como Vim.
- Verificación: Lo esperado sale de `vim -Nu NONE -i NONE -n --not-a-term -S <script>` (9.1) con `feedkeys(…, "tx")`, no de `-Es` con `:normal`, que aborta en el primer movimiento que falla. Comparación aleatoria de selecciones visuales (`$`, `j`, `k`, `h`, `l`, `w`, `b`, `e`, `o`, `iw`, `aw`, `i(`, `a(`, `i{`, `2$`) con operadores (`d`, `x`, `c`, `y$p`, `~`, `U`, `rX`, `J`, `.`), con el motor final: cuatro semillas, 9 500 casos, de 2 265 diferencias con vim en `dev` a 709. Quedan 2 nuevas (semilla 41), de la columna deseada «perezosa» de Vim tras `e` (`v2$edj.`) y de `aw` sobre blancos al final del buffer, que el motor no selecciona. De las 26 filas de la prueba nueva de `engine.test.ts`, 20 fallan con el `engine.ts` de `dev` (p. ej. `v$d: expected '\ndef' to be 'def'`). Las de la revisión fallan con el primer commit (`yyjlv$p: expected 'abc\nabc\ndx' to be 'abc\nd\nabc\nx'`). La prueba de pantalla nueva de `VimEditor.test.tsx` también falla con `dev`. `npx vitest run src/vim/` → `Tests 94 passed (94)`. Línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1647, backend: tests: 275`. Puerta: `PUERTA VERDE · sello guardado`, en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, unos 230 casos en tres columnas: dev, la rama y vim). Hizo dos hallazgos para arreglar y uno menor, los tres arreglados en el segundo commit con su prueba: `p` con un registro por líneas sobre una selección hasta el salto pegaba arriba. La búsqueda del par de afuera caía en la búsqueda hacia adelante (`v$i(d` en `f(a, (b))`). `ui/demo/scenes.tsx` no dibujaba el salto de las líneas de en medio. El resto (operadores, `.`, `2$`, objetos desde una selección, pantalla) lo comprobó igual a vim.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high. Al primer intento no: los dos arreglos de la revisión. Revisión: subagente (opus) · high.
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las filas nuevas vistas fallar con el `engine.ts` de `dev` y con el del primer commit). `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #85
- Siguiente: `aw`/`iw` sobre blancos al final del buffer en visual, que el motor no selecciona y Vim sí (`}    ` con `vawllrX`)

## Loop 29 · META · 2026-12-15
- Qué: `loop.py vim TEXTO TECLAS [--cursor=F,C] [--set ai]` (o `--casos` con un JSONL) corre un caso del editor en el Vim de verdad y devuelve texto, cursor y modo en el formato del motor (columnas en UTF-16 como `Pos`, los nombres de `Mode`). Teclea con `feedkeys` en la notación de los ejercicios (la de `parseKeys`) y lee el estado con `<Cmd>` donde quedó, sin shell (`-Z`); un caso que no termina o una opción que no existe salen como `error`. LOOP.md §6 manda usarla en lugar de `vim -Nu NONE -Es`.
- Por qué: el parte dio META (más deuda, 15). Medido sobre la bitácora (`loop.py salud`: Rinde sin borde ni nada en las últimas 10): las cinco iteraciones de VIM (Loops 4, 8, 16, 20 y 28) armaron cada una su propio script de comparación, y el Loop 28 encontró que la orden de LOOP.md §6 (`-Es` con `:normal`) corta el resto de las teclas en el primer movimiento que falla. Convierte esa nota en una herramienta con prueba (LOOP.md §10).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 114, frontend: tests: 1650, backend: tests: 275`. Con el `loop.py` de `dev`, `python3 -m unittest loop.test_loop -k Vim` → `FAILED (errors=3)`; con el cambio, `Ran 4 tests … OK` (toda la suite: `Ran 118 tests … OK`). `vim -Nu NONE -Es -c 'exe "normal jx"'` sobre `abc` deja `abc`; `loop.py vim abc jx` → `"texto": "bc"`. Las 26 filas de «incluye el salto de línea como Vim» de `engine.test.ts`, pasadas por `correr_vim`: `26/26 filas iguales a vim`. `loop.py vim abc ihola` → `"modo": "insert", "cursor": [0, 4]`; `loop.py vim '😀😀ab' fax` → `"cursor": [0, 4]`. `loop.py check` → `check: ok`. Puerta: la primera, roja por el `skipUnless` de la prueba en vivo (frontera); sin el salto, `PUERTA VERDE · sello guardado`, en los dos commits siguientes.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio, contra vim 9.1 y el motor con vitest). Sin bloqueos; ocho hallazgos, arreglados en el tercer commit con su prueba: con teclas que dejan insertar, la bandera `x` agregaba un `<Esc>` y daba otro cursor y modo; las columnas iban en caracteres y no en UTF-16 (el emoji); las teclas podían correr comandos de shell (`:!touch` creó el archivo) y un tope dejaba huérfanos a sus hijos; una opción inexistente o un `"set": "ai"` de texto se tragaban en silencio; el modo no venía con los nombres del motor; `<C-\>` y `<C-">` no seguían a `parseKeys`; un cursor mal escrito daba una traza. El tercer commit lo revisé yo (las 26 filas otra vez, y `ix<C-r>`, que espera un registro, sale como `error`).
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar con el `loop.py` de `dev`); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #86
- Siguiente: que un comando que espera una tecla más (`<C-r>`, `f`, `r`, `q`) también dé su estado y no solo `error`

## Loop 30 · CONTENIDO · 2026-12-15
- Qué: `feedback` en la opción equivocada que faltaba en nueve preguntas de opción: teoría de la computación (`jefe-automatas`, `gramaticas-libres`, `p-y-np`), ética (`datos-personales`, `accesibilidad`), redes (`capas`, `enlace`), bases de datos (`formas-normales`) y computación gráfica (`triangulos-y-profundidad`); 9 textos. Quien elegía esa opción leía solo la explicación general; ahora lee por qué esa opción no es. Sin tocar consignas, opciones, respuestas ni ids. Con esto, ninguna pregunta de opción de las semillas tiene feedback a medias.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Es el «Siguiente» del Loop 26 y el punto 2 de la directiva §1.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1652, backend: tests: 275`. Recorrido de las semillas (preguntas con menos claves de feedback que opciones equivocadas): 9 antes, 0 después. `loop.py puerta` en la rama: `verificar: VERDE (103 s)` y `verificar: VERDE (108 s)`, `PUERTA VERDE · sello guardado` en los dos commits. El revisor corrió `manage.py test content.tests.test_seeds`: `Ran 18 tests ... OK`, y comprobó que el JSON vuelve a serializarse con los mismos bytes.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Hizo dos hallazgos menores, arreglados en el segundo commit: el feedback del modelo de celular calcaba el cierre del feedback del correo, y el del mensaje decía solo «segmento», aunque el explain aclara que en UDP se dice datagrama.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión · medium, al primer intento sí; revisión: subagente (opus) · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #90

## Loop 31 · QA · 2026-12-15
- Qué: en «Encuentra el error», las teclas 1-9 eligen la línea con ese número, como ya hacían con las opciones de las preguntas de opción. Siguen las mismas reglas: el foco tiene que estar en el ejercicio y el ejercicio sin resolver. Enter comprueba. Antes, el número de cada línea estaba a la vista, pero al apretarlo no pasaba nada, y con el teclado había que tabular hasta la línea.
- Por qué: el parte dio QA (más deuda, 14). Directiva §1, punto 3. `npm run e2e` en `dev`: `57 passed (2.1m)`. Hice un recorrido propio en Chromium a 390 px: 25 rutas (inicio, práctica, ranking, perfil, talleres, puzzles, reto, repaso, guía, prueba, certificación, examen, certificado, verificar, nivel, legendario y repaso rápido) con axe (`wcag2a`/`wcag2aa`), y ninguna tuvo faltas ni desborde. Importé en el perfil tres archivos de progreso inválidos y los tres dieron su mensaje. Al jugar con el teclado la prueba para saltar «Combinar» de SQL, las preguntas de opción se contestaban con 1-4, pero en la de «Encuentra el error» la tecla `1` no elegía nada.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1652, backend: tests: 275`. Con el `Player.tsx` de `dev`, la prueba nueva falla: `Expected the element to have attribute: aria-pressed="true"`. Con el cambio, `npx vitest run src/screens/Player.test.tsx` → `Tests 30 passed (30)`. En Chromium a 390 px sobre el build, con `1` la línea 1 queda `aria-pressed=true`, y Enter da «¡Eso es!». Puerta: `verificar: VERDE (128 s)` y `verificar: VERDE (143 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). No encontró nada que bloquee. Vio fallar la prueba con el `Player.tsx` de `dev` y comprobó que las líneas no se barajan, así que la tecla coincide con el número que se ve. Hizo un hallazgo menor, arreglado en el segundo commit: la última aserción no prueba la guarda `!turn.revealed`, porque las líneas resueltas quedan deshabilitadas. Ahora el comentario lo dice.
- Modelos: contexto, puerta y cierre: comando. QA: la sesión (opus) · medium, al primer intento sí. Revisión: subagente (opus) · high.
- Skills: `.claude/skills/test-driven-development/SKILL.md` (vi fallar la prueba antes del cambio). El revisor leyó `engineering-code-review` y `accessibility-review`.
- Issues: sin pedidos
- PR: #91
- Siguiente: el «Siguiente» del Loop 24 (`iexact` en SQLite con «Ñandú») sigue abierto

## Loop 32 · JUEGO · 2026-12-15
- Qué: al terminar una partida que dio XP sin sumar a la racha (repetir un nivel de otro día, una práctica de menos de 5 ejercicios, solo misiones) y hoy todavía no suma, el resultado lo dice con la llama apagada: «Esta partida no sumó a la racha de hoy: algo nuevo, como un nivel, una práctica de 5 ejercicios o el reto del día, sí suma.» `AppliedResult.offStreak` es la misma condición que anota el día en `offStreakDays`. El README lo dice. `*.tsbuildinfo` entra al `.gitignore`.
- Por qué: el «Siguiente» del Loop 27. Directiva §1, punto 1: con «+N XP» en pantalla y nada más, parecía que la racha de hoy ya estaba; el calendario lo marcaba aparte, pero el resultado no decía nada. Decisión: el aviso va en el resultado (donde se ve la XP), no en el inicio.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1653, backend: tests: 275`. Sin el cambio, `npx vitest run src/core/quests.test.ts src/screens/Player.test.tsx` → `2 failed | 59 passed` (`expected undefined to be true`; `Unable to find an element with the text: Esta partida no sumó a la racha de hoy…`). Con el cambio: `61 passed`. Puerta: `verificar: VERDE (108 s)` y `verificar: VERDE (107 s)`, `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Dos hallazgos, arreglados en el segundo commit: `frontend/tsconfig.tsbuildinfo` se había colado en el commit (salía de un `tsc -b` mío), y el aviso no nombraba la práctica de 5 ejercicios, que es lo que le falta a quien practica corto.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las dos pruebas se vieron fallar por la razón esperada). El revisor leyó `engineering-code-review` y `accessibility-review` (axe da `[]` en la prueba nueva).
- Issues: sin pedidos
- PR: #92

## Loop 33 · VIM · 2026-12-15
- Qué: `aw`, `iw`, `aW` e `iW` en visual siguen a `current_word` de Vim. Con más de un carácter seleccionado, cada objeto se agrega hacia donde está el cursor, adelante o atrás, en vez de reemplazar la selección por el objeto bajo el cursor: `vawawd` en `uno dos tres` deja `tres` (antes `uno tres`), y `$vbawd` en `uno dos tres cuatro` deja `uno dos `. Desde el salto de línea, el objeto siguiente es el de la línea de abajo (`v$awd`). Un objeto que no encuentra lo que busca deja el cursor donde llegó, también sobre el salto del final del buffer: `ab    ` con `llvawrX` da `abXXXX`, como Vim (antes `abX   `). Con cuenta, el ancla ya pasó al principio del primer objeto aunque los demás no estén (`foo   ` con `$v2iwlc<Esc>` deja `foo`).
- Por qué: el parte dio VIM (más deuda, 10). Es el «Siguiente» del Loop 28 (`aw` sobre blancos al final del buffer en visual) y el punto 1 de la directiva §1: un comando de Vim que no se comporta como Vim. Al medirlo salió que el motor ignoraba la selección previa en todos los `aw`/`iw` de visual.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1752, backend: tests: 275`. Comparación aleatoria con `loop.py vim --casos` (visual con `aw`/`iw`/`aW`/`iW`, con cuenta, repetidos, tras `$`, `b`, `w`, `j`, `k`, `o`, y operadores `d`, `rX`, `y$p`, `~`, `c`, `x`, `J`, `U`): semilla 1, 600 casos, de 215 diferencias en `dev` a 55; semillas 11 y 12, 700 cada una, de 309 a 32 y de 312 a 26. Las que quedan ya diferían en `dev` y no son de los objetos: `J` en visual sobre la última línea, `e` al final del buffer y `j` con tabs. Dos casos de la semilla 1 «empeoran», y los dos parten de `e` al final del buffer, que el motor no mueve (antes coincidían por casualidad). La prueba nueva de `engine.test.ts` (11 filas, lo esperado de `loop.py vim`) falla con el motor de `dev` (`vawawd: expected 'uno tres' to be 'tres'`, 10 de 11 filas). Con el cambio, `npx vitest run src/vim/` → `Tests 95 passed (95)`. Puerta: `verificar: VERDE (108 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Comparó el port línea por línea con textobject.c y corrió 26 428 prefijos de 2 100 secuencias contra vim 9.1. No vio diferencias en los objetos con el mismo estado previo, ni nada que bloquee. Contra `dev`, la rama arregla 7 754 resultados y empeora 23. Todos los 23 vienen de visual por líneas, donde el motor no deja el cursor sobre el salto: `dev` acertaba porque ignoraba el ancla. Hizo un hallazgo menor, sin arreglar porque su causa es anterior: con un emoji (dos columnas UTF-16), `viwiw` agranda la selección y Vim no. El motor tampoco mueve bien por pares UTF-16 en `l` ni `$`, y ningún reto de Vim tiene emoji.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (dos arreglos tras la comparación: el ancla al fallar y la falla de `bckend_word`); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba nueva vista fallar con el `engine.ts` de `dev`); el revisor leyó `engineering-code-review`.
- Issues: sin pedidos
- PR: #94
- Siguiente: `e` al final del buffer, que el motor no mueve y Vim lleva al último carácter (`ab    ` con `e` desde la columna 4 da la 5 en Vim)

## Loop 34 · CONTENIDO · 2026-12-16
- Qué: `lineFeedback` en los siete ejercicios «¿qué línea falla?» de Bash que no lo tenían: `moverse` (`cd /viaje`), `archivos` (`cp` sin `-r` y `mv` con un solo argumento), `redirecciones` (`sort` sobre el mismo archivo), `pipes-y-filtros` (`grep` sin comillas), `primer-script` (`saludo = "hola"`) y `condiciones-y-bucles` (`[[$edad`); 19 textos. Quien marcaba una línea correcta leía solo la explicación general; ahora lee por qué esa línea no es. Sin tocar consignas, código, respuestas ni ids. Con esto, los 16 `bug` de Bash tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Directiva §1, punto 2. Las preguntas de opción ya tienen feedback completo en todas las semillas (Loop 30); un recorrido de los `bug` sin `lineFeedback` dio rust 48, python 26, go 19, typescript 15, ia 12, nube-y-devops 10, javascript y react 8, y Bash, c, matemáticas 7, entre otras.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1753, backend: tests: 275`, con un rojo de carga (`src/screens/Puzzles.test.tsx` pasa aislado). Recorrido de Bash (`bug` sin `lineFeedback`): 7 antes, 0 después. `loop.py puerta` en la rama: `verificar: VERDE (133 s)`, `PUERTA VERDE · sello guardado`. El revisor reprodujo los siete casos en bash, corrió `npx vitest run src/content/content.test.ts` (`43/43`) y comprobó que el JSON vuelve a serializarse con los mismos bytes.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos: cada texto comprobado contra bash de verdad (`-r not specified; omitting directory 'fotos'`, `missing destination file operand`, `nombres.txt` en 0 bytes, `[[20: command not found`, el `echo` vacío con rc=0).
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #95
- Siguiente: `lineFeedback` en los `bug` de C (7) o de JavaScript (8), pistas cortas como Bash

## Loop 35 · BACKEND · 2026-12-16
- Qué: el bloqueo de 8 fallos por nombre del login pliega el nombre como lo compara la base. En PostgreSQL, `iexact` es UPPER de los dos lados: «ſara» (s larga) entra a la cuenta «sara», «ırıs» (i sin punto) a «iris» y «ᾈna» a «ᾀna», pero el contador solo pasaba el nombre a minúsculas, así que cada variante tenía sus propios 8 intentos contra la misma contraseña. Ahora `_login_key` pliega carácter por carácter (mayúscula y de vuelta), y lo que en Python cambia de largo queda en su minúscula: «straße» y «strasse», que la base separa, no comparten contador. El ayudante `fail` de `LoginLockoutTests` tapaba `TestCase.fail` (una aserción rota daba `TypeError` en vez del diff): ahora es `fail_logins`. El README («Límites») lo dice.
- Por qué: el parte dio BACKEND (más deuda, 10). Al mirar el «Siguiente» del Loop 25 (un límite para los registros fallidos), decidí que no hace falta: nginx ya limita login y registro a 10 por minuto por IP entre los dos, y un límite por IP en Django no frena a quien reparte entre muchas. El «Siguiente» del Loop 24 (`iexact` y las mayúsculas fuera de ASCII) llevó a este hueco. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1753, backend: tests: 275`, con un rojo de carga (`src/screens/Puzzles.test.tsx` pasa aislado). En un PostgreSQL 16 local (`C.UTF-8`), `authenticate(username='ſara')` → `sara`. Con el `views.py` de `dev`, `manage.py test accounts.tests.LoginLockoutTests` → `FAILED (failures=2)` (`{'user': {'username': 'sara'}} != {'errors': …}`, lo mismo con «iris»), en SQLite y en PostgreSQL. Con el del primer commit, la prueba de «straße»/«strasse» → `FAILED (failures=2)`. Con todo, `manage.py test accounts` → `Ran 32 tests … OK` en SQLite y en PostgreSQL. Recorrido de U+0001 a U+2FFFF contra `upper(chr(g))` de PostgreSQL: ninguna clase que la base iguala queda con contadores aparte (la única que sale es el artefacto de psql con saltos de línea y no-caracteres); el contador junta de más solo K/U+212A, Å/U+212B, Ω/U+2126, θ/ϑ y ß/ẞ, que NFKC quita del registro salvo ẞ. Puerta: `verificar: VERDE (161 s)` y `verificar: VERDE (146 s)`, `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Vio fallar la prueba con el `views.py` de `dev`. Hizo un hallazgo que arreglé en el segundo commit: `upper().lower()` juntaba «straße» con «strasse» (cuentas distintas en la base) y, como «ß» se alarga, el recorte a 150 juntaba nombres largos. Al arreglarlo, mi recorrido encontró que plegar sin expandir separaba las griegas con iota suscrita («ᾀ»/«ᾈ»), que la base junta: también arreglado, con su caso en la prueba. Un hallazgo menor queda abierto: producción usa `postgres:18-alpine` (musl), y el recorrido se midió con PG 16 y glibc. El segundo commit lo revisé yo.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento no (la «ß» y la iota suscrita, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar por la razón esperada); `engineering-code-review` la leyó el revisor.
- Issues: sin pedidos
- PR: #96
- Siguiente: medir el mismo recorrido contra `postgres:18-alpine` (el de `compose.yaml`), cuyo `towupper` es el de musl

## Loop 36 · QA · 2026-12-16
- Qué: las e2e vuelven a verde en `dev`. Desde los puzzles en 3D (#89), el Laberinto, el Invernadero, la Fábrica y la Carrera preguntan por un adaptador WebGPU antes de elegir entre el 3D y el tablero 2D. En una máquina sin GPU, Chrome contesta `null` y escribe `No available adapters.` como aviso en la consola. La vigilancia de las e2e lo tomaba como error, así que 17 de las 57 caían aunque la página mostraba el 2D como debía. Ahora el aviso entra en `consolaEsperada` de los dos proyectos (`SIN_GPU` en `frontend/playwright.config.ts`), solo en las páginas `#puzzle-…`, como ya pasaba con el 404 de `/api/auth/me/`. El README («Pruebas en el navegador») lo explica.
- Por qué: el parte dio QA (más deuda, 10). Directiva §1, punto 3. Al correr `npm run e2e` en `dev`, como pide LOOP.md §7 antes del recorrido, salió `17 failed, 40 passed (2.0m)`, y los 17 tenían el mismo y único problema: `consola (warning): No available adapters. [http://127.0.0.1:5205/#puzzle-…]`. Como las e2e no entran a la puerta, nadie lo vio. Probé `--disable-features=WebGPU`, `--disable-webgpu` y swiftshader en Chromium: ninguno quita `navigator.gpu` ni da un adaptador, así que el aviso se permite en vez de cambiar el navegador.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1753, backend: tests: 277`. `npm run e2e` en `dev` dio `17 failed`, `40 passed (2.0m)`. Con el cambio, `npm run e2e` dio `57 passed (1.9m)`. Puerta: `verificar: VERDE (109 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Con la config de `dev`, `invernadero.e2e.ts` falla 6 de 6 solo por ese aviso. Con la de la rama pasa 6 de 6, y la suite entera da `57 passed (1.9m)`. Comprobó que el aviso sale de `hayAdaptador()` (`soporte.ts:14`), que sin adaptador `Vista3D` muestra el 2D, y que el patrón está anclado: exige el tipo `warning`, el texto exacto y una ruta de puzzle. Sin bloqueos. Dejó dos notas menores que vienen de #89: las e2e prueban el 2D solo porque la máquina no tiene GPU, y ninguna comprueba que sin adaptador no se ofrezca el 3D.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna de la tabla: no se tocó una pantalla ni hubo prueba unitaria (la prueba son las 17 e2e que fallaban y ahora pasan)
- Issues: no comprobados (`gh api` de issues: «No server is currently available»)
- PR: #97
- Siguiente: fijar el 2D en las e2e de los puzzles (`poliglota.vista3d=2d` o sin `navigator.gpu`), para que den lo mismo en una máquina con GPU, y una e2e que diga que sin adaptador no se ofrece el 3D

## Loop 37 · JUEGO · 2026-12-16
- Qué: una ronda de un nivel en que se pidió ayuda, sin errores, ya no muestra «¡Ronda perfecta!» ni ofrece el desafío. El dominio ya la contaba como no limpia (suma 1); el resultado usaba otra regla (`mistakes === 0 && overPar === 0`) que olvidaba la ayuda. Ahora las dos salen de `isCleanRound` (`frontend/src/core/game.ts`), que usan `masteryGain` y `Results` en `Player.tsx` (con los ejercicios que fueron al repaso).
- Por qué: el parte dio JUEGO (más deuda, 10), sin «Siguiente» de JUEGO pendiente. Directiva §1, punto 1: el README define la ronda limpia como «sin errores, sin pedir ayuda, dentro del par» y dice que una ronda limpia ofrece el desafío. Lo encontré comparando las reglas del README con `core/` y las pantallas.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1753, backend: tests: 277`. Sin el cambio, `npx vitest run src/screens/Rondas.test.tsx -t "pidió ayuda"` → `1 failed` (`expected document not to contain element, found <strong>¡Ronda perfecta!</strong>`). Con el cambio, `npx vitest run src/screens/Rondas.test.tsx src/core/game.test.ts src/screens/Player.test.tsx` → `138 passed`. Puerta: `verificar: VERDE (104 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos. Volvió a la regla vieja y vio fallar la prueba nueva (`1 failed | 18 passed`); comprobó que pedir ayuda y ver la solución entran en `costly`, que `restart` conserva lo mismo para `finish` y `Results`, y axe sin violaciones.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba de pantalla se vio fallar por la razón esperada). El revisor leyó `engineering-code-review` y `accessibility-review`.
- Issues: sin pedidos
- PR: #98
- Siguiente: decidir si una respuesta acertada con ayuda, un reto de Vim sobre el par o un texto bajo la meta deben sumar a la seguidilla que devuelve una vida (hoy suman)

## Loop 38 · CONTENIDO · 2026-12-16
- Qué: `lineFeedback` en los siete ejercicios «¿qué línea falla?» de C que no lo tenían: `printf-y-tipos` (`%d` con un `double`), `decidir-y-repetir` (`if (intentos = 0)`), `arreglos-y-strings` (`intento == clave`), `punteros-y-malloc` (`malloc(strlen(s))`), `structs-y-headers` (el `struct` sin `;`) y los dos de `comportamiento-indefinido` (`i <= 5` y el arreglo local devuelto); 14 textos. Quien marcaba una línea correcta leía solo la explicación general; ahora lee por qué esa línea no es. En el `struct` sin `;`, uno explica que gcc marca el error en `int main`, la línea de abajo. Sin tocar consignas, código, respuestas ni ids. Con esto, los 19 `bug` de C tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Es el «Siguiente» del Loop 34 (`lineFeedback` en los `bug` de C o de JavaScript). Directiva §1, punto 2.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1754, backend: tests: 277`. Recorrido de C (`bug` sin `lineFeedback`): 7 antes, 0 después. Cada texto comprobado con gcc: `gcc -c` del `struct Libro` → `8:1: error: expected ';', identifier or '(' before 'int'`; `sizeof clave` → `8`; `if (intentos = 0)` imprime `quedan 0`. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (108 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó cada índice contra `code`, compiló con `gcc -Wall -Wextra -Wformat=2` (los avisos caen solo en las líneas de las respuestas), vio que fuera de los `lineFeedback` el JSON queda igual y con los bytes de `export_content`. Una nota menor sin cambio: clang marca el `struct` sin `;` en la línea de la respuesta, no en `int main`; el texto nombra a gcc, así que no dice nada falso.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #99
- Siguiente: `lineFeedback` en los `bug` de JavaScript (8)

## Loop 39 · VIM · 2026-12-16
- Qué: `e` y `E` sin más palabras adelante ya no vuelven al punto de partida. Pasaba desde los blancos del final del buffer o con una cuenta que no alcanza. Ahora van al último carácter del buffer, como Vim: `ab    ` con `e` desde la columna 4 da la 5. Con un operador, `de`, `ce` y `2cw` llegan hasta ahí, y desde el último carácter toman ese: `xy ab` con `de` en la `b` da `xy a`. En visual, el cursor queda sobre el salto de línea final. Sin operador, `e` falla igual aunque se haya movido, así que corta la macro como en Vim. `wordEnd` (`frontend/src/vim/text.ts`) devuelve el final del buffer, y `onChar` lo lleva al último carácter fuera de visual.
- Por qué: el parte dio VIM (más deuda, 12). Tomé el «Siguiente» del Loop 33 (`e` al final del buffer). Directiva §1, punto 1: un comando de Vim que no se comporta como Vim.
- Verificación: lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`), por ejemplo `loop.py vim 'ab    ' e --cursor 0,4` → `"cursor": [0, 5]`. Hice una comparación aleatoria de `e`/`E` con cuentas, operadores, `cw`, visual y `.` contra vim. Semilla 7, 1500 casos: de 545 diferencias en `dev` a 0. Semilla 99, 3000 casos: de 1022 a 228, 0 nuevas. De las 228, 188 son artefactos del arnés: `u` deshace la carga del buffer, y `ded` deja un operador a medias. Quedan 40 de antes: `Ve` con el cursor en la última columna y `cw` sobre la última línea vacía. Sin el cambio, `npx vitest run src/vim/engine.test.ts -t "sin más palabras"` → `"ab    " e: expected [ 'ab    ', [ +0, 4 ], 'normal' ] to deeply equal [ 'ab    ', [ +0, 5 ], 'normal' ]`. La fila de la revisión falla con el primer commit (`"ab cd ef\nab   " qqexqj0l@q: expected [ 'a cd ef\nab  ', [ 1, 3 ], 'normal' ]`). Con el cambio, `npx vitest run src/vim/` → `Tests 96 passed (96)`. Línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1754, backend: tests: 277`. Puerta: `verificar: VERDE (142 s)` y `verificar: VERDE (137 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, unos 1880 casos contra vim, con la rama y `dev`). Encontró una regresión en las macros: `e` que se movía hasta el final no fallaba (`ab cd  ` con `qqexq@q@q`: Vim `a c  `, la rama `a c `). La arreglé en el segundo commit, con cuatro filas de vim, y ese commit lo revisé yo. También vio que tres filas de macro ya pasaban en `dev` y que un comentario nombraba una función que no existe; las dos cosas quedaron arregladas. Anotó dos cosas de antes: `ge` al principio del buffer no va a [0,0], y `Ve` no deja el cursor en el salto de línea.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (la revisión encontró la regresión de las macros); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar por la razón esperada); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #100
- Siguiente: `ge` sin palabra anterior va a [0,0] en Vim y el motor no se mueve (`ab  ` con `ege`: Vim [0,0], motor [0,1])

## Loop 40 · META · 2026-12-16
- Qué: `loop.py vim` ya no sale con `error` cuando las teclas dejan a Vim esperando una tecla más (`f`, `t`, `r`, `"`, `@`, `<C-r>` o `<C-v>` en insertar, `:<C-r>`). Devuelve el estado donde quedó esperando, con `"pendiente": true`, como los `pendingKeys` del motor. «pendiente» va también con una cuenta, un registro o un operador sin terminar (`2`, `"a`, `d`). Si un comando se come el `<Cmd>` que lee el estado, el caso se corre otra vez en una pty, tecleado sin `x`, y un temporizador lo lee cuando Vim ya gastó las teclas y espera la siguiente. Si Vim duerme con teclas por leer (`:sleep`, `gs`), vuelve a esperar. Mientras espera el carácter de `r`, Vim finge el modo reemplazar; `ModeChanged` dice el modo de verdad. El camino normal no cambia. LOOP.md §6 lo dice.
- Por qué: el parte dio META (más deuda, 11). Es el «Siguiente» del Loop 29. Hasta ahora, comparar un caso que termina a medias (las filas de `pendingKeys` de `engine.test.ts`, o la comparación aleatoria del Loop 39) daba `error` y había que descartarlo a mano.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1755, backend: tests: 277`. Con el `loop.py` de `dev`, `python3 -m unittest loop.test_loop -k Vim` → `FAILED (failures=1)` (`{'error': 'las teclas quedaron esperando una tecla más …'} != {'texto': 'abc def', 'cursor': [0, 4], 'modo': 'normal', 'pendiente': True}`); con el cambio, `Ran 4 tests … OK` (toda la suite: `Ran 118 tests … OK`). `loop.py vim 'abc def' wf` → `{"texto": "abc def", "modo": "normal", "cursor": [0, 4], "pendiente": true}`; `ix<C-r>` → `"modo": "insert", "cursor": [0, 1], "pendiente": true`. Antes de escribirlo lo probé: con stdin en `/dev/null`, vim sale al ponerse a esperar (rc 1) y el temporizador no corre; con una pty, sí, también tras 3000 teclas. `:!touch` por los dos caminos no creó nada. `loop.py check` → `check: ok`. Puerta: `verificar: VERDE (137 s)` y `verificar: VERDE (139 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: loop
- Revisión: subagente (worktree propio, contra vim 9.1). Corrió 26 casos con `dev` y con la rama: solo cambian los que antes daban `error`. Probó 300 casos seguidos sin perder descriptores, topes sin huérfanos y `-Z` por la pty. Cinco hallazgos, arreglados en el segundo commit con su prueba. El temporizador leía antes de tiempo con `:sleep` o `gs` (`:sleep 300m<CR>xf` daba `abc def`; Vim, `bc def`). «pendiente» no cubría cuenta, registro ni operador. `:<C-r>` ejecutaba la lectura como comando Ex (eso ya pasaba en `dev`). `ix<C-o>r` daba `normal` y no `niI`. Una prueba estaba repetida. El segundo commit lo revisé yo.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `loop.py` de `dev`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #101
- Siguiente: correr las filas de `pendingKeys` de `engine.test.ts` contra `loop.py vim` y ver cuáles difieren de Vim

## Loop 41 · QA · 2026-12-16
- Qué: las e2e de los puzzles con mundo (Laberinto, Invernadero, Fábrica y Carrera) ya no dependen de que la máquina tenga GPU. El fixture `webgpu` de `frontend/e2e/fixtures/prueba.ts` fija lo que la página ve de WebGPU en cada contexto, también en `nuevoDispositivo`. Por omisión es `sin-api`: no hay `navigator.gpu`, y los puzzles muestran el 2D sin preguntar. Como Chrome ya no escribe «No available adapters.», ese aviso sale de `consolaEsperada` (`SIN_GPU` en `playwright.config.ts`). Con `sin-adaptador`, `requestAdapter()` contesta null y cuenta las preguntas. La e2e nueva `vista3d.e2e.ts` lo usa para decir que en los cuatro puzzles con la API y sin adaptador se pregunta, se ve el tablero 2D y no se ofrece el 3D (ni botón, ni cámara, ni lienzo). El README («Pruebas en el navegador») lo explica.
- Por qué: el parte dio QA (más deuda, 10). Es el «Siguiente» del Loop 36. Directiva §1, punto 3. Antes, las e2e probaban el 2D solo porque la máquina no tenía GPU: en una con GPU habrían abierto el 3D, y nada decía qué pasa sin adaptador.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1755, backend: tests: 277`. La e2e nueva con el fixture de `dev`: `5 failed` (`'gpu' in navigator` daba true, y sin el stub nadie contaba pedidos). Con el cambio: `5 passed (8.0s)`. Control positivo: con un adaptador falso (`{}`), el caso de la Fábrica falla porque aparece «Ver en 2D». `npm run e2e` → `62 passed (2.0m)` (57 de antes + 5), sin el permiso `SIN_GPU`. Con la mutación del revisor (Vista3D no dibuja nada sin adaptador), `3 failed, 2 passed`: el Laberinto no tiene `plano`, su tablero es el editor. Puerta: `verificar: VERDE (100 s)` y `verificar: VERDE (101 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Un hallazgo: la e2e no comprobaba que se viera el tablero 2D. Si `Vista3D` devolvía `null` sin adaptador, pasaba `5 passed`. Lo arreglé en el segundo commit, que revisé yo. Probó otras tres mutaciones: sin el `delete` del fixture, con un adaptador `{}` y con `setDisponible(true)`. Las tres fallan. Comprobó que `nuevoDispositivo` y los iframes también quedan sin `gpu`, y que quitar `SIN_GPU` es seguro: `62 passed`, `tsc` limpio.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (el hallazgo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna de la tabla: no se tocó una pantalla ni hubo prueba unitaria (las pruebas son e2e, vistas fallar con el fixture de `dev` y con mutaciones)
- Issues: sin pedidos
- PR: #102
- Siguiente: una e2e del 3D de verdad en una máquina con GPU (`webgpu: 'real'`), que no entre a `npm run e2e` por omisión

## Loop 42 · CONTENIDO · 2026-12-17
- Qué: `lineFeedback` en los ocho ejercicios «¿qué línea falla?» de JavaScript que no lo tenían: `const total` reasignada, `user = {…}` con `const`, `if (status = 'done')`, `if (cart)` con un array vacío, la flecha que devuelve `{ name: name, … }` sin paréntesis, el `map` con llaves y sin `return`, el `getPrice` sin `await` y `Point(1, 2)` sin `new`; 16 textos. Quien marcaba una línea correcta leía solo la explicación general; ahora lee por qué esa línea no es. Sin tocar consignas, código, respuestas ni ids. Con esto, los 16 `bug` de JavaScript tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Es el «Siguiente» del Loop 38 (`lineFeedback` en los `bug` de JavaScript). Directiva §1, punto 2.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1755, backend: tests: 277`. Recorrido de JavaScript (`bug` sin `lineFeedback`): 8 antes, 0 después. Cada texto comprobado con node v22: `total = total - discount` → `TypeError: Assignment to constant variable.`; la flecha → `SyntaxError: Unexpected token ':'` sin imprimir lo de antes (el programa no arranca); el `map` → `[ undefined, undefined ]` y `, `; sin `await` → `"0[object Promise][object Promise]"`; `Point(1, 2)` → `Class constructor Point cannot be invoked without 'new'`. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (116 s)` y `verificar: VERDE (115 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Comprobó las 16 claves contra `code` y `answer`, corrió los ocho programas con node, y vio que sin los `lineFeedback` nuevos el JSON queda igual al de `dev` y con los bytes de `export_content`. Una nota menor: «la condición lo deja entrar siempre» no decía a qué se refería «lo»; quedó «deja entrar al `if` siempre» en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #103
- Siguiente: `lineFeedback` en las demás líneas plausibles de los `bug` de JavaScript (por ejemplo `this.y = y` en `Point`, o el `for…of` y el `return sum` del `total` async)

## Loop 43 · JUEGO · 2026-12-17
- Qué: un examen de certificación reprobado hoy ya no se vuelve a rendir el mismo día al terminar un examen abierto antes en otra pestaña. `applyExam` (`frontend/src/core/game.ts`) no cambia nada si ya se reprobó hoy (`counted: false`), como `applyDaily` con el reto del día, y el cierre dice «Este intento no cuenta» en vez de «¡Aprobaste el examen!» con el enlace para reclamar el certificado.
- Por qué: el parte dio JUEGO (más deuda, 12). Directiva §1, punto 1: el README dice «Si no alcanza, se vuelve a rendir al día siguiente», y el progreso se comparte entre pestañas (`storage` en `state.tsx`), así que el segundo intento aprobaba y volvía a dar XP. No tomé el «Siguiente» del Loop 37: es una decisión de regla que el README no resuelve. Lo encontré comparando las reglas del README con `core/`.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1755, backend: tests: 277`. Sin el cambio, `npx vitest run src/core/certification.test.ts` → `1 failed | 15 passed` (`"passed": true`, `"xp": 200`); la de pantalla → `Unable to find an accessible element with the role "heading" and name "Este intento no cuenta"`. Con el cambio, `npx vitest run src/screens/Certification.test.tsx src/core/certification.test.ts` → `30 passed`. Puerta: `verificar: VERDE (136 s)` y `verificar: VERDE (128 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Revertidos `game.ts` y `Player.tsx`, `2 failed | 28 passed`. Un hallazgo (arreglar): el comentario y el texto prometían también «otro dispositivo», que no se entera a mitad del examen (el servidor se trae al entrar a la cuenta); quedó dicho solo lo que se cumple, en el segundo commit.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las dos pruebas se vieron fallar por la razón esperada). El revisor leyó `engineering-code-review` y `accessibility-review`.
- Issues: sin pedidos
- PR: #104
- Siguiente: que otro dispositivo tampoco cuente un segundo examen el mismo día (traer el progreso del servidor antes de cerrar el examen, o que `mergeExams` no acepte un `passedAt` del día de un reprobado)

## Loop 44 · TERMINAR · 2026-12-17
- Qué: rescate de `loop/44`, una iteración de VIM cuya corrida (2026-12-17, reclamo de las 06:34Z) se cortó después de empujar el cambio. `ge` y `gE` desde la primera palabra (o desde los blancos que la siguen) no se movían; ahora van a [0, 0], como Vim (`bckend_word`). Con una cuenta, llegar a [0, 0] a mitad de una vuelta termina bien, y una vuelta que empieza ahí falla: el cursor queda en [0, 0], se cancela el operador y se corta la macro. En el rescate agregué el caso `" ab"` con `d2ge` que pidió la revisión, y anoté `loop/44 c9569cb RECUPERADO` en `loop/VEREDICTOS.md`.
- Por qué: el parte dio TERMINAR (`loop/44` [VIM] varada, sin fusionar ni veredicto); el turno de la rotación la retomó como lo que dejó a medias la corrida perdida. Directiva §1, punto 1: un comando de Vim que no se comporta como Vim.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1757, backend: tests: 277`. Con el `engine.ts` y `text.ts` de `dev`, `npx vitest run src/vim/engine.test.ts -t "ge sin palabra"` → `1 failed | 91 skipped`; con el cambio, `npx vitest run src/vim/` → `Tests 97 passed (97)`. `loop.py vim --casos` con los 19 casos de la prueba y 7 más (blancos iniciales, líneas vacías, `d5e`, `gEx`) → todos iguales al motor. Con el mutante `if (n === null) return q;` en `text.ts`, el caso nuevo → `1 failed`. Puerta: `PUERTA VERDE · sello guardado` en el commit del veredicto y en el del caso nuevo.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, 69 casos a mano y 1.800 al azar contra `loop.py vim`, 10 mutantes). Sin bloqueos. Un arreglo: sobrevivía el mutante de `text.ts:124` (arreglado con el caso `" ab"` `d2ge`). Fuera del cambio, ya en `dev`: en visual un movimiento fallido no corta la macro (`qqv9ge<Esc>xq$@q`), y `g~`/`gu` sin cambio o `x` en línea vacía no quedan para `.`.
- Modelos: contexto, puerta y cierre: comando; TERMINAR/VIM: la sesión (opus) · high, al primer intento no (un caso agregado tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el motor de `dev` y con el mutante); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #109
- Siguiente: que en visual un movimiento que falla (`v9ge`, `vh` en la columna 0) corte la macro como en Vim, comparado con `loop.py vim`

## Loop 45 · ISSUE · 2026-12-18
- Qué: un enlace «Saltar al contenido» es lo primero que alcanza el Tab en cada pantalla con barra. Solo se ve con el foco, arriba a la izquierda y por encima de la barra y el riel. Con Enter lleva el foco al título de la pantalla (o al `<main>`) y desplaza la página hasta él, sin cambiar la ruta: su `href` es la pantalla actual. La función nueva es `focusMainContent` en `ui/focus.ts`.
- Por qué: el issue #107 del dueño (estudio de UX, WCAG 2.4.1): el primer Tab caía en el logo, y había que pasar el logo más los cinco enlaces de la navegación antes del contenido. Directiva §1, punto 3: la app probada como la usa un jugador.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1758, backend: tests: 277`. Con el `App.tsx` de `dev`, `npx vitest run src/App.test.tsx -t "Saltar al contenido|en el inicio también"` → `2 failed | 28 skipped`; con el cambio, `npx vitest run src/App.test.tsx` → `Tests 30 passed (30)`. Chromium con vite dev, a 1400 y 390 px: el primer Tab desde el principio de la página cae en «Saltar al contenido» (8,8; 182×46) y Enter deja el foco en `H1 Práctica #practica` y en `H1 Aprende a programar jugando`. Puerta: `PUERTA VERDE · sello guardado` en los dos commits del cambio.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos y dos menores, los dos arreglados: `href="#contenido"` no tenía destino y, abierto en otra pestaña, llevaba al inicio (ahora es `hrefFor(route)`); la prueba solo miraba que hubiera algún desplazamiento (ahora exige que llegue al h1).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (dos arreglos tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (las dos pruebas vistas fallar sin el enlace); `.claude/skills/accessibility-review/SKILL.md` (teclado, foco visible, 44 px y axe); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: Refs #107
- PR: #110
- Siguiente: el #108 (PG-4), objetivos de pulsación de 24 px en el Perfil (los botones ‹ › y la casilla)

## Loop 46 · ISSUE · 2026-12-19
- Qué: en el Perfil, los botones ‹ y › del calendario de la racha miden 40×40 px (44×44 con el dedo) en vez de 23×40, y la casilla de «Sonidos» 24×24 en vez de 22×22. Es solo CSS (`styles.css`: `.calendar-nav .small-btn` y `.setting input[type='checkbox']`), más la e2e nueva `e2e/estatico/objetivos.e2e.ts`, que mide en Chromium cada control del Perfil.
- Por qué: el «Siguiente» del Loop 45: el issue #108 del dueño, casilla PG-4 (estudio de UX, WCAG 2.5.8: objetivos de pulsación de menos de 24 px). Directiva §1, punto 3: la app probada como la usa un jugador. Las casillas PG-5 y PG-6 del mismo issue siguen abiertas.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1760, backend: tests: 277`. Sin el cambio de CSS, `npx playwright test --trace off --project=estatico e2e/estatico/objetivos.e2e.ts` → `2 failed` (`"button «Mes anterior» 23×40", "button «Mes siguiente» 23×40", "input «checkbox» 22×22"`, y con el dedo `Expected: >= 44 / Received: 23.3125`); con el cambio → `2 passed`. Puerta: `verificar: VERDE (98 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos ni arreglos: vio la e2e fallar sin el CSS y pasar con él, que los temas no pisan las reglas, y con una sonda más amplia (toda la página, 1280/390/320 px, Perfil vacío, con progreso, con el diálogo de borrar y con cuenta en el proyecto `django`) no quedó ningún control de menos de 24 px. Dos menores: la prueba solo abre el Perfil vacío, y el enlace del certificado mide 26 px de alto.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la e2e vista fallar con las medidas del estudio); `.claude/skills/accessibility-review/SKILL.md` y `.claude/skills/engineering-code-review/SKILL.md` las leyó el revisor.
- Issues: Refs #108
- PR: #111
- Siguiente: que `objetivos.e2e.ts` mida también el Perfil con progreso sembrado (el enlace del certificado, «Destacar», «Comprar»), como `medallas.e2e.ts`

## Loop 47 · ISSUE · 2026-12-19
- Qué: el pie de una respuesta equivocada ya no titula con un «Esa no» seco: el título depende del ejercicio y cambia entre intentos («Casi: esa no es» en opciones y trampas, «Casi: el error está en otra línea» en buscar el error, «Casi: el orden no es ese» al ordenar, «Casi: no es eso» al escribir). La función es `wrongTitle` en `screens/Player.tsx`. El chip «R1» de la barra lleva en su `title` «Rango 1 · ‹título›: N XP».
- Por qué: el issue #108 del dueño, casilla PG-6 (estudio de UX, WCAG 3.3.3). Directiva §1, punto 3: la app probada como la usa un jugador. Vim y mecanografía no llegan a ese título (solo terminan mal al rendirse, «Viste la solución»), así que el ejemplo «Eso pasaría en modo insertar» del issue no aplica. PG-5 sigue abierta.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1760, backend: tests: 277`. Con el `Player.tsx` y el `App.tsx` de `dev`, `npx vitest run src/screens/Player.test.tsx src/App.test.tsx` → `Tests 4 failed | 59 passed (63)` (no encuentra «Casi: esa no es», `wrongTitle is not a function` ×2, el `title` del chip); con el cambio → `Tests 64 passed (64)` tras los arreglos de la revisión. La prueba del punto final (`queryByText('Uy, no')`, que no podía fallar) ahora exige la descripción de acierto del botón Continuar; con «otra.» como respuesta falla. Puerta: `verificar: VERDE (111 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Un arreglo: «Casi: esa línea está bien» era falso en el ejercicio de docker «¿qué línea falla primero?», donde la línea 4 también falla (su `lineFeedback` dice «También falla»); ahora el título no afirma nada de la línea elegida, con su prueba de pantalla. Menores: la prueba del punto final usaba una clase CSS (ahora es por rol); la prueba de títulos recorría vim y typing, que no llegan ahí (quitados). Queda: el `title` del chip no se ve con toque ni teclado; el texto visible «Rango 1» en el teléfono es una decisión de diseño de la barra.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (un texto y dos pruebas tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (las cuatro pruebas vistas fallar con el código de `dev`); `.claude/skills/engineering-code-review/SKILL.md` y `.claude/skills/accessibility-review/SKILL.md` las leyó el revisor.
- Issues: Refs #108
- PR: #112
- Siguiente: que el chip del rango diga «Rango 1» a la vista donde quepa (o lo explique con toque), como pide PG-6 para quien juega en el teléfono
