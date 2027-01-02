# Bitácora del loop

Una entrada por iteración, al final de «Iteraciones», con este formato (el que imprime
`python3 loop/loop.py formato`; `loop.py check` falla si este bloque y el script dicen otra cosa). Se lee
por la cola (`tail -n 60`) o con `grep`, nunca entera. El REPOSO no escribe aquí.

```text
## Loop N · MODO · AAAA-MM-DD   (MODO: REPARAR | TERMINAR | ISSUE | CONTENIDO | JUEGO | VIM | QA | BACKEND | META)
- Qué: …   (en TERMINAR, «rescate de `loop/N`, una iteración de MODO»)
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

L-2 · visto 1 · un `fix` o `input` de SQL cuya línea no es la última acepta la respuesta sin `;` → en psql esa sentencia se pega a la línea siguiente y da `syntax error` (como el `;` de CSS antes de `}`): en las nuevas se acepta sin `;` solo si la línea es la última, y si no, la ayuda dice que termina en `;`. Los viejos que la aceptan (explain-e-indices #11, roles-y-respaldos #11, jefe-produccion #5) se dejaron como están · Loop 361, `verify_l1.py` en psql 16.16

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

## Loop 48 · ISSUE · 2026-12-21
- Qué: con el servidor caído, el Inicio avisa a quien tenía la sesión iniciada en este navegador: «Sin conexión con el servidor: lo que juegues queda en este navegador y se suma a la cuenta de ‹usuario› la próxima vez que abras la app con conexión (o al volver a entrar, si la sesión venció)». El Perfil sin servidor dice lo mismo. Sin cuenta no hay aviso: la app sola es lo normal (un despliegue estático no tiene backend). La sesión que dice el servidor se recuerda en `poliglota:cuenta:v1` (`loadLastAccount`/`saveLastAccount` en `core/storage.ts`, `lastAccount` en `state.tsx`), fuera de `Progress`.
- Por qué: el issue #108 del dueño, casilla PG-5 (estudio de UX): «con el servidor caído no hay aviso visible en el Inicio (solo en Ranking)». Directiva §1, punto 3. El resto de PG-5 no es un cambio: la consola anota el 404/502 de `/api/auth/me/` porque así sabe la app que está sola (ya documentado en `playwright.config.ts`, `consolaEsperada`), solo se empaquetan las 3 fuentes de Atlas (`redesign.css`; los otros 6 paquetes `@fontsource` quedaron sin uso al borrar los temas) y los ≈21 MB del build son Pyodide (13 MB), que se baja solo al correr Python. Quedó dicho en el issue.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1763, backend: tests: 277`. Sin el cambio, `npx vitest run src/screens/Home.test.tsx` → `Tests 1 failed | 9 passed (10)` (`Unable to find role="status" and name /Sin conexión con el servidor/`); con el cambio y tras la revisión, `npx vitest run src/screens/Home.test.tsx src/screens/Profile.test.tsx src/App.test.tsx` → `Tests 48 passed (48)`. Mutantes de la condición del aviso: sin `!checking && !online` → `2 failed | 11 passed (13)`; sin `!checking` → `1 failed | 12 passed (13)`. Chromium con `vite preview` a 1280 (claro) y 390 px (claro y oscuro): el aviso se ve arriba, axe `color-contrast` sin faltas, `scrollWidth` igual al ancho. `loop.py puerta` → `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Pidió cambios, todos arreglados en el segundo commit: el texto prometía «se sube cuando vuelva», falso con la sesión vencida y sin recargar (la app pregunta por el servidor una sola vez); el Perfil decía lo contrario; dos mutantes de la condición sobrevivían; un nombre largo sin espacios desbordaba; el `aria-label` repetía el texto. Queda menor: las pruebas de ausencia esperan con un `setTimeout 0` (el `fetch` falso falla sin esperar, así que alcanza).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (texto, Perfil y tres pruebas tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba del aviso vista fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` (contraste, 390 px, `role=status`) y `.claude/skills/engineering-code-review/SKILL.md` las leyó el revisor.
- Issues: Refs #108
- PR: #113
- Siguiente: que la app vuelva a preguntar por el servidor al recuperar la conexión (evento `online` o al volver a la pestaña), para que lo jugado se suba sin recargar

## Loop 49 · ISSUE · 2026-12-21
- Qué: en escritorio, la bienvenida de la primera vez ya no se come la pantalla: el titular va a `clamp(2.6rem, 4vw, 3.9rem)` (antes 5.3rem, ahora en 2 líneas en vez de 3), el relleno vertical a `clamp(24px, 2.4vw, 36px)` sin el alto mínimo de 365 px, y la mascota a 150 px (antes 220). El héroe termina en y≈369 a 1280×720 (antes 548) y «¿Por dónde empiezas?», «Seguir el camino recomendado» y la primera fila de pistas se ven sin desplazar. Solo CSS de la bienvenida (`redesign.css`); el héroe de quien vuelve no cambia. Más la e2e nueva `e2e/estatico/portada.e2e.ts`.
- Por qué: el issue #106 del dueño (PG-2 del estudio de UX): el héroe ocupaba ≈70 % de la primera pantalla y las tarjetas de las pistas quedaban bajo el pliegue. Directiva §1, punto 3: la app probada como la usa un jugador. Se tomó la primera opción del issue (reducir el héroe a ≈50 %); la otra («Seguir el camino recomendado» como CTA único del héroe) toca el flujo de #105 y queda para él.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1770, backend: tests: 277`. Con el `redesign.css` de `dev`, `npx playwright test --trace off --project=estatico e2e/estatico/portada.e2e.ts` → `4 failed` (el borde del héroe en `548.125` a 1280×720 y 1280×800, `540.27` a 1366×657 y `552.64` a 1440×900, contra un tope del 55 % del alto); con el cambio → `4 passed`. Toda la e2e estática con el primer commit: `62 passed (1.7m)`; con el segundo, `portada`, `temas` y `movil`: `14 passed`. Chromium a 1280×720, 1440×900 (oscuro), 1024×768, 800×900 y 390×844: sin desborde horizontal (`scrollWidth` igual al ancho), capturas revisadas. Puerta: `verificar: VERDE (124 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos; midió 12 tamaños en claro y oscuro (de 360×740 a 2560×1440): el titular no desborda, el lienzo del fondo de caracteres calza con el héroe más bajo, el foco de «Empezar» queda entero y el héroe de quien vuelve no cambia. Tres menores, arreglados en el segundo commit: el nombre de la prueba decía «la mitad» y mide el 55 %; el caso 1920×1080 pasaba también sin el cambio (ahora es 1366×657, la ventana de una pantalla de 1366×768, que obligó a bajar el relleno); una regla móvil `min-height: 0` quedó muerta y se borró.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (relleno y prueba tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la e2e vista fallar con el CSS de `dev`); `.claude/skills/accessibility-review/SKILL.md` (390 px, oscuro, foco, desborde) y `.claude/skills/engineering-code-review/SKILL.md` las leyó el revisor.
- Issues: Refs #106
- PR: #114
- Siguiente: el #105 (PG-1): que «Empezar» del héroe lleve directo a la primera lección de la pista recomendada con la meta «Normal», y el botón de la lección diga «Ir a los ejercicios»

## Loop 50 · ISSUE · 2026-12-21
- Qué: la primera vez, «Empezar» del héroe lleva directo a la lección del primer nivel de Mecanografía (la primera pista del camino recomendado), con la meta «Normal» del progreso nuevo, y marca la bienvenida como vista; al lado dice «Parte por Mecanografía, la primera del camino.». El botón de la lección pasa de «Empezar» a «Ir a los ejercicios» («Enfrentar al jefe» no cambia). La primera pregunta queda a dos clics en vez de cinco. Quien quiere otra pista la sigue eligiendo en la bienvenida, debajo. La función nueva es `StartButton` en `screens/Home.tsx`; más la e2e `e2e/estatico/empezar.e2e.ts`.
- Por qué: el «Siguiente» del Loop 49: el issue #105 del dueño (PG-1 del estudio de UX, WCAG 3.2.4): cinco clics y tres pantallas antes de la primera pregunta, y dos «Empezar» que significaban cosas distintas. Directiva §1, punto 3. La parte «mover la elección de meta al Perfil» quedó a medias a propósito: el Perfil ya la tenía, el camino principal ya no la pregunta y la bienvenida la sigue ofreciendo a quien elige otra pista (provisional, dicho en el issue).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1770, backend: tests: 277`. Con el código de `dev`, `npx vitest run src/screens/Home.test.tsx src/screens/Player.test.tsx -t "primera vez|abre con la lección"` → `Tests 2 failed | 1 passed | 45 skipped (48)` (no encuentra «Parte por Mecanografía…» ni el botón «Ir a los ejercicios»); con el cambio, `npx vitest run` → `Test Files 103 passed (103)`, `Tests 1771 passed (1771)`. La e2e nueva con el `Home.tsx` de `dev` → `element(s) not found`; con el cambio → `1 passed`. `portada.e2e.ts` a 1366×657 salió roja con el texto largo («…del camino recomendado.», borde del héroe en `371.2` contra `361.35`) y se acortó: `4 passed`. Puerta: `verificar: VERDE (120 s)` y `verificar: VERDE (126 s)`, `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; Chromium real: el hash queda en `#nivel-mecanografia--postura`, el foco en «Ir a los ejercicios»). Sin bloqueos; cuatro menores, tres arreglados en el segundo commit: el héroe aún decía «Elige una pista»; un comentario de `Home.tsx` y dos párrafos de `docs/DISEÑO.md` desactualizados; ninguna e2e pasaba por el «Empezar» del héroe (ahora `empezar.e2e.ts`). Queda: el aserto `dailyGoal === 50` y la prueba de «elegir otra pista» pasan también sin el cambio (son guardas), y la meta en la bienvenida, para que el dueño confirme.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (texto acortado por la portada y tres arreglos tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar con el código de `dev`); `.claude/skills/accessibility-review/SKILL.md` y `.claude/skills/engineering-code-review/SKILL.md` las leyó el revisor.
- Issues: Refs #105
- PR: #115
- Siguiente: que la bienvenida deje de preguntar la meta diaria al elegir otra pista (queda en el Perfil), si el dueño lo confirma en el #105

## Loop 51 · CONTENIDO · 2026-12-21
- Qué: `lineFeedback` en las demás líneas plausibles de diez ejercicios «¿qué línea falla?» de JavaScript: las declaraciones iniciales (`const total`, `const user`, `let status`, `makeCounter`, el `user` sin `address`), el `for…of` y el `return sum` del `total` async, la llamada `readData()`, `this.y = y` en `Point`, `new Cart()` y el cuerpo de `greet`; 12 textos. Quien marcaba una de esas líneas leía solo la explicación general; ahora lee por qué esa línea no es. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 27). Es el «Siguiente» del Loop 42 (`lineFeedback` en las demás líneas plausibles de los `bug` de JavaScript). Directiva §1, punto 2.
- Verificación: `loop.py puerta --base` en `dev`: `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1771, backend: tests: 277`. Cada texto comprobado con node v22: `total = total - discount` → `TypeError: Assignment to constant variable.` sin llegar al `console.log`; el `total` async → `"0[object Promise][object Promise]"`; `await` fuera de `async` → `SyntaxError: await is only valid in async functions…` sin imprimir lo de antes; `new Cart()` → `CREADO []` y después `ReferenceError: items is not defined`; `user.address` → `undefined` y `TypeError: Cannot destructure property 'city'…`. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (120 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos: corrió los diez programas con node 22 (también el `import` sin llaves como ESM), revisó los 45 `lineFeedback` de los `bug` de JavaScript (ninguno fuera de rango, en la respuesta ni en una línea vacía o una `}`), `npx vitest run src/content` → 101 passed y `manage.py test content` → OK.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high, al primer intento sí
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #116

## Loop 52 · VIM · 2026-12-21
- Qué: `c`, `d` e `y` con `h`/`Left` en la columna 0, `l`/`Right`/`<Space>` en una línea vacía o `w`/`W` al final del buffer ya no se cancelan: corren sobre un rango vacío, como Vim (`nv_left`, `nv_right` y `nv_wordcmd` no limpian el operador). `cw`, `cW` y `2cw` en la última línea vacía (o en un buffer vacío), `cl` en una línea vacía y `ch` en la columna 0 entran a insertar; `dh` en la columna 0 no corta la macro; `yw` en la última línea vacía copia nada. Un `d` o un `c` sobre nada no toca los registros (`op_delete` sale antes con `oap->empty`), así que `x` en una línea vacía ya no vacía lo copiado. Sin operador siguen fallando; `b`, `j` y los demás operadores (`gU`, `>`…) quedan como estaban. `EMPTY_OK` y `motionRange` en `frontend/src/vim/engine.ts`.
- Por qué: el parte dio VIM (más deuda, 26). No tomé el «Siguiente» del Loop 39: el Loop 44 ya llevó `ge` a [0, 0]. Lo encontré comparando con `loop.py vim` los casos que el Loop 39 dejó abiertos («`cw` sobre la última línea vacía»). Directiva §1, punto 1: un comando de Vim que no se comporta como Vim.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1771, backend: tests: 277`. Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`), por ejemplo `ab\n` con `GcwX<Esc>` → `"texto": "ab\nX"`. Sin el cambio, `npx vitest run src/vim/engine.test.ts -t "operan sobre nada"` → `"ab\n" GcwX<Esc>: expected [ 'ab\n', [ 1, +0 ], 'normal' ] to deeply equal [ 'ab\nX', [ 1, +0 ], 'normal' ]`; con el cambio, `npx vitest run src/vim/` → `Tests 98 passed (98)`. 500 casos al azar (`c`/`d`/`y` con cuentas, `h`/`l`/`w`/`W`/`e`/`b`/flechas, `.`, `p`, `P`, `u` y macros) contra vim: 102 diferencias en `dev`, 51 en la rama, 0 nuevas (las que quedan son casi todas del arnés: `u` deshace la carga del buffer). Las seis filas de registros, contra vim: `casos 10 diferencias 0`. Puerta: `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, motor de la rama y de `dev` contra vim). Un bloqueo: el rango vacío llegaba a `store` y `d`/`c` sobre nada vaciaban el registro (`ab\n` `yyjxP`: vim `ab\nab\n`, rama `ab\n`); arreglado en el segundo commit con seis filas de vim, que revisé yo. También vio que la fila `yhP` pasaba sin el cambio (salió). Quedan, de antes: `.` no repite un `d` vacío ni deja un paso de deshacer (`abc\nabc` `x0dhj.`: vim `ac\nabc`); `<BS>` y `<Space>` sin `whichwrap` (`c<BS>` en la columna 0, `d<Space>` en una línea vacía del medio); `gU` y `>` con `h` en la columna 0 siguen cancelando.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (el registro, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #117
- Siguiente: que `.` repita un `d` vacío y que deje su paso de deshacer, como Vim (`abc\nabc` desde [0, 1] con `x0dhj.` → `ac\nabc`)

## Loop 53 · QA · 2026-12-21
- Qué: las e2e vuelven a verde en `dev`. `Nivel.empezar()` (`frontend/e2e/paginas/Nivel.ts`) entra a los ejercicios por cualquiera de los tres botones que muestra `Player.tsx`: «Ir a los ejercicios» (la lección), «Enfrentar al jefe» (un jefe) y «Empezar la ronda» (la portada de las rondas 2 y 3, que abre un nivel ya jugado), con el texto exacto.
- Por qué: el parte dio QA (más deuda, 24). Directiva §1, punto 3. Al correr `npm run e2e` en `dev` antes del recorrido salió `2 failed, 67 passed (2.1m)`: las dos «Atlas en light/dark: axe sin faltas y sin scroll horizontal en 360 px» se cortaban en `Nivel.ts:27` buscando «Ir a los ejercicios». El Loop 50 cambió el botón buscado desde «Empezar», que encontraba «Empezar la ronda» por subcadena; la «partida» de `temas.e2e.ts` abre `hjkl`, ya jugado en la siembra, que llega a la ronda 3 («Dominar»). La app estaba bien: lo roto era la prueba, que no entra a la puerta. No tomé el «Siguiente» del Loop 41: pide una máquina con GPU.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1772, backend: tests: 277`. En `dev`, `npx playwright test e2e/estatico/temas.e2e.ts` → `TimeoutError: locator.click … getByRole('button', { name: 'Ir a los ejercicios' })`, con `button "Empezar la ronda"` en la página. Con el cambio, `temas.e2e.ts` → `6 passed (17.8s)` y `npm run e2e` → `69 passed (2.1m)`. Puerta: `PUERTA VERDE · sello guardado`.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktrees propios de la rama y de `dev`). Sin bloqueos. En `dev`, `2 failed, 4 passed` por esa causa; en la rama, la suite entera `69 passed`. Comprobó que los tres textos salen de ramas de `Player.tsx` que se excluyen (nunca dos botones a la vez) y que la regex anclada no toma «Empezar el intento» ni «Empezar de nuevo». Dos notas menores: `empezar()` ya no vigila en qué fase abre el nivel (lo fijan `empezar.e2e.ts` y `medallas.e2e.ts`), y el comentario de `PARTIDA` en `temas.e2e.ts` no dice que `hjkl` también está jugado.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna de la tabla: no se tocó una pantalla (la prueba son las dos e2e que fallaban y ahora pasan)
- Issues: sin pedidos
- PR: #118
- Siguiente: que `empezar(titulo, boton?)` reciba el botón esperado, para que las e2e vigilen en qué fase abre cada nivel

## Loop 54 · JUEGO · 2026-12-21
- Qué: sin cambio de código. Comparé las reglas del README con `frontend/src/core/` y no encontré diferencias: monedas (`coins.ts`: 1 por estrella de nivel no saltado y de puzzle, 5 por misión, 10 por grado), XP de puzzles (`puzzleValue`: de 10 a 50, la diferencia al mejorar), talleres (5 por paso, 20 y 40 al terminar), la prueba para saltar mundos (un error como máximo), medallas (todos los mundos tienen jefe, así que la épica no sale gratis con el oro), misiones (10 XP, XP doble en 3 partidas, tope 30, insignia con 30), protectores (cada 7 días) y recuperar la racha (`repairOffer` con las mismas cuentas que `advanceStreak`). Abrí el issue #119 con la regla que el README no resuelve: un segundo dispositivo que aprueba el examen el mismo día de un reprobado.
- Por qué: el parte dio JUEGO (más deuda, 22). No tomé el «Siguiente» del Loop 43: el arreglo que propone (que `mergeExams` no acepte un `passedAt` del día de un reprobado) le quitaría un aprobado legítimo a quien aprueba en la mañana y reprueba en la tarde en otro dispositivo sin conexión, porque el registro no guarda el orden. LOOP.md §6: si no está claro cuál tiene razón, un issue `loop:necesita-humano` en vez de elegir.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1772, backend: tests: 277`. Lectura de `coins.ts`, `medals.ts`, `exams.ts`, `streakRepair.ts`, `quests.ts`, `workshops.ts` y `applyPuzzle`/`applyPlacement`/`advanceStreak` de `game.ts` contra las secciones «Racha», «Misiones del día», «Puzzles», «Monedas y tienda», «Talleres», «Certificación» y «Saltar lo que ya sabes» del README. Jefes por mundo en las 33 semillas: ningún mundo sin jefe. Issue: `gh api …/issues` → `119`, con `loop:necesita-humano`.
- Rinde: nada
- Revisión: propia: no hay diff de código que revisar; la entrada y el issue los releí contra el código citado.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí
- Skills: ninguna (sin cambio de código, no hubo prueba que escribir)
- Issues: Refs #119
- PR: #120

## Loop 55 · BACKEND · 2026-12-21
- Qué: sin cambio de código. Comparé el contrato del progreso: los topes del servidor (`backend/progress/validation.py`: `freezes` 0 a 2, `boosts` 30, `review` y `learned` 5.000, `puzzles` 500, `ability` ±4) con los del cliente (`MAX_FREEZES = 2`, `MAX_BOOSTS`, `MAX_REVIEW_ITEMS = 2000`, `pruneLearned` a 60 días y 2.000, 68 puzzles en el catálogo), y el guardado de `state.tsx` con lo que documenta `backend/README.md`: un 429 o un error deja «no se pudo guardar; se reintenta con el próximo cambio», como dice el perfil. No encontré diferencias.
- Por qué: el parte dio BACKEND (más deuda, 20; JUEGO cedió por seco). No tomé el «Siguiente» del Loop 35: medir contra `postgres:18-alpine` necesita Docker, y en esta máquina `docker pull` responde `failed to connect to the docker API at unix:///var/run/docker.sock`.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1772, backend: tests: 277`. Lectura de `validate_progress` y sus `MAX_*` contra `core/game.ts`, `core/review.ts`, `core/quests.ts` y `core/ability.ts`; `useEffect` de subida en `state.tsx` y `request`/`fail` en `api.ts` contra la tabla de `PUT /api/progress/` del README del backend.
- Rinde: nada
- Revisión: propia: no hay diff de código; la entrada la releí contra los archivos citados.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · medium, al primer intento sí
- Skills: ninguna (sin cambio de código)
- Issues: sin pedidos
- PR: #121
- Siguiente: medir el recorrido del Loop 35 contra `postgres:18-alpine` en una máquina con Docker

## Loop 56 · META · 2026-12-21
- Qué: las órdenes del loop bajan dev con su refspec entero. `traer_dev()` (`loop/loop.py`) hace `git fetch origin +refs/heads/dev:refs/remotes/origin/dev` en `fusionada`, `cierre`, `reclamar` y el parte, y `fusionada` trae `loop/N` también con refspec. Lo mismo en `loop/entorno.sh`, en el aviso de «entorno incompleto», en el paso 0 de la skill `iteracion` y en el paso 1 del agente `revisor-loop`. En la nube el repo llega con `git clone --depth 1` de master: `remote.origin.fetch` trae solo master, y `git fetch origin dev` deja `origin/dev` donde estaba (o sin crear).
- Por qué: el parte dio META (dos iteraciones seguidas sin valor). Medí con `loop.py salud` (`Rinde` de las últimas 10: `… evidencia nada nada`) y con lo que tropezó esta misma corrida: `loop.py fusionada 51` dijo «NO está en dev (3b7acbe34)» justo después de fusionar el #116, y el paso 0 de la skill falló con `fatal: git checkout: --detach does not take a path argument 'origin/dev'`. No tomé el «Siguiente» del Loop 40: este rompía las órdenes que deciden el turno.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 118, frontend: tests: 1772, backend: tests: 277`. La prueba nueva `ClonDeUnaRamaTest` (clon con `remote.origin.fetch` solo de master, merge empujado desde otro clon): sin el cambio, `AssertionError: 1 != 0 : loop/5: NO está en dev (f59fb0999)`; con él, `python3 -m unittest loop.test_loop` → `Ran 119 tests … OK`. `loop.py check` → `check: ok`. Puerta: `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos: sin el cambio la prueba falla con el síntoma del Loop 51; reprodujo el problema con `git clone --depth 1 --single-branch` (git 2.43.0: `origin/dev=2a75ee9 FETCH_HEAD=9b8136e`) y comprobó que el `+` solo escribe `refs/remotes/origin/*`. Dos hallazgos: el agente revisor tenía el mismo `fetch` sin refspec (arreglado en el segundo commit, que revisé yo) y `loop/PROMPT.md` también, en su paso 1; ese no lo toqué porque es el prompt de la tarea programada (§10): la skill lo corrige en su paso 0, y el PR #122 se lo deja al dueño.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (el agente revisor, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #122
- Siguiente: el paso 1 de `loop/PROMPT.md` con el mismo refspec, si el dueño lo aprueba al volver a pegar el prompt

## Loop 57 · CONTENIDO · 2026-12-21
- Qué: `lineFeedback` en los 15 ejercicios «¿qué línea no compila?» de TypeScript que no lo tenían; 24 textos. Quien marca una línea que compila (la otra asignación, la otra llamada, la firma válida, la comprobación con `typeof` que no basta, la llamada a `fail`) lee por qué esa no es. Sin tocar consignas, código, respuestas ni ids. Con esto, los 21 `bug` de TypeScript tienen `lineFeedback`.
- Por qué: el parte dio CONTENIDO (más deuda, 18; cedieron JUEGO y BACKEND, secos). Recorrí las 33 semillas: todas las opciones de `choice` tienen `feedback`, y los `bug` sin `lineFeedback` quedan en Rust (48 de 74) y TypeScript (15 de 21). Seguí con TypeScript, después de JavaScript en el Loop 51. Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1772, backend: tests: 277`. Cada programa compilado con `tsc --ignoreConfig --strict --noEmit` (TypeScript 6.0.3): un solo error en cada uno, en la línea de la respuesta (por ejemplo `TS7006 Parameter 'name' implicitly has an 'any' type` en la 0 de `greet`; en el de `fail`, `TS18048 'n' is possibly 'undefined'` en la 7, como dice su consigna). `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (141 s)` y `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos: comparó campo por campo con `dev` (solo cambia `lineFeedback`), compiló los 15 programas (un solo error, siempre en `answer`) y comprobó cada afirmación de tipos. Dos menores en el ejercicio de `fail`: «mientras `fail` devuelva `void`» confundía (nunca vuelve: lo que importa es la firma), y la llamada `fail('falta n')`, la distracción más probable, no tenía texto. Los dos arreglados en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (dos textos tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #123
- Siguiente: `lineFeedback` en los `bug` de Rust (48 de 74 sin él), un mundo por iteración

## Loop 58 · VIM · 2026-12-21
- Qué: un `d` sobre nada cuenta como cambio, como en Vim. `x` en una línea vacía, `X` o `dh` en la columna 0 y `dw` en la última línea vacía (movimientos exclusivos) quedan para `.` y dejan un paso de deshacer vacío (`u_save_cursor` en `op_delete`), así que el `u` siguiente no deshace lo de antes. `D`, `d$`, `de` o `diW` en una línea vacía (inclusivos) quedan para `.` pero no dejan paso de deshacer (`op_delete` sale antes de `u_save`). Antes `.` repetía el cambio anterior. `emptyDelete` en `frontend/src/vim/engine.ts`.
- Por qué: el parte dio VIM (más deuda, 12). Es el «Siguiente» del Loop 52 (que `.` repita un `d` vacío y que deje su paso de deshacer), que encontró su revisor. Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1772, backend: tests: 277`. Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): 28 casos a mano, `diferencias 0`. Sin el cambio, `npx vitest run src/vim/engine.test.ts -t "sobre nada cuenta"` → `"abc\nabc" x0dhj.: expected [ 'ac\nbc', [ 1, +0 ], 'normal' ] to deeply equal [ 'ac\nabc', [ 1, +0 ], 'normal' ]`; con él, `npx vitest run src/vim/` → `Tests 99 passed (99)`. 500 secuencias al azar (`x`, `X`, `dh`, `dl`, `dw`, `.`, `u`, `<C-r>`, `p`, macros) contra vim: 55 diferencias en `dev`, 54 en la rama; la que el primer commit agregaba (un `u` dentro de una macro repetida) desapareció con el segundo. Puerta: `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktrees de la rama y de `dev`, unos 85 casos contra vim). Un hallazgo (arreglar): el primer commit dejaba paso de deshacer también con un `d` inclusivo sobre una línea vacía (`ab\n\ncd` `xjDu`: vim `ab\n\ncd`, rama `b\n\ncd`); arreglado en el segundo commit con cuatro filas, que revisé yo. Las 10 filas del primer commit fallan en `dev`. Quedan, de antes: un `c` vacío (`cl<Esc>`, `s<Esc>`, `C<Esc>` en una línea vacía) tampoco deja su paso de deshacer; `:normal x` en una línea vacía, ídem; `vd` en la última línea vacía no cuenta; `u` después de `3@a` deshace solo el último cambio.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (el `d` inclusivo, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `engine.ts` de `dev`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #125
- Siguiente: que un `c` vacío (`cl<Esc>`, `s<Esc>` o `C<Esc>` en una línea vacía) deje su paso de deshacer, como Vim (`ab\n` `xGcl<Esc>u` → `b\n`)

## Loop 59 · QA · 2026-12-21
- Qué: `Nivel.empezar(titulo, boton?)` (`frontend/e2e/paginas/Nivel.ts`) recibe el botón esperado («Ir a los ejercicios» por omisión, «Enfrentar al jefe» o «Empezar la ronda») y lo busca con el texto exacto. Las e2e vuelven a vigilar en qué fase abre cada nivel: si uno nuevo abriera en la ronda 3, la prueba lo dice. La partida de `temas.e2e.ts` pide «Empezar la ronda», y el comentario de `PARTIDA` dice por qué (la siembra deja jugados `modos` y `hjkl`).
- Por qué: el parte dio QA (más deuda, 12). Es el «Siguiente» del Loop 53 (que `empezar(titulo, boton?)` reciba el botón esperado), y la nota de su revisión sobre el comentario de `PARTIDA`. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1773, backend: tests: 277`. `npm run e2e` → `69 passed (2.1m)`. Con la partida de `temas.e2e.ts` sin el botón (el de omisión) → `1 failed`, `waiting for getByRole('button', { name: 'Ir a los ejercicios', exact: true })`; con «Empezar la ronda», `temas.e2e.ts` → `6 passed (17.9s)`. Puerta: `verificar: VERDE (142 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos: `69 passed (2.1m)` y `tsc --noEmit` en la rama; los 11 llamadores sin botón abren el primer nivel de su pista sin progreso sembrado (lección de la ronda 1), y `hjkl` con `mastery` 2 por omisión abre en la ronda 3. Dos mutaciones (el botón equivocado en `temas.e2e.ts` y en `teclado.e2e.ts`) → `2 failed`; con la regex de antes, las dos pasaban. Menor: ningún llamador usa «Enfrentar al jefe».
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna de la tabla: no se tocó una pantalla (la prueba es la e2e que falla con el botón equivocado)
- Issues: sin pedidos
- PR: #126

## Loop 60 · CONTENIDO · 2026-12-21
- Qué: `lineFeedback` en los cinco ejercicios «¿qué línea no compila?» del primer mundo de Rust (Primeros pasos); 12 textos. Quien marca una línea que compila (las declaraciones de `a`, `b` y `lives`, los `println!`, la llamada a `double` o a `greet`) lee por qué esa no es; en el del punto y coma, el de la firma explica que rustc la subraya pero lo que se corrige es el `;`. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9). Es el «Siguiente» del Loop 57 (`lineFeedback` en los `bug` de Rust, un mundo por iteración). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1773, backend: tests: 277`. Cada programa con `rustc --edition 2021` (1.97.0): un solo error, en la línea de la respuesta (`3 positional arguments in format string, but there are 2 arguments`, `E0384`, `this arithmetic operation will overflow`, `expected one of ':', '@', or '|'`); en el del punto y coma, `E0308` con el subrayado en `-> i32` (línea 0) y `help: remove this semicolon` en la 1. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (130 s)` y `verificar: VERDE (123 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos: compiló cada programa tal cual y corregido (corregir la firma en vez del `;` tampoco compila: `E0277`), y pasó `check_data('bug', …)` por los 74 `bug` de Rust. Una sugerencia menor: el texto de `let lives = 3;` no decía que el arreglo va ahí; quedó «Ahí va el arreglo (`let mut lives`), pero sin `mut` esta línea compila…», como el de E0596 del mundo del préstamo, en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (un texto tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #127
- Siguiente: `lineFeedback` en los `bug` del segundo mundo de Rust (Control de flujo, 8 sin él)

## Loop 61 · VIM · 2026-12-21
- Qué: un `c` que no cambia nada deja igual su paso de deshacer, como en Vim. `cl`, `s`, `C`, `c$`, `cw`, `ch`, `2cl`, `cc`, `S`, `vc` o `Vc` en una línea vacía, salidos con `<Esc>` sin escribir, dejan un paso vacío, y el `u` siguiente lo deshace a él y no el cambio de antes. También por `:normal` y `:g … norm` (con el cursor del primer paso de adentro). `i<Esc>` y `a<Esc>` siguen sin dejarlo. `changeUndo` en `startInsert` y `runCmdline` de `frontend/src/vim/engine.ts`.
- Por qué: el parte dio VIM (más deuda, 6; JUEGO seco cedió). Es el «Siguiente» del Loop 58 (que un `c` vacío deje su paso de deshacer). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1773, backend: tests: 277`. Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): `ab\n` `xGcl<Esc>u` → `b\n` [1,0], y así cada caso de la prueba. Sin el cambio, `npx vitest run src/vim/engine.test.ts -t "un c que no cambia"` → `"ab\n" xGcl<Esc>u: expected [ 'ab\n', [ +0, +0 ], 'normal' ] to deeply equal [ 'b\n', [ 1, +0 ], 'normal' ]`; con él, `npx vitest run src/vim/` → `Tests 100 passed (100)`. Al azar contra vim (900 secuencias de `c`, `x`, `.`, `u`, `<C-r>`, `dd`, `o` y `:norm`, con tres cambios reales delante para que `u` no pase del principio): 48 diferencias en `dev`, 18 con el primer commit, 12 en la rama, ninguna nueva. Puerta: `verificar: VERDE (116 s)` y `verificar: VERDE (123 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, 47 casos contra vim: 17 pasan en `dev`, 40 en la rama, sin regresiones). Un hallazgo (arreglar): por `:normal` el paso vacío se perdía (`x:norm Gcl<CR>u`); arreglado en el segundo commit, con cinco filas, que revisé yo. Uno menor, de antes: una inserción sin `c` que escribe y borra (`xGia<BS><Esc>u`) no deja su paso.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (`:normal`, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `engine.ts` de `dev`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #128
- Siguiente: que una inserción que escribe y borra (`ia<BS><Esc>`) deje su paso de deshacer aunque el texto quede igual, como Vim (`ab\n` `xGia<BS><Esc>u` → `b\n`)

## Loop 62 · BACKEND · 2026-12-22
- Qué: una prueba nueva, `test_every_character_the_database_joins_shares_the_count` (`backend/accounts/tests.py`), pasa cada carácter de U+0001 a U+2FFFF (sin sustitutos) por `UPPER()` de la base de las pruebas. Exige que dos caracteres que la base iguala den la misma clave de `_login_key`, y que `UPPER()` no cambie el largo. En SQLite pliega solo ASCII; con `POSTGRES_HOST` mide el PostgreSQL de verdad. El README del backend («Límites») lo dice, y el comentario de «ß» dice que depende de la libc.
- Por qué: el parte dio BACKEND (más deuda, 7; JUEGO seco cedió). Es el «Siguiente» del Loop 55 (medir el recorrido del Loop 35 contra `postgres:18-alpine`). Esta vez hubo Docker: `dockerd` temporal y la imagen desde `mirror.gcr.io`, porque Docker Hub respondió `429 Too Many Requests`. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1774, backend: tests: 277`. Base `PostgreSQL 18.7 on x86_64-pc-linux-musl`, `datlocprovider c`, `datctype en_US.utf8`; ahí `upper('straße')` da `STRAẞE`. Recorrido: 193.177 clases de `UPPER()`; `_fold` separa 0 y junta de más 73. De esas 73, 43 son entre nombres que el registro acepta: letras recientes que musl no pliega, como Ⱟ/ⱟ, Ꟁ/ꟁ y Vithkuqi. Con `POSTGRES_HOST`, `manage.py test accounts` da `Ran 33 tests … OK`. Con el contador cambiado a `lower()`, la prueba nueva contra pg18 da `Lists differ: ['U+0049 y U+0131', 'U+0053 y U+017F', …] != []`; en SQLite pasa. Puerta: `verificar: VERDE (135 s)` y `verificar: VERDE (133 s)`, `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Sin bloqueos. Corrió mutantes contra pg18: con `lower()` y con `upper()` la prueba falla, y con una reescritura equivalente pasa. Dos menores. Uno: en la puerta (SQLite) la prueba no cuida nada; el comentario y el README lo dicen. Dos: el comentario de «ß» decía «nunca 'SS'», y con ICU sí lo es; arreglado en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento no (el comentario de «ß», tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar contra pg18 con el contador en `lower()`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #129
- Siguiente: que la puerta o un CI corran `manage.py test accounts` contra `postgres:18-alpine`, para que la prueba del plegado cuide algo sin una corrida a mano

## Loop 63 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los ocho ejercicios «¿qué línea no compila?» del segundo mundo de Rust (Control de flujo: `if-expresion`, `bucles`, `match-numeros`); 30 textos. Quien marca una línea que compila (las declaraciones, la rama que fija el tipo, los brazos que están, los `println!`) lee por qué esa no es; en el `match` sin `_`, el brazo del `2` dice que ahí va el arreglo pero rustc marca el `match`. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9; JUEGO seco cedió). Es el «Siguiente» del Loop 60 (`lineFeedback` en los `bug` del segundo mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1774, backend: tests: 278`. Cada programa con `rustc --edition 2021` (1.97.0): un solo error, en la línea de la respuesta (E0308 en seis, E0384 en `count += 1`, E0004 en `match n`). `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (102 s)` y `verificar: VERDE (104 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, compiló los ocho programas y sus variantes). Un hallazgo (arreglar): el texto de la anotación `i32` citaba «expected because of this» sobre `i32`, y rustc dice «expected because of this assignment» bajo `total` y «this loop is expected to be of type `i32`»; reescrito. Uno menor: «es otro» repetido en el brazo de `match`. Los dos en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (un texto tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #130
- Siguiente: `lineFeedback` en los `bug` del tercer mundo de Rust (Propiedad, 10 sin él)

## Loop 64 · QA · 2026-12-22
- Qué: en la tarjeta «Cuenta» del perfil, «Entrar» y «Crear cuenta» ya no sueltan el foco mientras esperan al servidor: usan `aria-disabled` en vez de `disabled`, `submit` no repite el envío mientras espera y vacía el aviso al empezar (el mismo error se vuelve a anunciar). Los errores iban en un `<ul role="alert">`, que le quitaba a la lista su rol; ahora `<div role="alert">` la envuelve. `.btn[aria-disabled='true']` se ve como `.btn:disabled`, y el hover de atlas y el `:active` no lo tratan como activo.
- Por qué: el parte dio QA (más deuda, 10; JUEGO seco cedió). Jugando el formulario de la cuenta a 390 px en Chromium contra Django, con datos inválidos (nombre con espacio, clave corta, numérica, nombre de 151, usuario inexistente): los mensajes se leen bien, pero tras cada rechazo `document.activeElement` era `<body>`, y el Tab siguiente empezaba desde el principio de la página (WCAG 2.4.3). Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1774, backend: tests: 278`; `npm run e2e` en `dev` → `69 passed (2.0m)`. Sin el cambio, la e2e nueva de `e2e/django/cuenta.e2e.ts` → `expect(locator).toBeFocused() failed … Received: inactive`; las dos de la lista en `Profile.test.tsx` → `Unable to find an accessible element with the role "list"` (y axe: `aria-allowed-role`, `listitem`); las dos del doble envío, sin el guardia → `expected […] to have a length of 1 but got 3`. Con el cambio, `npx vitest run src/screens/Profile.test.tsx src/state.test.tsx` → `Tests 15 passed (15)` y `npm run e2e` → `70 passed (2.0m)`. Puerta: `verificar: VERDE (108 s)` y `verificar: VERDE (112 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; revirtió `Profile.tsx` y `styles.css` y vio fallar las pruebas nuevas). Un hallazgo (arreglar): ninguna prueba cubría el guardia de doble envío; agregada. Dos menores: el hover de atlas iluminaba el botón en espera, y un segundo rechazo con el mismo texto no se volvía a anunciar; arreglados en el segundo commit, que revisé yo. Queda, de antes: no hay un «Entrando…» hablado mientras espera.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (la prueba del doble envío, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (2.4.3 y 1.3.1 de su lista); el revisor leyó `engineering-code-review` y `accessibility-review`
- Issues: sin pedidos
- PR: #131
- Siguiente: que la tarjeta de la cuenta diga en un `role="status"` que está entrando o creando la cuenta mientras espera al servidor

## Loop 65 · VIM · 2026-12-22
- Qué: una inserción que escribe y borra antes de salir (`ia<BS><Esc>`, `ia<C-w><Esc>`, `ia<C-u><Esc>`, `i<C-r>"<BS><Esc>`) deja su paso de deshacer aunque el texto quede igual, como Vim, que guarda el deshacer con el primer carácter (`u_save` en `ins_char`): el `u` siguiente deshace ese paso vacío y no el cambio de antes; `.` la repite con su paso. Con una flecha de por medio se queda como antes (Vim corta ahí el deshacer en dos y el motor no corta). `insTyped` e `insArrowed` en `frontend/src/vim/engine.ts`.
- Por qué: el parte dio VIM (más deuda, 8; JUEGO seco cedió). Es el «Siguiente» del Loop 61 (que una inserción que escribe y borra deje su paso de deshacer). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1778, backend: tests: 278`. Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`): `ab\n` `xGia<BS><Esc>u` → `b\n` [1,0], y así cada caso de la prueba. Sin el cambio, `npx vitest run src/vim/engine.test.ts` → `"ab\n" xGia<BS><Esc>u: expected [ 'ab\n', [ +0, +0 ], 'normal' ] to deeply equal [ 'b\n', [ 1, +0 ], 'normal' ]`; con él, `npx vitest run src/vim/` → `Tests 101 passed (101)`. 613 secuencias al azar (inserciones con `<BS>`, `<C-w>`, `<C-u>`, `<Del>`, flechas, `<CR>`, `<C-r>"`, y después `u`, `uu`, `u<C-r>`, `.u`) contra vim: 203 diferencias en `dev`, 191 en la rama. Dos aparecen nuevas (`xjO<BS><Esc>uu<C-r>`, `xGO<C-u><Esc>uu<C-r>`): los pasos ya son los de Vim y queda a la vista el cursor de `<C-r>` al rehacer un `x`, que ya difería en `dev` (`xjA<Esc>u<C-r>`). Puerta: `verificar: VERDE (107 s)` y `verificar: VERDE (109 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; 4.500 secuencias al azar contra vim en `dev` y en la rama: 0 diferencias nuevas en las tandas sin flechas, 82 arregladas). Un hallazgo (arreglar): con una flecha de por medio (`xia<Left><Del><Esc>u`) la rama dejaba un solo paso y se apartaba de Vim; arreglado en el segundo commit con `insArrowed`, que revisé yo. Uno menor: la prueba estaba en «movimientos»; pasó a «deshacer, rehacer y repetir». Quedan, de antes: el motor no corta el deshacer en una flecha, el cursor de `<C-r>` al rehacer, `<BS>` en la columna 0 une líneas, y `A<Del><Esc>` al final de la última línea no deja su paso vacío.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (la flecha, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `engine.ts` de `dev`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #132
- Siguiente: que una flecha en modo insertar corte el deshacer en dos, como Vim (`ab\ncd` `xia<Left>b<Esc>u` → `ab\ncd` [0,0])

## Loop 66 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los diez ejercicios `bug` del tercer mundo de Rust (Propiedad: `mover-y-clonar`, `prestamos`, `string-y-slices`); 31 textos. Quien marca una línea que compila (el primer movimiento, el primer préstamo, el `println!` que mantiene vivo un préstamo, la firma donde iría el arreglo) lee por qué esa no es. El `explain` del slice con `ñ` citaba «byte index 1 is not a char boundary»; ahora cita el mensaje entero, «end byte index 1 is not a char boundary». Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9; JUEGO seco cedió). Es el «Siguiente» del Loop 63 (`lineFeedback` en los `bug` del tercer mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1779, backend: tests: 278`. Cada programa con `rustc --edition 2021` (1.97.0): un solo error, en la línea de la respuesta (E0382 en tres, E0499, E0502 en dos, E0596, E0308 en dos); el del slice compila y al correr da `end byte index 1 is not a char boundary; it is inside 'ñ' (bytes 0..2 of string)` en la línea 3. Variantes: sin `s.clear()` compila; con `name: &str` compila. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (115 s)` y `verificar: VERDE (114 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; compiló los diez programas y cada variante que los textos nombran: `s1.clone()`, `&mut word`, `let level` sin `mut`, `&str`, `&s[0..2]`). Sin bloqueos ni nada que arreglar. Dos menores: el texto de `let mut word` podía dejar la idea de que el `mut` sobra (con el arreglo hace falta) y un «la» sin antecedente; los dos en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (dos textos tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #133
- Siguiente: `lineFeedback` en los `bug` del cuarto mundo de Rust (Structs y enums, 9 sin él)

## Loop 67 · META · 2026-12-22
- Qué: `loop.py vim` carga el texto de partida con `undolevels` en -1 y lo restaura después (`guion_vim`): un `u` de más ya no borra el buffer (daba `""`) y dice «Already at oldest change», como el motor, donde no hay nada antes del texto. Las comparaciones al azar ya no necesitan cambios delante para esquivarlo. Prueba en `test_en_vivo_da_lo_mismo_que_las_filas_del_motor`.
- Por qué: el parte dio META (más deuda, 11; JUEGO seco cedió; el META anterior fue el Loop 56). `loop.py salud`: 65 iteraciones, Rinde de las últimas 10 sin `borde` ni `nada`, ninguna corrida muerta. La nota venía vista dos veces: el Loop 61 ponía «tres cambios reales delante para que `u` no pase del principio», y en el Loop 65 la comparación al azar y su revisor contaron decenas de diferencias falsas con vim en `""` por tanda (LOOP.md §10: lo visto dos veces pasa a una guarda).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1779, backend: tests: 278`. Antes, `loop.py vim abc u` → `{"texto": ""}`; después, `{"texto": "abc", "cursor": [0, 0]}`; `xu<C-r>` sigue en `bc`. Sin el cambio, `python3 -m unittest loop.test_loop -k en_vivo` → `{'texto': '', 'modo': 'normal', 'cursor': [0, 0]} != {'texto': 'abc', 'cursor': [0, 0], 'modo': 'normal'}`; con él, `OK`. Las mismas 613 secuencias al azar del Loop 65 contra el motor de `dev`: 191 diferencias con el arnés de antes (35 con vim en `""`), 152 con el nuevo (1). Puerta: `verificar: VERDE (115 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio). Sin hallazgos que arreglar: 615 casos (`.`, `".p`, `U`, `g-`, `:undo 0`, `:earlier`, macros, `<C-g>u`, a medias, `--set ai`, `undolevels` de 0 a 7, UTF-16) en `dev` y en la rama dieron 167 diferencias, todas de una clase (en `dev` el texto quedaba `""` y en la rama queda el de partida); `undolevels` vuelve a su valor, también con `--set ul=7`. Una menor: LOOP.md §6 no lo dice, y el comentario de `guion_vim` alcanza.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (una fila de la prueba esperaba mal un `f` que se comía la `u`); revisión: subagente (opus) · high
- Skills: ninguna de la tabla (no es una regla del juego, del editor ni una pantalla); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #134

## Loop 68 · QA · 2026-12-22
- Qué: en la tarjeta «Cuenta» del perfil, un `role="status"` que ya está en la página (vacío en reposo) dice «Entrando…» o «Creando la cuenta…» mientras se espera al servidor, y se vacía al responder, en el mismo render en que aparece el aviso de error. Antes, quien usa un lector solo oía que el botón quedaba `aria-disabled`. `.account-status` guarda un renglón entero (`min-height: 1lh`): la tarjeta no crece al aparecer el texto.
- Por qué: el parte dio QA (más deuda, 8; JUEGO seco cedió). Es el «Siguiente» del Loop 64 (que la tarjeta diga en un `role="status"` que está entrando o creando la cuenta). Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1779, backend: tests: 278`. Sin el cambio, las dos pruebas nuevas de `Profile.test.tsx` → `Unable to find an accessible element with the role "status"`; con él, `npx vitest run src/screens/Profile.test.tsx src/state.test.tsx` → `Tests 17 passed (17)`. La e2e nueva de `e2e/django/cuenta.e2e.ts`, a 390 px, demora el login con `page.route` y mira el aviso, el alto de la tarjeta y axe con contraste: con `min-height: 1.5em` → `Expected: 466.421875 Received: 467.8125`; con `1lh`, `3 passed (6.8s)`. `npm run e2e` → `71 passed (2.0m)` y `71 passed (1.9m)`. Puerta: `verificar: VERDE (99 s)` y `verificar: VERDE (97 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; revirtió `Profile.tsx` y `styles.css` y vio fallar las pruebas nuevas). Dos hallazgos (arreglar), del mismo punto: la e2e comparaba la caja del botón, que está encima del aviso y no se mueve nunca, y con `1.5em` la tarjeta sí crecía 1,4 px; arreglados en el segundo commit, que revisé yo. Dos menores: la tarjeta en reposo queda 27 px más alta (el renglón vacío y el `gap`), el precio de que la región exista antes de anunciar; y, de antes, al entrar con éxito el formulario se desmonta, el foco cae al `<body>` y nada anuncia la sesión iniciada.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (el alto, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (4.1.3 mensajes de estado; 1.3.1); el revisor leyó `engineering-code-review` y `accessibility-review`
- Issues: sin pedidos
- PR: #135
- Siguiente: que entrar o crear la cuenta con éxito anuncie la sesión iniciada y deje el foco en la tarjeta (hoy el formulario se desmonta y el foco cae al `<body>`)

## Loop 69 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los nueve ejercicios `bug` del cuarto mundo de Rust (Structs y enums: `structs`, `enums`, `option`); 26 textos. Quien marca una línea que compila (un campo, la firma, un brazo que está, el `println!`) lee por qué esa no es; en el de `let lamp` («¿qué línea hay que cambiar?»), la línea que rustc marca dice que el arreglo va en la declaración. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9; JUEGO seco cedió). Es el «Siguiente» del Loop 66 (`lineFeedback` en los `bug` del cuarto mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1781, backend: tests: 278`. Cada programa con `rustc --edition 2021` (1.97.0): el error de la respuesta en su línea (E0596 en la llamada de `toggle`, cuya respuesta es la declaración; E0063, E0425 en dos, E0004 en dos, E0023, E0369, E0308). Los de `Light` y `Shape` no tienen `main` y dan además E0601: es de antes, y el `code` es parte de la clave del progreso, así que no se tocó. Variantes: `let mut lamp` compila; con el brazo `Light::Yellow` (y un `main`), 0 errores. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (152 s)` (la primera corrida murió con el reinicio de la sesión y se volvió a lanzar) y `verificar: VERDE (138 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; compiló los nueve programas y una variante por cada afirmación). Sin bloqueos ni nada que arreglar. Dos menores aplicados en el segundo commit, que revisé yo: el texto de imprimir `total` no decía por qué esa línea está bien, y «sobre qué se lo llama» era torpe. Anotó, de antes: la consigna de `let lamp` admite otros arreglos (`fn toggle(mut self)` compila, aunque consume `lamp`).
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (dos textos tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #136
- Siguiente: `lineFeedback` en los `bug` del quinto mundo de Rust (Errores, 6 sin él)

## Loop 70 · VIM · 2026-12-22
- Qué: una flecha en modo insertar corta el deshacer en dos, como Vim (`start_arrow` cierra el paso; `stop_arrow` abre otro con `u_save`): `u` deshace por partes. Lo que repite `.` empieza de nuevo después de la flecha (como `1i` y lo escrito), las flechas no entran en lo que repiten `.` ni la cuenta, y con una flecha la cuenta no se repite (`3iz<Left>q<Esc>` → `qzabc`). `stopArrow`, `insertKey` y `finishInsert` en `frontend/src/vim/engine.ts`; sale el parche `insArrowed` del Loop 65.
- Por qué: el parte dio VIM (más deuda, 10; JUEGO seco cedió). Es el «Siguiente» del Loop 65 (que una flecha en insertar corte el deshacer en dos). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1781, backend: tests: 278`. Lo esperado sale de `loop.py vim` (vim 9.1, `feedkeys`, ya sin el `u` falso del Loop 67): `ab\ncd` `xia<Left>b<Esc>u` → `ab\ncd` [0,0], y así cada caso. Sin el cambio, `npx vitest run src/vim/engine.test.ts` → `"ab\ncd" xia<Left>b<Esc>u: expected [ 'b\ncd', [ +0, +0 ], 'normal' ] to deeply equal [ 'ab\ncd', [ +0, +0 ], 'normal' ]`; con él, `npx vitest run src/vim/` → `Tests 102 passed (102)`. 1.500 secuencias al azar con flechas contra vim: 685 diferencias en `dev`, 503 en la rama (383 arregladas, 201 nuevas, todas de dos clases viejas: `<BS>`/`<C-w>`/`<Del>` que cruzan un fin de línea, o el cursor de `<C-r>`). Puerta: `verificar: VERDE (143 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin nada que arreglar. 8.000 casos al azar contra vim: coinciden 7.183 en la rama y 5.548 en `dev` (1.645 arregladas, 30 nuevas); 114 dirigidos: 110 contra 31. Las 30 nuevas son de clases viejas: 22 son `@au` con una flecha en la macro (en Vim una macro entera es un paso de deshacer, en el motor nunca lo fue: `qaxxq@au` ya difería), y el resto, `<BS>`/`<Del>`/`<C-u>` (ese vim tiene `backspace=""` entero), el cursor de `<C-r>` y el de `u` tras `:g`.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (el corte solo dejaba 190 nuevas en `.` y la cuenta: se agregaron el «1i» y la cuenta); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar con el `engine.ts` de `dev`); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #137
- Siguiente: que una macro (`@a`) sea un solo paso de deshacer, como Vim (`abcdef` `qaxxq@au` → `cdef`)

## Loop 71 · BACKEND · 2026-12-22
- Qué: el backend valida `streak.lastDay` (`AAAA-MM-DD` o `null`), `daily.day` (`AAAA-MM-DD`, o `""` sin XP del día), `firstAt` y `lastAt` de cada nivel y los valores de `achievements` (fecha y hora ISO), que aceptaba como cualquier texto (`progress/validation.py`, con los `day` e `instant` que ya usaban otros campos; README, «Progreso»). La app fusiona dos dispositivos comparándolas como texto (`mergeProgress`): un «zzzz» guardado le ganaba siempre a una fecha de verdad y la racha y la XP del día salían de él. Del lado de la app, `repairDates` (`core/storage.ts`) deja esas fechas con la forma que pide el servidor al leer (`parseProgress`) y antes de fusionar lo que llega del servidor: la racha queda sin último día, la XP de hoy en cero, el logro sin anotar y la fecha ilegible de un nivel toma la otra (o una muy vieja), sin perder el nivel.
- Por qué: el parte dio BACKEND (más deuda, 9; JUEGO seco cedió). Su «Siguiente» (Loop 62) pedía que la puerta o un CI corrieran las pruebas contra PostgreSQL: tocar la puerta lo decide una persona y no hay CI, así que se tomó otro hueco del contrato. CLAUDE.md: «el backend valida todo lo que recibe». Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1782, backend: tests: 278`. Sin el cambio, `manage.py test progress.tests.test_progress.ValidatorTests` → `FAILED (failures=6)`; con él, `manage.py test` → `Ran 279 tests … OK (skipped=4)`. Sin `repairDates`, la prueba nueva de `state.test.tsx` → `AssertionError: expected 'zzzz' to be null`; con él, `src/state.test.tsx` → `Tests 7 passed (7)` y `src/core/storage.test.ts` → `Tests 16 passed (16)`. `npx playwright test --project=django` → `8 passed (30.0s)` y `8 passed (29.1s)`. La historia de git: estos campos se escriben con `dayOf` y `toISOString` desde el primer commit (5ce8ba7). Puerta: `verificar: VERDE (137 s)` y `verificar: VERDE (117 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio; recorrió `git log -p` y cada camino que escribe estos campos). Un hallazgo (arreglar): el primer commit solo endurecía el servidor; una fila guardada antes (o un archivo importado) con una fecha mala habría hecho 400 cada guardado siguiente, para siempre, porque `parseProgress` y la fusión no la limpiaban. Arreglado en el segundo commit con `repairDates` y sus pruebas, que revisé yo. Uno menor: con un reloj de antes del año 1000 o después del 9999, `dayOf` y `toISOString` no dan 4 dígitos y el servidor los rechaza (no es realista; queda anotado).
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento no (el lado de la app, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar sin cada cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #138

## Loop 72 · JUEGO · 2026-12-22
- Qué: sin cambio de código. El parte dio JUEGO porque el Loop 71 tocó `frontend/src/core/storage.ts` (`repairDates`), que está en lo que mira el modo; no es una regla del juego. Volví a comparar con el README lo que se pudo mover: la racha y los protectores (`advanceStreak`: cada 7 días, tope 2), el repaso de las rondas (`buildRound` e `interleave`: desde el cuarto nivel, 1, 2 o 3 según la ronda, nunca en los dos primeros ni en los dos últimos lugares; el jefe, uno de cada nivel de su mundo), la XP de los puzzles (`puzzleValue`: de 10 a 50, la diferencia al mejorar, nada al repetir) y la de los talleres (5 por paso, 20 y 40 al terminar). Todo coincide.
- Por qué: el parte dio JUEGO (más deuda, 36). Desde el Loop 54 (JUEGO, Rinde: nada) el único cambio en `frontend/src/core/` fue `storage.ts`; los «Siguiente» de JUEGO que quedan son una decisión de producto (Loop 37: si un acierto con ayuda suma a la seguidilla que devuelve una vida) o esperan al dueño (Loop 43, issue #119). Esta entrada vuelve a dejar el modo seco, para que no gaste otra casilla hasta que cambie una regla.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1785, backend: tests: 279`. `git diff --stat` de `frontend/src/core` desde la bitácora del Loop 54 hasta `dev`: solo `storage.ts` y `storage.test.ts`. Lectura de `advanceStreak`, `buildRound`, `interleave`, `puzzleValue`, `puzzleXp`, `applyPuzzle` y `WORKSHOP_STEP_XP`/`WORKSHOP_DONE_XP` contra «Rondas y dominio», «Dificultad a tu medida», «Racha», «Puzzles» y «Talleres» del README.
- Rinde: nada
- Revisión: propia: no hay diff de código que revisar; la entrada la releí contra el código citado.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · medium, al primer intento sí
- Skills: ninguna (sin cambio de código, no hubo prueba que escribir)
- Issues: Refs #119
- PR: #139

## Loop 73 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los seis ejercicios `bug` del quinto mundo de Rust (Errores: `panic-y-result`, `operador-interrogacion`, `errores-propios`); 14 textos. Quien marca una línea que compila (la firma, una variante del enum, un brazo que está, el `println!`) lee por qué esa no es; en el `?` dentro de `main`, la firma dice que el arreglo va ahí (`-> Result<…>` con `Ok(())`) aunque rustc marque el `?`. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 12; JUEGO seco cedió). Es el «Siguiente» del Loop 69 (`lineFeedback` en los `bug` del quinto mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1785, backend: tests: 279`. Cada programa con `rustc --edition 2021` (1.97.0): el error en la línea de la respuesta (E0369, E0277 en dos, E0308, E0004); el de `items[pos]` compila y al correrlo `index out of bounds: the len is 3 but the index is 3`. Variantes: `.unwrap()`, `main -> Result<(), ParseIntError>` con `Ok(())`, `Missing(key.to_string())` y el brazo `Err(DoorError::Broken)` compilan con 0 errores. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (147 s)` y `verificar: VERDE (155 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; compiló los seis programas y las variantes). Sin bloqueos ni nada que arreglar. Dos menores aplicados en el segundo commit, que revisé yo: rustc llama `{integer}` a `base`, no `i32`; y la firma de `main` pide también `Ok(())` al final.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (dos textos tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #140
- Siguiente: `lineFeedback` en los `bug` del sexto mundo de Rust (Colecciones e iteradores, 4 sin él)

## Loop 74 · QA · 2026-12-22
- Qué: en la tarjeta «Cuenta» del perfil, entrar o crear la cuenta con éxito deja el foco en la línea «Sesión iniciada como …» (`tabIndex={-1}`, sin marco, como los títulos): el lector la lee y el Tab siguiente llega a «Cerrar sesión». Antes el formulario se desmontaba, el foco caía al `<body>` y nada anunciaba la sesión. Solo si la sesión empezó desde la tarjeta y el foco sigue en el `<body>`: una sesión que ya estaba al abrir el perfil no le quita el foco al título, y si el jugador se movió mientras se fusionaba el progreso, no se lo quita.
- Por qué: el parte dio QA (más deuda, 12; JUEGO seco cedió). Es el «Siguiente» del Loop 68 (que entrar o crear la cuenta anuncie la sesión iniciada y deje el foco en la tarjeta). Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1785, backend: tests: 279`. Sin el cambio, las dos pruebas nuevas de `Profile.test.tsx` («Entrar» y «Crear cuenta» con éxito) → `2 failed | 12 passed`; con él, `npx vitest run src/screens/Profile.test.tsx src/state.test.tsx` → `Tests 21 passed (21)`. La e2e de `e2e/django/cuenta.e2e.ts` mira el foco tras crear la cuenta y tras entrar con Enter (y el Tab a «Cerrar sesión»): sin el cambio → `expect(locator).toBeFocused() failed … Received: inactive`; con él, `3 passed (10.7s)`. Tras la revisión, sin las dos guardas (`entered` y el `<body>`) → `2 failed | 13 passed`; con ellas, `Tests 15 passed (15)`. Puerta: `verificar: VERDE (161 s)` y `verificar: VERDE (158 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; vio fallar las pruebas nuevas con el `Profile.tsx` de `dev`). Un hallazgo (arreglar): la prueba de la sesión que ya estaba pasaba sin su guarda, porque en jsdom el título tomaba el foco después; ahora `auth/me` llega después del título y la prueba se pone roja sin la guarda. Uno menor, aplicado: si el jugador movía el foco mientras se fusionaba el progreso, volvía a la tarjeta al terminar; ahora no, con su prueba. Los dos en el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (las guardas, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (2.4.3 orden del foco; 4.1.3); el revisor leyó `engineering-code-review` y `accessibility-review`
- Issues: sin pedidos
- PR: #141
- Siguiente: que «Cerrar sesión» deje el foco en la tarjeta (hoy el botón se desmonta y el foco cae al `<body>`)

## Loop 75 · VIM · 2026-12-22
- Qué: cada `@a` (con su conteo, y `@@`) queda como un solo paso de deshacer, como en Vim. Antes cada comando de la macro dejaba su paso: `abcdef` `qaxxq@au` daba `def` y Vim da `cdef`. `playMacro` deja solo el primer paso que anotó la macro (el texto de antes y el cursor del primer cambio); si la macro termina en insertar, ese paso es el que cierra el `<Esc>` del jugador.
- Por qué: el parte dio VIM (más deuda, 10; JUEGO seco cedió). Es el «Siguiente» del Loop 70 (que una macro `@a` sea un solo paso de deshacer). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1789, backend: tests: 279`. Lo esperado salió de `loop.py vim`: `abcdef` `qaxxq@au` → `cdef` [0,0]; `qaxxq@auu` → `bcdef`; `abcdefgh` `qaxxq2@au` → `cdefgh`; `qaxxq@a@@u` → `efgh`; `abcdef` `qaxq3@auu` → `abcdef`; `qaxq@au<C-r>` → `cdef`; `one two three` `qawxq@au` → `one wo three` [0,7]; `abc\ndef\nghi` `qajxq@au` → `abc\nef\nghi` [2,0]; `abc def` `qaxwxq0@au` → `bc ef` [0,0]; `xxiZ\nabcdef` `"ay$j0@a<Esc>u` → `xxiZ\nabcdef` [1,0]. Sin el cambio la prueba nueva falla (`expected [ 'qaxxq@au', 'def', … ] to deeply equal [ …'cdef'… ]`); con él, `npx vitest run src/vim/` → `Tests 103 passed (103)`. Puerta: `verificar: VERDE (94 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; 106 casos contra `loop.py vim` en `loop/75` y en `dev`). Sin bloqueos ni nada que arreglar; `@b` dentro de `@a`, `:normal @a`, `.` tras la macro y macros que terminan en insertar coinciden con Vim (varios fallaban en `dev`). Tres menores que ya estaban en `dev` y el cambio no empeora: una macro con `u` adentro sigue en varios pasos (`uxx` → Vim `bcdefgh`, motor `cdefgh`), con la pila en su tope de 500 ya no se junta, y una macro que termina en la línea de órdenes no se junta con el `<CR>` del jugador.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #142
- Siguiente: que una macro con `u` adentro también quede en un paso (guardar el mínimo de la pila durante la macro en vez de comparar por identidad; arregla también el tope de 500)

## Loop 76 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los cuatro ejercicios `bug` del sexto mundo de Rust que no lo tenían (Colecciones e iteradores: dos en `vec`, uno en `hashmap`, uno en `iteradores`); 13 textos. Quien marca una línea que compila (el `for` que se queda con el vector, el `&v` del bucle, el `insert` que mueve la clave, la closure que toma el préstamo) lee por qué esa no es; en la closure, el último `inc()` dice que es él quien alarga el préstamo hasta el `println!`. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9; JUEGO seco cedió). Es el «Siguiente» del Loop 73 (`lineFeedback` en los `bug` del sexto mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1790, backend: tests: 279`, con un rojo de carga: `src/screens/Puzzles.test.tsx` pasa aislado (1 worker). Cada programa con `rustc --edition 2021` (1.97.0): el error en la línea de la respuesta (E0382 en 6:20 y 7:16, E0502 en 5:13 y 5:16). Variantes: sin el último `inc()` y con `for n in &names` compilan con 0 errores. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (160 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; compiló los cuatro programas y sus variantes, sin cada `mut` y sin la línea del error, y comprobó que el JSON sin los `lineFeedback` nuevos es igual al de `dev` y que el formato es el de `export_content`). Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #143
- Siguiente: `lineFeedback` en los `bug` del séptimo mundo de Rust (Traits y genéricos, 6 sin él)

## Loop 77 · QA · 2026-12-22
- Qué: en la tarjeta «Cuenta» del perfil, «Cerrar sesión» deja el foco en el título «Cuenta» (`tabIndex={-1}`, sin marco, como los títulos) y el aviso de estado dice «Sesión cerrada.»; el Tab siguiente llega a «Usuario». Antes el botón se desmontaba, el foco caía al `<body>`, el Tab siguiente empezaba desde arriba y nada decía que la sesión se cerró. Solo si el foco quedó en el `<body>`. El aviso se escribe en el render siguiente al que monta el formulario, para que la región ya exista vacía y el lector lo anuncie.
- Por qué: el parte dio QA (más deuda, 6; JUEGO seco cedió). Es el «Siguiente» del Loop 74 (que «Cerrar sesión» deje el foco en la tarjeta). Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1790, backend: tests: 279`, con un rojo de carga: `src/screens/Puzzles.test.tsx` pasa aislado (1 worker). Sin el cambio, la prueba nueva de `Profile.test.tsx` → `1 failed | 15 passed`; con él, `npx vitest run src/screens/Profile.test.tsx src/state.test.tsx` → `Tests 23 passed (23)`. La e2e `e2e/django/cuenta.e2e.ts` (foco en el título, «Sesión cerrada.» y Tab a «Usuario»): sin el cambio → `expect(locator).toBeFocused() failed … Received: inactive`, `1 failed`; con él, `3 passed`. Tras la revisión, con el primer commit la prueba nueva → `expected [ 'Sesión cerrada.' ] to deeply equal [ '' ]`; con el arreglo, `Tests 16 passed (16)` y la e2e `3 passed (12.4s)`. Puerta: `verificar: VERDE (177 s)` y `verificar: VERDE (177 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; vio fallar la prueba nueva con el `Profile.tsx` de `dev`). Un hallazgo (arreglar): la región de estado nacía con «Sesión cerrada.» (cerrar sesión y montar el formulario caían en el mismo render) y una región que nace llena casi nunca se anuncia; lo comprobó con un `MutationObserver`. Arreglado en el segundo commit, con esa misma comprobación en la prueba, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (el aviso, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (2.4.3 orden del foco; 4.1.3 mensajes de estado); el revisor leyó `engineering-code-review` y `accessibility-review`
- Issues: sin pedidos
- PR: #144
- Siguiente: que un `logout` que falla (sin red) lo diga en la tarjeta en vez de quedar como una promesa rechazada sin aviso

## Loop 78 · META · 2026-12-22
- Qué: `loop.py salud` nombra los archivos de prueba que la Verificación anota como «rojo de carga» en más de una entrada, con cuántas y la última (`rojos_de_carga`): hoy, `rojos de carga repetidos: src/screens/Puzzles.test.tsx en 7 entradas (la última, Loop 77) · una prueba lenta que la puerta salva cada vez: candidata a QA`. La frase se corta en el primer «. » o «;», y cada entrada cuenta una vez. LOOP.md §4 lo dice.
- Por qué: el parte dio META (más deuda, 11; JUEGO seco cedió; el META anterior fue el Loop 67). `loop.py salud`: 76 iteraciones, Rinde de las últimas 10 con un solo `nada`, ninguna corrida muerta. La nota venía vista siete veces sin que nadie la contara: `Puzzles.test.tsx` salió como rojo de carga en los Loops 1, 2, 7, 34, 35, 76 y 77 (LOOP.md §10: lo visto dos veces pasa a una guarda). No tomé el «Siguiente» del Loop 56: espera al dueño.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 119, frontend: tests: 1791, backend: tests: 279`. Sin el cambio, `python3 -m unittest loop.test_loop -k rojos` → `AssertionError: 'rojos de carga repetidos: …' not found`, `FAILED (failures=1)`; con él, `python3 -m unittest loop.test_loop` → `OK`. Tras la revisión, los dos mutantes (la frase sin acotar, `rojo de carga(.*)`, y sin contar una vez por entrada) → `FAILED (failures=1)` cada uno; con el código, `OK`. `loop.py check` → `check: ok`. Puerta: `verificar: VERDE (153 s)` y `verificar: VERDE (177 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio; extrajo entrada por entrada de la bitácora real sin falsos positivos ni formas perdidas). Un hallazgo (arreglar): la prueba seguía verde con la frase sin acotar y sin deduplicar por entrada (lo vio con mutantes). Dos menores: un «;» no cortaba la frase, y la alternativa `e2e/` nunca coincidía. Los tres en el segundo commit, que revisé yo con los mismos mutantes.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (la prueba, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #145
- Siguiente: acelerar `src/screens/Puzzles.test.tsx` (QA): la prueba que se acerca al tope de 5 s con la máquina llena

## Loop 79 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los seis ejercicios `bug` del séptimo mundo de Rust que no lo tenían (Traits y genéricos: dos en `traits`, dos en `genericos`, dos en `lifetimes`); 20 textos. Quien marca una línea que compila (el método sin cuerpo del trait, la firma con `<T>`, `show(5)`, el cuerpo de `longest`, el `let result;` sin valor, el `println!` que usa `result`) lee por qué esa no es; en el `struct Color`, que el arreglo va ahí pero el compilador marca el `{:?}`. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 9; JUEGO seco cedió). Es el «Siguiente» del Loop 76 (`lineFeedback` en los `bug` del séptimo mundo de Rust). Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 120, frontend: tests: 1791, backend: tests: 279`. Cada programa con `rustc --edition 2021` (1.97.0): el error en la línea de la respuesta (E0046 en 10:1, E0277 en 9:22, E0369 en 2:10, E0277 en 15:10, E0106 en 1:33, E0597 en 10:30). Variantes con 0 errores: el `impl` con `perimeter`, `Color` impreso por campos y con `#[derive(Debug)]`, `biggest` sin comparar y con `T: PartialOrd`, `main` sin `show(Point…)`, `longest` con `<'a>`, el `println!` dentro del bloque y sin él. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (182 s)` y `verificar: VERDE (190 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; compiló los seis programas y sus variantes y comprobó que el JSON sin los `lineFeedback` nuevos es igual al de `dev` y que el formato es el de `export_content`). Un hallazgo menor, aplicado: el texto de la línea del `struct Color` decía que no le faltaba nada, y el `explain` pone ahí el `#[derive(Debug)]`; ahora dice que el arreglo va ahí. En el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (un texto, tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #146
- Siguiente: `lineFeedback` en los `bug` de otra pista con menos cobertura (contar por pista los `bug` sin él)

## Loop 80 · VIM · 2026-12-22
- Qué: una macro con `u` o `<C-r>` adentro se deshace como en Vim: cada `u` o `<C-r>` de la macro corta el paso, y al terminar se juntan en uno solo los pasos anotados después del último (`macroCut`, contando lo que el tope de 500 saca por el fondo con `undoShifted`). Antes, `abcdefgh` `xqauxxq@au` daba `cdefgh` y Vim da `bcdefgh`; con la pila llena en su tope de 500, `@a` ya no se juntaba. Lo mismo para `:normal` y `:g`: `:normal u` deshace de verdad y no anota un paso falso.
- Por qué: el parte dio VIM (más deuda, 10; JUEGO seco cedió). Es el «Siguiente» del Loop 75 (que una macro con `u` adentro también quede en un paso, y el tope de 500). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 120, frontend: tests: 1791, backend: tests: 279`. Lo esperado salió de `loop.py vim`: `abcdefgh` `xqauxxq@au` → `bcdefgh`; `xqau<C-r>xq@au` → `cdefgh`; `abcdefghijkl` `xxqbu<C-r>xqqa@bq@au` → `efghijkl`; `xxqbuxqqa@bxq@au` → `cdefghijkl`; `abcdefgh` `xqa:norm u<CR>xq@au` → `abcdefgh`; `abcdef` `xx:norm ux<CR>u` → `bcdef`; `xx:norm u<CR><C-r>` → `cdef`; `abcdef` con 501 `Ax<Esc>` y `0qaxxq@au` → `cdef` y 501 `x` [0,0]. Sin el cambio, `npx vitest run src/vim/` → `Tests 2 failed | 102 passed (104)` (`expected [ 'xqauxxq@au', 'cdefgh', … ] to deeply equal [ …'bcdefgh'… ]` y el del tope); con él, `Tests 104 passed (104)`. Los 100 casos de la revisión contra `loop.py vim --casos`: 93 coinciden; los 7 que no ya fallaban en `dev`. Puerta: `verificar: VERDE (176 s)` y `verificar: VERDE (172 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; 100 casos contra `loop.py vim` en `loop/80` y en `dev`). Un hallazgo (arreglar): con la altura más baja, un `<C-r>` dentro de la macro hacía que el `u` siguiente deshiciera de más (siete casos, que en `dev` daban bien por casualidad). Uno menor: `xqa:norm u<CR>xq@au` empeoraba porque `:normal` anotaba un paso falso tras su `u`. Los dos en el segundo commit, que revisé yo con el mismo lote. Quedan, como en `dev`: los cambios antes del `u` de una macro cuentan como pasos separados (`xqaxxuuxq@au` → Vim `bcdefgh`, motor `cdefgh`) y `U` dentro de una macro.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (`<C-r>` y `:normal u`, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #148
- Siguiente: que los cambios de una macro antes de su `u` se junten en un paso como en Vim (`abcdefgh` `xqaxxuuxq@au` → `bcdefgh`)

## Loop 81 · BACKEND · 2026-12-22
- Qué: «Cerrar sesión» ya no da la sesión por cerrada si el servidor no la cerró. `logout()` (`frontend/src/state.tsx`) ignoraba la respuesta de `POST auth/logout/`: sin conexión, o con el token CSRF vencido (403), la app mostraba el formulario pero la cookie seguía viva y al recargar volvía a entrar sola (en un computador compartido, el siguiente entraba a la cuenta). Ahora pide el token CSRF antes, como al entrar; si falla, la sesión sigue abierta, la tarjeta lo dice en un aviso (el mensaje del servidor, o «No se pudo hablar con el servidor: la sesión sigue abierta…») y el foco se queda en el botón. Mientras espera, un aviso de estado dice «Cerrando sesión…» y un segundo Enter no envía otra vez.
- Por qué: el parte dio BACKEND (más deuda, 10; JUEGO seco cedió). No tomé el «Siguiente» del Loop 62 (Postgres en la puerta): toca la puerta y aquí no hay Docker. Antes medí la suite del backend contra un PostgreSQL 16 local: `Ran 279 tests … OK (skipped=1)`, con las pruebas que solo corren en PostgreSQL (bloqueo de fila al guardar, `migrate_locked`) en verde. Sin falla ahí, revisé el contrato del lado del cliente (LOOP.md §7). Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1792, backend: tests: 279`. Sin el cambio, las dos pruebas nuevas de `Profile.test.tsx` (403 y sin red) → `2 failed | 16 passed`; con él, `npx vitest run src/screens/Profile.test.tsx src/state.test.tsx` → `Tests 26 passed (26)`. Tras la revisión, sin `await api.csrf()` → `expected [ 'POST auth/logout/' ] to deeply equal [ 'GET csrf/', 'POST auth/logout/' ]`, y sin la guarda del doble envío → `1 failed | 18 passed`. La e2e `e2e/django/cuenta.e2e.ts` contra Django → `3 passed`. Puerta: `verificar: VERDE (188 s)` y `verificar: VERDE (195 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; leyó qué responde Django a `POST /api/auth/logout/` en cada caso y vio fallar las pruebas nuevas con el código de `dev`). Dos hallazgos (arreglar): ninguna prueba vigilaba el `api.csrf()` previo ni la guarda del doble envío (los quitó y todo seguía verde). Tres menores: un 5xx con HTML decía «No hay conexión», no había aviso mientras se cerraba, y un comentario viejo. Los cinco en el segundo commit, que revisé yo con los mismos mutantes.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento no (las pruebas y el aviso, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` (4.1.3 mensajes de estado); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #149
- Siguiente: que un 500 de Django sin DEBUG en `/api/` responda JSON (un `handler500` propio): hoy el cliente lo lee como «sin servidor»

## Loop 82 · QA · 2026-12-22
- Qué: el nombre del certificado se mide en caracteres, como el servidor. `cleanName` (`frontend/src/core/exams.ts`) contaba unidades de UTF-16 (`length`): un nombre de un solo emoji o de un carácter como «𠮷» pasaba en el navegador como de 2, el servidor (`len` de Python) lo rechazaba, y desde el reclamo cada guardado del progreso fallaba. Ahora cuenta caracteres y quita los sustitutos sueltos, que el servidor tampoco guarda; el campo deja escribir los 60 caracteres de cualquier nombre (`maxLength` cuenta unidades: ahora 140), y el backend prueba el mismo contrato.
- Por qué: el parte dio QA (más deuda, 10; JUEGO seco cedió). El «Siguiente» del Loop 77 ya lo resolvió el Loop 81. Jugué la app con `npx playwright test` (las 71 e2e, estático y Django: `71 passed (2.5m)`) y, sin rojos ahí, mandé nombres inválidos al formulario del certificado (LOOP.md §7). Directiva §1, punto 1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1795, backend: tests: 279`. `node -e` → `'𠮷'.length` 2 y `[...'𠮷'].length` 1; `python -c "len('𠮷')"` → 1. Sin el cambio, las pruebas nuevas → `Tests 2 failed | 30 passed (32)` (`expected '𠮷' to be null`); con él, `npx vitest run src/core/certification.test.ts src/screens/Certification.test.tsx` → `Tests 34 passed (34)` y `manage.py test progress.tests.test_certificates` → `OK`. Tras la revisión, sin quitar los sustitutos → `1 failed | 17 passed`; con el `maxLength` de antes → `1 failed | 15 passed`. La e2e `e2e/django/certificados.e2e.ts` → `1 passed`. Puerta: `verificar: VERDE (187 s)` y `verificar: VERDE (184 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; comparó el `cleanName` de JS con las reglas del servidor carácter por carácter en todo el plano básico y una muestra de los astrales). Un hallazgo (arreglar, de antes): los 2048 sustitutos sueltos pasaban el navegador y el servidor rechazaba el progreso entero (`UNSTORABLE`). Uno menor: el `maxLength` nuevo no tenía prueba. Los dos en el segundo commit, que revisé yo con mutantes.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (los sustitutos, tras la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (3.3.1 el error dicho en texto, `aria-invalid`); el ciclo de `.claude/skills/test-driven-development/SKILL.md`; el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #151
- Siguiente: acelerar `src/screens/Puzzles.test.tsx` (el índice tarda 1,5 s sin carga y cae por tiempo con la máquina llena; `loop.py salud` lo cuenta)

## Loop 83 · JUEGO · 2026-12-22
- Qué: sin cambio de código. El parte dio JUEGO (más deuda, 22) porque el Loop 82 tocó `frontend/src/core/exams.ts` (`cleanName`, el largo del nombre del certificado), que está en lo que mira el modo; no es una regla del juego. Comparé lo que cambió desde el Loop 72 y la certificación del README («Cómo se juega») con `applyExam` (`frontend/src/core/game.ts`): 20 preguntas, se aprueba con 18 (`passMark`), un reprobado no se vuelve a rendir el mismo día (`before.lastDay >= today`), lo que salió mal va al repaso (`markMissed` por cada respuesta errada) y la primera aprobación guarda `passedAt`. Sin diferencias. El caso de dos dispositivos espera al dueño en el #119 y no lo reintenté.
- Por qué: el parte dio JUEGO; los Loops 54 y 72 ya compararon el resto de las reglas con `core/` sin diferencias, y nada de eso cambió desde entonces. No invento trabajo para llenar la iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1799, backend: tests: 279`. `git log --oneline origin/dev -- frontend/src/core` desde el Loop 72: solo los dos commits del Loop 82 en `exams.ts` (`a9278ae` y `191d9e4`). Lectura de `applyExam` (líneas 1111 a 1135) contra el README, línea por línea.
- Rinde: nada
- Revisión: propia (no hay código que revisar: la entrada solo registra la comparación)
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · medium, al primer intento sí
- Skills: ninguna de la tabla (no hubo cambio que probar)
- Issues: sin pedidos
- PR: #152

## Loop 84 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los seis ejercicios `bug` del mundo «Python idiomático» que no lo tenían (dos en `decoradores`, dos en `context-managers`, dos en `pattern-matching`); 22 textos. Quien marca una línea que está bien (el `wrapper` y su `print`, `return wrapper`, `open`/`close` sin `__enter__`, `return self`, `match n:`, el `case _` final, el `case "hola"` bajo el comodín) lee por qué esa no es; donde el rastro sale en otra línea que la del arreglo (el `print(add(2, 3) * 10)`, el `with Timer():`), el texto dice dónde va el arreglo. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 15; JUEGO seco cedió). Es el «Siguiente» del Loop 79: conté por pista los `bug` sin `lineFeedback` y Python es la de menos cobertura (26 de 45); en este mundo faltaban 6 de 7. Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1799, backend: tests: 279`. Cada programa con `python3` 3.13.18: `TypeError: unsupported operand type(s) for *: 'NoneType' and 'int'` (línea 11), `TypeError: shout() missing 1 required positional argument: 'func'`, `TypeError: 'Connection' object does not support the context manager protocol`, `TypeError: Timer.__exit__() takes 1 positional argument but 4 were given` (rastro en la línea 9, el `with`), `SyntaxError: name capture 'MAX' makes remaining patterns unreachable` (línea 5) y `SyntaxError: wildcard makes remaining patterns unreachable` (línea 3). Variantes: con `return func(...)` → `50`; `@shout` → `HOLA, ADA`; `closing(Connection())` → `consultando`, `cerrada`; `__exit__(self, exc_type, exc, tb)` → `trabajando`, `fin`; solo `case MAX:` sin el comodín compila. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (129 s)` con `PUERTA VERDE · sello guardado`; en el segundo commit, `verificar: ROJO (frontend: tests)` por `src/screens/Profile.test.tsx`, que pasó aislado: rojo de carga, `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; corrió los seis programas y sus variantes, comprobó las 22 claves contra `checkFeedback` y que el JSON sin los `lineFeedback` nuevos es igual al de `dev` y tiene el formato de `export_content`). Sin hallazgos que bloqueen; uno menor, aplicado: «Quitarlo no cambia nada» del `print` de `log_call` pasó a «no arregla nada» (sin él cambia la salida). En el segundo commit, que revisé yo.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (un texto, tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #153
- Siguiente: `lineFeedback` en los `bug` de `archivos-tipos-y-pruebas` de Python (6 sin él)

## Loop 85 · ISSUE · 2026-12-22
- Qué: el examen de la certificación, con cuenta, se cierra sobre el progreso del servidor (#119, opción 3 elegida por Benjamin). `state.tsx` gana `fetchServerProgress` (trae lo que guarda el servidor, con 4 s de tope; null sin cuenta, sin red o sin respuesta) y el `Player` lo pide antes de `applyExam` y lo junta con lo local (`mergeProgress`): si otro dispositivo reprobó hoy, el intento de aquí no cuenta («Este intento no cuenta», que ahora dice «en otra pestaña o en otro dispositivo»). Mientras espera, el botón dice «Cerrando el examen…» y no cierra dos veces. Sin cuenta cierra al tiro, como antes. El README lo aclara junto a la regla del día siguiente, que no cambia.
- Por qué: el parte dio ISSUE con el #119, que Benjamin contestó con la opción 3. Directiva §1, punto 1: una regla del juego que el README promete («Si no alcanza, se vuelve a rendir al día siguiente») y que entre dos dispositivos no se cumplía.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1799, backend: tests: 279`. Antes del cambio, `npx vitest run src/screens/Certification.test.tsx` → `Tests 3 failed | 17 passed (20)` (reprobado en otro dispositivo: «Unable to find role="heading" and name "Este intento no cuenta"»; aprobado en otro: `expected { best: 1, total: 2, …(1) } to deeply equal { best: 2, total: 2, …(2) }`; sin red: `expected 1 to be 2`); después, `Tests 20 passed (20)`. Tras la revisión, las dos nuevas fallaron primero (la región de estado no existía; `expected 120 to be greater than 5000` con otra pestaña), y después `Tests 23 passed (23)`. E2E nuevo `e2e/django/examen.e2e.ts` contra Django: con `Player.tsx` y `state.tsx` de `dev` falla («waiting for getByRole('heading', { name: 'Este intento no cuenta', level: 1 })»); con el cambio, verde 5 de 5 seguidas, con la nota completa (`20 de 20 bien`). `npx playwright test --trace off` entero: `71 passed` y 1 fallo del E2E nuevo (emparejaba mal un ejercicio de ordenar: arreglado en `8b84744`), después `72 passed (2.2m)` y, sobre el último commit, `72 passed (2.4m)`. Puerta: `verificar: VERDE (144 s)`, `VERDE (128 s)`; en el tercer commit `verificar: ROJO (frontend: tests)` por `src/screens/Profile.test.tsx`, que pasó aislado: rojo de carga, `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`; en el último, `verificar: VERDE (158 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; vio fallar sin el cambio 3 de las pruebas nuevas y armó una prueba aparte con el `GET` colgado). Sin hallazgos que bloqueen. Tres para arreglar, aplicados en `8fb48e9`: lo que otra pestaña guardaba durante la espera se pisaba (cerraba sobre el `progress` de cuando terminó el examen; ahora una ref), el lector no anunciaba la espera (región `role=status`) y el E2E casi nunca respondía bien todo (14 «¿Qué imprime?» de C solo se distinguen por el código; ahora compara el código y comprueba la nota). Menores, también aplicados: el servidor se miraba antes de la subida, faltaba la prueba de los 4 s (relojes falsos), el sonido si el jugador sale durante la espera, y el ancho del README. El último commit lo revisé yo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el E2E tuvo que reconocer las preguntas por lo que se ve); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las tres pruebas de pantalla vistas fallar por la razón esperada antes del cambio); `.claude/skills/accessibility-review/SKILL.md` para el botón mientras espera (`aria-disabled`, sin perder el foco); el revisor leyó `engineering-code-review`
- Issues: Refs #119
- PR: #154

## Loop 86 · VIM · 2026-12-22
- Qué: dentro de una macro (`@a`) o de un `:normal`/`:g`, un `u` deshace de una vez todo lo que cambió desde el último corte, como en Vim, que no corta el deshacer mientras corre un registro. Con cambios sin cortar, ese `u` usa cuenta 1 (`u_undo`). Además, un `u` o `<C-r>` sin nada que hacer corta la macro o el `:normal`, como el `beep_flush` de Vim. Campo `syncAt` y `joinSinceSync` en `frontend/src/vim/engine.ts`.
- Por qué: el parte dio VIM (más deuda, 12). Es el «Siguiente» del Loop 80: `abcdefgh` con `xqaxxuuxq@au` daba `cdefgh` y Vim da `bcdefgh`. Lo comprobé antes de tomarlo.
- Verificación: `loop.py vim abcdefgh 'xqaxxuuxq@au'` → `{"texto": "bcdefgh", …}`; el motor daba `cdefgh` (`@a` solo: `defgh` contra `cdefgh` de Vim). La prueba nueva («dentro de @a o :normal, un `u` deshace de una vez…», 30 casos de `loop.py vim abcdefghijkl …` y uno de `:g`) falla sin el cambio en `xqaxxuuxq@a` y, tras la revisión, en `:norm xx3ux<CR>`; con él, `npx vitest run src/vim` → `Tests 105 passed (105)`. Comparación al azar: 300 casos generados (macros, anidadas, conteos, `:norm`) con `loop.py vim --casos`; sumados los 150 del revisor, 450 casos: `dev` difiere de Vim en 178 y esta rama en 17. La única que `dev` no tenía (`xxx:norm xxu<C-r>2ux<CR>`) lleva `<C-r>` en la línea de comandos, donde inserta un registro: no mide el `:normal`. Línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1807, backend: tests: 279`. Puerta: `verificar: VERDE (138 s)` y, en el segundo commit, `verificar: VERDE (166 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; 440 casos contra Vim y contra el motor de `dev`, con insertar, `.`, conteos, tres niveles de anidado, `:g`, `:{rango}norm`, `u` fallido fuera de una macro y la pila en su tope de 500). Un hallazgo para arreglar, que el cambio introducía: un `u` con cuenta tras cambios sin cortar (`:norm xx3ux` → `abcdefghijkl`, Vim `bcdefghijkl`). Arreglado en el segundo commit, con su prueba, que revisé yo. Tres que ya estaban: `:normal` sin rango lleva el cursor a la columna 0, el cursor tras `<C-r>` en una macro que insertó, y los casos con `<C-r>` dentro de `:` que no miden `:normal`.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (la cuenta del `u`, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar por la razón esperada antes de cada arreglo)
- Issues: sin pedidos
- PR: #155
- Siguiente: `:normal` sin rango deja el cursor donde está, como en Vim (`lx:norm lx<CR>` en `abcdefghijklmnop` → Vim `acefghijklmnop` [0,2], motor `adefghijklmnop` [0,1]): el bucle de `:normal` hace `setCursor([r, 0])` también sin rango

## Loop 87 · QA · 2026-12-22
- Qué: mientras el examen con cuenta espera al servidor antes de cerrarse, el aviso de que se cierra se lee en la página. Sigue el patrón de «Entrando…» del perfil: el botón conserva «Continuar» en espera (`aria-disabled`, sin soltar el foco) y debajo un aviso `muted small` con `role=status` dice «Cerrando el examen…». En el escritorio, el aviso no ensancha el botón.
- Por qué: el parte dio QA (más deuda, 10). Su «Siguiente» (acelerar `Puzzles.test.tsx`) no lo tomé: `loop.py salud` lo cuenta en 7 entradas, pero la última es el Loop 77, y en esta sesión el rojo de carga fue `Profile.test.tsx`. Sería trabajo de borde. Jugué en Chromium lo que cambió el Loop 85 (el examen con cuenta, con el servidor tardando 3 s): lo único visible mientras esperaba era la etiqueta del botón en espera, a 2,11:1 sobre el verde del pie. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1808, backend: tests: 279` (la primera salió roja por mi recorrido exploratorio, `TS6133` en `e2e/django/zz-qa.e2e.ts`, que no es de `dev`; la saqué del árbol y la repetí). Recorrido propio con Playwright contra Django (`page.route` demora 3 s el `GET progress/` del cierre), a 390 y 1280 px, con capturas: con `dev`, el botón medía `color rgb(255,255,255)`, `opacity 0.45` sobre `rgb(220,243,230)`, y en la captura, 2,11:1. Con el cambio, el aviso `rgb(81,84,118)` sobre `rgb(220,243,230)` da 6,25:1, y las cajas son `AVISO {x:16,…,width:358}` bajo `BOTON {x:16,…,width:358}` a 390 px y `AVISO {x:879,…,width:124.5}` bajo `BOTON {…,width:124.5}` a 1280 px (el aviso no ensancha el botón). También mandé un nombre inválido al reclamo del certificado (vacío, después «A»): `Escribe el nombre que va en el certificado: de 2 a 60 caracteres.`, sin reclamar. La prueba de la espera, con el `Player.tsx` de `dev`: `1 failed | 22 passed`; con el cambio, `Tests 23 passed (23)`. `npx playwright test --trace off`: `72 passed (2.4m)`. Puerta: `verificar: VERDE (157 s)` y `VERDE (152 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; armó el pie con los tres CSS reales en Chromium, claro y oscuro, a 1280, 390 y 320 px, con acierto y con error, con y sin el envoltorio). Sin hallazgos que bloqueen. El pie del examen sin esperar y el de los demás modos miden igual que en `dev`. El aviso da 6,25 y 6,07:1 en claro y 7,77 y 8,49:1 en oscuro. Hubo dos menores. El nombre de la prueba y axe en la espera los apliqué en el segundo commit, que revisé yo. El otro lo dejé así: en el escritorio, el aviso ocupa dos líneas y el pie crece 14 px mientras espera (como mucho 4 s), sin cortar ni desbordar.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no (en el escritorio, el aviso ensanchaba el botón: lo vi en la captura); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (1.4.3, el contraste del texto que informa; 4.1.3, el mensaje de estado; 2.4.3, el foco que no se suelta)
- Issues: sin pedidos
- PR: #156
- Siguiente: acelerar `src/screens/Profile.test.tsx` («borrar pregunta antes…», 1,9 s sin carga): salió como rojo de carga en los Loops 84 y 85

## Loop 88 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los seis ejercicios `bug` del mundo «Archivos, tipos y pruebas» de Python que no lo tenían (dos en `archivos-y-json`, dos en `type-hints`, dos en `pruebas`); 24 textos. Quien marca una línea que está bien (el `with open`, el `import json`, la anotación `dict[str, float]`, `area(3, 4.5)` con un `int`, el `raise ValueError` de `parse_age`, la fórmula de `apply_discount`) lee por qué esa no es; donde el error sale por otra línea, el texto dice dónde está. Sin tocar consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Es el «Siguiente» del Loop 84. Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1808, backend: tests: 279`. Cada programa con `python3` 3.13.18, `mypy` 2.3.1 y `pytest` 9.1.1: `ValueError: I/O operation on closed file.` (y `notas.txt` queda con `primera`), `TypeError: the JSON object must be str, bytes or bytearray, not TextIOWrapper` (con `json.load(f)` imprime `oscuro`), mypy `c.py:6: error: Incompatible types in assignment` y `d.py:3: error: Argument 1 to "append" of "list" has incompatible type "str"` (los dos corren: `{'cocina': 13.5, 'baño': '6 m2'}` y `4`), pytest `ValueError: edad negativa` y `assert 150.0 == 100`; con `pytest.raises(ValueError)` y `== 150`, pasan. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (127 s)` y `verificar: VERDE (129 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio; corrió los seis programas con python3, mypy y pytest, comprobó las claves contra `checkFeedback`, el formato de `export_content` byte a byte y que sin los `lineFeedback` nuevos el JSON es igual al de `dev`). Sin hallazgos que bloqueen. Dos menores: «`len` … imprime `4`» pasó a nombrar a `print` (aplicado en el segundo commit, que revisé yo); «da 150» frente a `150.0` lo dejé, coherente con el `explain`.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento no (un texto, tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); revisión con `engineering-code-review`
- Issues: sin pedidos
- PR: #157
- Siguiente: `lineFeedback` en los `bug` de Go (25 de 44 lo tienen, la pista con menos cobertura)

## Loop 89 · JUEGO · 2026-12-22
- Qué: sin cambio de código; abrí el issue #158 (`loop:necesita-humano`) con el «Siguiente» del Loop 37, que seguía sin dueño: si un acierto con ayuda, un reto de Vim sobre el par o un texto bajo la meta suman a la seguidilla que devuelve una vida. Hoy suman los tres (`gainCombo` en `screens/Player.tsx`: `check` no mira `turn.hint`, y `onVimSolved` y `onTypingSolved` llaman a `gainCombo` fuera del legendario), y un Vim con la solución vista no suma ni corta. La misma seguidilla da la XP de la mejor seguidilla (`xpFor`) y la misión «Acierta N seguidos». El issue trae tres opciones, con la de hoy como provisional.
- Por qué: el parte dio JUEGO (más deuda, 12) porque el Loop 85 tocó `core/game.ts` (solo el comentario de `applyExam`) y `core/certification.test.ts`; no cambió ninguna regla. Las reglas del README ya se compararon con `core/` en los Loops 54, 72 y 83 sin diferencias, y esta vez revisé además lo que esos no nombran: la meta de racha (`streakGoal.ts`), el repaso y repasar por adelantado (`review.ts`, `applySession`), las misiones (`quests.ts`), las vidas y su devolución (`LevelPlayer.tsx`, `Player.tsx`), las estrellas (`starsFor`, mínimo 1) y la fusión de un nivel saltado en un dispositivo y jugado en otro (`mergeProgress`). Sin diferencias. El «Siguiente» del Loop 37 es una regla que el README no resuelve (LOOP.md §6: un issue en vez de elegir), como el #119 que terminó en el Loop 85.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1808, backend: tests: 279`. `git show --stat a7753fa`: en `frontend/src/core` solo `game.ts` (5 líneas del comentario de `applyExam`) y `certification.test.ts`. Ejercicios por nivel en las semillas (para el repaso rápido de 5 que suma a la racha): `[(9, 121), (10, 27), (12, 429)]`, ninguno bajo 5. Issue creado con `gh api`: `158 https://github.com/bfigueroa99/Poliglota/issues/158`.
- Rinde: nada
- Revisión: propia (esta sesión no tiene la herramienta Agent): releí el diff (solo esta entrada) y cada afirmación del issue contra el código: `check` llama a `gainCombo` sin mirar `turn.hint`; `onVimSolved` con `gaveUp` no llama ni a `gainCombo` ni a `loseHeart`; `xpFor` suma `2 * Math.max(0, o.maxCombo - 2)`; `levelActivity` pasa `o.maxCombo` a la misión de seguidilla; la vida vuelve solo con `spec.mode === 'level'`. Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · medium, al primer intento sí; revisión: la sesión (opus) · high
- Skills: ninguna de la tabla (sin cambio de código, no hubo prueba que escribir)
- Issues: Refs #158
- PR: #159
- Siguiente: cuando Benjamin responda el #158, aplicar la opción elegida con su prueba de pantalla (`Player.test.tsx`)

## Loop 90 · META · 2026-12-22
- Qué: `loop.py salud` (`rojos_de_carga`) busca el archivo en toda la frase que nombra el «rojo de carga» (cortada por «. » o «;»), antes o después de la frase, y una negación delante («sin», «no hubo», «ningún», «no es», «no fue», «ni») la anula. Hoy dice `rojos de carga repetidos: src/screens/Puzzles.test.tsx en 7 entradas (la última, Loop 77), src/screens/Profile.test.tsx en 3 entradas (la última, Loop 85)`; antes solo nombraba Puzzles.
- Por qué: el parte dio META (más deuda, 12; JUEGO seco cedió; el META anterior fue el Loop 78). `loop.py salud`: 88 iteraciones, Rinde de las últimas 10 con dos `nada`, ninguna corrida muerta. El mecanismo del Loop 78 perdía una forma vista dos veces: los Loops 84 y 85 escribieron «por `src/screens/Profile.test.tsx`, que pasó aislado: rojo de carga», y el Loop 87 vio Profile en la puerta mientras `salud` seguía nombrando solo Puzzles (LOOP.md §10). No tomé el «Siguiente» del Loop 78 (acelerar `Puzzles.test.tsx`): es de QA.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 134, frontend: tests: 1808, backend: tests: 279`, con un rojo de carga: `src/screens/Certification.test.tsx` pasa aislado (1 worker). Sin el cambio, `python3 -m unittest loop.test_loop -k rojo` → `AssertionError: 'rojos de carga repetidos: src/screens/Profile.test.tsx en 2 entradas (la última, Loop 2)' not found`, `FAILED (failures=1)`; con él, `python3 -m unittest loop.test_loop` → `OK`. Mutantes sin `SIN_ROJO` y, tras la revisión, sin «no es», «no fue» y «ni» → `FAILED (failures=1)` cada uno. Extraje frase por frase de la bitácora real: solo se suman los Loops 84 y 85, todo verdadero positivo. `loop.py check` → `check: ok`. Puerta: `verificar: VERDE (132 s)` y `verificar: VERDE (133 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio; corrió `rojos_de_carga` sobre la bitácora real con la regex vieja y la nueva: solo cambian los Loops 84 y 85; la prueba nueva falla con el `loop.py` de `dev`). Sin nada bloqueante. Dos menores, los dos en el segundo commit: quedaba el comentario viejo («lo que sigue … es otra cosa»), y «no es rojo de carga» o «ni rojo de carga» con el archivo delante lo contaban (ahora son negaciones, con su caso en la prueba). Lo teórico, una frase que niega un rojo y anota otro, lo dejé.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (las negaciones, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #160
- Siguiente: que `puerta` nombre los archivos en su línea verde («(con 1 archivos repetidos aislados por carga: `src/…`)»), así la Verificación cita una forma fija y `salud` no depende de la prosa

## Loop 91 · VIM · 2026-12-22
- Qué: `:normal` sin rango corre las teclas desde donde está el cursor, como `ex_normal` de Vim; con rango (también `.` y el que pasa `:g`), cada línea sigue empezando en la columna 0 (`frontend/src/vim/engine.ts`, `ex`). Antes el bucle hacía `setCursor([r, 0])` también sin rango.
- Por qué: el «Siguiente» del Loop 86: `lx:norm lx<CR>` en `abcdefghijklmnop` daba `adefghijklmnop` [0,1] y Vim da `acefghijklmnop` [0,2]. El parte dio VIM (más deuda, 10; JUEGO seco cedió).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1808, backend: tests: 279`. `loop.py vim abcdefghijklmnop 'lx:norm lx<CR>'` → `{"texto": "acefghijklmnop", "modo": "normal", "cursor": [0, 2]}`; igual para los otros siete casos de la prueba nueva (`$:norm x`, `w:norm dw`, `ll:norm hx`, `ll:norm i-`, `l:norm jx` → `ab\nc` [1,0], `w:.norm dw` → `dos tres` [0,0], `ll:2norm x` → `abc\nbc` [1,0]). Sin el cambio, `npx vitest run src/vim/engine.test.ts -t "sin rango corre"` → `×`, recibido `adefghijklmnop` [0,1]; con él, `npx vitest run src/vim/` → `Tests 106 passed (106)`. Las `solution` de `vim.json` con `:norm` llevan todas rango o `:g`. Puerta: `verificar: VERDE (138 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio): 31 casos por `loop.py vim --casos` y por el motor (curswant, modos, `:'<,'>`, `:'a`, `:-`, `:+`, `:norm!`, `:g`); con `loop/91` 30 de 31 iguales a Vim, con `dev` 19 distintos (el cambio corrige 18); la prueba nueva falla con el `engine.ts` de `dev`. Nada que bloquee ni arreglar. Uno menor, de antes: la cuenta delante de `:` (`ll2:norm x`) no escribe el rango `.,.+N-1` de Vim; queda como «Siguiente».
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #161
- Siguiente: una cuenta antes de `:` escribe el rango `.,.+N-1`, como Vim (`ll2:norm x` en `abc\nabc\nabc` → Vim `bc\nbc\nabc` [1,0], motor `ab\nabc\nabc` [0,1]): el caso `':'` de `engine.ts` guarda la cuenta en `searchCount` y no la pasa a la línea de comandos

## Loop 92 · CONTENIDO · 2026-12-22
- Qué: `lineFeedback` en los cuatro ejercicios `bug` del mundo «Biblioteca estándar» de Go que no lo tenían (`strings-y-strconv`, `fmt-y-errores` y dos en `ordenar-y-buscar`): 15 textos. Quien marca una línea que está bien (el `strings.Builder` con su valor cero, el `range`, la coma de `i > 0`, el `errors.New` y el `errors.Is`, la llamada a `sort.Slice`, el `fmt.Println` tras un `slices.Sort` que no devuelve nada) lee por qué esa no es; si el error sale en otra línea, el texto dice dónde. No cambian consignas, código, respuestas ni ids.
- Por qué: el parte dio CONTENIDO (más deuda, 12). Es el «Siguiente» del Loop 88: Go pasa de 25 a 29 de 44 `bug` con `lineFeedback`. Directiva §1, punto 2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1809, backend: tests: 279`. Cada programa con go1.27.5: `"\x01, \x02, \x03"` contra `"1, 2, 3"` con los dígitos; con `%v`, `reservar 3: sin stock false <nil>`, y con `%w`, `reservar 3: sin stock true false`; el comparador `[i]`/`[i]` deja `[{Ana 30} {Luis 25} {Eva 35}]` y con `[j]` da `[{Luis 25} {Ana 30} {Eva 35}]`; `d/main.go:10:15: slices.Sort(nums) (no value) used as value`. Ninguna clave es la `answer` y todas están dentro de `code`; la semilla vuelve a dar los mismos bytes con `json.dumps(indent=2, ensure_ascii=False)`. `npx vitest run src/content/content.test.ts` → `Tests 43 passed (43)`. Puerta: `verificar: VERDE (127 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, en su propio worktree): sin hallazgos, ni para arreglar ni menores. Comprobó que, sin los `lineFeedback`, el JSON es igual al de `dev`; que son 4 ejercicios y 15 textos con claves válidas; que pasan las 101 pruebas de `src/content`; que cada texto cuadra con Go de verdad (incluido el aviso de `go vet` sobre `string(n)`), y que ninguno contradice el `explain`.
- Modelos: contexto, puerta y cierre: comando; contenido: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna (`docs/CONTENIDO.md` es la regla); la revisión, con `engineering-code-review`
- Issues: sin pedidos
- PR: #162
- Siguiente: `lineFeedback` en los `bug` de Go del mundo «Concurrencia y pruebas» (`select-y-context`, `mutex-y-carreras`, `pruebas`)

## Loop 93 · QA · 2026-12-22
- Qué: en la pantalla de un taller, los botones ‹ y › de los pasos («Paso anterior» y «Paso siguiente») miden 40 px de ancho, y 44×44 con el dedo. Antes medían 23×40, bajo los 24 px de WCAG 2.5.8. Toman la regla del calendario de la racha (`styles.css`: `.calendar-nav .small-btn, .ws-steps .small-btn`, del Loop 46). `chicos` pasa de `e2e/estatico/objetivos.e2e.ts` a `e2e/paginas/diseno.ts`, y `e2e/estatico/talleres.e2e.ts` suma dos pruebas: cada control de un taller ≥24×24 en escritorio, y ‹ › ≥44×44 con el dedo.
- Por qué: el parte dio QA (más deuda, 12). No tomé su «Siguiente» (acelerar `Profile.test.tsx`): en esta sesión no hubo rojo de carga y sería trabajo de borde. Recorrí lo que la e2e de temas no recorre: 13 pantallas a 390 px, en claro y oscuro (talleres, un taller, certificación, guía, reto, repaso adelantado, leyenda, repaso rápido, verificar, pista Go, práctica de un mundo, examen y certificado), con axe, el contraste de lo que axe dejó sin decidir y el desborde. Todas salieron limpias. Después jugué con el teclado un `bug` de «Hola, Go», y medí los controles: solo ‹ y › del taller quedaban bajo el mínimo. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1809, backend: tests: 279`. La medida en Chromium a 390 px: `Paso anterior {"width":23.3125,"height":40}`, y con `hasTouch` `{"width":23.3125,"height":44}`. Las e2e nuevas, con el `styles.css` de `dev`: `button «Paso anterior» 23×40`, `button «Paso siguiente» 23×40` y `Expected: >= 44 · Received: 23.3125` (`2 failed | 6 passed`); con el cambio, `8 passed (16.5s)`. `npx playwright test --trace off`: `74 passed (2.3m)`. Puerta: `verificar: VERDE (135 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Sin nada que arreglar ni que bloquee. Comprobó que `.ws-steps` solo existe en `Workshops.tsx`, con los dos `.small-btn`, y que ningún otro CSS los redefine. Con el `styles.css` de `dev`, las dos pruebas nuevas fallan por 23 px. El traslado de `chicos` es exacto. Dejó dos menores opcionales, que no apliqué: la regla vive en `styles.css`, junto a la del calendario, y no en `workshops/workshops.css`; y ninguna prueba mira el desborde a 390 px con `hasTouch` (por la cuenta cabe, pero no está medido).
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (2.5.8, el tamaño mínimo de lo que se toca)
- Issues: sin pedidos
- PR: #163
- Siguiente: medir el desborde de un taller a 390 px con `hasTouch` (‹ › de 44 más el contador y la barra), el menor que dejó la revisión del Loop 93

## Loop 94 · BACKEND · 2026-12-22
- Qué: un 500 en `/api/` responde JSON. Sin DEBUG, Django respondía su página HTML del 500, y el cliente (`frontend/src/api.ts`) lee toda respuesta que no es JSON como «no hay servidor»: la app decía «sin conexión» (o «No hay conexión con el servidor» al entrar) cuando el servidor sí estaba y falló. Ahora `handler500` es `config.views.server_error`: en `/api/`, 500 `{"error": "El servidor tuvo un problema y no pudo responder. Prueba de nuevo en un rato."}` con `Cache-Control: no-store` y sin el detalle, que queda en el log de `django.request`; fuera de `/api/` (el admin), la página de siempre. `backend/README.md` lo dice, con la nota de que con `DJANGO_DEBUG=1` sale la página técnica.
- Por qué: el parte dio BACKEND (más deuda, 13; JUEGO seco cedió). Tomé el «Siguiente» del Loop 81. El cliente ya llevaba un 500 en JSON a `fail` con `offline: false` (lo cubre `state.test.tsx`), así que el arreglo es solo del servidor. Directiva §1, punto 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1809, backend: tests: 279`. Sin `handler500`, `manage.py test config.tests.ServerErrorTests` → `AssertionError: 'text/html; charset=utf-8' != 'application/json'`; con él → `Ran 2 tests … OK`. Puerta: `verificar: VERDE (139 s)` y `verificar: VERDE (141 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio; vio fallar la prueba sin el handler, que `django.request` registra en ERROR y que `api.ts` lleva el 500 JSON a `fail(500)`). Nada que bloquee. Cuatro menores: la nota de DEBUG en el README (aplicada, segundo commit); `request.path` en vez de `path_info` (no aplicado: no hay `FORCE_SCRIPT_NAME` y `csrf_failure` usa el mismo criterio); la prueba del admin llama a la vista directo (el enlace lo cubre la de `/api/`); y un 404 o 400 en `/api/` sigue en HTML, previo al cambio.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento sí (la nota del README, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el handler); el revisor leyó `engineering-code-review`
- Issues: sin pedidos
- PR: #182
- Siguiente: que un 404 o un 400 de Django en `/api/` (una ruta que no existe, un `Host` no permitido) responda JSON (`handler404`, `handler400`), sin romper la lectura de «sin servidor» de un 404 no JSON en `api.ts`

## Loop 95 · ISSUE · 2026-12-22
- Qué: la bienvenida y el perfil dicen, a la vista, que Políglota es gratis, sin suscripción ni anuncios, sin esperar a que vuelvan las vidas, que el progreso se exporta y que el contenido es CC BY-SA 4.0. Es `FreeNote` en `ui/common.tsx`, un `<p role="note">`. En la bienvenida va bajo «Empezar», solo la primera vez; en el perfil, bajo «Tus datos», después de la confirmación y del aviso. Sus estilos: `.free-note` y `.hero .hero-text > p.free-note`.
- Por qué: el parte dio ISSUE (14 pedidos del dueño) y tomé el más antiguo, #164, que sale del estudio de competencia con Falcon: la queja que más se repite en el rubro es el cobro, y la app no decía que no cobra. Sin nombres ni cifras de otras apps, como pide el issue.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1809, backend: tests: 281`, con un rojo de carga en `src/screens/Certification.test.tsx` que pasó aislado. Antes del cambio, `npx vitest run src/screens/Home.test.tsx src/screens/Profile.test.tsx` → `2 failed | 34 passed`, con `Unable to find role="note"`; después → `36 passed`. Con el orden anterior del perfil, la prueba de «Tus datos» → `1 failed`. En Chromium sobre `vite preview`: `390 nota 14px párrafo 16px` y `1280 nota 14px párrafo 18px`. Puerta: `verificar: VERDE (144 s)` y `verificar: VERDE (142 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, en su worktree, con Chromium a 390 y 1280 px, en claro y oscuro). Tres hallazgos, los tres corregidos:
  - «sigues al tiro» es chilenismo y `docs/CONTENIDO.md` pide español neutro: ahora dice «sigues de inmediato».
  - A 390 px la nota salía a 16 px: `.hero-welcome .hero-text > p` de `redesign.css` le ganaba en especificidad.
  - En el perfil, la nota quedaba entre «Borrar progreso» y su confirmación.

  También dos menores, aplicados: las pruebas ya no ubican la nota por clase y la de quien ya juega dice que es una guardia; y se quitó el `aria-label` «Sin cobros», que no coincidía con el texto visible. Confirmó que todo lo que dice la nota es cierto en el código: las vidas no esperan (`Player.tsx`), Exportar está en el perfil y la licencia está en `seeds/LICENSE`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (tres arreglos tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar sin el cambio), `.claude/skills/accessibility-review/SKILL.md` (rol, nombre y tamaño de la nota); el revisor leyó `engineering-code-review`
- Issues: Refs #164
- PR: #183

## Loop 96 · ISSUE · 2026-12-22
- Qué: quedarse sin vidas en un nivel guarda lo fallado en el repaso para mañana. Lo hace `fileMissed` en `core/game.ts`, que no da XP ni toca la racha ni el nivel, y `Player.tsx` la llama al pasar a la fase `failed`, solo en el modo `level`. La pantalla «Te quedaste sin vidas» suma: «Sin espera: vuelve a intentarlo ahora. Y lo que fallaste queda en tu repaso para mañana.». La viñeta de Vidas del README también lo dice.
- Por qué: el parte dio ISSUE (13 pedidos del dueño) y tomé el más antiguo, #165, que sale del estudio de competencia con Falcon: en otras apps, las vidas cortan el estudio. Las de Políglota no lo cortan, pero no había una prueba que lo fijara, y lo fallado se perdía si el jugador volvía al mapa sin terminar el nivel.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1812, backend: tests: 281`. Sin la función, `npx vitest run src/core/game.test.ts` → `1 failed | 88 passed` (`fileMissed is not a function`); con ella → `89 passed`. Sin el cambio de pantalla, `src/screens/Player.test.tsx` → `1 failed | 34 passed` (`Unable to find … Sin espera`); con él, junto a `PlayerFlows` → `38 passed`. En Chromium a 390 px, con una e2e temporal que se borró (primer nivel de Python, tres errores): el repaso quedó con 3 ejercicios en la caja 1 para el 2026-12-23, el ancho medido fue `ANCHO 390` y «Seguir con lo que falta» volvió a los ejercicios. Puerta: `verificar: VERDE (137 s)` y `verificar: VERDE (133 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio). Nada que bloquee. Rompió el cambio tres veces (el `Player.tsx` de `dev`, sin la llamada a `fileMissed` y con `aria-disabled`) y las pruebas fallaron las tres. Tres menores, aplicados en el segundo commit:
  - Al reintentar y volver a quedarse sin vidas, todo lo costado se marca otra vez (`misses` 1, 2, 3), sin efecto visible: la nota de `fileMissed` ahora lo dice.
  - «al tiro» pasa a «enseguida» en el README y en el nombre de la prueba.
  - El mensaje del primer commit también dice «al tiro»; queda así, porque no se reescribe lo empujado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los menores, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las dos pruebas vistas fallar sin el cambio), `.claude/skills/accessibility-review/SKILL.md` (el párrafo nuevo sin atenuar y axe en la prueba)
- Issues: Refs #165
- PR: #184

## Loop 97 · ISSUE · 2026-12-22
- Qué: pruebas de ida y vuelta del progreso con todos sus campos. `frontend/src/test/fullProgress.ts` es un progreso tipado como `Required<Progress>`, con cada campo y los opcionales anidados puestos (los anidados, a mano), y su copia en JSON está en `backend/progress/tests/fixtures/progreso-completo.json`; una prueba de `storage.test.ts` exige que sean iguales. Lo comparan entero: la lectura y la fusión (`storage.test.ts`), en el perfil exportar → borrar → importar (`Profile.test.tsx`), y en `state.test.tsx` crear una cuenta, o entrar a una que tenía menos, con lo jugado sin cuenta y el servidor simulado. En el backend, `FullProgressTests` valida el JSON y lo trae de vuelta con GET (salvo la compra y el accesorio: esa base no tiene monedas). Ninguna ida y vuelta perdía nada: no hubo bug que arreglar.
- Por qué: el parte dio ISSUE (12 pedidos del dueño) y tomé el más antiguo, #166, que sale del estudio de competencia con Falcon: perder el avance al entrar con otra cuenta es una queja del rubro. Así, un campo nuevo de `Progress` no compila hasta entrar en el fixture, y desde ahí lo exigen la lectura, la fusión y la validación del servidor.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1814, backend: tests: 281`. `npx vitest run src/core/storage.test.ts src/screens/Profile.test.tsx src/state.test.tsx` → `49 passed`. Mutaciones, todas revertidas: sin la fusión de `ability` en `mergeProgress` → `2 failed` (la fusión y «Entrar»); sin `merged.doneAt` en `mergeWorkshops` → `1 failed`; con un campo `nuevo?` en `Progress` → `tsc` `TS2741 … missing in type 'Required<Progress>'`. `manage.py test progress.tests.test_progress.FullProgressTests` → `OK`. Puerta: `verificar: VERDE (154 s)` y `verificar: VERDE (156 s)`, con `PUERTA VERDE · sello guardado` en los dos commits; la segunda contó loop 135, frontend 1820 y backend 282 pruebas.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Encontró que `Required` solo cubre el primer nivel: faltaban `MonthRecord.badge` y `WorkshopRecord.doneAt`, y quitar sus fusiones no hacía fallar nada. Quedaron en el fixture, con los logros que ganan (`insignia`, `taller`), y el comentario dice el límite. Un menor, aplicado: el espía de `HTMLAnchorElement.prototype.click` ahora se restaura. Otro anotado como límite: `FullProgressTests` deja fuera la compra y el accesorio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los campos anidados, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar con una mutación)
- Issues: Refs #166
- PR: #185
- Siguiente: que una prueba recorra los tipos de `Progress` y exija cada opcional anidado en `fullProgress`, para no depender de ponerlos a mano

## Loop 98 · ISSUE · 2026-12-22
- Qué: `loop.py cobertura` muestra, por pista y por mundo y de peor a mejor, cuántas opciones equivocadas tienen su explicación. En choice y trap cuenta el `feedback` opción por opción; en bug, los ejercicios con algún `lineFeedback` (ahí cada línea sana es una «opción», y la regla pide explicar los errores típicos). No cuenta una clave que sea la correcta, que esté fuera de rango o que tenga texto vacío. `--pista ID` lista los ejercicios a los que les falta explicación y `--tope N` limita los mundos (0: todos). LOOP.md §5 lo nombra.
- Por qué: el parte dio ISSUE (11 pedidos del dueño) y tomé #171, que sale del estudio de competencia con Falcon y guía a #172. El resultado, que el issue pide anotar aquí: choice y trap están al 100 % (7628 de 7628 opciones equivocadas, en 2574 ejercicios); falta en los bug, 899 de 996 con `lineFeedback` (90,3 %). Las pistas peores son sql 11/17 (64,7 %), go 29/44 (65,9 %), python 31/45 (68,9 %) y nube-y-devops 23/33 (69,7 %); los mundos peores, python/fundamentos 1/5 y nube-y-devops/automatizar 2/9. Así, lo que le queda a #172 es `lineFeedback` en los bug.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 135, frontend: tests: 1820, backend: tests: 282`. Con el `loop.py` de `dev`, `python3 -m unittest loop.test_loop -k Cobertura` → `FAILED (errors=4)`; con el cambio, `Ran 4 tests … OK`. Son tres pruebas sobre semillas chicas en un directorio temporal y una sobre las semillas del repo. `loop.py cobertura --tope -1` → sale 1 con su mensaje. `loop.py check` → `check: ok`. Puerta: `verificar: VERDE (156 s)` y `verificar: VERDE (141 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio). Nada que bloquee. Contó las semillas con un script propio (choice 2510, trap 64, bug 996; 7628/7628 y 899/996, igual que `cobertura`) y la lógica coincide con `checkFeedback` (`validate.ts`). Cuatro mutaciones (contar la correcta, texto de espacios, orden, ignorar `--tope`) rompen alguna prueba. Cuatro menores; apliqué tres en el segundo commit:
  - `--tope -1` quitaba el último mundo: ahora se rechaza.
  - `--tope` no se aplicaba con `--pista`: ahora sí (por omisión muestra todos).
  - Una pista sin bugs mostraba 100,0 % en bug: ahora «—».
  - El cuarto era no contar mal las pruebas en esta entrada.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los menores, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas vistas fallar sin el cambio)
- Issues: Refs #171
- PR: #186

## Loop 99 · ISSUE · 2026-12-22
- Qué: `frontend/index.html` trae metadatos para compartir y buscar. Open Graph: título, site_name, la misma descripción que `description` (que ahora dice «Gratis, en español y sin anuncios»), `website`, `es_CL` y la imagen con su tipo, medida y alt. También la tarjeta `summary_large_image` de Twitter y un JSON-LD `WebApplication`: gratis y en español, MIT para la app y un `hasPart` `LearningResource` CC BY-SA 4.0 para el contenido. La imagen es `frontend/public/og-peuco.png` (Peuco, el nombre y lo que enseña, 1200×630) y la dibuja `frontend/scripts/og-image.mjs` con el Chromium de Playwright. Va con la dirección completa si se construye con `POLIGLOTA_PUBLIC_ORIGIN`: la valida `src/publicOrigin.ts`, la pone `vite.config.ts` y la pasan el `Dockerfile` y `compose.yaml`. Sin la variable, la ruta queda relativa (`./og-peuco.png`).
- Por qué: el parte dio ISSUE (10 pedidos del dueño) y tomé el más antiguo, #167, que sale del estudio de competencia con Falcon: un enlace compartido no mostraba nada y los buscadores no tenían datos para presentar la app.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 139, frontend: tests: 1820, backend: tests: 282`. Sin el cambio, `npx vitest run src/share-meta.test.ts` → `5 failed`; con él → `5 passed`, y `src/publicOrigin.test.ts` → `3 passed`. La e2e `npx playwright test --project=estatico metadatos` → `1 passed`: index.html construido, la imagen llega como `image/png` de 1200×630 y la consola queda sin avisos de la CSP; con el `index.html` de `dev` falla (lo vio el revisor). Construido con `POLIGLOTA_PUBLIC_ORIGIN=https://poliglota.example` → `content="https://poliglota.example/og-peuco.png"`; con `https://x.example/app`, el build se corta con su mensaje. Puerta: `verificar: VERDE (142 s)` y `verificar: VERDE (159 s)`, con `PUERTA VERDE · sello guardado` en los dos commits. El segundo dio el aviso `toca la puerta: frontend/vite.config.ts`, con `Frontera:`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Encontró uno importante: con `og:image` relativo, X y LinkedIn dejan la tarjeta sin imagen. Lo resolví con `POLIGLOTA_PUBLIC_ORIGIN` al construir, nunca a partir del `Host`. Dos menores, aplicados: el script nombraba una prueba que no existe, y la licencia CC BY-SA del `WebApplication` se leía como la del software, que es MIT. `es_CL` se dejó porque lo pide el issue. También confirmó que `portada.e2e.ts` ya fallaba en `dev` a 1280×720 y 1366×657, por la `FreeNote` del Loop 95 en el héroe: está en el issue #187.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la dirección completa, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio)
- Issues: Refs #167
- PR: #188

## Loop 100 · ISSUE · 2026-12-22
- Qué: la nota de lo gratis (#164) en la bienvenida va en corto (`FREE_NOTE_SHORT` en `frontend/src/ui/common.tsx`: gratis, sin suscripción ni anuncios, sin esperar vidas, el progreso se exporta y CC BY-SA 4.0) y al lado de «Empezar», en una columna nueva `.welcome-aside` bajo «Parte por …», en vez de debajo del botón. La licencia va en un `span.nowrap`. El perfil sigue con la nota larga. El héroe vuelve a 358 px a 1280×720 (tope 396) y a 350 px a 1366×657 (tope 361,35); antes medía 425 y 436.
- Por qué: el parte dio ISSUE (10 pedidos del dueño) y tomé #187, un bug de OWNER: `frontend/e2e/estatico/portada.e2e.ts` estaba roja en `dev` desde el Loop 95, porque la nota bajo «Empezar» alargaba el héroe y las pistas quedaban bajo el pliegue. Las e2e no entran en la puerta.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 139, frontend: tests: 1828, backend: tests: 282`. En `dev`, `npx playwright test --trace off e2e/estatico/portada.e2e.ts --project estatico` → `2 failed` (425,41 > 396 y 436,28 > 361,35); con el cambio → `4 passed`. La prueba de pantalla de `Home.test.tsx` (texto corto, cada punto y la nota en el mismo contenedor que «Empezar») falló sin el cambio (`toHaveTextContent` con la nota larga) y pasa con él. La e2e completa `npx playwright test --trace off` → `75 passed (2.3m)`; tras la revisión, `portada movil empezar temas` → `15 passed`. Medí en Chromium que «CC BY-SA 4.0» queda en un solo trozo y sin scroll horizontal a 320, 390, 446, 1280, 1294 y 1366 px, y miré capturas a 1280, 800 y 390. Puerta: `verificar: VERDE (144 s)` en los dos commits, con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Nada bloqueaba: confirmó en el build de producción las cuatro medidas, 390 y 320 px sin scroll horizontal, el perfil intacto, un contraste de ~12:1 y que la prueba de #164 falla con el `Home.tsx` de `dev`. Dos menores, aplicados: el espacio duro no evitaba que el navegador cortara tras el guion de «BY-SA» (ahora va en un `span.nowrap`), y el comentario de la prueba decía «misma fila» cuando comprueba el mismo contenedor (a 390 px se dobla; la altura la cuida `portada.e2e.ts`). Lo anotó, ajeno a este diff: `redesign.css` oculta `.welcome-actions` sin `data-skin='atlas'`, y la nota ahora vive ahí; hoy Atlas es el único tema.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los menores, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la e2e y la prueba de pantalla vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la pantalla (contraste, rol `note`, axe y tamaños)
- Issues: Refs #187
- PR: #189

## Loop 101 · ISSUE · 2026-12-22
- Qué: puse «Reportar un error ↗» al pie de cada ejercicio, de la lección y del cajón de la lección (`frontend/src/ui/ReportLink.tsx`, que se usa en `Player.tsx`; estilos `.report-line` y `.report-link`). El enlace abre `github.com/bfigueroa99/Poliglota/issues/new` en otra pestaña (`noopener noreferrer`), con el título y el cuerpo ya escritos: pista, nivel, clave del ejercicio (`exerciseKey`), consigna, código y respuesta elegida. Todo va con `encodeURIComponent`, recortado a 400 puntos de código por campo y en bloques que no se rompen con comillas invertidas. No usa backend ni manda datos personales.
- Por qué: el parte dio ISSUE (9 pedidos del dueño) y tomé #170, el más antiguo de una iteración.
- Verificación: la línea base dio `LÍNEA BASE VERDE · loop: pruebas: 139, frontend: tests: 1828, backend: tests: 282`. Las 2 pruebas de pantalla de `Player.test.tsx` fallaron sin el cambio de `Player.tsx` (`Unable to find an accessible element with the role "link"`) y pasan con él. Las de `ui/ReportLink.test.ts` fallaron antes del arreglo de la revisión (la del emoji, con `URIError: URI malformed`) y pasan: `43 passed` junto con `Player.test.tsx`. Puerta: `verificar: VERDE (138 s)` y `verificar: VERDE (137 s)`, con `PUERTA VERDE · sello guardado`. La e2e completa `npx playwright test --trace off` dio `75 passed` antes y después de la revisión. En Chromium a 390 px medí un contraste de 6,72 en tema claro y 10,04 en oscuro, un área táctil de 45 px y el foco visible, y miré las capturas de la lección y del ejercicio.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró un bug confirmado: `clip` cortaba por unidades UTF-16, así que un emoji en el carácter 400 dejaba un surrogate suelto, `encodeURIComponent` lanzaba URIError en pleno render y se desmontaba la app entera (bastaba un `input` largo). Ahora corta por puntos de código y tiene su prueba. También apliqué sus menores: en Vim y mecanografía dice «(no aplica: reto de teclado)», el issue trae el código del ejercicio, hay pruebas de `chosenAnswerText` para trap, bug, order e input, y una ↗ visible (aria-hidden). Aprobó la seguridad, el largo máximo (1474 caracteres), la codificación, el teclado y axe.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el recorte, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (pruebas vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la pantalla (contraste, foco, 44 px, aviso de otra pestaña, axe)
- Issues: Refs #170; abrí #190 (`loop:necesita-humano`): cómo triar los reportes de quienes no son `OWNER`, `MEMBER` ni `COLLABORATOR`, que el loop no abre (§9)
- PR: #191
- Siguiente: cuando #190 tenga respuesta, que el parte cuente los issues que traen «**Ejercicio:**» como reportes de jugadores

## Loop 102 · ISSUE · 2026-12-22
- Qué: los 6 ejercicios `bug` de la pista sql que no tenían `lineFeedback` ahora lo tienen: consultas/select-y-where #6, consultas/ordenar-y-resumir #6, combinar/agrupar #4, combinar/join-y-subconsultas #4, modificar-y-disenar/modificar-datos #3 y modificar-y-disenar/disenar-tablas #3. Cada línea sana dice por qué no es el error, según la lección de su nivel. Se escribió con el formato de `export_content` y no cambian ids, consignas ni respuestas.
- Por qué: el parte dio ISSUE (8 pedidos del dueño) y tomé el más antiguo, #172. Pide completar el `feedback` de la pista más pobre según `loop.py cobertura`: sql, con 11 de 17 bug. El issue pide un mundo por iteración, pero completé la pista entera porque eran solo 6 ejercicios cortos (LOOP.md §5 admite una pista).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 139, frontend: tests: 1836, backend: tests: 282`. `loop.py cobertura --pista sql`: combinar 3/5 → 5/5, consultas 5/7 → 7/7, modificar-y-disenar 3/5 → 5/5 en bug. `npx vitest run src/content/content.test.ts -t "^contenido > sql$"` → `1 passed`. Puerta: `verificar: VERDE (124 s)` y `verificar: VERDE (132 s)`, con `PUERTA VERDE · sello guardado` en los dos commits.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin bloqueantes. Revisó contra los datos y las lecciones que el SQL de las 6 entradas sea correcto, que ninguna clave apunte a la respuesta ni fuera de rango (`src/content` 101 verde, `manage.py test content` 93 OK) y que el formato coincida byte a byte con el de `export_content`. Un menor, aplicado: ordenar-y-resumir #6 era ambiguo de antes (`ORDER BY` y `WHERE` intercambiados), y la explicación de la línea `ORDER BY` decía que estaba bien. Ahora reconoce que también parece fuera de sitio y dice que la línea a mover es la del `WHERE`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (el menor, tras la revisión); revisión: subagente (opus) · high
- Skills: ninguna: `docs/CONTENIDO.md` es la regla (CONTENIDO)
- Issues: Refs #172
- PR: #192
- Siguiente: la siguiente pista más pobre en bug según `loop.py cobertura`: go (29/44)

## Loop 103 · ISSUE · 2026-12-22
- Qué: el motor tiene modo reemplazar `R` (`Mode` `'replace'`, «REEMPLAZAR» en la barra, con `.m-replace`). Cada tecla pisa un carácter y al final de la línea agrega. Retroceso, `<C-w>` y `<C-u>` devuelven lo pisado (pila `overwritten`); antes de donde empezó solo retroceden, y al principio de una línea que no partió Enter suben al final de la de arriba. Enter parte la línea sin pisar, y Retroceso la vuelve a unir con su sangría y el espacio que le quitó. Tab pisa uno. Funcionan el conteo, `.`, deshacer, las macros, `:normal` y el corte de las flechas. De paso, también en insertar: Retroceso, `<C-w>` y `<C-u>` en (0,0) ya no se anotan para `.` ni para la cuenta. En vim › insertar › sustituir-y-contar, la lección explica `R` y el nivel suma 2 retos y 2 preguntas. `loop.py vim` traduce «R» a «replace» (con `MODOS_VIM` atado a `Mode`), y `docs/CONTENIDO.md` nombra `R`.
- Por qué: el parte dio ISSUE (7 pedidos del dueño) y tomé el más antiguo, #173.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 139, frontend: tests: 1836, backend: tests: 282`. Lo esperado sale de `loop.py vim --set ai --set backspace=indent,eol,start` (Tab, con `et ts=4 sts=4 sw=4`). Las tablas de `engine.test.ts` fallaron sin el cambio (`2 failed`), y sin la guarda de (0,0) fallan 2. `VimEditor.test.tsx` falla sin el cambio de `VimEditor.tsx` (`Unable to find … REEMPLAZAR`), y la prueba de `MODOS_VIM` da `FAILED (failures=1)` sin el cambio de `loop.py`. Tres lotes al azar contra Vim (200, 262 y 400 casos) terminaron en 0, 0 y 2 diferencias, y las 2 no son de `R`: `\t` en la sangría y la columna tras soltar la sangría automática. Los primeros lotes encontraron y arreglaron el paso de deshacer sin cambio de texto, el Retroceso en (0,0) y el espacio que quita Enter. Puerta: el primer commit dio `verificar: ROJO (loop: pruebas)` porque una prueba esperaba «R»; después `verificar: VERDE (126 s)` y `verificar: VERDE (132 s)`, con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` → `75 passed (2.1m)`. En Chromium a 390 px, en Vim libre, vi REEMPLAZAR en `rgb(255,143,128)` sobre `rgb(42,7,22)` (unos 8:1), y que Tab se queda en el editor y Esc vuelve a NORMAL, con captura.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, unos 110 casos de comparación con Vim 9.1). Encontró uno para arreglar: Tab pisaba 4 caracteres y apilaba 4 entradas, cuando Vim pisa uno y Retroceso lo devuelve. Ahora es una sola entrada, con sus casos. Encontró dos menores anteriores a este cambio, que abrí como issues: #193 (`col - 1` al salir deja el cursor en medio de un emoji) y #194 (el cursor tras `u<C-r>`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (Tab, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la barra (contraste, foco con Tab, axe)
- Issues: Refs #173; abrí #193 y #194
- PR: #195
- Siguiente: #194, el cursor de `<C-r>` tras deshacer una inserción

## Loop 104 · ISSUE · 2026-12-22
- Qué: `<C-r>` deja el cursor donde lo deja Vim (`u_undoredo`). Vuelve al cursor que guardó el paso de deshacer si cae en lo que cambió o justo encima, también cuando el paso no cambió ninguna línea. Si no, va al primer carácter que no es blanco de la primera línea que cambió, y si lo rehecho borró las últimas líneas, al de la última. El paso de rehacer recuerda su paso de deshacer (`RedoStep.undone`) y lo devuelve tal cual a la pila. Como el cursor de rehacer sale ahora del de deshacer, los comandos de la línea guardan el cursor de Vim (`exUndoAt`): `:d` la primera línea del rango, `:s` la columna 0 de la primera que cambia y `:normal` el de su primer cambio. Con eso también se arregla el cursor de `u` tras esos comandos.
- Por qué: el parte dio ISSUE (8 pedidos del dueño) y tomé #194, el «Siguiente» del Loop 103.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1840, backend: tests: 282`. Lo esperado sale de `loop.py vim` (Vim 9.1): el caso del issue, `hola mundo` + `iab<Esc>u<C-r>`, da `"cursor": [0, 0]`. Sin el cambio de `engine.ts` fallan las 2 tablas nuevas de `engine.test.ts` (`iab<Esc>u<C-r>: expected [ +0, 1 ] to deeply equal [ +0, +0 ]` y `:2d<CR>u: expected [ +0, +0 ] to deeply equal [ 1, 2 ]`). Sin el arreglo de la revisión falla `jcc<Esc>uk<C-r>` (`expected [ +0, +0 ] to deeply equal [ 1, +0 ]`). En 400 casos al azar con `u` y `<C-r>` contra Vim, las diferencias bajan de 107 a 40. Las que quedan son sangría con tabs, autoindent, comandos de la línea que el motor no tiene, y los dos errores anteriores de #196 y #197. Puerta: `verificar: VERDE (139 s)` y `verificar: VERDE (145 s)`, con `PUERTA VERDE · sello guardado`. No se toca nada que se vea, así que no corrí las e2e.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, 103 casos dirigidos y 600 al azar, comparando el motor nuevo con `dev` y con Vim). Encontró una regresión, ya arreglada y con sus casos en la tabla: cuando lo rehecho no cambia ninguna línea, la fila quedaba en la del cursor actual en vez de volver a la guardada. Un menor, también aplicado: la prueba del `u` después de rehacer ya pasaba en `dev`, y ahora su comentario dice que es una guarda. Confirmó como errores anteriores los comandos sin efecto que no dejan un paso vacío (`<<`, `guiw`, `3J`) y `2dd` en la última línea. Notó además que `:g/…/d` prioriza el cursor del primer paso de adentro; eso quedó anotado en #196.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el paso vacío, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio)
- Issues: Refs #194; abrí #196 (comandos sin efecto sin paso de deshacer vacío) y #197 (`2dd` en la última línea)
- PR: #198
- Siguiente: #197, `2dd` en la última línea (Vim falla sin borrar)

## Loop 105 · ISSUE · 2026-12-22
- Qué: los dobles con una cuenta de más de 1 en la última línea fallan como en Vim (`cursor_down`): `dd`, `cc`, `yy`, `>>`, `gUU`, `g~~`, `d2d`, y también `S` e `Y`. No borran, no copian ni cambian nada, el cursor se queda donde estaba y la falla corta la macro. Lo hace un helper nuevo, `countLines`, en `engine.ts`. Desde otra línea, la cuenta que se pasa del final sigue llegando hasta el final.
- Por qué: el parte dio ISSUE (9 pedidos del dueño) y tomé #197, el «Siguiente» del Loop 104.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1843, backend: tests: 282`. Lo esperado sale de `loop.py vim` (Vim 9.1): `uno dos tres` + `2dd` da `{"texto": "uno dos tres", "modo": "normal", "cursor": [0, 0]}`. También de ahí salen `j2cc`, `j2S`, `j2Y`, `j2yyp`, `j2>>`, `j2gUU`, `ddG2.` y la macro `qq2ddxqj@q` (`"f\ngh"`, [1,0]). Sin el cambio, la prueba nueva «un doble con cuenta en la última línea falla…» de `engine.test.ts` falla (`uno dos tres 2dd: expected '' to be 'uno dos tres'`). Con el cambio, `src/vim/` da `114 passed`. Puerta: `verificar: VERDE (141 s)`, con `PUERTA VERDE · sello guardado`. No se toca nada que se vea, así que no corrí las e2e. Según el revisor, en su corrida completa de vitest `src/screens/Puzzles.test.tsx` falló una vez y después pasó 10/10 tanto en el motor viejo como en el nuevo: puede ser intermitente bajo carga. En mi puerta no falló.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, 960 casos de tres vías entre Vim, `loop/105` y `dev`). Nada que arreglar: 0 regresiones y unos 280 casos arreglados. Tras la falla, los registros, el cursor, el modo, `.`, deshacer, las macros y `:normal` coinciden con Vim. Los vecinos no cambian, y las 303 `solution` de `vim.json` dan el mismo resultado byte a byte. Encontró cuatro menores anteriores a este cambio, que junté en un solo issue, #199: `2C` en un búfer vacío, `3J` en la última línea, `:g` con `:normal 2ddx`, y que faltan `<C-o>` y la cuenta antes de `:`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba, vista fallar sin el cambio)
- Issues: Refs #197; abrí #199 (bordes sueltos del motor)
- PR: #200
- Siguiente: ya van cuatro iteraciones seguidas de bordes del motor de Vim; algo que le rinda más al jugador, como el `feedback` de los `bug` de go (29/44, el «Siguiente» del Loop 102)

## Loop 106 · ISSUE · 2026-12-22
- Qué: los comandos que en Vim guardan el deshacer antes de mirar si cambian algo dejan su paso vacío también en el motor: `<`, `>`, `gu`, `gU` y `g~` (por movimiento, objeto, doble y en visual), y `3J` en la última línea. El `u` siguiente deshace ese paso vacío y no lo de antes, `<C-r>` lo rehace y `.` repite el comando. `3J` en la última línea ya no falla: lleva el cursor a la columna 0. Y como en `nv_join`, la cuenta que se pasa del final se recorta antes de guardarla para `.`: tras un `3J` en la última línea, `.` es un `J` que falla, y `jj3Jgg.` une dos líneas, no cuatro.
- Por qué: el parte dio ISSUE (8 pedidos del dueño) y tomé #196, el primero de los pedidos. Lo había anotado el Loop 104.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1843, backend: tests: 282`. Lo esperado sale de `loop.py vim` (Vim 9.1). Por ejemplo, `foo bar` + `Acd<Esc><<u` da `{"texto": "foo barcd", "modo": "normal", "cursor": [0, 0]}`, y `a\nb\nc\nd` + `G3Jgg.` da `"a b\nc\nd"` [0,1]. Sin el cambio de `engine.ts`, la prueba nueva de `engine.test.ts` falla (`"foo bar" Acd<Esc><<u: expected [ 'foo bar', [ +0, 6 ], 'normal' ] to deeply equal [ 'foo barcd', [ +0, +0 ], 'normal' ]`). Con el cambio, `src/vim/` da `115 passed`. Puerta: `verificar: VERDE (152 s)` y, tras la revisión, `verificar: VERDE (154 s)`, las dos con `PUERTA VERDE · sello guardado`. No se toca nada que se vea, así que no corrí las e2e.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, unos 80 casos comparando Vim, `loop/106` y `dev`). Encontró dos cosas para arreglar, las dos ya arregladas y con sus casos: `.` tras un `3J` recortado repetía la cuenta original en vez de la recortada, y `3J` en la última línea no llevaba el cursor a la columna 0. Encontró también un menor, ya aplicado: el caso `3J.u` pasaba sin el cambio y ahora es `3J.uu`. Los huecos anteriores a este cambio los abrí en #201: `~` sin operador, `guh` en la columna 0, `:<` y `r` sin cambio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la cuenta recortada y el cursor de `3J`, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba, vista fallar sin el cambio)
- Issues: Refs #196; Refs #199 (punto 2, `3J` en la última línea); abrí #201 (más comandos sin efecto sin su paso vacío)
- PR: #202
- Siguiente: el «Siguiente» del Loop 105 sigue en pie: algo que le rinda más al jugador que otro borde del motor, como el `feedback` de los `bug` de go

## Loop 107 · ISSUE · 2026-12-22
- Qué: cuando un reto de Vim se resuelve sobre el par sin haber visto la solución, el resultado ya no muestra la caja «Una solución:». En su lugar aparece un grupo, «Tus teclas junto a una solución», con dos filas: «Tus teclas (N)» y «Una solución (M)». Lo que difiere va marcado en las dos filas con un recuadro punteado, y una frase dice dónde se separan («Se separan en la tecla K: donde tú usaste «…» (n teclas), la solución usa «…»», o «la solución es lo mismo sin «…»»). La frase nombra cada tecla como en las teclas dibujadas (`keyLabel`, que sale de `Keycap`). El editor guarda lo tecleado en `Vim.typed`, y `splitKeys` (`vim/keys.ts`) calcula cuánto comparten las dos secuencias al principio y al final. En el par, bajo el par o tras ver la solución, queda la caja de siempre. Vale en los niveles, el repaso y el Dojo.
- Por qué: el parte dio ISSUE (9 pedidos del dueño) y tomé #175. El veredicto decía «¿ves un camino más corto?» sin mostrar ninguno. Con esto el jugador compara y aprende la forma eficiente (directiva §1, didáctica primero). Así queda tomado también el «Siguiente» del Loop 105, que pedía algo que le rinda más al jugador que otro borde del motor.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1845, backend: tests: 282`. Sin el cambio fallan las pruebas nuevas: `engine.test.ts` (`expected undefined to deeply equal [ 'q', 'q', 'x', 'q', 'u', '@', 'q' ]` y `splitKeys is not a function`) y `challenges.test.tsx` (`Unable to find an accessible element with the role "group" and name "Tus teclas junto a una solución"`). Las pruebas de pantalla pasan axe. Las dos que cubren los casos sin comparación (en el par, y tras ver la solución) pasan también sin el cambio: son guardas. En Chromium a 390 px, con una e2e temporal ya borrada (el Dojo resuelto con `<Esc><Esc><Esc>` más la solución), la comparación se ve sin scroll horizontal y `revisarConAxe` da `"faltas":[]`. Puerta: `verificar: VERDE (147 s)` y, tras la revisión, `verificar: VERDE (138 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed (2.3m)` antes y después de la revisión. En mi puerta `Puzzles.test.tsx` no falló. El revisor lo vio fallar una vez bajo carga, y sola pasa 10/10. Es la segunda vez, tras el Loop 105, y `loop.py salud` ya lo cuenta como lento.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueaba. Encontró que la frase armada con `formatKeys` dejaba un espacio como hueco invisible entre las comillas y leía `<Esc>` con sus ángulos. Ahora usa las etiquetas de las teclas dibujadas («Espacio Esc x»), y lo cubre una prueba con un espacio y un Esc. Menores, todos aplicados: una expectativa escrita con un `replace` innecesario, un comentario que marca las dos pruebas guarda, y otro que explica por qué `Vim.typed` no tiene tope.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la frase, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la comparación (la marca no depende solo del color, la frase para el lector, axe)
- Issues: Refs #175
- PR: #203
- Siguiente: el `feedback` de los `bug` de go (29/44), que propuso el Loop 102

## Loop 108 · ISSUE · 2026-12-22
- Qué: la mecanografía libre guarda y muestra la marca personal de cada tipo de texto: palabras, código, tus textos y teclas débiles. La pestaña tiene la lista «Tus marcas» y un botón nuevo, «Código al azar», que toma los textos del mundo `para-programadores` desde 40 caracteres; «Un texto al azar» queda solo con prosa. Al terminar un texto, una frase en una región `role="status"` («Tu marca») dice si es la primera marca, si la superaste (con la anterior y el sonido `win`), cuánto hiciste si no, o por qué no contó. `recordAttempt` (`core/typing.ts`) es pura: gana más PPM, y a iguales PPM, más precisión, con las cifras como se muestran. Cuenta desde 95 % de precisión y 20 caracteres. Las marcas se guardan por dispositivo (`poliglota:marcas:v1`, `core/storage.ts`), fuera de `Progress`, como las teclas débiles, y al leerlas se descarta lo que pase de 300 PPM. Decisión: «Tus textos» es una sola marca para cualquier texto pegado, como pide el issue.
- Por qué: el parte dio ISSUE (8 pedidos del dueño) y tomé #178. Las cinco iteraciones anteriores fueron de Vim; esta le da algo nuevo al que practica mecanografía.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1851, backend: tests: 282`. Sin el cambio de `typing.ts`, `typing.test.ts` da `5 failed | 20 passed`. Sin el de `Dojo.tsx`, `MarcasMecanografia.test.tsx` (reloj falso en `performance.now`, pasa axe) da `4 failed` (`Unable to find an accessible element with the role "status" and name "Tu marca"` y, con el umbral viejo de 60, `expected 2 to be greater than 2`). Sin el tope de `storage.ts`, `storage.test.ts` da `1 failed | 20 passed`. Puerta: `verificar: VERDE (134 s)` y, tras la revisión, `verificar: VERDE (146 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed` antes y después de la revisión. En Chromium a 390 px, con una e2e temporal ya borrada, no hubo scroll horizontal, `revisarConAxe` dio `"faltas":[]` y la frase de marca nueva quedó en `rgb(15,110,55)` sobre `rgb(220,243,230)` (unos 5,6:1), con captura.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueaba, y encontró dos cosas para arreglar, ya arregladas con sus pruebas. La primera: la frase de la marca no se anunciaba, porque se montaba al terminar, con el campo bloqueado y sin foco; ahora va en una región de estado que existe desde el principio. La segunda: con el umbral de 60 caracteres, «Código al azar» alternaba entre 2 textos. Menores, todos aplicados: la prueba no distinguía a qué marca iba un texto al azar (ahora se compara contra los textos de la semilla), se agregó un tope a los PPM guardados, y la decisión de una sola marca para «Tus textos» quedó escrita en `docs/DISEÑO.md` y en el PR.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el anuncio y el umbral del código, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la lista y la frase (contraste, región de estado, axe)
- Issues: Refs #178
- PR: #204
- Siguiente: #177, el mapa de calor de teclas y la consistencia en el resultado de mecanografía, que sigue a esta en lo mismo

## Loop 109 · ISSUE · 2026-12-23
- Qué: al terminar un texto de mecanografía (en un nivel o en la práctica libre), el teclado de la pantalla deja de marcar la tecla que sigue y pasa a la figura «Tus teclas en este texto». Cada tecla aparece según cómo le fue en ese texto: con errores (borde grueso y una cruz), lenta (borde rayado y rayas), bien (relleno liso) o sin escribir (sin relleno, borde de puntos). Debajo, una lista lo dice en texto, contando teclas y no caracteres, con la consistencia del ritmo, y la región viva del ejercicio anuncia un resumen. `keyHeatmap` y `typingConsistency` (`core/typing.ts`) son puras. Una tecla es lenta si su tiempo medio es al menos 1,5 veces el del texto. La consistencia es 1 menos desviación/media del tiempo entre aciertos, sin bajar de 0, con al menos 10 tiempos. `TypingState` guarda `intervals` y, aparte, `spaces` (errores y tiempos del espacio y el Enter), que entran al mapa pero no a las teclas débiles.
- Por qué: el parte dio ISSUE (7 pedidos del dueño) y tomé #177, el «Siguiente» del Loop 108. Es la primera parte: falta la carrera contra el fantasma.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1862, backend: tests: 282`. Sin el cambio fallan 6 pruebas de `typing.test.ts` (`expected undefined to deeply equal [ 100, 2000 ]`, `typingConsistency is not a function`) y las 3 de `ResultadoMecanografia.test.tsx` (reloj falso, cifras exactas como `Consistencia: 17 %` y `d 467 ms`, pasan axe). La prueba de la revisión (un error en un espacio) también falló antes del arreglo (`expected undefined to deeply equal { ' ': … }`). Puerta: `verificar: VERDE (155 s)` y, tras la revisión, `verificar: VERDE (149 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed (2.3m)` antes y después de la revisión. En Chromium, con e2e temporales ya borradas, a 390 y 1280 px en tema oscuro y claro: sin scroll horizontal, `revisarConAxe` dio `faltas []` y `medirContraste` ningún contraste bajo, con capturas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró algo que arreglar, ya arreglado con su prueba: un error donde tocaba un espacio o un salto de línea no se guardaba por tecla, así que la lista decía «Todas sin errores y a buen ritmo» con la precisión bajo 100 %, y el Espacio salía siempre apagado. Menores, todos aplicados: la nota del teléfono decía que el teclado se oculta (la figura se ve al terminar), la lista no explicaba las teclas apagadas y «bien» y «apagada» solo se distinguían por color, la cuenta era de caracteres y no de teclas, el desempate no usaba `localeCompare('es')`, no se anunciaba el resultado y había una línea en blanco de más en `styles.css`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el espacio, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la figura (forma además del color, texto alternativo, región viva, axe y contraste)
- Issues: Refs #177
- PR: #205
- Siguiente: #177, el mapa y la consistencia en la carrera contra el fantasma (`puzzles/fantasma/race.ts`, que guarda sus propios `times`)

## Loop 110 · ISSUE · 2026-12-23
- Qué: al terminar la carrera contra el fantasma, el teclado de la pantalla deja de marcar la tecla que sigue y pasa a la figura «Tus teclas en este texto», igual que en un nivel y en la práctica libre. Va debajo del resultado, con «Revancha» a mano, y la revancha vuelve al teclado de siempre, con el foco en el campo y la región viva en blanco. Los datos salen del `TypingState` de la carrera (`keys`, `spaces` e `intervals`), así que los errores en un espacio también entran. El anuncio final suma la consistencia y cuántas teclas tuvieron errores. Ese resumen pasa a `core/typing.ts` como función pura (`heatSummary`), y lo usan `TypingChallenge.tsx` y `GhostRace.tsx`.
- Por qué: el parte dio ISSUE (7 pedidos del dueño) y tomé #177, el «Siguiente» del Loop 109: faltaba la carrera, que el issue nombra junto al nivel y la práctica libre. Con esto #177 queda completo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1874, backend: tests: 282`. Sin el cambio fallan la prueba nueva de `typing.test.ts` (`heatSummary is not a function`) y la de `GhostRace.test.tsx` (la figura no estaba en el documento). Esta última usa las mismas cifras que el nivel (`Consistencia: 17 %`, `s 1 vez`, `d 467 ms`) y pasa axe. Puerta: `verificar: VERDE (144 s)` y, tras la revisión, `verificar: VERDE (138 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed (2.3m)`. En Chromium, con una e2e temporal ya borrada, a 390 y 1280 px, en tema claro y oscuro: sin scroll horizontal, `revisarConAxe` dio `faltas []` y `medirContraste` ningún contraste bajo (el más bajo, 6,36), con capturas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). No encontró nada que arreglar: `race.ts` y el almacenamiento quedan intactos, `heatSummary` dice lo mismo que el resumen de antes, hay una sola región viva y la revancha lo limpia todo. Propuso tres menores, todos aplicados: un caso con error en un espacio («Con errores: Espacio 1 vez.» y el anuncio), comprobar tras la revancha el teclado normal, el foco y la región viva vacía, y reflujar el párrafo de `docs/DISEÑO.md`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las pruebas, vistas fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la figura en la carrera (axe, contraste, teclado y foco de la revancha)
- Issues: Refs #177 (completo)
- PR: #206
- Siguiente: #193, el cursor a mitad de un emoji al salir de insertar o reemplazar: un error que el jugador ve, antes que otro borde suelto del motor

## Loop 111 · ISSUE · 2026-12-23
- Qué: el motor de Vim ya no parte un carácter fuera del plano básico (un emoji, dos unidades UTF-16) al salir de insertar o reemplazar: con Esc el cursor vuelve el carácter entero, y `.` ya no mete medio emoji. Backspace, Supr y ←/→ en insertar, Backspace en reemplazar y `a` en normal también cuentan el carácter entero. Para eso hay dos funciones nuevas en `vim/text.ts`, `widthBefore` y `widthAt`.
- Por qué: el parte dio ISSUE (6 pedidos del dueño) y tomé #193, el «Siguiente» del Loop 110: un error que el jugador ve.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1877, backend: tests: 282`. La prueba nueva de `engine.test.ts` tiene 18 casos, con lo esperado sacado de `loop.py vim TEXTO TECLAS --set ai --set backspace=indent,eol,start` (Vim 9.1). Por ejemplo, `ab` + `i😀<Esc>.` da `{"texto": "😀😀ab", "modo": "normal", "cursor": [0, 0]}` y `ab` + `a😀<Esc>.` da `{"texto": "a😀😀b", "modo": "normal", "cursor": [0, 3]}`. Sin el cambio fallan 16 de los primeros 17 (con `expect.soft`; uno da `'�😀�ab', [0, 2]`), y el caso de la revisión también falló antes de su arreglo (`'a�😀�b', [0, 2]`). Puerta: `verificar: VERDE (144 s)` y, tras la revisión, `verificar: VERDE (144 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`), con 725 casos nuevos de tres vías, unos 2.100 de arneses previos y 303 retos. Encontró una regresión, ya arreglada con su caso: Esc ahora deja el cursor al inicio del emoji, así que `a` caía entre sus mitades (`ab` + `a😀<Esc>.`). `a` ahora avanza el carácter entero, lo que además arregla `ax<Esc>` sobre un emoji, que ya estaba mal en `dev`. Menores: el orden del import, aplicado. Los demás van al issue #207: `l`, `h`, `x`, `cl`, `s`, `p` y ↑/↓ en insertar siguen partiendo emojis, y `loop.py vim` mide mal las columnas con caracteres combinados.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (`a`, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba, vista fallar sin el cambio)
- Issues: Refs #193; abre #207
- PR: #208
- Siguiente: #207, los movimientos de normal que parten un emoji (`l`, `h`, `x`, `cl`, `s`, `p`)

## Loop 112 · ISSUE · 2026-12-23
- Qué: en la página del certificado, cuando el servidor ya lo emitió con su código, aparece «Agregar a LinkedIn». Abre en otra pestaña el formulario público de LinkedIn para agregar una certificación, ya lleno: el nombre («Certificación de <pista>»), el emisor (Políglota), el mes y el año de emisión, la URL `#verificar-<código>` y el código. Es solo un enlace (`linkedInAddUrl` en `screens/Certification.tsx`): Políglota no usa la API de LinkedIn ni le manda nada, y el nombre de la persona no viaja. Sin código (sin cuenta, sin red o esperando al servidor) el botón no aparece, y al imprimir se oculta. El README lo cuenta.
- Por qué: el parte dio ISSUE (6 pedidos del dueño) y tomé #179, un pedido que el jugador nota, antes que otro borde suelto de Vim (#199, #201 y #207 salen de las propias revisiones).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1878, backend: tests: 282`. La prueba nueva de `Certification.test.tsx` comprueba la URL parámetro por parámetro, `target`, `rel`, que el nombre no esté en el enlace y que pase axe; sin el cambio falló porque no encontraba el enlace. La prueba sin cuenta ahora comprueba además que el enlace no aparece. Tras la revisión, las 24 pruebas del archivo pasan con `TZ` en `Etc/GMT+12`, `Pacific/Pago_Pago`, `UTC`, `America/Santiago` y `Pacific/Kiritimati`; antes del arreglo, en `Pacific/Pago_Pago` fallaban 2. Puerta: `verificar: VERDE (156 s)` y, tras la revisión, `verificar: VERDE (156 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed (2.3m)`. En Chromium a 390 px, en tema claro y oscuro, con una e2e temporal ya borrada: el botón se ve debajo de «Copiar el enlace», con el foco visible y sin tapar nada, con capturas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). No encontró nada que arreglar. Confirmó la base `/profile/add` y los parámetros (`startTask=CERTIFICATION_NAME`, `name`, `organizationName`, `issueYear`, `issueMonth` de 1 a 12, `certUrl`, `certId`) contra la documentación de addtoprofile.linkedin.com, y que la comprobación del backend es pública. Un menor, aplicado: la prueba dependía de la zona horaria (las 10:00 UTC del día 1 son noviembre en UTC-11). Ahora la fecha es el mediodía UTC del 15, y la comprobación acepta el 15 o el 16. Otro menor sin cambio: `URLSearchParams` pone `+` en vez de `%20`, y los dos valen.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la zona horaria, tras la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la prueba, vista fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para el enlace (nombre accesible con «otra pestaña», foco, axe)
- Issues: Refs #179 (completo)
- PR: #209
- Siguiente: #174, el bloque visual `Ctrl-v`, otro pedido que el jugador nota (en varias iteraciones)

## Loop 113 · ISSUE · 2026-12-23
- Qué: primer paso del bloque visual en el motor de Vim. `<C-v>` abre el modo V-BLOQUE, desde normal, `v` o `V`. Funcionan los movimientos de siempre, y `$` llega hasta el final de cada línea. Sobre el rectángulo: `d x X D y Y r ~ u U g~ gu gU`, `o`, y `O` (como `v_swap_corners`). `.` repite el mismo tamaño desde el cursor, deshacer vuelve a la esquina de arriba y `r<Esc>` cancela. El registro de bloque guarda su ancho. Se pone con `p`/`P` como `do_put` con MBLOCK: con cuenta, rellenando las líneas cortas y agregando las que faltan; con `Vp`, como líneas nuevas; con `"A`, se suma a otro bloque. Lo que falta (`c I A`, `p` sobre un bloque, objetos de texto) avisa y deja la selección. En pantalla, la selección pinta solo las columnas del bloque, también en las demos (`selectionSpan`, compartida), y Ctrl+v sigue siendo pegar al escribir texto o un comando. De paso, en visual por líneas el cursor puede quedar sobre el salto de línea, como en Vim; `}` hasta el final del buffer en visual queda en el último carácter (`v}` ya se apartaba); y `O` fuera de un bloque es `o`. `loop.py vim` traduce el modo `\x16` a `visual-block`, y `docs/CONTENIDO.md` lo lista.
- Por qué: el parte dio ISSUE (5 pedidos del dueño) y tomé #174, el «Siguiente» del Loop 112: un pedido que el jugador nota, antes que otro borde suelto del motor (#199, #201, #207).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 1879, backend: tests: 282`. La tabla nueva de `engine.test.ts` tiene 130 casos con lo esperado de `loop.py vim --casos` (Vim 9). Por ejemplo, `abcd\nefgh\nijkl` + `<C-v>jldp` da `{"texto": "cabd\ngefh\nijkl", "modo": "normal", "cursor": [0, 1]}`, y `5l<C-v>jjyP` sobre `uno dos\nab\ntres cuatro\n\ncinco` da `"uno doos\nab    \ntres ccuatro…"`. Con el `engine.ts` de `dev` fallan 101 de las primeras 114 filas. También comparé al azar 1013 casos de bloque, con semillas 113 y 2026. La primera tanda dio 5 diferencias, que arreglé: el ancho de `$`, `O` sin la otra columna, y `.` tras un bloque sin cambios. Quedan 2, ajenas al bloque: Vim rellena «ú» contando bytes, y `<C-r>` en insertar con sangría automática viene de antes. Una tanda de 500 casos en visual por líneas pasó de 83 a 75 diferencias con Vim, sin ninguna nueva. `VimEditor.test.tsx` cubre V-BLOQUE, el pintado por columnas con axe y Ctrl+v sin interceptar en insertar y en la línea de comandos. Puerta: `verificar: VERDE (167 s)` y, tras la revisión, `verificar: ROJO (frontend: tests) (125 s)` → «rojo de carga: los 1 pasan aislados (src/screens/Profile.test.tsx)» → `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`. `npx playwright test --trace off` dio `75 passed (2.3m)` y, tras la revisión, `75 passed (2.1m)`. En Chromium a 390 px (Práctica → Vim libre), V-BLOQUE pinta el rectángulo de las líneas 3 a 5 y `d` lo borra, con capturas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 5418 casos de bloque contra Vim y 303 retos idénticos a `dev`. Encontró dos cosas, ya arregladas con su caso. Ctrl+v en la línea de comandos se interceptaba y dejaba de pegar. `Vp`/`VP` con un registro de bloque metía las piezas dentro de líneas existentes. También apliqué menores: `"A` no sumaba un bloque a otro, `Vj<C-v>` desde una línea más larga tomaba otra columna, `<C-r>` de un bloque que empieza en líneas vacías no volvía al cursor guardado (el paso de deshacer ahora recuerda desde qué línea guardó, como `u_save`), y el aviso nombraba menos operadores de los que andan. Anotados sin arreglar, porque vienen de antes: `2<C-v>` sin cuenta (igual que `v`), un bloque que cruza un emoji lo parte (va a #207) y `ß` pasa a `SS` con `U` o `~`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la tabla, vista fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para la selección y la etiqueta (axe, teclado, y Ctrl+v sigue pegando al escribir)
- Issues: Refs #174 (sigue abierto: faltan `c`, `I`, `A`, `p` sobre un bloque y el reto)
- PR: #210
- Siguiente: #174, `I` y `A` en el bloque visual (insertar en cada línea) y el reto de comentar líneas con `<C-v>` + `I#`

## Loop 114 · ISSUE · 2026-12-23
- Qué: segundo paso del bloque visual en el motor de Vim. `I` y `A` sobre un bloque (`<C-v>`) escriben en la primera línea y, al apretar Esc, lo escrito se copia a las demás, como `op_insert` y `block_insert` de Vim. `I` salta las líneas que no llegan a la columna. `A` rellena con espacios las líneas cortas y, tras `$`, agrega al final de cada una. Andan con cuenta (`3I#`) y con `.`, que repite la cuenta. `.` de cualquier bloque tras `$` llega al final de cada línea, también con `d` (antes `<C-v>jld$.` se apartaba de Vim). Deshacer y rehacer van en un paso, y las flechas, el Retroceso, Enter y Supr que une líneas funcionan como en Vim 9. En visual, `w`, `W`, `e` y `E` que fallan al final del texto dejan de seguir el final de la línea. El nivel «V: líneas enteras» explica el bloque en su lección y suma dos retos: comentar tres líneas con `<C-v>jjI# <Esc>` (par 7) y agregar `;` al final con `<C-v>G$A;<Esc>` (par 6, una tecla menos que `A;<Esc>j.j.`). `docs/CONTENIDO.md` lo lista.
- Por qué: el parte dio ISSUE (5 pedidos del dueño), y tomé #174 porque era el «Siguiente» del Loop 113. Faltaban `I`, `A` y el reto de comentar líneas.
- Verificación: la línea base dio `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2015, backend: tests: 282`. La tabla nueva de `engine.test.ts` tiene 114 filas sacadas de `loop.py vim --casos` (Vim 9, las del Retroceso con `backspace=indent,eol,start`). Por ejemplo, `abcd\nefgh\nijkl` + `<C-v>jjI#<Esc>` da `{"texto": "#abcd\n#efgh\n#ijkl", "modo": "normal", "cursor": [0, 0]}`, y `uno dos\nab\ntres cuatro\n\ncinco` + `5l<C-v>jjjjA#<Esc>` da `"uno do#s\nab    #\ntres c#uatro\n      #\ncinco #"`. Con el `engine.ts` de `dev` fallan 98 de las primeras 99. Las 16 filas de la revisión también fallaron antes de su arreglo, y el primer caso tiraba un TypeError. Comparé al azar contra Vim 2100 casos de `I` y `A`, con semillas 114, 2026 y 7, y quedan 7 diferencias. Ninguna es de la regla del bloque: una cuenta con Enter y autoindent deja la columna del cursor una antes (pasa igual con `$2iab <CR><Esc>` fuera del bloque); `é` cuenta bytes en Vim; y hay dos casos del cursor de rehacer con flechas. Las dos soluciones de los retos dan la meta también en Vim. Puerta: `verificar: VERDE (166 s)`, `verificar: VERDE (148 s)` y, tras la revisión, `verificar: VERDE (141 s)`, todas con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `75 passed (2.3m)` y, tras la revisión, `75 passed (2.1m)`. En Chromium a 390 px, con una e2e temporal ya borrada (Práctica → Vim libre), `<C-v>jj` muestra V-BLOQUE, `I# ` escribe solo en la primera línea y Esc deja las tres comentadas. Tengo capturas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró algo que arreglar, ya arreglado con sus filas: Supr que une líneas durante el `I` o el `A` de un bloque hacía fallar el motor con un TypeError (`ab\ncd` + `$<C-v>jAx<Del><Esc>`). Ahora, si el bloque pasa del final del texto, no copia, como Vim. Menores, todos aplicados salvo el último: tras `$`, `A` con una flecha a la izquierda ponía lo escrito a esa distancia del final de cada línea, y Vim lo pone en el borde de la línea más larga, corrido, o al final de las cortas; tras `$`, `A` con Enter y ↑ copiaba, y Vim no; `w` o `e` que fallan tras `$` no le quitaban al bloque su borde en el final de la línea; y el reto del `;` tenía una pista que hablaba de un relleno que no ocurría, con un par que se igualaba sin el bloque. Lo que queda va a #207 (comentado): con un emoji, un tabulador o un carácter ancho, el bloque cuenta unidades UTF-16 y no columnas de pantalla. Fuera de este cambio, anotado sin arreglar: no existen `gv`, `` `> `` ni `'>`, un `j` que falla en un bloque no corta la macro, y `<C-o>` en insertar no está.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la tabla, vista fallar sin el cambio); `.claude/skills/accessibility-review/SKILL.md` para los retos y la lección (la tecla se dibuja «Ctrl+v», el modo se lee en la barra)
- Issues: Refs #174 (sigue abierto: faltan `c` y `p` sobre un bloque); comenta #207
- PR: #211
- Siguiente: #174, `c` en el bloque visual (borra el bloque y escribe en cada línea), con su reto

## Loop 115 · ISSUE · 2026-12-23
- Qué: comentarios de estilo al pasar un paso de un taller o un lab (#180). La pantalla muestra «Para escribirlo mejor» con uno o dos comentarios que no bloquean, y no muestra nada si el código está limpio. El aviso para el lector de pantalla dice cuántas ideas hay. `workshopComments` usa las reglas de los comentarios del banco, menos las de `print` y `console.log` (en un taller, imprimir es lo que se pide). Regla nueva de JavaScript, también para el banco: `index-loop` sugiere `for…of` cuando un `for (let i = 0; i < xs.length; i++) { … }` solo lee `xs[i]`. Ahora hay 4 reglas en JavaScript y 5 en Python. Al limpiar el código, lo de dentro de `${…}` y de `{…}` en una f-string se lee como código. Los `<code>` de los comentarios van sin ligaduras.
- Por qué: el parte dio ISSUE con 5 pedidos del dueño. La sesión pidió preferir uno que el jugador notara fuera de Vim, después de dos iteraciones de #174, así que tomé #180.
- Verificación: la línea base dio `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2130, backend: tests: 282`. Antes del cambio, `npx vitest run src/puzzles/banco/rules.test.ts src/workshops/content.test.ts` dio `5 failed | 52 passed`, con `workshopComments is not a function` y `expected [] to deeply equal [ 'index-loop' ]`. Sin el cambio en `Workshops.tsx`, la prueba de pantalla falla con `Unable to find … "Para escribirlo mejor"`. Sin el CSS, la e2e de las ligaduras da `Received: "normal"`. Las pruebas de la revisión, antes de su arreglo, dieron `3 failed | 22 passed`. Con todo arreglado, `npx vitest run src/puzzles/banco/ src/workshops/` da `154 passed`, con las soluciones de las katas sin comentarios. Las capturas en Chromium sobre `vite preview` a 390 y 1280 px mostraron `===` dibujado como un solo signo; con el arreglo se lee tal cual. `npx playwright test --trace off` dio `75 passed (2.1m)`. Puerta: `verificar: VERDE (121 s)` y `verificar: VERDE (115 s)`, las dos con `PUERTA VERDE · sello guardado` y con 2137 y 2140 tests de frontend.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró 3 cosas que arreglar, todas arregladas y cada una con su prueba vista fallar antes:
  - Una plantilla `${i}: ${xs[i]}` hacía saltar `index-loop`, porque la limpieza borraba lo de dentro de `${…}`.
  - Lo mismo con una f-string y `range-len`, que ya pasaba antes de este cambio pero ahora se veía en los talleres.
  - Un `for` sin llaves solo tomaba su primera línea; ahora se calla.
  Encontró también 3 menores, todos aplicados: una escritura por desestructuración o con `delete` no se detectaba; con `var` el índice sigue vivo después del bucle, y ahora solo se acepta `let`; y el foco va a «Seguir», con los comentarios después y el aviso sin nombrarlos, así que ahora el aviso los nombra.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada regla, vista fallar antes); la revisión de accesibilidad de la pantalla tocada: axe en la prueba de pantalla, el aviso de `role="status"` y las ligaduras
- Issues: Refs #180
- PR: #212
- Siguiente: más reglas seguras para los comentarios de estilo (banco y talleres), por ejemplo una variable que se asigna y nunca se lee, o `let` que nunca se reasigna y podría ser `const`. Cada una con sus casos en que se calla.

## Loop 116 · ISSUE · 2026-12-23
- Qué: tercer y último paso del bloque visual en el motor de Vim (#174). `c`, `s` y `C` sobre un bloque (`<C-v>`) borran sus columnas (`C`, hasta el final de cada línea) y dejan escribiendo en la primera. Al salir, lo que creció la primera línea va a las demás que llegan a la columna del bloque, como `op_change` de Vim: sin mirar dónde quedó el cursor (con `<Down>` también copia), con un solo paso de deshacer y con `.`. `p` y `P` sobre un bloque lo borran (con `p`, al registro sin nombre; `P` no lo toca) y ponen el registro: un bloque en su columna, un texto de una línea repetido en cada línea que llega a la columna, uno de varias líneas en la primera, y uno por líneas debajo del bloque (`p`) o encima (`P`); con un registro vacío solo borra. `.` repite solo el borrado. El nivel «V: líneas enteras» suma un reto: cambiar `var` por `let` en tres líneas con `<C-v>Geclet<Esc>` (par 8; con `cw` y `.` cuesta 10), y su lección, recortada a 226 palabras, nombra `c` y `p` en el bloque. `docs/CONTENIDO.md` lo lista.
- Por qué: el parte dio ISSUE (4 pedidos del dueño, todos de Vim) y tomé #174, el «Siguiente» del Loop 114: lo que faltaba del pedido, que el jugador nota en el editor, antes que los bordes sueltos de #199, #201 y #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2140, backend: tests: 282`. La tabla nueva de `engine.test.ts` tiene 104 filas sacadas de `loop.py vim --casos` (Vim 9); por ejemplo `abcd\nefgh\nijkl` + `<C-v>jlcX<Esc>` da `{"texto": "Xcd\nXgh\nijkl", "modo": "normal", "cursor": [0, 0]}` y `yiw<C-v>jlp` da `{"texto": "abcdcd\nabcdgh\nijkl", "modo": "normal", "cursor": [0, 3]}`. Con el `engine.ts` de `dev`, `npx vitest run src/vim/engine.test.ts` da `93 failed | 372 passed (465)`; con el cambio, `465 passed`. La solución del reto da la meta también en Vim (`{"texto": "let a = 1\nlet b = 2\nlet c = 3", …}`). Puerta: `verificar: VERDE (111 s)` y, tras la revisión, `verificar: ROJO (frontend: tests) (123 s)` → «rojo de carga: los 1 pasan aislados (src/screens/Certification.test.tsx)» → `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`. `npx playwright test --trace off` dio `75 passed (2.1m)`. No miré el reto en el navegador: su solución corre en el motor en `content.test.ts`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 78 casos nuevos contra Vim, todos iguales; las diferencias que vio venían de `backspace` y de `gv`, no del cambio. Sin hallazgos en el motor; `put` sin regresiones. Un menor, aplicado: la lección pasaba a 310 palabras (`docs/CONTENIDO.md` pide 80 a 250) y quedó en 226. Nota: `loop.py vim` corre Vim con `backspace` vacío; para comparar `<BS>` o `<Del>`, `--set backspace=indent,eol,start`. Anotados sin arreglar, porque vienen de antes, en un solo issue (#215): no hay `gv`; `p` en visual por caracteres no guarda lo borrado en el registro sin nombre (`yiwvlpp`); y `"1` y `"-` no se llenan. Tampoco se copia la rareza de Vim con `<C-v>jlcX<Left>Y<Esc>u`, que deja la segunda línea a medias.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el recorte de la lección); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la tabla, vista fallar sin el cambio); `docs/CONTENIDO.md` para el reto y la lección
- Issues: Refs #174 (queda completo: `c`, `I`, `A`, `p` y los retos); abre #215
- PR: #216
- Siguiente: #215, `gv` y el registro de `p` en visual, con sus casos contra Vim

## Loop 117 · ISSUE · 2026-12-23
- Qué: `gv` y el registro de `p` en visual en el motor de Vim (#215, partes 1 y 2). `gv` vuelve a la última selección, con su modo y su columna deseada (también tras `$`); desde visual, la cambia por la actual. Falla y corta la macro si no hay selección guardada o si su primera línea ya no existe. Como `mark_adjust`, la selección guardada se corre al borrar líneas, en un borrado por caracteres que toma varias líneas (como `do_join`), al poner líneas y con `o`/`O`, y deshacer o rehacer la devuelve (`uh_visual`). `.` ya no la cambia, y `'<` y `'>` salen de la misma selección. `p` en visual deja lo borrado en el registro sin nombre (`P` no), pone lo que el registro tenía antes, borra aunque el registro esté vacío, usa la cuenta (`vl2p`) y después `gv` selecciona lo puesto. `"_p` pone un texto vacío sin fallar (con `V`, una línea vacía). Arreglos de paso que ya se apartaban en `dev`: `ggVGp` dejaba una línea vacía de más; `Vy` y `vY` dejaban el cursor en su columna; `p` con un registro por líneas sobre un bloque las ponía debajo del bloque y no de la fila del cursor; un `p` en visual que deja el texto igual no era un paso de deshacer; `"_p` en normal cortaba la macro. `docs/CONTENIDO.md` lo lista.
- Por qué: el parte dio ISSUE y los 4 pedidos del dueño son de Vim (#199, #201, #207, #215). La sesión pidió preferir algo que se note fuera de Vim, pero el turno exigía un issue. Tomé #215 porque era el «Siguiente» del Loop 116 y son comandos que se usan al pegar.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2244, backend: tests: 282`. La tabla nueva «gv y p en visual» de `engine.test.ts` tiene 259 filas, todas sacadas de `loop.py vim --casos` (Vim 9). Por ejemplo, `abcd\nefgh\nijkl` + `<C-v>jlcX<Esc>gv` da `{"texto": "Xcd\nXgh\nijkl", "modo": "visual-block", "cursor": [1, 1]}`, y `abcd efgh\nijkl mnop\nqrst` + `yiwvlpp` da `"abcdabcd efgh…"` con el cursor en `[0, 5]`. Con el `engine.ts` de `dev`, la tabla de 207 filas del primer commit dio `176 failed | 497 passed (673)`. Las 52 filas de la revisión, con el motor de antes de su arreglo, dieron `28 failed | 697 passed (725)`. Comparé al azar contra Vim con dos semillas. Con la 117 (1500 casos), `dev` difiere en 864 y la rama en 209. Con la 2026 (800 casos), `dev` difiere en 288 y la rama en 142. Solo 2 diferencias son nuevas, y las dos vienen de cosas que el motor no tiene: `"1p` (parte 3 de #215) y el movimiento forzado `y<C-v>`. Puerta: `verificar: ROJO (frontend: tipos)` por una constante sin usar, y después `verificar: VERDE (119 s)`. Tras la revisión, `verificar: VERDE (120 s)` con `Tests 2504 passed (2504)`. Las dos veces salió `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `1 failed, 74 passed (2.2m)`. La que falla es `portada.e2e.ts` a 1366×657: el héroe termina en 369,6 px y el tope es 361,35. Falla igual en un worktree de `origin/dev` (`1 failed | 3 passed`), así que no viene de este cambio, que no toca pantallas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó las 207 filas contra Vim y probó 40 000 secuencias al azar sin un solo fallo del motor. Encontró 2 cosas que arreglar, ya arregladas con sus filas, vistas fallar antes:
  - `"_p` en visual fallaba y cortaba la macro (`qavl"_p0jq2@a`; `yiwj0Vj"_p` da una línea vacía).
  - `p` sobre un bloque con un registro vacío no fallaba (`qa<C-v>"qp0jq2@a`).
  De los menores, apliqué 3, 4, 5 y 7: el bloque con un registro por líneas, el paso de deshacer de `p`, la cuenta de `p` en visual y `"_p` en normal. También partí la línea de 228 caracteres de `docs/CONTENIDO.md`. Quedan anotados en #215, sin arreglar: `.` después de `v$p` (`yiwjv$p.`, que en Vim borra la línea entera); que la selección no se corra con `J`, `:m`, `:g`, `cc` ni Enter (tras `:g/./d`, `gv` falla en el motor y en Vim entra a visual); `'<` y `` `< `` como movimientos; `@a` en visual; `J` en el bloque; y `d` de un bloque sobre una línea vacía, que guarda " ".
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la tabla, vista fallar sin el cambio)
- Issues: Refs #215 (sigue abierto: faltan los registros numerados y `"-`, y los menores anotados)
- PR: #218
- Siguiente: #215, los registros numerados (`"1`…`"9`) y `"-`, con sus casos contra Vim

## Loop 118 · ISSUE · 2026-12-23
- Qué: registros numerados y `"-` en el motor de Vim (#215, parte 3). Un borrado por líneas, de más de una línea o con un movimiento de `REG_ONE_MOTIONS` (`%`, `{`, `}`, `/`, `?`, `n`, `N`, `` ` ``; `(` y `)` ya están para cuando existan) corre `"1`…`"8` a `"2`…`"9` y va a `"1`, como `op_delete`. Uno dentro de una línea sin registro nombrado va a `"-` (`""dw` no). `.` después de `"1p` pone `"2p` (`start_redo`). `"A` sigue dejando en `""` el registro entero. `:g/patrón/d` pasa por los registros como un `:d` por línea y deja el cursor donde lo deja el último `:d`. El nivel `registros-y-marcas` nombra `"1`…`"9` y `"-` en su lección (unas 200 palabras) y suma una pregunta: «¿Cómo pegas la línea?» después de `dd` y `dw`, con explicación para cada opción equivocada. `docs/CONTENIDO.md` lo lista.
- Por qué: el parte dio ISSUE y los 4 pedidos del dueño son de Vim (#199, #201, #207, #215). Tomé #215 por ser el «Siguiente» del Loop 117. Es lo que el jugador usa para recuperar lo que borró, y sumé la lección y la pregunta para que lo vea. La línea base salió verde, así que no tocaba REPARAR. El rojo de `portada.e2e.ts` en `dev` no entra en la puerta: quedó en #219 (ver Verificación).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2504, backend: tests: 282`. La tabla «registros numerados y "-» de `engine.test.ts` tiene 182 filas, todas de `loop.py vim --casos` (Vim 9). Por ejemplo, `uno\ndos\ntres\ncuatro\ncinco` + `ddddddG"1pu.u.` da `{"texto": "cuatro\ncinco\nuno", "modo": "normal", "cursor": [2, 0]}`, y `:g/o/d<CR>"3p` da `"tres\ndos"`. Con el `engine.ts` de `dev`, las 162 primeras dieron `109 failed | 778 passed (887)`. Las 20 de la revisión, sin su arreglo, dieron `11 failed | 890 passed (901)`; las 6 del cursor de `:g/d` difieren de Vim en 3 con `dev` y en 0 con la rama. Al azar contra Vim (semilla 118, 1500 casos), `dev` difiere en 361 y la rama en 47. Solo 2 diferencias son nuevas, y las dos vienen de `dd` en un búfer que quedó vacío (`ML_EMPTY`), que ya se apartaba en `dev` (`a` + `ddddp`: Vim `\na`, motor `\n`). Quedaron fuera de la tabla porque el motor no los tiene: `d)`, `d(`, `d*`, `d#`, `gJ` y `dv`/`dV`. Puerta: `verificar: VERDE (125 s)` y, tras la revisión, `verificar: VERDE (118 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` dio `1 failed, 74 passed (2.2m)`, las dos veces. La que falla es `portada.e2e.ts` a 1366×657 (`Received: 369.5625`, tope 361,35). Es determinista (`--repeat-each 2`: falla las 2) y falla igual en un worktree de `399d728`, de antes del Loop 116, que la anotó verde: depende de la máquina, no de un commit. En la captura, la nota «Gratis…» se parte en 2 líneas junto a «Empezar». Lo dejé en #219, sin relajar el tope.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó contra Vim `c`, `s`, `x`, `D`, `C`, visual, bloque, `p` en visual, `"_`, `y`/`"0`, `"a`/`"A`, `J`, `:d`, `u`, `.`, macros y `REG_ONE_MOTIONS`. También revisó que la pregunta tenga una sola respuesta correcta. Encontró 2 cosas que arreglar, las dos arregladas:
  - `:g/patrón/d` no guardaba nada en los registros; sus filas, vistas fallar antes.
  - Faltaban `(` y `)` en `REG_ONE_MOTIONS`, según `:help quote1`.
  Los menores quedan anotados, sin arreglar, y pasan a #207: un `p` que falla con el registro vacío no deja `.` (`dd"2p.`, `dd"ap.`) y el `u` que sigue no da lo de Vim; `""d…` también escribe `"0` en Vim; `dd` en un búfer vacío (`ML_EMPTY`) no toca los registros en Vim; y `:2,3d` fuera de rango da E16 en Vim, mientras el motor recorta el rango.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (la tabla, vista fallar sin el cambio); `docs/CONTENIDO.md` para la lección y la pregunta
- Issues: Refs #215 (se cierra: lo que queda pasa a #207); abre #219 (QA, la portada a 1366×657)
- PR: #220
- Siguiente: #219, que el héroe de la portada quepa bajo el 55 % a 1366×657 sin relajar el tope

## Loop 119 · ISSUE · 2026-12-23
- Qué: el héroe de la portada vuelve a caber bajo el 55 % del alto a 1366×657 (#219), sin relajar el tope. La causa no era la nota «Gratis…» (la columna del texto mide 260 px) sino la de Peuco: `.hero-mascot { margin: 0 }` perdía contra `.mascot-says { margin: 0 0 12px }`, de la misma especificidad y más abajo en `styles.css`, y esos 12 px invisibles se sumaban a los 268 px de Peuco con la frase de cuatro líneas. La regla pasa a `.hero-welcome .hero-mascot`. `portada.e2e.ts` importa el banco de bienvenida de Peuco, avanza el reloj día por día hasta que la portada mostró todas sus frases y mide el héroe con cada una.
- Por qué: el parte dio ISSUE y tomé #219, el «Siguiente» del Loop 118 y lo primero que ve el jugador. La frase de bienvenida cambia con el día (`useMascotLine('bienvenida', dayOf(now))`); la más larga cae el 23-12, y las otras ocupan una línea menos. Por eso la e2e pasaba unos días y otros no, también en un `dev` viejo, y el Loop 116 la anotó verde.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2686, backend: tests: 282`. Sin el arreglo de CSS, la e2e nueva da `1 failed, 3 passed` a 1366×657 con `Received: 369.5625` y la frase «Hola, soy Peuco, un ave rapaz de Chile…»; con el arreglo, `4 passed`. Con una frase falsa larga en el banco, la e2e la alcanza y falla (`Received: 378.5625`); la revertí. En Chromium, con las tres frases, el borde de abajo del héroe queda así: 357,6/349,6/349,6 px a 1366×657 (tope 361,35), 358,3 a 1280×720 (tope 396) y 655/651 a 390×844, sin desborde horizontal y con `margin-bottom: 0px` en la mascota. Puerta `verificar: VERDE (126 s)` y, tras la revisión, `verificar: VERDE (117 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa dio `75 passed (2.1m)` y, tras la revisión, `75 passed (2.2m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Confirmó que el selector más específico solo toca el héroe, que el manejo de la zona horaria y del año es correcto y que la holgura de 3,75 px no depende de fuentes (vienen en el build). Encontró 1 cosa que arreglar, ya arreglada:
  - Los tres días fijos de la e2e se saltaban frases si el banco crecía: con 4 frases el hash daba los índices 3, 1 y 2, sin la frase larga. Ahora la e2e recorre días hasta ver el banco entero.
  Un menor queda anotado: a 1024×600 el héroe pasa del 55 % (397 contra 330) con cualquier frase, y ese tamaño no se mide.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (el arreglo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna leída. El cambio es un margen de 12 px y no toca contraste, teclado, lector ni tamaños táctiles, que es lo que mira `.claude/skills/accessibility-review/SKILL.md`. Lo comprobé midiendo en Chromium.
- Issues: Refs #219 (se cierra)
- PR: #221
- Siguiente: el héroe de la portada a 1024×600, que pasa del 55 % (397 contra 330) con cualquier frase; y la holgura de 3,75 px a 1366×657 con la frase larga

## Loop 120 · ISSUE · 2026-12-23
- Qué: el héroe de la bienvenida cabe bajo el 55 % del alto en pantallas bajas de escritorio. En `frontend/src/redesign.css`, un `@media (min-width: 761px) and (max-height: 760px)` hace cuatro cosas: ensancha la columna del texto (1.9fr contra 1fr, con menos margen a los lados) para que la nota de «Empezar» vaya a su lado, baja el párrafo a `text-base` en dos líneas, deja el relleno de arriba y abajo en 24 px, y achica a Peuco de 150 a 112 px. `portada.e2e.ts` mide también 1024×600, 1024×720 y 1366×600.
- Por qué: el parte dio ISSUE con 3 pedidos del dueño, todos de Vim (#199, #201, #207). La sesión pidió preferir algo que el jugador note, y tomé el «Siguiente» del Loop 119, que el parte ofrecía para ISSUE. A 1024×600 el héroe terminaba en 397,5 px con el tope en 330, y la primera tarjeta de pista en 613, bajo el pliegue. A 1366×657 la holgura era de 3,75 px.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2686, backend: tests: 282`. Sin el CSS, la e2e a 1024×600 dio `Received: 397.46875` (tope 330). Con el primer commit dio `10 passed` (`--repeat-each 2`). Las medidas de la revisión fallaron sin su commit (1024×720 `Received: 397.46875`, tope 396; 1366×600 `Received: 333.015625`, tope 330) y con él pasaron (`7 passed`). En Chromium el borde del héroe quedó en 309,5 a 1024×600 y a 1024×720, en 302 a 1152×701, en 315,5 a 1366×600 y a 1366×657, y en 308,7 a 1280×720 (antes 358,3). No hay desborde horizontal a 762×500, 819×480, 844×390 ni 1366. Miré capturas a 1024×600, 1366×657 y 844×390. Puerta: `verificar: VERDE (121 s)` y, tras la revisión, `verificar: VERDE (118 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa dio `76 passed (2.1m)` y, tras la revisión, `78 passed (2.2m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Sin bloqueos: el @media solo toca la portada, nada se encima entre 761 y 1366 de ancho, ningún tamaño queda peor que en `dev`, el contraste pasa AA y la e2e falla sin el CSS. Encontró 3 menores; arreglé 2, con sus medidas en la e2e, vistas fallar antes:
  - El corte en 700 px de alto dejaba un escalón: 1024×720 daba 397 contra 396, y 1152×701, 390 contra 386. El corte pasó a 760 px.
  - 1366×600 daba 333 contra 330. El relleno de arriba y abajo quedó en 24 px.
  - El tercero queda para el «Siguiente»: con zoom de 125 % en 1366×768 (≈1093×526) da 313,6 contra 289,3, y con la barra de arriba (761–960 × 600) da 363 contra 330 a 900×600.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (los menores de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` en la pantalla tocada. No cambian colores ni el tamaño de «Empezar» (50 px de alto), el texto más chico es de 16 px y hay reflujo sin desborde a 125 %.
- Issues: Refs #219
- PR: #225
- Siguiente: el héroe de la portada con la barra de arriba (761–960 de ancho × 600: 363 contra 330 a 900×600) y con zoom de 125 % en 1366×768 (≈1093×526: 313,6 contra 289,3)

## Loop 121 · ISSUE · 2026-12-23
- Qué: los cuatro puntos de #201 en `frontend/src/vim/engine.ts`. `~` sin operador y `r` con el mismo carácter dejan su paso de deshacer vacío (`n_swapchar`, `nv_replace`), y `~` en una línea vacía falla y corta el `:normal`. `h` en la columna 0, `<BS>` en [0, 0], `l` en una línea vacía y `w` al final ya no cancelan ningún operador, antes solo `c`, `d` e `y`: `guh`, `<h`, `gul`, `g~l` y `>l` corren sobre nada. `gu`, `gU` y `g~` sobre un rango exclusivo vacío en la columna 0 copian el `dec` de `op_tilde`: en la primera línea cambian el carácter del cursor y en las demás la línea entera. `:<` y `:>` no existían y ahora sí, repetidos (`:>>`, `:> > 2`) y con cuenta (`:1,2> 2`). Guardan el deshacer antes de mirar si algo cambia, como `ex_operators`. `:>0` y un comando que el editor no tiene fallan y cortan la macro. `docs/CONTENIDO.md` nombra `:<` y `:>`.
- Por qué: el parte dio ISSUE con cuatro pedidos (#223, #207, #201 y #199), tres de Vim. La sesión pidió cerrar #199 o #201, el que se pudiera terminar entero en una iteración, para que el loop vuelva a los otros modos. Tomé #201: sus cuatro puntos se miden con `loop.py vim`, sin decisiones de producto.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2725, backend: tests: 282`. Todo lo esperado sale de `loop.py vim` (Vim 9.1). Por ejemplo, `123` + `A4<Esc>~u` da `{"texto": "1234", "modo": "normal", "cursor": [0, 3]}`, `uno dos` + `Ax<Esc>:<<CR>u` da `"uno dosx"` en [0, 0], `ABC` + `0guh` da `"aBC"` y `ABC\nDEF` + `j0gu0` da `"ABC\ndef"`. Sin el cambio, los dos bloques nuevos de `engine.test.ts` fallaron por la razón esperada: `"123" A4<Esc>~u` dio `[ '123', [ 0, 2 ] ]` y `:1,2><CR>` no cambió nada. Las filas de la revisión fallaron sobre `1aff040` (el motor dejaba `ABC`). Con los arreglos, `src/vim` dio `917 passed (917)`. Puerta: `verificar: VERDE (116 s)` y, tras la revisión, `verificar: VERDE (112 s)`, las dos con `PUERTA VERDE · sello guardado`. No toqué nada que se vea, así que no corrí las e2e.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Confirmó contra Vim los 58 casos nuevos, sin regresiones y sin retos rotos. Encontró 4 cosas que arreglar, las 4 arregladas:
  - El `dec` de `op_tilde` solo saltaba con `h` y `<Left>`, cuando pasa con cualquier rango exclusivo vacío en la columna 0 (`0gu0`, `gu^`, una marca, `gu<BS>`). La regla pasó a `applyOperator`.
  - `:>0` solo avisaba y no cortaba la macro. Ahora falla, igual que un comando desconocido (`:foo`), como promete `docs/CONTENIDO.md`.
  - `docs/CONTENIDO.md` no nombraba `:<` ni `:>`.
  - `:>> >` se leía como tres corrimientos, cuando en Vim es un error.
  Lo de fuera del diff va a #207: tabs mezclados en `shiftLines`, `:5>` fuera de rango (E16), `:2,1>`, `;` y `|` en los rangos, `r<CR>`, emojis partidos con `x`, `l`, `~` y `r`, el movimiento `|`, que el motor no tiene, y `<BS>`/`<Space>` sin `whichwrap`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (los bloques, vistos fallar sin el cambio)
- Issues: Refs #201 (se cierra); los menores, en un comentario de #207
- PR: #226

## Loop 122 · ISSUE · 2026-12-23
- Qué: los cuatro puntos de #223 en la ronda contra el reloj de Vim. La marca se compara con la mejor entre la guardada y la de la sesión (`bestRecord` en `core/vimRound.ts`): con el almacenamiento lleno, una ronda más lenta ya no pasa por «Primera marca». «Siguiente reto» ignora las repeticiones de Enter, y `VimEditor` ignora la repetición de una tecla que no se apretó en él desde que tiene el foco: mantener el Enter que resuelve un reto de `:` ya no se salta la corrección ni deja teclas fantasma en el reto siguiente. La barra del editor de la ronda (`steadyHint`, solo ahí y nunca bloqueado) reserva el lugar de las dos invitaciones, con foco y sin él, y en un editor angosto lleva el mensaje en su propia línea: ya no crece al perder el foco, y el primer toque en «Ver solución» llega. `VimContraReloj.test.tsx` cubre los tres huecos de la revisión de #213, y hay una e2e nueva (`contrarreloj.e2e.ts`, a 320 y 390 px táctil).
- Por qué: el parte dio ISSUE con tres pedidos del dueño (#223, #207 y #199). La sesión pidió tomar primero #223, porque el jugador lo nota.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2727, backend: tests: 282`. Sin el cambio fallaron, por la razón esperada, la marca sin almacenamiento (`Primera marca: 45,0 s con 15 teclas.`), Enter mantenido en el reto (`Reto 2 de 5`), Enter mantenido en el botón (`4 / par 10 teclas`) y `bestRecord`. Las pruebas de los tres huecos fallan si se revierten las líneas 103, 107 y 160 de `VimTimed.tsx` (`3 failed`). En Chromium, con una sonda que toca el centro de «Ver solución» con el foco en el editor, en `dev` se perdieron 8 de 8 toques a 320 px táctil (la barra pasaba de 30 a 80,06 px); con el cambio, 0 de 64 a 320 y 390 px, con mouse y táctil. La e2e nueva dio `2 failed` sin el CSS (`Received: 80.0625` y `45.53125`, contra 30) y `2 passed` con él. Su medida del editor libre (30 px con foco) dio `Received: 51.265625` con el primer commit y pasa con el segundo. Miré capturas a 320, 390 y 1280 px. Puerta: `verificar: VERDE (105 s)` y, tras la revisión, `verificar: VERDE (116 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa dio `80 passed (2.1m)` y, tras la revisión, `80 passed (2.2m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). `bestRecord`, las pruebas, el lector de pantalla, axe y las reglas pasaron. Encontró 2 cosas que arreglar, las 2 arregladas en el segundo commit, con su prueba vista fallar:
  - Mantener Enter en «Siguiente reto» o en «Empezar la ronda» dejaba teclas fantasma en el reto siguiente (`4 / par 10`), con el reloj corriendo.
  - La reserva y el `@container` alcanzaban a todos los editores de Vim: en el teléfono quedaba una franja vacía de 21 px (30 → 51,3 px), también con el editor bloqueado. Ahora solo la ronda pasa `steadyHint`.
  Un menor quedó anotado sin cambio: `order: 1` pone el mensaje después del contador en pantalla y antes en el DOM, sin cambiar el sentido.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la pantalla tocada: las invitaciones reservadas no se leen (`visibility: hidden`, comprobado con `ariaSnapshot`), los colores no cambian y los botones táctiles siguen en 44 px.
- Issues: Refs #223 (se cierra)
- PR: #227

## Loop 123 · ISSUE · 2026-12-23
- Qué: los tres puntos que seguían abiertos de #199 en `frontend/src/vim/engine.ts`. Con cuenta, `C` en una línea vacía es `c$` hasta otra línea: `2C` en la última falla y queda en normal. `:g` con otro comando sigue a cada línea marcada por su identidad (`global_exe`): la que el comando cambia conserva su marca y la que borra la pierde. Mientras corre, `trackLines` tapa `splice`, `push` y `pop` del mismo arreglo y lleva un id por línea; con un deshacer adentro, compara el buffer desde las filas de antes. `<C-o>` en insertar y reemplazar (`restart_edit`): corre un comando de normal y se vuelve a escribir, con el cursor de Vim (`ins_at_eol`, `curswant`, `0`/`^` que lo olvidan, `p` después de lo pegado), el deshacer en tres pasos, `.` (lo de antes de la inserción mientras corre el comando; `invoke_edit` con un operador termina en normal) y `:normal` adentro. La barra muestra «(INSERTAR)», el lector de pantalla oye «Modo normal por un comando; vuelve a INSERTAR», y el editor toma Ctrl+o solo escribiendo. Una cuenta antes de `:` abre `:.,.+N-1`, y una línea que no existe con un comando falla (E16); `:999` sigue yendo a la última. `docs/CONTENIDO.md` nombra `<C-o>` y la cuenta antes de `:`.
- Por qué: el parte dio ISSUE con dos pedidos del dueño, los dos de Vim (#207 y #199). La sesión pidió tomar #199 y cerrarlo entero; #207 es el paraguas de lo menor y no se cierra.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2734, backend: tests: 282`. Todo lo esperado sale de `loop.py vim` (Vim 9.1; Backspace con `--set bs=indent,eol,start`, como el motor), por ejemplo `''` + `2Cab<Esc>` da `{"texto": "b", "modo": "normal", "cursor": [0, 0]}`, `abc def` + `ifoo<C-o>xbar<Esc>` da `"foobarbc def"` en [0, 5] y `uno\ndos\ntres` + `2:s/o/0/<CR>` da `"un0\nd0s\ntres"`. En una comparación de tres vías con `dev` (2128 casos de `:g`/`:v` y 1500 aleatorios con `<C-o>`, `2C`, `N:` y `:g`), `dev` coincide con Vim en 1863 y 872, la rama en 2015 y 1415, sin regresiones; lo que sigue distinto es de antes o queda en #207. Los bloques nuevos de `engine.test.ts` y la prueba de pantalla fallan sin su cambio (`5 failed` sobre el `engine.ts` de `dev`; `3 failed` sobre `1ff2a41` con los casos de la revisión; `1 failed` sin el anuncio). `:g/x/normal x` en 2000 y 10000 líneas: 88 y 929 ms (`dev`: 93 y 1424; `1ff2a41`, con un Proxy: 816 y 20580). En Chromium a 390 px, en la práctica Vim libre, `ifoo<C-o>xbar<Esc>` muestra «(INSERTAR)» y deja «foobar/ Editor…». Puerta: `verificar: VERDE (114 s)` y, tras la revisión, `verificar: VERDE (106 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa: `80 passed (2.2m)` y, tras la revisión, `80 passed (2.1m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, unos 130 casos de `<C-o>`, `2C`, `:g` y E16 contra Vim; los retos pasan). Encontró 5 cosas que arreglar, las 5 arregladas en el segundo commit, cada una con su caso de `loop.py vim` visto fallar:
  - Con un deshacer adentro, `:g` buscaba las marcas que quedan con los ids de después del comando (`:g/x/normal ddu` corría en las líneas 1, 2 y 3).
  - El Proxy hacía `:g/x/normal x` de 10 a 15 veces más lento; ahora no hay Proxy y es más rápido que `dev`.
  - `p`/`P` por caracteres tras `<C-o>` dejaban el cursor sobre lo pegado, no después.
  - `<C-o>.` de un `cw` volvía a escribir; en Vim termina en normal.
  - Un `:normal` dentro de `<C-o>` borraba la vuelta a escribir de afuera.
  Arreglé también el primer menor: el lector de pantalla oía «(INSERTAR)» igual que «INSERTAR». Los demás menores, y los cuatro míos, van en un comentario de #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada bloque visto fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la barra del editor: axe sin faltas con «(INSERTAR)», el anuncio dice qué pasa sin depender de los paréntesis, y Ctrl+o queda para el navegador fuera de insertar.
- Issues: Refs #199 (se cierra); los menores, en un comentario de #207
- PR: #228

## Loop 124 · ISSUE · 2026-12-23
- Qué: de #207, el grupo de los emojis que se partían en normal (las columnas van en UTF-16). `h`, `l`, las flechas, el espacio y `<BS>`, y con ellos `x`, `X`, `s`, `cl` y `yl` con su cuenta, ahora cuentan caracteres (`charsAfter`, `charsBefore` y `charStart` en `vim/text.ts`). También `~`, `r` (`r😀` incluido, y `r` en visual por caracteres), `f`, `t`, `F`, `T`, `;` y `,`. El cursor ya no queda en la segunda mitad de un emoji: lo evitan `clampCursor` (cubre `$`, `g_`, `j`/`k` y lo pegado) y ↑/↓ en insertar. Un rango inclusivo termina después del carácter entero (`d$`, `de`, `v…d`), y `p` pone después del emoji, con el cursor al principio de lo último pegado. `parseKeys` toma un emoji como una sola tecla, igual que el teclado (`isCharKey` en `vim/keys.ts`). Antes, en la app, `r😀` y `f😀` eran inválidos, y el demo de las lecciones junta ese emoji con el texto escrito.
- Por qué: el parte dio ISSUE con un solo pedido, #207, el paraguas de los casos menores de Vim (no se cierra). La sesión pidió un grupo coherente arreglado entero, y tomé el primer punto del issue más lo que sumaron los Loops 121 y 123 (`x`/`l`/`~`/`r`, `2x`, `2s`).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 140, frontend: tests: 2740, backend: tests: 282`. Lo esperado sale de `loop.py vim --casos` (vim 9.1). Por ejemplo, `😀b` + `x` da `{"texto": "b", "cursor": [0, 0]}`, `😀b` + `~` da `[0, 2]` y `😀😀b` + `2rZ` da `"ZZb"` en [0, 1]. En una primera tanda de 42 casos, `dev` se apartaba de Vim en 38, y la rama solo en `r<CR>`, que queda fuera. Después coincidieron 35, 10 y 21 casos más (visual, `j`/`k`, ↑/↓, `f`/`t`, `r` en visual). El bloque nuevo de `engine.test.ts` (53 casos) falla sin el cambio (`"😀b" x: expected [ '�b', …`), y la prueba nueva de `timeline.test.ts` también (`"label": "ab"` contra `"ab😀c"`). `$F😀` seguido de 500 `;` sobre 'a😀'×20000 tardaba 266 ms con el primer commit (medido por la revisión) y tarda 2,8 ms con el segundo. Puerta: `verificar: VERDE (137 s)` y, tras la revisión, `verificar: VERDE (122 s)`, las dos con `PUERTA VERDE · sello guardado` (2742 pruebas de frontend). `npx playwright test --trace off` completa: `80 passed (2.2m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Corrió 207 casos propios contra Vim: la rama se aparta en 22 y `dev` en 123, y ninguno de los 22 es nuevo. Las secuencias ZWJ, las banderas y los tonos de piel coinciden con Vim. Encontró 2 cosas que arreglar, las 2 arregladas en el segundo commit:
  - `ui/demo/timeline.ts` seguía con `key.length === 1`: un emoji escrito en el demo salía como tecla de orden. Se arregló con `isCharKey`, con su prueba vista fallar.
  - `F`/`T` recorrían la línea desde el principio en cada paso (266 ms contra 1,3 ms en `dev`). Ahora es O(1), con dos casos más de `T;` medidos con `loop.py vim`.
  Lo anterior a este cambio va en un comentario de #207: ❤️ con U+FE0F, el bloque visual con emoji, `|`, `whichwrap`, el cursor tras `Xu`, `` `] `` tras `yy`, `<C-h>`, `\zs`, `<C-r>` en `:`, `gi`, `gk`, `==` y `gv` sin selección.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (cada bloque visto fallar sin su cambio)
- Issues: Refs #207 (sigue abierto: lo que falta, en su comentario)
- PR: #241

## Loop 125 · ISSUE · 2026-12-23
- Qué: una parte de #240. La partida de un **nivel** sobrevive a recargar la página o a que el teléfono cierre la pestaña. Se guarda en el dispositivo en cada paso (`frontend/src/core/resume.ts`, `poliglota:partida:v1`): los ejercicios por su clave, la cola, el ejercicio en curso con la ayuda o la solución ya vistas, las vidas, los errores, el combo y el tiempo. Al recargar, `LevelPlayer` la rearma con `catalogItems` y `Player` sigue en el mismo ejercicio, sin la lección. Un ejercicio ya corregido se guarda como si se hubiera pulsado «Continuar», así que recargar no da otra oportunidad. El inicio ofrece «Seguir la partida» y «Descartar», salvo en la bienvenida. Vence a las 24 h y se borra al terminar, sin vidas o al salir con el botón. Cada partida lleva un id y la que la cierra deja una marca: otra pestaña con la misma partida no la cuenta otra vez. No toca `Progress` ni el backend. El examen no se reanuda (`docs/DISEÑO.md`).
- Por qué: el parte dio ISSUE con 14 pedidos del dueño. La sesión pidió tomar uno de #229–#240 antes que #207, el que más note el jugador y quepa en una iteración. #240 es la queja de «perdí el progreso»; hice el nivel entero y dejé el resto de los modos anotado.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2823, backend: tests: 349`. 15 pruebas nuevas: `core/resume.test.ts` (6) y `screens/Reanudar.test.tsx` (9, con recargas a mitad de partida y dos «pestañas» sobre el mismo localStorage). Las de dos pestañas fallan con `closePlay` sin la marca (`2 failed`). Las de pantalla fallaron por la razón esperada antes de que el guardado leyera bien (`expected null not to be null`). e2e nuevas: en `nivel.e2e.ts`, recargar de verdad a 390 px sin desborde, y en `portada.e2e.ts`, quien está en la bienvenida con una partida a medias a 1024×600, con el héroe bajo el 55 %. Revisé capturas del inicio a 390 y 1280 px. Puerta: `verificar: VERDE (124 s)` y, tras la revisión, `verificar: VERDE (126 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa: `96 passed (2.5m)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, con sondas en Chromium). Encontró 2 cosas que arreglar, las 2 arregladas en el segundo commit:
  - Con dos pestañas, una partida se contaba dos veces (xp 117 → 234, dominio 2 → 3, sin jugar). Ahora hay un id y una marca de cerrada, y la otra pestaña dice «ya se terminó en otra pestaña».
  - La tarjeta salía en el héroe de la bienvenida, con el título invisible (≈1:1) y el héroe a 496 px contra 330. Ya no sale ahí, y `portada.e2e.ts` lo mide.
  Arreglé también un menor: el inicio sigue el evento `storage`. Quedan anotados en #240: recargar a mitad de un reto de Vim o de un texto lo empieza de nuevo con las teclas en cero, y el tiempo desde el último paso se pierde.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las de dos pestañas vistas fallar sin la marca) y `.claude/skills/accessibility-review/SKILL.md` en la tarjeta del inicio: axe sin faltas, el foco va al aviso al descartar y los botones nombran el nivel para el lector.
- Issues: Refs #240 (sigue abierto: los demás modos, Vim y mecanografía a medias)
- PR: #242
- Siguiente: de #240, guardar la partida del repaso, la práctica y el reto del día, y lo que va de un reto de Vim o de un texto

## Loop 126 · ISSUE · 2026-12-23
- Qué: #237 entero. Dos ajustes de lectura nuevos en el perfil, guardados en `Progress.reading` (`{size, motion, at}`, en `core/reading.ts`) y validados en `backend/progress/validation.py`. El **tamaño del texto** (normal, grande, muy grande) escala la letra de la raíz (112,5 % y 125 %) y, con ella, todo lo que va en rem; el cuerpo pasó de `16px` a `1rem`. **Reducir movimiento** (según el sistema, sí, no) manda sobre el sistema en los dos sentidos. El CSS (`styles.css` y tres CSS de puzzles) mira ahora `:where([data-motion='…'])` en vez de `prefers-reduced-motion`. `ui/reading.ts` pone ese atributo siempre resuelto y sigue al sistema con «según el sistema»; lo que se anima desde el código pregunta a `motionReduced()`. Al fusionar dos dispositivos gana la elección más nueva. Con la revisión, a 320 px no se desbordan la certificación, la chuleta, la ronda contra el reloj ni la barra de abajo. En pantallas bajas de escritorio, la bienvenida con letra grande sigue bajo el 55 %: el titular no crece y el globo de Peuco se esconde.
- Por qué: el parte dio ISSUE con 14 pedidos del dueño. La sesión pidió tomar uno de #229–#239 antes que #207, sin seguir con #240, que el jugador note y que quepa en una iteración. #237 cabía entero.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2838, backend: tests: 349`. Pruebas nuevas: `core/reading.test.ts`, `ui/reading.test.ts` (también el cambio del sistema con la app abierta), dos de pantalla en `Profile.test.tsx` con axe, tres en `storage.test.ts` (leer y fusionar) y `ReadingTests` en el backend. Esta última falla sin el cambio (`FAILED (failures=19)`). `reading` entró en `fullProgress.ts` y `progreso-completo.json`. e2e nueva `lectura.e2e.ts`: rem sin zoom (raíz 16 → 18 → 20 px), sin desborde a 360 px con letra muy grande (inicio, un nivel de Rust entero, editor Vim y mecanografía) y a 320 px con grande y muy grande (certificación, chuleta y ronda contra el reloj). Sin el arreglo, la certificación falla con 343 y 367 px. También cubre «Sí»/«No» contra `emulateMedia`. En `portada.e2e.ts`, a 1024×600 con letra grande y muy grande: medí el héroe al 43 % y al 54 % (antes, 68 % y 77 %). `temas.e2e.ts` cuenta ahora 5 `<select>`. Puerta: `verificar: VERDE (145 s)` dos veces y, tras la revisión, `verificar: VERDE (139 s)`, todas con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa: primero `99 passed`, con 1 falla en temas.e2e.ts que arreglé; tras la revisión, `104 passed (2.7m)`. Revisé capturas del perfil, de una lección a 360 px y del héroe a 1024×600.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Revisó con postcss la reescritura del CSS, regla por regla: no se perdió ni se invirtió nada. Encontró 4 cosas que arreglar, las 4 arregladas en el tercer commit:
  - A1: el campo del nombre del certificado se salía a 320 px (367/320).
  - A2: la ronda contra el reloj y la chuleta se salían (351/320). Arreglé `.dojo` y `.cheat-row`, y además la barra de abajo crece solo mientras quepa.
  - A3: `parseReading` aceptaba el 30 de febrero, que el servidor rechaza junto con todo el progreso. Ahora usa `isInstant`, que pasó a `history.ts`.
  - A4: el comentario y el README decían que el editor Vim y la mecanografía no crecían, y sí crecen.
  De los menores, hice M1 (el héroe a 1024×600), M2 (`applyReading` en `main.tsx`) y M4 (pruebas de leer y fusionar). M3 no: las piezas de la demo miden su letra al tablero (`labelFontPx`). Safari < 14 sin `addEventListener` quedó anotado en `ui/reading.ts`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` en el perfil y en las pantallas con letra grande: axe sin faltas, los dos `<select>` con su nombre y sin desborde a 320 y 360 px. Del ciclo de `.claude/skills/test-driven-development/SKILL.md`, la del backend y la e2e de 320 px, vistas fallar sin el cambio.
- Issues: Refs #237
- PR: #243

## Loop 127 · ISSUE · 2026-12-23
- Qué: #236 entero, «Tu año en Políglota». `frontend/src/core/year.ts` arma el resumen de un año con el historial, los días cubiertos y el progreso: días jugados, XP, mejor mes, racha más larga dentro del año (lo cubierto la sostiene sin alargarla, como `advanceStreak`), niveles nuevos, pistas terminadas y lo más alto (una certificación de ese año o la medalla que subió de grado ese año). El texto para compartir no lleva el nombre de la cuenta. `screens/profile/YearCard.tsx` lo muestra en el perfil solo en diciembre (el año que termina) y enero (el que terminó). El resto del año se abre con «Ver tu AAAA en Políglota» en el calendario de la racha, con el foco en la tarjeta. Sin días jugados ese año, no aparece. Con la revisión, `HISTORY_DAYS` pasa de 365 a 400 (`MAX_HISTORY` del servidor, de 400 a 440) y `LevelRecord` gana `playedAt`: cuándo se jugó de verdad un nivel saltado con la prueba, validado en el backend.
- Por qué: el parte dio ISSUE con 13 pedidos del dueño. La sesión pidió tomar uno de #229–#236, #238 o #239 sin seguir con #240. #236 cabía en una iteración y es de la fecha: hoy es 23 de diciembre.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2853, backend: tests: 351`. Pruebas nuevas:
  - `core/year.test.ts` (17): año vacío, racha que cruza el 1 de enero, días recuperados y cubiertos, días fuera de la racha, empate de mes, niveles y pistas, un saltado jugado al año siguiente, la medalla al cierre del año en los dos sentidos, el texto exacto para compartir, y el año entero en el historial tras jugar el 15 y el 31 de enero de 2027 y el 31 de enero de 2025 (bisiesto). Con 365 días, este último pierde los primeros días de enero.
  - `screens/profile/YearCard.test.tsx` (4, con la fecha fija y axe).
  - En `game.test.ts`, `playedAt` con `applyOutcome` y `mergeProgress`; en `storage.test.ts`, `repairDates` con un `playedAt` malo; en el backend, `playedAt` válido y mal formado, y 397 días de historial aceptados.
  - `playedAt` entró en `fullProgress.ts` y `progreso-completo.json`.
  Capturas en Chromium de la tarjeta a 390 y 320 px: `scrollWidth` 390 y 320. Puerta: `verificar: VERDE (126 s)` y, tras la revisión, `verificar: VERDE (146 s)`, las dos con `PUERTA VERDE · sello guardado`. `npx playwright test --trace off` completa: `104 passed (2.6m)` y, tras la revisión, `104 passed (2.7m)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Dio por buenos la racha, `seasonYear`, el texto, la pantalla, axe y el rendimiento. Encontró 3 cosas que arreglar, con una sola causa: la tarjeta mostraba cifras de otro año. Las 3 quedaron arregladas en el segundo commit:
  - En enero el historial de 365 días ya había olvidado los primeros días de enero del año que terminó. Jugando el 15 de enero de 2027, 2026 bajaba de 365 a 350 días, y el bisiesto perdía su 1 de enero. Ahora `HISTORY_DAYS` es 400 y `MAX_HISTORY` 440.
  - Un nivel saltado con la prueba y jugado después nunca contaba como nuevo, porque `applyOutcome` conserva el `firstAt` del salto. Lo arregla `playedAt`, que la fusión deja en el más viejo.
  - «Lo más alto» era la medalla de hoy. Ahora es la del 31 de diciembre contra la del 1 de enero, con los niveles jugados hasta entonces. Las estrellas y el modo legendario siguen siendo los de hoy, porque el progreso no guarda cuándo se ganaron (anotado en `levelsBefore`).
  El menor del huso horario de `firstAt` quedó como comentario en `localDay`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los arreglos de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (las del historial, `playedAt` y la medalla fallan sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la tarjeta: axe sin faltas, una región con nombre, `<dl>` para las cifras, el foco al encabezado al abrirla y el botón con alto táctil de 44 px.
- Issues: Refs #236
- PR: #244

## Loop 128 · ISSUE · 2026-12-23
- Qué: #238 entero, el ajuste «Teclado: Latinoamérica / España».
  - Se elige junto al teclado de la mecanografía (al elegir, el foco vuelve al texto) y en los ajustes del perfil.
  - Se guarda en `Progress.keyboard` (`{layout, at}`, `core/keyboardLayout.ts`). Al fusionar gana la elección más nueva, y el backend lo valida en `_check_keyboard`.
  - `ui/Keyboard.tsx` suma las filas de España: º, ª y \ en la primera tecla; la ç; el ´ a la derecha de la Ñ; ` y ^ a la derecha de la P; @, #, |, ~ y ¬ con AltGr y un número; llaves y corchetes con AltGr; € con AltGr + E.
  - El teclado, el mapa de calor y la animación de las lecciones la leen de `KeyboardLayoutContext`, que pone `GameProvider`.
  - Los textos no cambian. Con España, una nota dice que las lecciones nombran las teclas del latinoamericano.
  - El validador de las animaciones (`content/demo.ts`) y la prueba del fantasma miran las dos distribuciones.
- Por qué: el parte dio ISSUE con 12 pedidos del dueño. La sesión pidió tomar uno de #229–#235, #238 o #239 sin seguir con #240. #238 cabía entero en una iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2875, backend: tests: 353`.
  - Pruebas nuevas:
    - `ui/Keyboard.test.tsx`: cada carácter de `mecanografia.json` y de las demás semillas tiene tecla y dedo en las dos distribuciones, y revisa dedo y modificador de las teclas que cambian. Con `es` apuntando a las filas latinoamericanas: `4 failed | 6 passed`.
    - `screens/TecladoDistribucion.test.tsx` (con axe), `core/keyboardLayout.test.ts`, dos más en `storage.test.ts` y una más en `demo.test.ts`.
    - `KeyboardTests` en el backend, que sin el cambio dio `FAILED (failures=9)`.
    - Una e2e en `teclado.e2e.ts`: cambia a España a mitad de un texto de un nivel, no pierde lo escrito y lo guardado sobrevive a la recarga.
  - Puerta: `verificar: VERDE (157 s)`, `VERDE (151 s)` y, tras la revisión, `VERDE (148 s)`, todas con `PUERTA VERDE · sello guardado`. Quedan loop 163, frontend 2895 y backend 355.
  - `npx playwright test --trace off` completa: primero `1 failed, 104 passed`, porque `temas.e2e.ts` contaba 5 `<select>` en el perfil y ahora son 6. Arreglado en el segundo commit; después, `105 passed (2.7m)`.
  - Chromium a 390 y 1280 px: `scrollWidth` 390 y 1280.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Revisó la distribución de España tecla por tecla, el contrato y las pantallas a 320, 390 y 1280 px, con letra grande y en modo oscuro: nada que arreglar antes del merge, y ninguna prueba se aflojó. Menores:
  - El € queda solo en AltGr + E, que es correcto. AltGr + 5 no se pudo confirmar, así que no se agrega.
  - La ~ (AltGr + 4) es tecla muerta en Windows. El teclado no marca las teclas muertas, así que quedó un comentario en las filas de España (tercer commit). Ningún texto la pide.
  - Que las lecciones nombren las teclas del latinoamericano es una decisión de producto, ya dicha en la nota.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la e2e de los `<select>`); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (teclado y backend vistos fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en el selector: axe sin faltas, `<select>` con nombre, la nota de España como su descripción accesible, alto táctil de 44 px y el foco de vuelta al texto.
- Issues: Refs #238
- PR: #245

## Loop 129 · ISSUE · 2026-12-23
- Qué: #239 entero: un buscador en todas las lecciones.
  - Se abre con la lupa de la barra o con `/`. En el escritorio la lupa va en el riel, bajo el logo.
  - Busca sin tildes ni mayúsculas. Los comandos se encuentran tal cual: `ciw`, `:s`, `yy`, `"_dd`, `<C-r>`, C++ y C#.
  - Cada resultado abre la guía del mundo en ese nivel (`#guia-vim--1--objetos-palabra`), con el foco en el título de la lección.
  - Es un combobox con su lista: flechas, Enter, Esc o un clic fuera, y Tab dentro del diálogo. Un estado dice cuántos niveles hay, 400 ms después de la última tecla.
  - El orden: primero lo que lo nombra en el título, después la pista que se llama así.
  - El índice invertido lo arma el build (`virtual:poliglota-search`, en `content/search.ts`). Mide **289,6 kB (121,3 kB comprimido)**, en un archivo aparte que se baja solo al abrir el buscador.
  - En `vite` (desarrollo), un cambio en una semilla invalida los dos módulos virtuales.
- Por qué: el parte dio ISSUE con 11 pedidos del dueño. La sesión pidió tomar uno de #229–#235 o #239, sin seguir con #240. #239 es algo que el jugador nota y cabía en una iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2895, backend: tests: 355`.
  - Puerta: `verificar: VERDE (149 s)`, `VERDE (145 s)` y, tras la revisión, `VERDE (147 s)`. Todas con `PUERTA VERDE · sello guardado` y el aviso de `vite.config.ts`, que va con `Frontera:`. Quedan frontend 2914, loop 163 y backend 355.
  - Pruebas nuevas:
    - `content/search.test.ts`, con una que recorre en las semillas cada racha de 2 o más teclas `[[k]]` de una lección y exige que encuentre su nivel. Sin el arreglo, faltaban 108.
    - `ui/LessonSearch.test.tsx`, con axe. Sin el foco de la guía dio `1 failed`, y sin el `preventDefault` del velo también `1 failed`.
    - Las rutas de la guía en `ui/ui.test.ts`.
    - La e2e `buscar.e2e.ts`, a 1280, 390 y 320 px, con axe y el contraste.
  - `npx playwright test --trace off` completa: primero `4 failed, 104 passed`, porque la lupa hacía crecer la barra del inicio y `portada.e2e.ts` falló a 1024×600 y 1366×600. Con la lupa en el riel, `108 passed (2.7m)`; tras la revisión, `108 passed (2.6m)`.
  - El rearmado en desarrollo lo verifiqué a mano con `vite --port 5299` y `curl` del módulo virtual. Sin el plugin, el índice seguía viejo después de editar `vim.json`; con él, se rearma.
  - Capturas en Chromium a 1280, 800, 390 y 320 px, en claro y en oscuro.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Dio por buenos la tecla `/`, ARIA, el build (determinista, en el caché del service worker), la ruta y las pantallas. Encontró y quedó arreglado en el tercer commit:
  - La mayoría de los comandos de Vim no se encontraban tal cual. Las lecciones escriben `[[y]][[y]]`, el índice guardaba cada tecla suelta y dejaba fuera las de solo letras: 108 de 127 rachas no encontraban su nivel, y `<C-r>` daba 0. Ahora cada racha se guarda junta, y la búsqueda le quita los `<` `>`.
  - `c++` no encontraba las lecciones que dicen «C++» en el texto corriente. Ahora se guardan los nombres con signos.
  - Menores, también arreglados: el rearmado en desarrollo, el foco tras un clic en el velo, la espera del estado, el peso del nombre de la pista al ordenar y una prueba de `:s` que no comprobaba nada.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la portada y lo de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (el foco de la guía, el velo y las rachas de teclas vistos fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en el buscador: axe sin faltas también con el contraste, combobox con nombre y `aria-activedescendant`, la opción activa marcada con borde y no solo con color, una región de estado, la lupa de 44 px en el celular y el foco de vuelta al cerrar.
- Issues: Refs #239
- PR: #246

## Loop 130 · ISSUE · 2026-12-23
- Qué: #235 entero. El reto del día tiene una cuarta parte, opcional y aparte: el **reto de código** (`#reto-codigo`, `screens/DailyCode.tsx`, que se carga aparte).
  - Es una función corta con cinco pruebas, en JavaScript o en Python, a elección del jugador.
  - El banco es propio: 31 retos en `workshops/daily.ts`, cada uno con su solución en los dos lenguajes. Las pruebas son datos (argumentos y lo que devuelve), así que el mismo reto sirve en los dos lenguajes.
  - Corre sobre el corredor de los talleres, en su worker.
  - Lo elige solo la fecha (`dailyCodeIndex`): es el mismo para todos y recorre el banco en orden.
  - Pasar las cinco da `DAILY_XP` una vez al día (`applyDailyCode`, `Progress.codeDay`, validado en el backend) y cuenta como jugar hoy. No entra al repaso ni suma a `stats.correct`. No va con las otras tres partes: ni las cierra ni las espera.
  - El texto para compartir suma «Código ✓».
  - La tarjeta del reto, su cierre y «Ya hiciste el reto de hoy» lo ofrecen.
  - Cada prueba que falla dice qué devolvió la función, y la consola muestra lo que imprimió en cada prueba.
- Por qué: el parte dio ISSUE con 10 pedidos del dueño. La sesión pidió preferir uno de #229–#235. #235 cabía en una iteración y es algo que el jugador nota.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2914, backend: tests: 355`.
  - Pruebas nuevas:
    - `workshops/daily.test.ts`: cada reto corre de verdad en JS y en Python con Pyodide; la solución pasa las cinco y la partida ninguna. Atrapó un error mío en «Peuco vuela», que tiene 6 vocales y no 4.
    - En `core/daily.test.ts` y `core/game.test.ts`: la elección por fecha (la misma en dos dispositivos, sin repetir en 31 días), la nota, la XP una vez, la racha y la fusión.
    - `screens/DailyCode.test.tsx` (con axe) y `screens/CargandoPython.test.tsx`. Sin los arreglos de la revisión, dieron `4 failed | 4 passed`.
    - En el backend, `codeDay` mal formado. Sin el cambio dio `FAILED (failures=4)`.
    - La e2e `retocodigo.e2e.ts`: JS a 1280 px y Python con Pyodide a 390 px, sin desborde, con axe y el contraste.
  - Puerta: `verificar: VERDE (150 s)` y, tras la revisión, `verificar: VERDE (151 s)`, las dos con `PUERTA VERDE · sello guardado`.
  - `npx playwright test --trace off` completa: `110 passed (2.7m)`, antes y después de la revisión.
  - Capturas en Chromium a 1280 y 390 px. Con ellas arreglé una frase de las pruebas que no tenía sentido y el margen de la línea opcional en el celular.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada que bloqueara: dio por buenos el aislamiento del worker, la comparación JS/Python, los 31 retos, la XP y la racha, el contrato y la pantalla (12 combinaciones sin desborde, axe limpio). Arreglado en el segundo commit:
  - Lo que imprimía la función no salía en ningún lado. Ahora sale en la consola, con la prueba que lo imprimió.
  - Mientras cargaba Python, el lector de pantalla no oía nada. Ahora el reto de código y los talleres lo anuncian en su región de estado y marcan su zona con `aria-busy`.
  - Los dos mostraban el aviso de tiempo de los puzzles, que habla de un juego. Ahora usan `CODE_TIMEOUT_MESSAGE`.
  - Pasada la medianoche, el reto de ayer pasaba con la XP de hoy. Ahora pasa sin XP y ofrece el reto de hoy.
  - El borrador lleva el id del reto, y quedó documentado que el orden del banco cambia los días cuando el banco crece.
  - «Paréntesis balanceados» prueba `)(`.
  Visto y sin tocar, porque es del corredor de los talleres desde antes: el truco de Python de reemplazar `json.dumps`, que dura entre corridas del mismo Pyodide, y un print enorme.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (el backend y los arreglos de la revisión, vistos fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la pantalla: axe sin faltas también con el contraste, el lenguaje en un grupo de radios con nombre, el estado de cada prueba dicho en palabras, el foco al cierre al pasar y el aviso de carga.
- Issues: Refs #235
- PR: #248

## Loop 131 · ISSUE · 2026-12-23
- Qué: de #240, el repaso del día y el reto del día a medias también sobreviven a recargar.
  - La partida guardada (`core/resume.ts`) suma `kind: 'review' | 'daily'` con el `day` de su lista; la de un nivel sigue igual (sin `kind`), así que lo guardado antes se lee como antes.
  - Al recargar, el repaso y el reto siguen en el mismo ejercicio, con la misma lista, la cola y los contadores. El inicio los ofrece con «Seguir la partida» (sin la insignia de una pista) y, con el repaso a medias, no repite «Repasar».
  - El reto guarda también lo que lo califica al cerrar: las teclas de Vim, los números del texto y dónde se pidió ayuda.
  - La de otro día no se sigue ni se ofrece. El reto ya hecho en otra parte, o el repaso cuyos ejercicios ya no vencen hoy, se olvida.
  - Abrir el repaso o el reto no ocupa el lugar hasta la primera respuesta o la ayuda: mirar no borra la partida a medias de un nivel.
- Por qué: el parte dio ISSUE con 9 pedidos del dueño. Tomé el «Siguiente» del Loop 125 (de #240, guardar la partida del repaso, la práctica y el reto del día), que cabía en una iteración sin la práctica.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 2914, backend: tests: 355`.
  - Pruebas nuevas: `screens/ReanudarSesiones.test.tsx` (7, en la app de verdad, con axe) y tres más en `core/resume.test.ts`. Sin el cambio de las pantallas, `3 failed | 1 passed`; los dos arreglos de la revisión, sin ellos, `2 failed | 5 passed`.
  - `npx tsc --noEmit` sin errores.
  - Puerta: `verificar: VERDE (129 s)` y, tras la revisión, `verificar: VERDE (124 s)`, las dos con `PUERTA VERDE · sello guardado`. En el log: loop `Ran 163 tests`, frontend `Tests 3006 passed (3006)`, backend `Ran 355 tests`.
  - No corrí las e2e ni un navegador: lo nuevo se probó con pruebas de pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró y quedó arreglado en el segundo commit:
  - Abrir el repaso o el reto sin contestar reemplazaba la partida a medias de un nivel (y salir con el botón la borraba).
  - Un repaso a medias ya hecho en otro dispositivo se ofrecía y se seguía: daba XP otra vez y movía las cajas de nuevo.
  - Menores, también arreglados: una prueba que pasaba sin el cambio (no comprobaba que hubiera algo guardado) y faltaba probar en pantalla que la ayuda del reto cuenta tras recargar.
  - Quedó sin cambio, por improbable: si la fusión con el servidor cambiara los niveles de antes de hoy, el reto guardado no coincidiría y empezaría de nuevo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: el ciclo de `.claude/skills/test-driven-development/SKILL.md` (pruebas vistas fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la tarjeta del inicio: axe sin faltas, el enlace con nombre «Seguir la partida de «Repaso del día»» y la barra de avance con su etiqueta.
- Issues: Refs #240
- PR: #248
- Siguiente: de #240, guardar a medias la práctica, el modo legendario, el desafío y la prueba de saltar mundos, y lo que va de un reto de Vim o de un texto.

## Loop 132 · ISSUE · 2026-12-23
- Qué: de #232, un cuarto mundo de Bash, «Texto y procesos» (`texto-y-procesos`), al final de `bash.json`.
  - Tres niveles y su jefe: `comillas-y-expansion` (partir en palabras, comodines, `[ ]` contra `[[ ]]`, `${x:-…}`, `${#x}`, `${x%…}`, `${x##…}` y llaves), `sed-y-awk` (`s///g`, `-n 'Np'`, `/patrón/d`, `-i` y `-i.bak`; campos, `-F`, `NF`, `NR` y `END`) y `codigos-de-salida` (`&&`, `||`, `$?` que se pisa, el código de una tubería, `a && b || c` y `set -euo pipefail`), más `jefe-texto-y-procesos`.
  - 46 ejercicios (12 + 12 + 12 + 10), una animación `terminal` en cada lección y `feedback` en cada opción equivocada (`loop.py cobertura`: 54 de 54, y 4 de 4 bugs con `lineFeedback`).
  - Tres trampas: `[ -n $orden ]` con la variable vacía (`laser`), el programa de `awk` entre comillas dobles (`teletransporte`) y `||` para la bomba de respaldo (`reactor`). El `cd` sin control va como `bug`.
  - README: 149 mundos, 581 niveles, 6561 ejercicios y 67 trampas (ya estaba 8 ejercicios atrás: contaba 6507 y eran 6515).
- Por qué: el parte dio ISSUE con 9 pedidos del dueño. La sesión pidió preferir uno de #229–#234 sin repetir lo del Loop 131 (#240). #232 cabía en una iteración y sus salidas se pueden comprobar en un bash de verdad.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3006, backend: tests: 355`.
  - Cada salida mostrada (ejercicios, trampas y animaciones) se corrió en GNU bash 5.2.21, GNU sed y mawk 1.3.4, en una carpeta de `mktemp -d`; también `sed -i.bak` y las respuestas que se sumaron en la revisión.
  - `npx vitest run src/content/content.test.ts`: `Tests 43 passed (43)`.
  - Puerta: `verificar: VERDE (170 s)` y, tras la revisión, `verificar: VERDE (165 s)`, las dos con `PUERTA VERDE · sello guardado`.
  - `npx playwright test --trace off` completa: `110 passed (2.8m)`. Las tres lecciones nuevas y el jefe, mirados en Chromium a 390 px con progreso sembrado: sin errores de página.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Comprobó las salidas en bash, GNU sed y mawk, el formato y los totales. Encontró, y quedó arreglado en el segundo commit:
  - El bug del `cd` admitía dos respuestas (cambiar `rm` a una ruta absoluta también evitaba el daño): ahora pregunta qué línea falla sin que el script lo note.
  - La lección no decía que `[ ]` es un comando común que parte las variables y `[[ ]]` no; el ejercicio y la trampa que dependen de eso ahora lo nombran.
  - `sed -i` sin sufijo es solo de GNU: la lección enseña `-i.bak` y `sed -i ''` en macOS, y el feedback de `-i.bak` decía que la copia guarda el cambio.
  - Menores: el jefe escondía la falla de `cp` con `&&` bajo `set -e`, «signo pesos» por «signo de dólar», ShellCheck sin «el primer aviso», una opción mal escrita y dos respuestas más para la columna con `awk`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna aparte de `docs/CONTENIDO.md`, la regla del modo CONTENIDO; el sentido de cada respuesta, comprobado en bash.
- Issues: Refs #232
- PR: #249

## Loop 133 · ISSUE · 2026-12-23
- Qué: de #229, un cuarto mundo de JavaScript, «Colecciones y sintaxis moderna» (`colecciones-y-sintaxis-moderna`), al final de `javascript.json`.
  - Tres niveles y su jefe:
    - `desestructuracion-y-spread`: parámetros con valores por defecto y `= {}`, desestructuración anidada, intercambio, rest contra spread, y copiar contra asignar.
    - `map-set-y-encadenamiento-opcional`: `Map` con `keys`/`values`/`entries`, `Set` e igualdad por referencia, y `?.`, `?.[]` y `?.()`.
    - `iteradores-y-generadores`: `for…of` contra `for…in`, `Object.entries`, `function*`, `yield`, `next()` y el iterador que se gasta.
    - Más `jefe-colecciones`.
  - 46 ejercicios (12 + 12 + 12 + 10), una animación `code` en cada lección y `feedback` en cada opción equivocada (`loop.py cobertura`: 57 de 57, y 7 de 7 bugs con `lineFeedback`).
  - Tres trampas: `respaldo = ruta` en vez de `[...ruta]` (`teletransporte`), `map[k] = v` en un `Map` (`esclusa`) y `for…in` para sumar (`reactor`). La de `??` contra `||` ya existía y no se repitió.
  - README: 150 mundos, 585 niveles, 6607 ejercicios, 70 trampas y más de 9500 explicaciones (contadas: 9509).
- Por qué: el parte dio ISSUE con 8 pedidos del dueño. La sesión pidió preferir uno de #229–#234 que siguiera abierto y comprobar cada salida con la herramienta real. Para JavaScript, la herramienta es Node. Descarté #230 (SQL): no hay CLI de `sqlite3`, solo el módulo de Python.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3006, backend: tests: 355`.
  - En Node 22.24.0, con un script en una carpeta temporal, corrí:
    - cada «¿qué imprime?» y cada hueco con su respuesta;
    - cada `order` y el error de cada bug;
    - las tres opciones de cada trampa y el código de cada animación.
    - Salieron 0 diferencias, también después de la revisión. El `order` del jefe, con la llamada primero, da `ReferenceError: Cannot access 'countUnique' before initialization`.
  - `npx vitest run src/content/content.test.ts`: `Tests 43 passed (43)`.
  - Puerta: `verificar: VERDE (167 s)` y, tras la revisión, `verificar: ROJO (backend: tests)`.
    - La causa: las `vars` de una animación no seguían el orden de `export_content`, que va por largo de la clave y después por bytes, como `jsonb`.
    - Arreglado, la puerta dio `verificar: VERDE (154 s)` con `PUERTA VERDE · sello guardado`. En el log: loop `Ran 163 tests`, frontend `Tests 3006 passed (3006)`, backend `Ran 355 tests`.
  - `npx playwright test --trace off` completa, antes y después de la revisión: `110 passed (2.8m)`.
  - Las cuatro lecciones, en Chromium a 390 px con progreso sembrado: scrollWidth 390 y sin errores de página.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó cada salida en Node 22. Encontró, y quedó arreglado en el segundo commit:
  - El `order` del jefe tenía dos órdenes válidos: una declaración `function` sube al principio. Ahora es una `const` con una expresión de función, y el `explain` lo dice.
  - Menores:
    - la opción de `for…in` del primer ejercicio de iteradores no era lo que daría;
    - tres ejercicios repetían otros de la pista: los cambié, y uno de ellos pasó a ser de `?.()`;
    - un feedback del jefe explicaba otra opción;
    - el jefe usaba `keys()`, que la lección no enseñaba;
    - faltaba «así lo dice Node» junto a los errores de V8 citados;
    - textos: «hay qué», «recién», «de a uno» y «literal» sin «de array»;
    - README: el total de explicaciones;
    - líneas de animación de 40 a 58 caracteres, ahora de 38 o menos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna aparte de `docs/CONTENIDO.md`, la regla del modo CONTENIDO; el sentido de cada respuesta, comprobado en Node.
- Issues: Refs #229
- PR: #250

## Loop 134 · ISSUE · 2026-12-23
- Qué: de #230, un cuarto mundo de SQL, «Consultas de verdad» (`consultas-de-verdad`), al final de `sql.json`.
  - Tres niveles y su jefe:
    - `null-y-coalesce`: el `NULL` que contagia (`+`, `||`), la lógica de tres valores (`<>` deja fuera los `NULL`), `COALESCE` y `NOT IN` con un `NULL` en la lista.
    - `case-y-agregados-condicionales`: el primer `WHEN` que se cumple, `CASE` sin `ELSE`, `SUM`/`COUNT` con `CASE` y `CASE` en `ORDER BY`.
    - `with-y-ventanas`: `WITH`, `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `PARTITION BY` y la ventana que se calcula después del `WHERE`.
    - Más `jefe-consultas-de-verdad`.
  - 46 ejercicios (12 + 12 + 12 + 10), una animación `table` en cada lección y `feedback` en cada opción equivocada (`loop.py cobertura`: 66 de 66, y 5 de 5 bugs con `lineFeedback`).
  - Tres trampas: `NOT IN` con `NULL` (`teletransporte`), `SUM` contra `COUNT`/`MAX`/`AVG` de un `CASE` (`compactadora`) y `PARTITION BY` (`puente`). Las de `= NULL` y `COUNT(nota)` ya estaban en la pista y no las repetí.
  - README: 151 mundos, 589 niveles, 6653 ejercicios y 73 trampas. Hay 9590 explicaciones, así que «más de 9500» sigue siendo cierto.
- Por qué: el parte dio ISSUE con 7 pedidos del dueño. La sesión pidió preferir uno de #230, #231, #233 o #234 y comprobar cada salida con SQLite.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3006, backend: tests: 355`.
  - Corrí cada consulta en SQLite 3.55 (el módulo `sqlite3` de Python), con un script en una carpeta temporal: los ejercicios, las animaciones, las cuatro opciones de cada trampa, las versiones con bug y corregidas, y cada respuesta aceptada. Salieron 0 diferencias, también después de la revisión.
  - `npx vitest run src/content/`: `Tests 114 passed (114)`.
  - Puerta: `verificar: VERDE (157 s)` y, tras la revisión, `verificar: VERDE (144 s)`, las dos con `PUERTA VERDE · sello guardado`.
  - `npx playwright test --trace off` completa, antes y después de la revisión: `110 passed (2.7m)`.
  - Los cuatro niveles, jugados enteros en Chromium a 390 px con un spec temporal (borrado) y progreso sembrado: 3 de 3 estrellas y scrollWidth de 390 o menos en cada ejercicio.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Repitió 78 consultas en SQLite 3.55 y en PostgreSQL 16, con las mismas filas. Encontró, y quedó arreglado en el segundo commit:
  - `||` aparecía sin enseñarse y no es igual en todas las bases. La lección ahora dice que en MySQL va `CONCAT` y que `CONCAT` salta los `NULL`. El feedback de «Nota: » lo nombra, y comprobé en SQLite que `CONCAT('Nota: ', NULL)` da `Nota: `.
  - Menores:
    - dos líneas de la animación del jefe, de 37 y 39 caracteres, se partían a 390 px: ahora son de 29 o menos, con las líneas de los pasos corridas;
    - cinco ejercicios nombraban alumnos o datos que no mostraban;
    - faltaban `lineFeedback` en dos bugs;
    - faltaban dos respuestas equivalentes: `THEN 0 END` y `CASE` con `IS NOT NULL`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna aparte de `docs/CONTENIDO.md`, la regla del modo CONTENIDO; el sentido de cada respuesta, comprobado en SQLite.
- Issues: Refs #230
- PR: #251

## Loop 135 · ISSUE · 2026-12-23
- Qué: de #231, un cuarto mundo de TypeScript, «Tipos que calculan» (`tipos-que-calculan`), al final de `typescript.json`.
  - Tres niveles y su jefe:
    - `as-const-y-satisfies`: `satisfies` frente a la anotación y a `as`, y `as const` hasta el fondo.
    - `tipos-mapeados`: `[K in keyof T]`, `?`, `readonly`, `-?`, `-readonly`, `T[K]` y los modificadores que se conservan.
    - `condicionales-e-infer`: el condicional que se reparte (y `[T] extends [U]`, que no), `never`, `infer` y los template literal types.
    - Más `jefe-tipos-que-calculan`.
  - 46 ejercicios (12 + 12 + 12 + 10), una animación `code` en cada lección, con líneas de 35 caracteres o menos, y `feedback` en cada opción equivocada (`loop.py cobertura`: 62 de 62, y 8 de 8 bugs con `lineFeedback`).
  - Dos trampas:
    - `esclusa`: `as` deja pasar una clave mal escrita y `satisfies` no;
    - `reactor`: `Object.keys` trae una clave que el tipo no nombra.
  - README: 152 mundos, 593 niveles, 6699 ejercicios y 75 trampas, contados de las semillas.
- Por qué: el parte dio ISSUE con 6 pedidos del dueño. La sesión pidió preferir #231, #233 o #234 y comprobar cada salida con la herramienta real.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3006, backend: tests: 355`.
  - tsc 6.0.3 (el de `frontend/package.json`), con `--strict`. Un script en una carpeta temporal lee la semilla y comprueba:
    - cada `err` de las animaciones: mismo texto y misma línea;
    - cada bug: falla solo en su línea;
    - cada `order`: compila e imprime en Node 22 lo que dice su consigna.

    Salió `FALLAS 0`, antes y después de la revisión.
  - Cada «¿qué tipo queda?», con aserciones `Expect<Equal<…>>`, sin errores de tsc.
  - Las opciones de las dos trampas, corridas en Node: `abrir('nave')`/`abrir('espacio')` y `cargar(5)`/`cargar(905)`, como dicen sus `outputs`.
  - `npx vitest run src/content/`: `Tests 114 passed (114)`.
  - Puerta: `verificar: VERDE (183 s)` y, tras la revisión, `verificar: VERDE (181 s)`, las dos con `PUERTA VERDE · sello guardado`.
  - `npx playwright test --trace off` completa, antes y después de la revisión: `110 passed`.
  - Los cuatro niveles, jugados enteros en Chromium a 390 px con un spec temporal (borrado) y el progreso anterior sembrado: 3 de 3 estrellas y scrollWidth de 390 o menos.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Repitió todo con tsc 6.0.3 y Node 22 sin diferencias. Lo que encontró quedó arreglado en el segundo commit:
  - `¿A qué equivale Size?` repetía casi igual el #9 de `jefe-avanzado`. Ahora pregunta `keyof typeof` de un `as const satisfies`. El de `SIZES` pasó a `UI.sizes`, con `as const` hasta el fondo, para no repetir `uniones-y-literales`.
  - En la trampa de la esclusa, la buena era la única con `activo: true`. Ahora las cuatro lo traen: `activo` es opcional y solo `satisfies` atrapa la clave mal escrita.
  - La lección de condicionales:
    - dice que solo se reparte con `T` solo;
    - suma `Promise<infer V>`, que usaba el jefe, y un template con `as const`;
    - un ejercicio flojo se cambió por uno de `[T] extends [string]`.
  - Respuestas aceptadas que faltaban: `as const satisfies`, `circle` sin comillas, comillas mezcladas y `{ port?: number, }`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna aparte de `docs/CONTENIDO.md`, la regla del modo CONTENIDO; el sentido de cada respuesta, comprobado con tsc y Node.
- Issues: Refs #231
- PR: #252

## Loop 136 · ISSUE · 2026-12-23
- Qué: de #233, un segundo taller y su lab de Python, en la historia de la nave.
  - Taller «Lecturas de sensores» (`lecturas-de-sensores`, 9 pasos): diccionario de límites, `.get`, `split`/`strip`/`float`, `raise ValueError`, `try`/`except ValueError`, un estado por línea y contar con un diccionario.
  - Lab «Registro de averías» (`registro-de-averias`, 16 pruebas): `parse_fault` con su `ValueError`, `load_faults`, `worst_by_part` y `urgent`.
  - La certificación de Python los pide, con `since` (`2026-12-24T00:00:00Z`, en `list.ts`, `WORKSHOP_SINCE` y el fixture): quien aprobó el examen antes no los necesita. `canClaim` pide los proyectos al día. La regla, en `docs/CONTENIDO.md`.
  - `.ws-brief` con `tabIndex={0}` (axe `scrollable-region-focusable`), README y una e2e del taller nuevo hasta su paso con `raise`.
- Por qué: el parte dio ISSUE con 5 pedidos del dueño; la sesión pidió preferir #233 o #234. #233 cabía en una iteración; #234 pide un motor nuevo (sql.js) y quizá dos.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3006, backend: tests: 355`.
  - Las dos soluciones finales, corridas en `python3 -I`: los valores y los `ValueError` que esperan las pruebas.
  - `npx vitest run src/workshops/content.test.ts`: los 10 pasos nuevos fallan con su partida y pasan con su solución (Pyodide).
  - Variantes con Pyodide: «el último gana» y `> 4` fallan una prueba cada una; el acceso en un comentario y el paso 9 sin f-string fallan; `except (ValueError, TypeError)` y `counts = summary(log)` pasan.
  - `since`: `test_a_workshop_added_after_the_exam_is_not_asked` (201 antes, 409 «Faltan 2 taller(es) o lab(s).» después), los de `certification.test.ts` y el del certificado («sus 2 proyectos» / «sus 4»), que falla sin el cambio de `CertificateView`.
  - Puerta: `verificar: VERDE (186 s)`; repetida con el sello apartado tras el `checkout` ajeno a mitad de corrida: `verificar: VERDE (188 s)`; tras la revisión, `verificar: VERDE (165 s)`. Todas con `PUERTA VERDE · sello guardado`.
  - `npx playwright test --trace off` completa, antes y después de la revisión: `111 passed`. El índice de Talleres, mirado a 390 px en Chromium.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó pasos, enunciados, contrato, pantalla y e2e. Lo que encontró quedó arreglado en `ed396f8`:
  - Sumar talleres a una certificación dejaba en 409 a quien ya aprobó y no tenía su código, y el certificado contaba 4 proyectos a quien hizo 2: de ahí `since`.
  - El lab dejaba pasar «el último gana» en `worst_by_part` y `> 4` en `urgent`: dos casos nuevos.
  - Las pruebas de sintaxis leían comentarios; el paso 9 no aceptaba guardar el resumen en una variable ni pedía la f-string; el 6 no aceptaba una tupla en el `except`.
  - axe `scrollable-region-focusable` en `.ws-brief` (anterior a este PR).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna aparte de `docs/CONTENIDO.md`; el sentido de cada prueba, comprobado con `python3` y Pyodide.
- Issues: Refs #233
- PR: #253
- Siguiente: #234 (Misterio SQL), primero el motor con sql.js y un caso.

## Loop 137 · ISSUE · 2026-12-23
- Qué: de #255, iteraciones del loop en paralelo.
  - `--paralelas k` (o `LOOP_PARALELAS`; por omisión 1, y con 1 la salida es la de siempre) y `--sesion` (o `LOOP_SESION`), delante de la orden; con k > 1 y sin sesión propia, `contexto` y `reclamar` salen 7.
  - `reclamar` sale OCUPADA si las ajenas vigentes ya son k, si otra nombra la misma clave del ítem («issue #K» o «rescate de loop/N», `claves_item`/`tomados_por`) o si el ítem no tiene clave y otra sin clave ya corre (REPARAR o un modo: uno a la vez). Un choque por el número lo resuelve el push y la segunda toma el siguiente.
  - El parte lista como «tomado» el issue de otra corrida; el turno no lo cuenta (`issues_libres`), ni la varada que otra rescata.
  - `.gitignore` ignora los enlaces a `node_modules` y `.venv` de un worktree enlazado. LOOP.md §3 y la skill dicen cómo correr en paralelo.
- Por qué: el parte dio ISSUE con 6 pedidos del dueño; la sesión pidió #255 primero (Benjamin, 2026-12-23: «correr iteraciones en paralelo para acelerar»), porque las siguientes corren en paralelo sobre él.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 163, frontend: tests: 3021, backend: tests: 356`.
  - `ParalelasTest` (14 pruebas): con el `loop.py` de dev, 12 fallan (9 FAIL, 3 ERROR); las 2 que pasan fijan lo de siempre (el mensaje con k = 1 y el turno que ya saltaba el issue tomado).
  - El guion del revisor (`comparar.py`) con k = 1: la salida de dev y la de la rama, idénticas (`diff` vacío); con k = 2, «tomado #12 … (lo tiene loop/5: no tomar)» y la segunda reclama loop/6.
  - Un worktree con `node_modules` y `.venv` enlazados: `entorno.sh` LISTO, `vitest run src/core/game.test.ts` y `manage.py check` pasan, y `git status` queda limpio con el `.gitignore` nuevo.
  - Puerta: `verificar: VERDE (176 s)`; tras la revisión, `verificar: VERDE (187 s)`, `Ran 177 tests` en el loop. Ambas `PUERTA VERDE · sello guardado`.
- Rinde: loop
- Revisión: subagente (`revisor-loop`). Confirmó que el push resuelve la carrera por el número y que las pruebas fallan sin el cambio. Lo que encontró quedó arreglado en `be7b9ab`:
  - Con k = 1 el mensaje de OCUPADA y el parte cambiaban: ahora manda el límite primero y «tomado»/«Paralelas:» salen solo con k > 1.
  - Nada separaba dos TERMINAR de la misma rama ni dos corridas sin issue: claves «loop/N» y un ítem sin clave a la vez.
  - Un `LOOP_SESION` repetido o ausente daba RETOMAR sobre la rama de un hermano: salida 7 y banderas `--sesion`/`--paralelas`.
  - Menores: e2e de una en una (puertos fijos), carga de dos puertas, enlaces en vez de `npm ci`, pruebas del parte por `estado_actual`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna; `.claude/skills/test-driven-development/SKILL.md` en espíritu: cada prueba vista fallar con el `loop.py` de dev.
- Issues: Refs #255
- PR: #256
- Siguiente: correr la tanda con `--paralelas 2`, cada una en su worktree, y medir en `loop.py salud` si dos puertas a la vez salen por carga.

## Loop 138 · ISSUE · 2026-12-23
- Qué: de #254, un mundo o un nivel que llega a una pista que ya certifica no deja sin código a quien aprobó antes.
  - `WORLD_SINCE` (`pista/mundo`) y `LEVEL_SINCE` (`pista/nivel`) en `core/certification.ts` y `progress/certification.py`, atados por `certificacion.json`: `levelsRequired`/`worldsRequired`, `certificationStatus`, `missing_for`/`levels_of` y el certificado («los N niveles que pedía la pista»).
  - En dev, `since` sin fecha (`null`/`None`) no se le pide a nadie; así quedan los cuatro mundos de los Loops 132 a 135 y los dos talleres del Loop 136. `loop.py fechar AAAA-MM-DD` les pone fecha al promover (medianoche UTC del día siguiente, los cuatro archivos a la vez, y rehace `publicado.json`); `fechar --revisar` sale 1 si queda algo sin fecha.
  - `publicado.json` (master 4c0e554) hace fallar la puerta si un mundo, nivel o taller de una pista publicada llega sin `since`.
  - `canClaim` pide los niveles al día; con uno pendiente, la pantalla lista sus mundos con enlace y no ofrece el formulario. El servidor no exime con un `passedAt` futuro.
- Por qué: el parte dio ISSUE con 5 pedidos; la sesión asignó #254 a esta corrida (`par-1`, en paralelo con `par-2`). Era un 409 que la app no explicaba, en dev y antes de promover.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 177, frontend: tests: 3021, backend: tests: 356`.
  - Con la regla de fechas apagada fallaron 2 pruebas del backend y 4 del frontend; tras la revisión, sin `None`→«a nadie» falla `test_what_is_not_published_yet_is_asked_of_nobody`, sin el tope de `passedAt` falla `test_a_future_exam_date_does_not_exempt`, y sin `sql/consultas-de-verdad` en `WORLD_SINCE` la guarda lista sus 4 niveles.
  - `FecharTest` (4 pruebas, sobre una copia del repo): los tres lados quedan con la misma fecha, `2026-12-31` → `2027-01-01T00:00:00.000Z`, fecha mala sale 2, lados distintos sale 1 sin tocar nada. `python3 -m unittest loop.test_loop`: `Ran 181 tests … OK`.
  - Puerta: `verificar: VERDE (173 s)`; tras la revisión `verificar: VERDE (175 s)`, `PUERTA VERDE · sello guardado`. E2e completa con candado: `111 passed (2.9m)` y `111 passed (2.8m)`.
  - Chromium a 390 px, `#certificacion-c` aprobado con un nivel sin terminar: «8 de 9 niveles terminados», «Mundo: Memoria (1 nivel por terminar)», «Se reclama cuando termines lo de arriba.».
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Confirmó la regla igual en los dos lados (6 bordes en node y Python) y que cada prueba falla sin su parte. Encontró, y quedó arreglado en `3ede790`:
  - La fecha fija (2026-12-24) no coincide con cuándo llega a producción: master no tiene esos mundos ni los talleres; con una promoción tardía volvía el 409. Ahora `null` en dev y `loop.py fechar` al promover.
  - Faltaba una guarda contra un mundo nuevo sin `since`: `publicado.json`.
  - Menores: listar los mundos pendientes con enlace, no decir «todos los niveles» cuando se piden menos, `passedAt` futuro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar con su regla apagada); `.claude/skills/accessibility-review/SKILL.md` en la pantalla tocada (axe en las pruebas de pantalla).
- Issues: Refs #254
- PR: #257

## Loop 139 · ISSUE · 2026-12-23
- Qué: de #234, el motor del Misterio SQL y su primer caso, en un tipo de puzzle nuevo (`misterio`).
  - sql.js 1.17.0 (exacta, MIT, sin dependencias) en un worker de `/assets/`; el `.wasm` lo sirve la app. Cada consulta corre sobre la base recién armada.
  - Topes: 200 filas, celdas de 1000 caracteres, 200 000 por resultado, 6 s por consulta (la carga va aparte, 20 s). ATTACH, DETACH y VACUUM no corren.
  - Pantalla: tabla accesible, error de SQLite con pista en español, acusar por nombre completo. Al cerrar, la solución y qué une.
  - Caso «El tanque vacío» (`tanque-vacio`): con las tres pistas, una persona; con dos, 3, 2 y 2 sospechosos.
  - Backend: `misterio` en `PUZZLE_KINDS`. README, `backend/README.md` y `docs/DISEÑO.md` al día.
  - Decisión: el `.wasm` (~690 kB) entra en el precache del service worker, así el Misterio anda sin conexión. Pyodide sigue fuera.
- Por qué: el parte dio ISSUE con 4 pedidos (#254 lo tenía `par-1`). La sesión pidió #234; el issue pide partirlo, motor y un caso primero.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 177, frontend: tests: 3021, backend: tests: 356`.
  - Caso en `sqlite3` de Python (3.55.0): solución `[('Elena Torres', '03:12')]`; sin una pista, 3, 2 y 2 nombres.
  - Primera puerta `ROJO: toca la puerta: frontend/package.json`: faltaba `Frontera:`. Con ella, `verificar: VERDE (177 s)`, frontend 3044. Esa vuelta tuvo un rojo de carga: `src/ui/LessonSearch.test.tsx` pasó aislado.
  - Tras la revisión y la integración de `dev` (Loop 138): `verificar: VERDE (174 s)`, `PUERTA VERDE · sello guardado`. Tests: frontend 3060, backend 360, loop 181.
  - E2e completa con candado: `116 passed (3.1m)`; tras la revisión, una falla de ritmo en la de 390 px (una tabla anterior a la vista), arreglada en la página de la e2e. Luego `27 passed` con `--repeat-each=3` y `117 passed (3.1m)`.
  - Chromium a 390 px: caso, tablas, resultado y error de columna sin comillas, sin desborde.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó la solución única, sin HTML crudo, sql.js sin avisos y la CSP intacta. Encontró y quedó arreglado:
  - ATTACH/VACUUM INTO dejaban archivos en el MEMFS del worker, visibles para la consulta siguiente.
  - axe `scrollable-region-focusable` en la solución del caso cerrado, a 320 y 390 px.
  - A 320 px con letra muy grande la página medía 347 px (la acusación).
  - Un resultado de megas congelaba la página 14 s después del corte.
  - Menores: aviso del corte neutro y con la carga aparte; solo el nombre o el apellido pide el completo sin contar.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (motor, reglas y caso con pruebas); `.claude/skills/accessibility-review/SKILL.md` en la pantalla nueva (axe en pantalla y en e2e).
- Issues: Refs #234
- PR: #259
- Siguiente: #234, los casos 2 (medio) y 3 (difícil) del Misterio SQL, con su base y su prueba de pistas.

## Loop 140 · ISSUE · 2026-12-23
- Qué: de #207, los movimientos por palabras no parten un emoji y `loop.py vim` mide bien los acentos combinados.
  - `w`, `e`, `b`, `ge` y sus operadores, `iw`/`aw` con cuenta y en visual, `cw` y `<C-w>` en insertar avanzan por caracteres enteros (`text.ts`: `next`/`prev`, `inc`/`dec`, `oneLeft`, `wordObject`; `charAt` y `classAtCol` nuevos).
  - Un emoji es la clase 3, como `utf_class` de Vim: `\p{Emoji}` desde U+0100, antes que la de palabra (tonos 👍🏽, banderas 🇨🇱, ℹ). Una marca `\p{M}` (U+FE0F, U+20E3, un acento) toma la clase del carácter de antes.
  - `loop.py vim` pasa las columnas por bytes (`col('.')`, `byteidxcomp(…, 1)`, `strutf16len(…, 1)`): con «e» + U+0301, `$` daba [0, 1] y un cursor de partida caía en otro carácter (punto 2 de #207).
- Por qué: el parte dio ISSUE con 3 pedidos (#240, #207, #181; #234 tomado por `par-2`). Tomé #207 porque es preciso y medible con `loop.py vim`; #181 es una decisión de producto. Una pasada de 387 casos mostró que `h`, `l`, `x`, `cl`, `s`, `p` y ↑/↓ ya coincidían con Vim desde el Loop 124: lo que quedaba del punto 1 eran las palabras.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 181, frontend: tests: 3031, backend: tests: 360`.
  - `loop.py vim --casos` contra el motor: 3720 casos de palabras con emoji, `dev` 526 diferencias y la rama 0; 1500 ASCII al azar, 0 y 0; los 406 de borde del revisor, `dev` 69 y la rama 20, ninguna nueva.
  - 35 filas en `engine.test.ts` (describe propio), que fallan sin el cambio (`"😀b c😀 d" e`, `"👍🏽 x" dw`). `test_en_vivo_columnas_utf16_con_acentos_combinados` falla con el `loop.py` de dev: `[0, 1] != [0, 3]`.
  - Puerta: `verificar: VERDE (201 s)`; tras la revisión e integrado `origin/dev` (Loop 139), `verificar: VERDE (170 s)`, `PUERTA VERDE · sello guardado` (el aviso de `frontend/package.json` viene de `dev`, Loop 139). Sin cambio de pantalla: sin e2e.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Confirmó ASCII y latino sin cambios (20 mil casos), las filas contra Vim y `loop.py vim` por bytes. Encontró una regresión, arreglada en `1b3774f`: con `Extended_Pictographic` y sin mirar las marcas, 👍🏽, las banderas y ❤️ (que en dev andaban) se partían; ahora `\p{Emoji}` antes que la palabra y las marcas con el carácter de antes. Menor: el test, en un describe propio. Lo demás va a #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar sin su cambio)
- Issues: Refs #207
- PR: #260
- Siguiente: #207, `*`/`#` sobre un emoji o fuera de una palabra (Vim busca la cadena o la palabra siguiente).

## Loop 141 · ISSUE · 2026-12-23
- Qué: de #234, los casos 2 y 3 del Misterio SQL, con su prueba de pistas. Con esto el issue tiene sus tres casos.
  - «La muestra perdida» (`muestra-perdida`, medio): `tripulantes`, `permisos` y `accesos`, dos `JOIN`. Trampa: el permiso Laboratorio abre la puerta, no el congelador.
  - «El registro borrado» (`registro-borrado`, difícil): cinco tablas. La sesión es un intervalo, la cuota se cuenta con `GROUP BY` (> 4) y la mentira es un acceso que falta (`NOT EXISTS` o `NOT IN`).
  - El ejemplo de «Cómo se juega» pasa a `accesos` (el de `area` fallaba en el caso 2). Catálogo: 71 puzzles. README al día.
- Por qué: el parte dio ISSUE con 3 pedidos (#207 tomado por `par-1`). Tomé el «Siguiente» del Loop 139: #234, los casos 2 y 3.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 181, frontend: tests: 3060, backend: tests: 360`.
  - `sqlite3` de Python (3.55.0), tras la revisión: soluciones `[('Fernanda Ortiz', '14:05')]` y `[('Irene Mora', '21:25', '21:55', 5)]`. Con las tres pistas, una persona; sin cualquiera, dos. Con `>= 4`, Damián e Irene; con `NOT IN`, Irene.
  - `cases.test.ts`: 8 rojos sin los casos (`Cannot read properties of undefined`). La prueba del último puzzle falla con el enlace «Siguiente» siempre visible y con «Volver» siempre secundario (dos mutaciones de `PuzzlePlay.tsx`).
  - Puerta: `verificar: VERDE (167 s)` y `(164 s)`; tras la revisión e integrado `origin/dev` (Loops 140 y #258), `verificar: VERDE (223 s)`, `PUERTA VERDE · sello guardado`. Tests: frontend 3079, backend 360, loop 182.
  - E2e completa con candado: `119 passed (3.2m)`; tras la revisión, `121 passed (3.2m)`. Captura a 390 px del caso 3 cerrado, sin desborde.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Resolvió los dos casos sin la solución: respuesta única y dificultad que calza. Encontró y quedó arreglado:
  - La trampa «4 o más» no era trampa (con tres pistas, `>= 4` daba solo Irene): Damián manda un 4.º mensaje.
  - El ejemplo de «Cómo se juega» daba «no such column: area» en el caso 2.
  - Al quitar `hasNext` se perdió la prueba de «sin siguiente» en pantalla: prueba nueva del último puzzle.
  - Menores: permiso de Bodega de Fernanda, la sesión de Irene alargada (se delataba sola), `NOT IN` en README y epílogo, e2e a 320 px con letra muy grande para los casos 2 y 3.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (pistas y último puzzle vistos fallar); `.claude/skills/accessibility-review/SKILL.md` (axe a 390 y 320 px). Skill de turno saltada: el `loop.py` de skillsf99 de esta máquina no tiene `rotar` (sale 2).
- Issues: Refs #234
- PR: #261

## Loop 142 · ISSUE · 2026-12-23
- Qué: de #207, `*` y `#` sobre un emoji o fuera de una palabra, como Vim.
  - `*`/`#` toman lo que da `find_ident_at_pos` de Vim (`identUnderCursor` en `text.ts`): la palabra bajo el cursor o la siguiente de la línea (un emoji es palabra) y, si no queda ninguna, la puntuación tal cual, sin `\<` ni `\>`. Antes fallaban en todo lo que no era letra.
  - `\<` y `\>` (`pattern.ts`, `WORD_START`/`WORD_END`) separan un emoji (clase 3) de una letra (clase 2), como `regexp.c`; una marca combinante no abre ni cierra palabra (`\<e\>` no encuentra la de «é» con U+0301). El lookbehind de marcas tiene tope de 8.
  - `wordObject` quedó sin uso y se borra.
- Por qué: el parte dio ISSUE con 3 pedidos (#240, #207, #181; #234 tomado por `par-2`). Tomé el «Siguiente» del Loop 140: #207, `*`/`#` sobre un emoji o fuera de una palabra. #181 es una decisión de producto y #240 son varias iteraciones.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 182, frontend: tests: 3061, backend: tests: 360`.
  - `loop.py vim --casos` contra el motor: 4176 casos al azar de `*`, `#`, `n`, `N`, cuentas y `/\<…\>`, con emoji, banderas, ❤️, 1️⃣ y acentos combinados (sin cursor de partida sobre una marca, que es otro punto de #207): `dev` 1080 diferencias, la rama 0.
  - Un `it` nuevo en `engine.test.ts` con 26 filas de `loop.py vim`; visto fallar sin el cambio (`"😀 a 😀😀 😀" *`: [0, 0] en vez de [0, 10]).
  - Con «a» + 10 000 U+0301, `/\<a\>` y `:s/\</|/g`: con `\p{M}*`, la prueba tardaba 7479 ms; con el tope, 91 ms. La prueba mira el resultado, no el reloj.
  - Puerta: `verificar: VERDE (169 s)`; tras la revisión, `VERDE (171 s)`; integrado `origin/dev` (Loop 141), `verificar: VERDE (164 s)`, `PUERTA VERDE · sello guardado`, loop 182, frontend 3080, backend 360. Sin cambio de pantalla: sin e2e.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). 6000 casos al azar: arregla 1052, y los 8 que `dev` acertaba y la rama no vienen de causas previas; las 306 soluciones de retos dan lo mismo. Encontró y quedó arreglado: `\<`/`\>` cuadráticos con miles de marcas (tope de 8); la fila `a. b.` decía puntuación y toma `b` (casos de `$$`, `..` y `~~` que sí la toman, y `\<e\>` con U+0301); `wordObject` sin uso; un comentario con `\\<`. Lo demás va a #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (la prueba vista fallar sin el cambio). Skill de turno: `teach` (foco «aprendizaje»), para mirar que las lecciones de `vim.json` que enseñan `*`/`#` y `\<`/`\>` sigan diciendo lo que hace el motor: siguen bien, sin cambio. Reservas saltadas: `click-path-audit` y `accessibility` (sin cambio de pantalla).
- Issues: Refs #207
- PR: #263
- Siguiente: #207, el cursor sobre una marca combinante (`"1️⃣ x" e`, `"a ❤️" $b`) y que un cursor de partida sobre una marca vaya al principio del carácter.

## Loop 143 · META · 2026-12-23
- Qué: `scripts/verificar.mjs` corre los tests del frontend a la vez que los otros siete pasos, que siguen de a uno; cada paso se imprime entero al terminar. `loop.py puerta` elige con `carriles`: dos si la carga no pasa del 70 % de los núcleos (y hay 4), uno si la máquina ya viene cargada. No cambia qué corre ni qué exige.
- Por qué: el parte daba ISSUE, pero el último META fue el Loop 90 (van 50 iteraciones; §10 pide uno cada 10) y la puerta es lo que más tarda de una iteración: 238 s en fila, dos o tres veces por iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 182, frontend: tests: 3061, backend: tests: 360`, `verificar: VERDE (238 s)`.
  - `VerificarTest` corre el `verificar.mjs` de verdad con órdenes falsas: con el de `dev`, `AssertionError: 1 not greater than 1` (nada corre mientras los tests). Mutantes: contar una señal como verde y salir con `process.exit()` → `FAILED (failures=1)` cada uno; `exit` en vez de `close` sigue en verde (depende de una carrera que no se dio).
  - Puerta: `verificar: VERDE (171 s)` sola en la máquina; `VERDE (251 s)` con el revisor a la vez. Con el tope en la mitad, la cola de carga de la corrida anterior dejaba la siguiente en fila (241 s): subió al 70 %.
- Rinde: loop
- Revisión: subagente (`revisor-loop`). Sin bloqueos: ningún test lee `dist/`, los pasos no comparten archivos. Arreglado: faltaban pruebas de un paso muerto por señal y de una salida larga; el mensaje de una falla ensuciaba el log con `── paso ──` falsos. Queda dicho: `npm run verificar` a mano usa dos carriles y no mira la carga.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (el ciclo, sin abrir el archivo). Sin skill de turno: `rotar` propuso `teach`, `click-path-audit` y `accessibility`, y ninguna calza con la puerta.
- Issues: sin pedidos
- PR: #262

## Loop 145 · ISSUE · 2026-12-23
- Qué: el código para compartir la racha también se da como enlace (`#amigos-<código>`). Abrirlo lleva a la tarjeta del perfil con el código puesto; no envía nada. Sin haber entrado dice qué falta y conserva el código. Usado, sale de la dirección y del campo.
- Por qué: #181, segundo tramo del diseño. Un código dictado se escribe mal, y en el teléfono hay que ir a buscar el campo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 360, frontend: tests: 3080`.
  - `Friends.test.tsx` y `ui.test.ts`: ruta, copiar, abrir con y sin sesión, sin servidor, código malo, cerrar sesión. Mutante (sin limpiar la dirección ni mover el foco): 2 fallan.
  - `amigos.e2e.ts` con dos cuentas en Chromium: el teléfono abre el enlace, `1 passed`; capturas miradas.
  - Puerta: `verificar: VERDE (158 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin bloqueos. Arreglado: el código usado volvía al cerrar sesión y entrar; cerrar sesión llevaba el foco a la tarjeta de amigos; un punto pegado al enlace lo invalidaba; la nota salía sin campo si la lista no cargaba. Queda: un enlace cortado abre el perfil sin explicarlo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `security-review` (de turno): validar con lista blanca lo que trae la dirección; el código va tras `#` y no llega a registros.
- Issues: Refs #181
- PR: #264
- Siguiente: #181, la limpieza de solicitudes y códigos vencidos junto a `clearsessions`.

## Loop 144 · ISSUE · 2026-12-23
- Qué: de #240, la prueba para saltar un mundo a medias sobrevive a recargar.
  - `core/resume.ts` suma `kind: 'placement'` con la pista y el mundo (`worldIndex`, entero de 0 a 999; sin nivel ni día).
  - Al recargar sigue con las vidas y los errores que llevaba: ya no es otra vuelta con dos vidas.
  - El inicio la ofrece con «Seguir la partida», con la insignia de la pista. Si el mundo ya no está o ya se terminó, no la ofrece y la olvida.
  - Si el jefe cambió, empieza de nuevo y olvida lo guardado. Abrirla sin contestar no pisa la partida a medias de un nivel.
- Por qué: el parte dio ISSUE con 3 pedidos (#240, #207, #181; `loop/143` de otra corrida). Tomé el «Siguiente» del Loop 131 (de #240), en su parte de la prueba para saltar mundos: recargar daba otra vuelta con dos vidas. #207 ya llevaba tres iteraciones seguidas.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 182, frontend: tests: 3080, backend: tests: 360`.
  - Pruebas nuevas: 2 en `core/resume.test.ts` y 4 en `screens/ReanudarSesiones.test.tsx`. Sin el cambio, `Tests 4 failed | 16 passed (20)`. Las dos de la revisión fallan sin su arreglo, cada una por separado (`1 failed | 10 passed (11)`).
  - Puerta: `verificar: VERDE (163 s)` en el cambio y en lo de la revisión. Sobre el SHA integrado con `origin/dev`, `verificar: VERDE (122 s)` con `PUERTA VERDE · sello guardado`: loop 189, frontend 3094, backend 360.
  - e2e completa con candado: `121 passed (2.9m)`, antes y después de integrar `dev`.
  - Chromium a 390 px (`vite preview`): la tarjeta del inicio y, al recargar, `1 de 2 vidas` en el segundo ejercicio; `scrollWidth 390`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin bloqueos: recargar no devuelve vidas, las dos pestañas no chocan y axe da `[]`. Arreglado en el segundo commit:
  - El inicio ofrecía la prueba de un mundo que ya no está o que ya se terminó.
  - Una prueba con otro jefe no se borraba.
  - La prosa pasaba de 120 columnas.
  - Fuera de este cambio, abierto como #266: a 320 px con la letra al 200 %, el héroe del inicio se desborda (`scrollWidth 377`). Ya pasaba en `dev`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (pruebas vistas fallar sin su cambio) y `.claude/skills/accessibility-review/SKILL.md` en la tarjeta (axe sin faltas, enlace con nombre completo). De turno, `security-review`: lo guardado en `localStorage` es entrada sin confianza, así que se valida con lista blanca (mundo entero y acotado, pista kebab, nada que no sea de la prueba). Saltadas: `idempotency-and-side-effects` y `error-handling` (reservas; la de turno calzó).
- Issues: Refs #240; nuevo #266
- PR: #267
- Siguiente: de #240, guardar a medias la práctica, el modo legendario, el desafío y repasar por adelantado, y lo que va de un reto de Vim o de un texto.

## Loop 146 · ISSUE · 2026-12-23
- Qué: `manage.py clear_expired_invites` borra los códigos (7 días) y las solicitudes sin respuesta (14 días) de la racha con amigos que vencieron. Va por `cron` junto a `clearsessions`.
- Por qué: el «Siguiente» del Loop 145 (#181). Ya no se veían ni servían, pero la fila dice quién quiso compartir con quién.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 360, frontend: tests: 3088`.
  - `test_clear_expired.py`: se va solo lo vencido, repetirlo no cambia nada, y en el borde exacto cada fila se ve o se borra. Tres mutantes (sin mirar si se aceptó, `lt` en cada consulta): `FAILED (failures=1)` cada uno.
  - Puerta: `verificar: VERDE (153 s)`. No se probó contra Postgres con cambios a la vez: es un `DELETE … WHERE` por tabla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin bloqueos ni arreglos obligatorios.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `idempotency-and-side-effects` (de turno): «¿qué pasa si corre dos veces?», que es la prueba de repetir.
- Issues: Refs #181
- PR: #265

## Loop 147 · ISSUE · 2026-12-23
- Qué: en el editor Vim, las marcas siguen a su línea cuando se agregan, borran o unen otras, se pierden con ella y vuelven con `u`. `` `` `` y `''` vuelven del último salto; `` `< ``, `` `> `` y `m'` también andan.
- Por qué: #207. Una marca guardaba el número de fila: tras un `O` o un `dd` arriba, `` `a `` caía en otra línea. Lo mostró un comparador de teclas al azar contra Vim.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3088`.
  - `engine.test.ts`, con lo esperado de `loop.py vim`: `una marca sigue a su línea…` y `` `` y '' vuelven… ``; con el motor de `dev`, `2 failed`.
  - Contra Vim, casos al azar con marcas y saltos: 248 de 1200 distintos con la primera versión, 20 de 1500 al final. Los que quedan son de otras cosas (`p` en visual sobre el buffer entero, `:g` y deshacer).
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Un bloqueo, arreglado: `y_` llevaba el cursor a la columna 0. También: volver a poner una marca cambiaba la que guardó deshacer, `:g` pisaba el salto, `:s` que parte líneas lo anotaba tarde, y `:'ad` sin la marca borraba la línea actual.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `typescript-patterns` (de turno): el acceso a un registro por nombre pasa por `Object.hasOwn`, porque el tipo no avisa que puede faltar.
- Issues: Refs #207
- PR: #268
- Siguiente: #207, `gJ`, `gp` y `gP`, que el motor no conoce.

## Loop 149 · ISSUE · 2026-12-23
- Qué: el editor Vim suma `gJ`, `gp` y `gP`, en normal y en visual, con cuenta y `.`. En bloque visual avisan que todavía no están.
- Por qué: #207. El motor no las conocía: `gJ` y `gp` no hacían nada.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3096`.
  - `engine.test.ts`, `gJ une sin tocar los espacios, y gp y gP dejan el cursor después de lo puesto`: 22 casos con lo esperado de `loop.py vim`; con el motor de `dev`, `1 failed`.
  - Contra Vim, 1300 casos al azar con estas teclas: 8 distintos, todos de bordes que ya estaban (buffer vacío, `.` tras `<C-o>`).
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueaba. Arreglado: `.` de un `J` visual por caracteres dejaba el cursor donde se apretó, `gp` de un registro vacío lo movía, `Vgp` de un bloque al final del buffer caía en la columna 0, y en bloque `gp` y `gJ` no avisaban.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `cazar-bugs` (de turno): su clase «bordes» dio los casos de última línea y cuenta que se pasa. Saltada `accessibility-engineering`: el cambio no toca pantallas.
- Issues: Refs #207
- PR: #269
- Siguiente: #207, `g*`, `g#` y `*`/`#` como movimiento de un operador (`d*`) y en visual.

## Loop 150 · ISSUE · 2026-12-23
- Qué: en el editor Vim, `*` y `#` son un movimiento (van con un operador, en visual y con cuenta) y se suman `g*` y `g#`.
- Por qué: #207. Eran acciones aparte: `d*` y `y#` no hacían nada, y `v*` no extendía la selección.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3097`.
  - `engine.test.ts`, `* y # son un movimiento…`: 10 casos con lo esperado de `loop.py vim`; con el motor de `dev`, `1 failed`.
  - Contra Vim, 1700 casos al azar con estas teclas: 4 distintos, ninguno por el cambio.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada que arreglar: unos 10.860 casos al azar contra Vim y los 17 retos de contenido con `*` o `#`. Dejó diferencias que ya estaban en `dev`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `plain-language` (de turno): acortó el comentario del movimiento a una idea por frase. Saltada `auth-and-authorization`: el cambio no toca cuentas.
- Issues: Refs #207
- PR: #271
- Siguiente: #207, `G$<C-v>#d` parte un emoji (deja `\ude00`); y las oraciones `(`, `)`, `is` y `as`, que el motor no tiene.

## Loop 148 · ISSUE · 2026-12-23
- Qué: con la letra del navegador al 200 %, el inicio ya no se desborda a 320 ni a 390 px, con la partida a medias y sin ella. Eran seis cosas, no solo el héroe:
  - El titular no bajaba de 2.6rem. Su piso pasa a `min(2.6rem, 15vw)`.
  - Las pistas iban siempre en dos columnas. Ahora van en dos solo si la mitad llega a 8.5rem.
  - `.home-today` tenía una columna implícita que no bajaba de su contenido.
  - Las fichas del camino no se achicaban. Ahora se parten con guion, con `anywhere` de respaldo.
  - El corte de `@container` de los contadores va en rem. A 390 px la portada los recortaba.
- Por qué: el parte dio ISSUE con #266 y #240 pedidos y #207 tomado por `loop/147`. Tomé #266, el issue nuevo. El «Siguiente» de #240 es más largo, y #207 es el paraguas de Vim.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3094`.
  - e2e nueva en `lectura.e2e.ts`, con `Page.setFontSizes` a 32 px. Sin el CSS falla con `431 px` y `413 px`.
  - Cada uno de los seis arreglos, quitado por separado, la hace fallar. Sin `hyphens` falla con `«Mecanografía»: líneas de 197, 18 px`.
  - Puerta: `verificar: VERDE (117 s)` en el cambio y `VERDE (133 s)` en lo de la revisión. Integré `origin/dev` dos veces (Loops 147, 149 y 150). Sobre el último SHA integrado, `verificar: VERDE (175 s)` con `PUERTA VERDE · sello guardado`.
  - e2e completa con candado: `123 passed (2.9m)` antes de integrar y `123 passed (3.0m)` después de cada integración.
  - Capturas a 320 px: con letra normal, las pistas siguen en dos columnas.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Sin bloqueos: 128 capturas, y con letra normal ninguna diferencia. Arreglado:
  - «Mecanografí / a» partido sin guion.
  - El reloj de la prueba no estaba fijo.
  - Los comentarios del rem no decían que también cambia con «Grande» y «Muy grande».
  - `sinScrollHorizontal` culpaba a la barra fija.
  - El `test.skip` para otros navegadores que pidió no va: la puerta lo cuenta como frontera, y las e2e solo corren en Chromium.
  - Abierto #270 con desbordes que ya estaban en `dev`: el perfil a 320 y 768 px, y el mapa de Vim a 320.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (1.4.4, texto al 200 %; axe sin faltas). De turno, `typescript-patterns`: la partida sembrada va con `satisfies SavedPlay` y sin `!`. Saltadas: `make-interfaces-feel-better` y `product-lens` (reservas; la de turno calzó).
- Issues: Refs #266; nuevo #270
- PR: #272
- Siguiente: #270, el perfil y el mapa de Vim con la letra del navegador al 200 %.

## Loop 151 · ISSUE · 2026-12-23
- Qué: el editor Vim suma las oraciones: `(`, `)`, `is` y `as`, con operador, cuenta, `.` y en visual. `gu`, `gU` y `g~` dejan el cursor donde empieza el rango.
- Por qué: #207. El motor no las conocía, y son de los objetos de texto que más se usan al escribir prosa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3098`.
  - `engine.test.ts`: 27 casos nuevos con lo esperado de `loop.py vim`; el motor de `dev` los falla.
  - Contra Vim, 1500 casos al azar de oraciones: 2 distintos, los dos con `vip` antes.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Un bloqueo, arreglado con su prueba: faltaba el final del bucle de `findsent`, y `d9)` borraba todo en vez de fallar. Queda dicho: ``dis`` `` en un caso rebuscado deja el cursor una columna más allá, y una cuenta enorme sobre un texto de 100 mil caracteres tarda.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `tech-debt` (de turno): las oraciones van en `sentences.ts`, porque `engine.ts` ya pasa de 3400 líneas. Saltadas `query-discipline` y `design-critique`: ni base ni pantallas.
- Issues: Refs #207
- PR: #273
- Siguiente: #207, los objetos de etiqueta (`it` y `at`), que el motor no tiene.

## Loop 153 · ISSUE · 2026-12-23
- Qué: el editor Vim suma los objetos de etiqueta `it` y `at`, con operador, cuenta, `.` y en visual (repetirlo agranda). La chuleta de Práctica los nombra, junto con `is as`.
- Por qué: #207. El motor no los conocía, y son lo primero que se usa al editar HTML o JSX.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3101`.
  - `engine.test.ts`, `it y at toman un bloque de etiquetas…`: 18 casos con lo esperado de `loop.py vim`.
  - Contra Vim, 1500 casos al azar de etiquetas: 0 distintos.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), unos 21.000 casos contra Vim. Nada bloqueaba. Arreglado: la chuleta no los nombraba. Queda dicho: Vim usa el nombre de la etiqueta como patrón y el motor lo toma tal cual, así que `<T[]>` se empareja aquí y en Vim no.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `error-handling` (de turno): un bloque sin cierre da `null` y el operador falla como los demás objetos, sin quedar a medias. Saltada `motion-foundations`: el cambio no anima nada.
- Issues: Refs #207
- PR: #274
- Siguiente: #207, los comandos `:m`, `:t`, `:j`, `:y` y `:pu`, que el motor no conoce.

## Loop 152 · ISSUE · 2026-12-23
- Qué: con la letra del navegador al 200 %, el perfil ya no se desborda a 320 ni a 768 px, ni el mapa de Vim a 320 (#270). Todo es CSS en `styles.css`:
  - Los mínimos de las rejillas de logros y de la vitrina van en rem (230 y 220 px con la letra normal).
  - La cifra del calendario de la racha baja a `min(var(--text-sm), 6.5vw)`. La de los selects de Ajustes baja a `min(1em, 10cqi)`, con `.settings` como contenedor y `max-width: 100%` de respaldo.
  - El piso del rango del perfil pasa a `min(1.6rem, 11vw)`.
  - El rango, la pastilla de la guía y el nombre de un nivel en el mapa se parten con guion solo bajo `@media (max-width: 16em)`, con `hyphenate-limit-chars: 6 3 3` y `anywhere` de respaldo. Con la letra normal no cambian.
- Por qué: el parte dio ISSUE con #270 y #240 pedidos y #207 tomado por `loop/151`. Tomé #270, el «Siguiente» del Loop 148; #207 es el paraguas de Vim. Corrida en paralelo como par-1.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3098`.
  - e2e nueva en `lectura.e2e.ts`, con `Page.setFontSizes` a 32 px. Antes del CSS fallaba con `339 px` (calendario y selects a 320), `781 px` (logros y vitrina a 768) y `322 px` (mapa de Vim). Las tres pantallas también pasan axe.
  - Sin `min(1em, 10cqi)` falla «selects de Ajustes a 320 px». Con `hyphens: auto` sin la media query falla la de la letra normal: `«Guía de «Movimientos esenciales»: todas »: 58.78125 px, 81.171875 sin guion`.
  - Puerta: `verificar: VERDE (125 s)` en el cambio y `VERDE (117 s)` en lo de la revisión, las dos con `PUERTA VERDE · sello guardado`.
  - e2e completa con candado: `125 passed (3.0m)` y `127 passed (3.0m)`.
  - Integré `origin/dev` (Loops 151 y 153) antes del cierre.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Al 200 % arreglaba todo, y con la letra normal el perfil quedaba igual en todos los anchos. Arreglado:
  - `hyphens: auto` partía con la letra normal «to-das sus lecciones», «pro-fesional» e «itera-dores». Ahora va bajo la media query en em, con su prueba.
  - La e2e no probaba la letra de los selects. Ahora los mide sin su `max-width`.
  - `min-width: 0` en `.path-link` no hacía nada: fuera.
  - El rango a 320 px medía lo mismo que el texto de abajo: el piso sube de 10vw a 11vw.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/accessibility-review/SKILL.md` (1.4.4 y 1.4.10; axe sin faltas en las tres pantallas). De turno, `design-critique` sobre las capturas: con guion, palabras cortas como «pri-mer» quedaban partidas, y por eso va `hyphenate-limit-chars`. Saltada: `query-discipline` (no hay consultas: el cambio es CSS).
- Issues: Refs #270
- PR: #275
- Siguiente: con «Grande» o «Muy grande» de Ajustes además de la letra del navegador al 200 %, todavía se desbordan el perfil a 320 px (341 y 369) y los mapas a 768 px (787 y 849). Ya pasaba en `dev` (lo midió la revisión del Loop 152).

## Loop 154 · ISSUE · 2026-12-23
- Qué: el editor Vim suma los comandos de líneas enteras `:m`, `:t` (o `:co`), `:j`, `:y`, `:pu` y `:k`; `:d` acepta registro y cuenta. `:g` corre el comando con el rango que traiga.
- Por qué: #207. El motor contestaba «No es un comando». Y `:g/x/2d` borraba la línea 12: le pegaba el número de fila al comando.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, frontend: tests: 3102, backend: tests: 362`.
  - `engine.test.ts`, `comandos de líneas enteras`: 29 casos con lo esperado de `loop.py vim`, más los mensajes de error.
  - Contra Vim, 1200 casos al azar con estos comandos: unos 40 distintos, casi todos por dónde queda el cursor al deshacer.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 3580 casos contra Vim. Nada bloqueaba. Arreglado: un `:` que falla adentro de `:normal` cortaba el `:g` (regresión de esta rama), `:g` pegaba el número de fila al comando y `:` desde visual no llevaba el cursor al principio de la selección. Quedan: `` `] `` tras estos comandos, `` `. `` tras `:m` y `J` después de un punto, que este Vim une con dos espacios.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `teach` (de turno): cada error dice qué falta escribir («Falta decir después de qué línea…») en vez del código de Vim, y la chuleta suma `:m0 :t.`.
- Issues: Refs #207
- PR: #276
- Siguiente: #240, guardar a medias la práctica, el modo legendario, el desafío y repasar por adelantado.

## Loop 156 · CONTENIDO · 2026-12-23
- Qué: en Go, los 15 ejercicios de encontrar el error que faltaban explican cada línea equivocada (`lineFeedback`). Ya lo traen los 44.
- Por qué: sin eso, quien toca una línea sana solo lee por qué está mal otra, y no aprende por qué la suya está bien. Es el «Siguiente» del Loop 92.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, frontend: tests: 3105, backend: tests: 362`.
  - Con Go 1.27.5, `go vet` sobre los 15 programas: cada uno falla en la línea y por la razón que dice.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueaba. Arreglado: un texto de `x.(type)` contradecía a `explain`, y tres casi señalaban la línea mala.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `ux-copy` (de turno): cada comentario dice primero qué está bien y por qué, en una o dos frases.
- Issues: ninguno
- PR: #277
- Siguiente: `lineFeedback` en los 14 `bug` de Python que no lo traen; después IA (12) y React (8).

## Loop 155 · ISSUE · 2026-12-23
- Qué: de #240, el modo legendario a medias sobrevive a recargar.
  - `core/resume.ts` suma `kind: 'legendary'`, con su pista y su nivel. Va aparte de la partida normal del mismo nivel, y cada una la retoma solo su enlace.
  - Al recargar sigue en el mismo ejercicio, en el orden que traía y sin volver a mostrar las reglas. Se guarda desde que se dejan atrás las reglas.
  - El primer error cierra la partida (`closePlay`) y la borra: otra pestaña que la retomó ya no la gana después.
  - El inicio la ofrece como «Modo legendario: …» mientras el nivel siga con sus 3 estrellas. Con la letra del navegador al 200 %, la insignia sale de la fila y el título se parte con guion.
  - Todavía, como en los demás modos, recargar a mitad de un reto de Vim o de un texto lo empieza de nuevo. En el legendario eso esquiva pasarse del par o quedar bajo la meta. Queda en `docs/DISEÑO.md` y en #240.
- Por qué: el parte dio ISSUE con #240 (#207 lo tenía `loop/154`, de otra corrida). Tomé de #240 lo que dejó el «Siguiente» del Loop 144: el modo legendario. Recargar a medias perdía el intento entero. Los últimos tres loops fueron de desbordes, así que preferí producto al «Siguiente» del Loop 152.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3102`.
  - Pruebas nuevas: 2 en `core/resume.test.ts`, 5 en `screens/Reanudar.test.tsx` y 3 en `screens/ReanudarSesiones.test.tsx`. Sin el cambio, `Tests 4 failed | 35 passed (39)`.
  - Mutantes, cada uno por separado: sin el `closePlay` falla la de dos pestañas; sin guardar al dejar las reglas, la suya; sin mirar el tipo en `LevelPlayer`, 2 (`expected '0 de 3 ejercicios' to be '0 de 8 ejercicios'`).
  - e2e `lectura.e2e.ts` con la tarjeta legendaria a 320 px y la letra al 200 %: sin el CSS falla (`<p class="resume-level"> «Modo legendario: Una tecla, do»` recortado); con él, `12 passed`.
  - Puerta: `verificar: VERDE (124 s)` en el cambio, `verificar: VERDE (125 s)` en lo de la revisión, y sobre el SHA integrado con `origin/dev` (tres veces, porque avanzó) `verificar: VERDE (140 s)`, `(163 s)` y `(126 s)`; la última integración, solo contenido de IA, sin otra e2e.
  - e2e completa con candado: `127 passed (2.9m)`, `127 passed (3.0m)`, e integrado `127 passed (3.1m)` y `127 passed (2.9m)`.
  - Chromium a 390 px: al recargar no vuelven las reglas, `1 de 1 vidas`, la tarjeta lleva a `#leyenda-python--variables-y-tipos`, `scrollWidth 390`. A 320 px con la letra al 200 %, `scrollWidth 320` y el título entero.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Arreglado en el segundo commit:
  - Con dos pestañas, el legendario se ganaba después de un error. La que se equivocaba solo borraba lo guardado, y la otra terminaba con el mismo id. Ahora se cierra. En el nivel no («Seguir con lo que falta» sigue esa partida), y la prueba ya se cerraba en `finish`.
  - A 320 px con la letra al 200 %, la tarjeta cortaba «Modo legendari» y la barra.
  - Faltaba probar que se guarda al dejar las reglas y que el nivel no toma la legendaria. El cruce de tipos entre nivel y legendario no existía antes: lo abría este cambio.
  - Una condición del inicio que no se alcanzaba, fuera; prosa a 120 columnas.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (pruebas y mutantes vistos fallar) y `.claude/skills/accessibility-review/SKILL.md` en la tarjeta (axe sin faltas, 1.4.4 y 1.4.10 a 320 px). De turno, `teach`: el legendario es práctica de recuperación «de memoria». Retomarlo no reordena ni muestra otra vez nada, y por eso queda anotado lo que recargar sí esquiva (Vim y textos a medias). Saltadas: `security-review` y `code-simplification` (reservas; la de turno calzó).
- Issues: Refs #240
- PR: #279
- Siguiente: de #240, guardar a medias la práctica, el desafío y repasar por adelantado, y lo que va de un reto de Vim o de un texto (en el legendario, recargar esquiva el par y la meta).

## Loop 157 · CONTENIDO · 2026-12-23
- Qué: en Python, los 14 ejercicios de encontrar el error que faltaban explican cada línea equivocada (`lineFeedback`). Ya lo traen los 45.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Es el «Siguiente» del Loop 156.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3105`.
  - Con Python 3.13, los 14 programas fallan con el error que dice cada ejercicio; en tres salta en otra línea, y el texto de esa línea lo avisa.
  - Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin hallazgos que arreglar.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: `cazar-bugs` (de turno, en lugar de `migration-safety` y `accessibility`, que no calzan): correr cada programa y mirar dónde falla de verdad antes de escribir.
- Issues: ninguno
- PR: #278
- Siguiente: `lineFeedback` en los 12 `bug` de IA que no lo traen; después React (8).

## Loop 158 · CONTENIDO · 2026-12-23
- Qué: en IA, los 12 ejercicios de encontrar el error que faltaban explican cada línea equivocada (`lineFeedback`). Ya lo traen todos los de la pista.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Es el «Siguiente» del Loop 157.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3105`. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`) sobre el borrador, antes del commit. Arreglado: un texto llamaba «bien descrita» a una propiedad sin descripción; uno olvidaba que la respuesta también se corta por largo; dos se leían mal o señalaban de más.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `product-lens` (de turno): quién gana con esto y cuándo lo nota. Es quien falla el ejercicio, y lo nota al tocar la línea; por eso cada texto habla de esa línea y no repite la explicación general.
- Issues: ninguno
- PR: #280
- Siguiente: `lineFeedback` en los 8 `bug` de React que no lo traen; después nube y DevOps (10) y matemáticas (7).

## Loop 159 · CONTENIDO · 2026-12-23
- Qué: los 12 ejercicios de encontrar el error de IA y los 8 de React que faltaban explican cada línea equivocada (`lineFeedback`). Las dos pistas quedan completas. Además se corrige la entrada del Loop 158, que se fusionó sin su cambio.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Los de IA eran del Loop 158: el script de la sesión que los aplicaba falló y el cierre siguió, porque nada comprueba que la rama traiga algo más que la bitácora.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3105`. `git show --stat` del commit: `ia.json`, `react.json` y la bitácora. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`) sobre el borrador, antes del commit. Arreglado: un texto llamaba «bien descrita» a una propiedad sin descripción; uno olvidaba que la respuesta también se corta por largo; cuatro se leían mal o señalaban de más.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `product-lens` (de turno): quién gana con esto y cuándo lo nota. Es quien falla el ejercicio, y lo nota al tocar la línea; por eso cada texto habla de esa línea y no repite la explicación general.
- Issues: ninguno
- PR: #281
- Siguiente: META: que `loop.py cierre` se niegue si la rama solo trae la bitácora y la entrada no dice «Rinde: nada». Después, `lineFeedback` en nube y DevOps (10) y matemáticas (7).

## Loop 161 · META · 2026-12-23
- Qué: `loop.py cierre` rechaza una rama que solo trae la bitácora, salvo que la entrada diga «Rinde: nada».
- Por qué: el Loop 158 se fusionó sin su cambio y con «Rinde: producto». La puerta no lo podía ver: sin cambio no hay nada que romper. `salud` de hoy: 158 entradas, ninguna revisión propia en las últimas 10, ninguna corrida muerta; de los 6 merges que trajeron solo la bitácora, 5 decían `nada` y el sexto es el 158.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3115`.
  - `test_cierre_frena_una_rama_que_solo_trae_la_bitacora`: sin el cambio, `0 != 1`; con él pasa.
  - Puerta: `verificar: VERDE`.
- Rinde: loop
- Revisión: subagente (`revisor-loop`), nada bloqueaba. Arreglado: la guarda también frenaba un turno que solo juzga una rama muerta con su veredicto; ahora mira solo la bitácora, con su caso en la prueba.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `testing-strategy` (de turno, en lugar de `auth-and-authorization`, que no calza): la prueba va al nivel del comando, sobre un git de verdad, y cubre el camino que falló y los dos que tienen que seguir pasando.
- Issues: ninguno
- PR: #282
- Siguiente: `lineFeedback` en nube y DevOps (10) y matemáticas (7), que ya están escritos.

## Loop 162 · CONTENIDO · 2026-12-23
- Qué: los 10 ejercicios de encontrar el error de nube y DevOps y los 7 de matemáticas que faltaban explican cada línea equivocada (`lineFeedback`). Las dos pistas quedan completas.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Es el «Siguiente» del Loop 161.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3115`. Cuentas de los textos comprobadas en la revisión (0,1 % de 30 días son 43,2 minutos; 120 + 40 = 160; C(4, 2) = 6). Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`) sobre el borrador, antes del commit. Arreglado: un texto decía que un error «puede» saltar en una línea donde salta siempre; dos eran ambiguos y dos casi señalaban la línea mala.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `click-path-audit` (de turno): el camino que se siguió es tocar una línea equivocada, leer y volver a mirar el código; el texto tiene que servir ahí, así que explica esa línea sin nombrar la mala.
- Issues: ninguno
- PR: #283
- Siguiente: de #207, `N%`, `N|` y las cuentas que fallan en la última línea; en contenido, `lineFeedback` en las nueve pistas chicas que quedan (25 ejercicios).

## Loop 160 · ISSUE · 2026-12-23
- Qué: de #240, lo que va de un texto de mecanografía sobrevive a recargar.
  - La partida guardada lleva el texto en curso (`turn.typing`): la posición, las teclas, los errores, las estadísticas por tecla y el tiempo hasta la última tecla. Al recargar sigue en la misma letra.
  - Al retomar, el reloj suma la pausa desde la última tecla guardada (`afterPause`, con un tope de 5 min). Recargar ya no es una pausa gratis.
  - En el legendario, el error que ya no deja llegar a la precisión de la meta (largo / (largo + errores)) termina el intento enseguida y lo cierra.
  - En el repaso, el reto y la prueba, la primera tecla de un texto ya ocupa el lugar.
  - Lo guardado lleva la huella del texto (`textId`), y sus aciertos y errores por tecla tienen que cuadrar.
  - Un reto de Vim no se guarda: «Reiniciar» ya lo empieza de cero sin costo. Corrige lo que decía `docs/DISEÑO.md` desde el Loop 155.
- Por qué: el parte dio ISSUE con #240. Tomé del «Siguiente» del Loop 155 lo que va de un texto: recargar lo empezaba con los errores en cero, y en el legendario así se esquivaba quedar bajo la meta. La práctica, el desafío y repasar por adelantado quedan para otra iteración: no se juegan nada.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 189, backend: tests: 362, frontend: tests: 3115`.
  - Pruebas nuevas en `core/typing.test.ts`, `core/resume.test.ts` y `screens/Reanudar.test.tsx` (21 ahí), todas vistas fallar sin su cambio.
  - Mutantes, uno por uno: sin `initial`, 2 rojas; sin la regla de la primera tecla, 1; sin guardar el texto, 3; si la lectura descarta el texto, 4; sin la pausa, 3; sin el cierre temprano del legendario, 2; sin la huella, 1; sin cuadrar las sumas, 1.
  - La e2e nueva de `teclado.e2e.ts` (recargar a mitad de un texto en Chromium) encontró que `performance.now` trae decimales: el `elapsedMs` no pasaba la lectura y se perdía la partida entera. Arreglado con `Math.round`, y una prueba con reloj de decimales.
  - Puerta: `verificar: VERDE (140 s)`, `(133 s)` y `(113 s)` en los tres commits, y `verificar: VERDE (106 s)` sobre el SHA integrado con `origin/dev`.
  - e2e completa con candado: `128 passed (3.1m)`, e integrada `128 passed (2.9m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Arreglado en el tercer commit:
  - Recargar daba una pausa gratis. Con 8 s de pausa, 112 PPM contra 27 sin recargar.
  - En el legendario con dos pestañas, un error a mitad de un texto no cerraba la partida, y la otra pestaña la ganaba terminando limpio.
  - La lectura no comprobaba que el texto fuera el mismo ni que las sumas por tecla cuadraran.
  - Queda una pregunta para el dueño en #240: en el legendario, «Reiniciar» de Vim deja que nunca se pase del par.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (los decimales y lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (pruebas y mutantes vistos fallar). De turno, `product-lens` (ICE): dentro de #240, el texto de mecanografía era lo que se jugaba algo. Vim no aportaba nada, porque «Reiniciar» ya es gratis, y la práctica, el desafío y repasar por adelantado no cuestan nada. Saltadas: `auth-and-authorization` y `testing-strategy` (reservas; la de turno calzó).
- Issues: Refs #240
- PR: #284
- Siguiente: de #240, guardar a medias la práctica, el desafío y repasar por adelantado.

## Loop 163 · ISSUE · 2026-12-23
- Qué: de #207, el editor de Vim tiene `50%` (esa parte del archivo, por líneas) y `4|` (esa columna de la pantalla), y `2$`, `2g_` y `2_` fallan en la última línea y dejan la columna deseada como Vim, también con un operador.
- Por qué: `50%` saltaba al paréntesis que calza, `4|` no hacía nada y `2g_` se movía en una línea donde Vim no se mueve. Quien practica aquí lo aprendía mal.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3115`.
  - 23 casos nuevos en `engine.test.ts`, con lo que da `loop.py vim`; sin el cambio, la prueba falla.
  - 4500 casos al azar contra Vim 9.1: 31 diferencias, todas por tabs o emojis en `j`, `k` y el bloque, que ya estaban.
  - Puerta: `verificar: VERDE`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`), 2999 casos contra Vim; nada bloqueaba. Arreglado: `d2$` y `d2g_` que fallan no recordaban el final de la línea, y la guía de contenido no nombraba los movimientos nuevos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `error-handling` (de turno, en lugar de `accessibility-engineering` y `postgres-patterns`, que no calzan): qué queda cuando el movimiento falla (cursor, columna deseada, operador cancelado, macro cortada) se comprobó aparte.
- Issues: #207 sigue abierto
- PR: #285
- Siguiente: de #207, `j` y `k` por la columna que se ve cuando hay tabs o emojis; después, el bloque visual.

## Loop 164 · CONTENIDO · 2026-12-23
- Qué: en bases de datos, seguridad e ingeniería de software, los 15 ejercicios de encontrar el error que faltaban explican cada línea equivocada (`lineFeedback`). Las tres pistas quedan completas.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Es el «Siguiente» del Loop 162. El parte daba ISSUE con #240, pero lo que queda de ese issue (la práctica, el desafío y repasar por adelantado) no se juega nada, y la sesión que lanzó esta corrida pidió preferir contenido. Corrió en paralelo con loop/163 (#207, Vim).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3131`.
  - `loop.py cobertura`: bug con explicación 32/32, 34/34 y 32/32 en las tres pistas; total 1010 de 1020.
  - El diff de las semillas solo cambia la línea `"answer"` y agrega `lineFeedback`; cada clave es una línea que existe y no es la respuesta (lo comprueba el script que las aplicó).
  - Puerta: `verificar: VERDE (126 s)` en el primer commit, y `verificar: VERDE (104 s)` sobre el SHA integrado con `origin/dev` (trae el Loop 163).
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Arreglado en el segundo commit:
  - Con MVCC no siempre se lee la última versión confirmada: en `REPEATABLE READ` no (comprobado con PostgreSQL 16). Lo decían dos textos, y uno contradecía otra línea del mismo ejercicio.
  - En el de XSS, cuatro líneas sanas apuntaban a la mala («lo peligroso pasa antes»). Ahora dicen solo por qué esa línea está bien.
  - La firma de la fábrica adelantaba la solución del `explain`.
  - En `requirements.txt`, el foco estaba en la ortografía. Ahora dicen para qué es cada dependencia.
  - Por mi cuenta, al releer, cambié tres textos que delataban por descarte (normalizar, la compra en `SERIALIZABLE` y el pipeline).
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `error-handling` (de turno, en lugar de `accessibility-engineering`, sin pantalla que auditar, y `postgres-patterns`, de índices y esquemas): «fallar enseguida y no tragarse el error» guió los textos del pipeline, de la fábrica y del reintento en `SERIALIZABLE`, para que dijeran por qué la línea sana está bien sin adelantar la mala.
- Issues: ninguno
- PR: #286
- Siguiente: `lineFeedback` en los 10 que quedan: redes (2), sistemas operativos (2), arquitectura (2), teoría de la computación (2), ihc (1) y sistemas distribuidos (1).

## Loop 165 · ISSUE · 2026-12-23
- Qué: de #207, `j`, `k`, ↑ y ↓ del editor de Vim buscan la columna que se ve en la pantalla: un tab llega hasta el múltiplo de 8 y un emoji o una letra de Asia oriental ocupa dos. ↑ y ↓ al escribir recuerdan la columna al pasar por una línea corta, también después de un `<C-o>`, y `.` repite el ancho visto de una selección.
- Por qué: en un código con tabs (Go), `j` caía en otra columna que en Vim. Y ↓ ↓ al escribir perdía la columna en cualquier texto con una línea corta en medio.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3132`.
  - 32 casos nuevos en `engine.test.ts`, con lo que da `loop.py vim`; con el motor de antes fallan 14 de los primeros 21.
  - 15.000 casos al azar contra Vim 9.1 con tabs, emojis y líneas cortas: quedan diferencias raras de `gv` y del orden de `o` en visual.
  - Costo: 4001 teclas en líneas de 2501 caracteres, 403 ms (0,1 ms por tecla).
  - Puerta: `verificar: VERDE`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`), 100.000 secuencias entre los dos motores y 2400 contra Vim; nada bloqueaba. Arreglado: `<C-o>` seguido de ↓ medía la columna de nuevo, y algunos emojis (🖥, 🗑) contaban una columna.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `performance-optimization` (de turno, en lugar de `plain-language` y `security-review`, ya usadas): se midió el costo por tecla antes de decidir si guardar la columna calculada; no hizo falta.
- Issues: #207 sigue abierto
- PR: #287
- Siguiente: de #207, el bloque visual por columnas de la pantalla (hoy parte un emoji y no divide un tab); en contenido, `lineFeedback` en las nueve pistas chicas.

## Loop 166 · ISSUE · 2026-12-23
- Qué: de #181, la racha con amigos festeja los 7, 30 y 100 días compartidos. En el perfil, la fila de esa persona dice «¡Cumplieron N días compartiendo la racha! 🎉» mientras la racha compartida vaya de N a N+6 días (`core/friendStreak.ts`). No guarda nada ni avisa, y si la racha se corta y vuelve a empezar se festeja otra vez.
- Por qué: el parte dio ISSUE con #240 y #181 (#207 lo tenía `loop/165`, de otra corrida). Lo que queda de #240 no se juega nada. De #181 tomé el festejo, del segundo tramo del diseño. Dura una semana para que nadie tenga que entrar justo ese día y para que no se lo pierda una racha que salta días con la recuperación.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3132`.
  - `core/friendStreak.test.ts` (5) y una en `Friends.test.tsx` (bordes 6, 7, 13, 14, 36, 37, 106 y 107; sin rol ni `aria-live`, sin foco, axe `[]`). Cada mutante se vio fallar: sin la fila (1), `<=` (2), `.at(0)` (3), sin la guarda de entero (1) y con `aria-live` (1).
  - Puerta: `verificar: VERDE (102 s)` en el cambio, y `verificar: VERDE (103 s)` sobre el SHA integrado con `origin/dev` (trae el Loop 165).
  - e2e completa con candado: `128 passed (3.0m)` en el cambio y `128 passed (2.9m)` tras integrar.
  - Chromium (`vite preview`, puerto 5471): a 390 px en tema claro y oscuro (`scrollWidth 390`), y a 320 px con la letra del navegador al 200 % (`Page.setFontSizes`, `scrollWidth 320`). Capturas miradas.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueaba: bordes, privacidad, `aria-hidden` del 🎉 y axe a 320 y 390 px. Arreglado en el segundo commit:
  - La prueba no atrapaba un `aria-live` sin rol.
  - Las notas decían «una semana» en vez de «de N a N+6 días» y no decían que el festejo se repite.
  - A 320 px con la letra al 200 %, el 🎉 quedaba solo en su línea. Ahora va al final y «compartiendo» se parte con guion.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (mutantes vistos fallar) y `.claude/skills/accessibility-review/SKILL.md` en la fila (sin anuncio, emoji oculto al lector, contraste del acento en los dos temas). De turno, `plain-language`: el texto del festejo en una frase corta con el número delante (`medir.py`: 6 palabras, 0 frases largas). Saltadas: `security-review` y `performance-optimization` (reservas; la de turno calzó).
- Issues: Refs #181
- PR: #289
- Siguiente: de #181, el ajuste «No quiero compartir mi racha» (y el del servidor para una instalación escolar), o borrar la cuenta desde la app.

## Loop 167 · CONTENIDO · 2026-12-23
- Qué: los 10 ejercicios de encontrar el error que quedaban sin comentario por línea (`lineFeedback`), en arquitectura, redes, sistemas operativos, teoría de la computación, IHC y sistemas distribuidos. `cobertura` da 100 %: 7879 opciones y 1020 `bug`. Una prueba nueva lo mantiene: falla si una opción equivocada no trae explicación, si un `bug` no explica ninguna línea o si el texto cae en una línea en blanco. De paso, en Go, un comentario estaba corrido a una línea vacía y el `explain` nombraba la línea 7 en vez de la 8.
- Por qué: quien toca una línea sana leía solo por qué está mal otra. Es el «Siguiente» del Loop 165; el 164 hizo bases de datos, seguridad e ingeniería de software.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3133`. La prueba nueva fallaba con los 10 ejercicios antes de los textos, y lo de la línea en blanco con el caso de Go. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), dos veces: el borrador de los textos (corregidos uno de IHC que decía lo contrario y otros que eran imprecisos) y la prueba, con mutaciones: no veía una línea en blanco, y ahí apareció el caso de Go. Arreglado todo; nada bloqueaba.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: las tres de turno se saltaron con su motivo en el commit; se siguió la pauta de `ux-copy` del Loop 156.
- Issues: ninguno
- PR: #288
- Siguiente: de #207, el bloque visual por columnas de la pantalla.

## Loop 169 · ISSUE · 2026-12-23
- Qué: de #181, el ajuste del servidor para una instalación escolar. Con `DJANGO_FRIEND_STREAK=0`, todas las rutas de `friends/` responden 404 «Este servidor no tiene la racha con amigos.» antes de mirar la sesión (`friends/views.py`). La app no muestra la tarjeta, y solo avisa a quien llega con un enlace `#amigos-…`, con sesión o sin ella, o a quien la estaba mirando cuando la apagaron (el foco va al título, que describe el aviso). Lo guardado no se borra: al encenderla vuelve como estaba. `compose.yaml` pasa la variable al contenedor y `.env.example` la nombra. De paso, de #240, la e2e inestable de recargar a mitad de un texto: `TypingChallenge` avisaba el progreso desde un efecto pasivo, así que la partida guardada llegaba una tarea después de pintar la tecla. Ahora usa uno de layout, y la e2e espera lo guardado antes de recargar.
- Por qué: el «Siguiente» del Loop 166. El parte dio ISSUE con #240 y #181 (#207 lo tenía `loop/168`, de otra corrida). #240 espera la decisión de Reiniciar en el modo legendario. De #181 tomé la parte del servidor porque no pide ninguna decisión; el ajuste «No quiero compartir mi racha» de cada cuenta queda para otra iteración. Lo de #240 lo encontró la e2e completa de esta iteración (1 fallo, y 1 de 3 al repetirla) y la revisión dio con la causa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3140`.
  - `friends/tests/test_switch.py` (6): las 8 rutas, sin sesión, nada se pierde, valores de la variable, `settings.py` recargado con la variable en 0 (falla si el nombre está mal escrito) y `compose.yaml`. Antes del cambio fallaban con `401 != 404`.
  - `Friends.test.tsx` (6 nuevas): con el `Friends.tsx` de dev fallan las 5 primeras; la del foco del enlace falla con el código del primer commit; la del código rechazado falla con el mutante `if (at === 'list' && !res.offline)`.
  - Puerta: `verificar: VERDE (114 s)` en el primer commit y `verificar: VERDE (110 s)` con lo de la revisión.
  - e2e completa con candado: `127 passed, 1 failed` en el primer commit (`teclado.e2e.ts:115`, #240, «0 errores» en vez de «1 error»); `128 passed (2.9m)` con el arreglo. Esa prueba sola con `--repeat-each 20`: `20 passed (22.2s)`. Vitest de `exercises` y `Player`: `59 passed`.
  - Chromium (`vite preview`, puerto 5410, `/api` simulado): a 390 px, en `#perfil` no hay región y con `#amigos-ABCDE23456` sale el aviso con el foco en el título. Captura mirada.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Arreglado en el segundo commit:
  - Un invitado sin sesión perdía el foco (iba a `<body>`) si el servidor contestaba después de enfocar la tarjeta. Ahora la tarjeta es la misma sección con el mismo título.
  - La prueba del código rechazado pasaba sin `|| turnedOff(res)`, porque la lista la pedía la sincronización.
  - El título del aviso no lo describía.
  - Nada probaba el nombre de la variable en `settings.py`.
  - En el README faltaba el 405 y `clear_expired_invites`.
  - La causa de la e2e de #240.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `.claude/skills/test-driven-development/SKILL.md` (cada prueba vista fallar, y el mutante de la revisión) y `.claude/skills/accessibility-review/SKILL.md` en la fila (foco al cambiar la tarjeta, aviso leído desde el título, axe `[]`). De turno, `cazar-bugs`, para mirar el diff: valores de la variable en el borde, la ruta sin sesión y la otra puerta (`compose.yaml` no pasaba la variable al contenedor, arreglado con su prueba).
- Issues: Refs #181, Refs #240
- PR: #292
- Siguiente: de #181, el ajuste «No quiero compartir mi racha» de cada cuenta, o borrar la cuenta desde la app.

## Loop 168 · ISSUE · 2026-12-23
- Qué: el bloque visual (`Ctrl-v`) va por columnas de la pantalla. Antes tomaba el mismo número de carácter en cada línea, y con un tab o un emoji agarraba otra cosa. Un tab a medias se parte en espacios y un emoji entra entero, en `d`, `y`, `c`, `r`, `~`, `I`, `A`, `O`, `p`, `.` y la selección que se dibuja.
- Por qué: es lo que quedaba del Loop 165 (columnas de la pantalla) en #207, y editar columnas de código con tabs es justo para lo que se usa el bloque.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3134, backend: tests: 362`. 34 casos nuevos sacados de Vim 9.1; en 1500 casos al azar, de 86 diferencias a 5. La revisión comparó 312.450 casos ASCII con el motor anterior. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Bloqueaba: `$` y luego `O` dejaba el bloque hasta el final de la línea, también sin tabs. Arreglado, con `gv` a mitad de un emoji, y con sus casos en las pruebas.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (la regresión de la revisión); revisión: subagente (opus) · high
- Skills: `cazar-bugs` (de turno): el generador de casos al azar propio del bloque y su comparación con Vim, que encontró casi todo.
- Issues: #207 (sigue abierto)
- PR: #290
- Siguiente: el editor dibuja el cursor y la selección una celda a la derecha después de un emoji; en #207, `H` `M` `L`, `gj` `gk` `g0` `g$`, `<BS>` y espacio entre líneas, y el operador `=`.

## Loop 170 · ISSUE · 2026-12-23
- Qué: después de un emoji, el editor dibujaba el cursor, la selección, la meta y las marcas una celda a la derecha de donde estaban. Ahora caen en su carácter. Un tab se dibuja hasta el próximo múltiplo de ocho y no siempre con cuatro espacios.
- Por qué: el motor cuenta columnas en UTF-16 y la pantalla dibujaba por carácter. Salió al escribir la prueba en pantalla del Loop 168: el motor hacía lo correcto y el jugador veía otra cosa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3175`. Dos pruebas nuevas, y las dos fallan sin el cambio. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada bloquea. Anotó que `vimWidth` de las demos cuenta un tab como un carácter, y ahora puede dibujar ocho (ninguna demo trae tabs hoy).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: las tres de turno se saltaron, con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #291
- Siguiente: de #207, `H` `M` `L`, `gj` `gk` `g0` `g$`, `<BS>` y espacio entre líneas, y el operador `=`.

## Loop 171 · ISSUE · 2026-12-23
- Qué: `H`, `M` y `L` llevan arriba, al medio y abajo de la pantalla (aquí, el texto entero), con cuenta, con operadores, en visual y como salto para `''`. Antes no hacían nada.
- Por qué: son movimientos básicos que cualquier guía de Vim enseña junto a `gg` y `G`; estaban en las diferencias con Vim anotadas en #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 362, frontend: tests: 3177`. 20 casos sacados de Vim 9.1, que antes fallaban. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), contra Vim: sin hallazgos en este cambio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: las tres de turno se saltaron, con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #293
- Siguiente: de #207, `gj` `gk` `g0` `g$`; `I` y `A` con texto seleccionado; `<BS>` y espacio entre líneas; el operador `=`.

## Loop 173 · ISSUE · 2026-12-23
- Qué: `gj`, `gk`, `g0`, `g^` y `g$` (y `g` con ↑ y ↓) mueven por líneas de la pantalla. Aquí ninguna se dobla, así que mueven como `j`, `k`, `0`, `^` y `$`, pero con un operador toman caracteres: `dgj` no borra dos líneas enteras.
- Por qué: mucha gente los tiene en los dedos (o en su configuración) y aquí no hacían nada. Son de las diferencias con Vim anotadas en #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 368, frontend: tests: 3203`. 34 casos sacados de Vim 9.1. En 1500 casos al azar no queda ninguna diferencia de estos movimientos. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), contra Vim: `<C-o>g$` escribía antes del último carácter y `2g$` en visual no seguía el final de las líneas. Arreglados los dos, con sus casos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: las tres de turno se saltaron, con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #294
- Siguiente: de #207, `I` y `A` con texto seleccionado (`v`, `V`); `<BS>` y espacio entre líneas; el operador `=`.

## Loop 174 · ISSUE · 2026-12-23
- Qué: `I` y `A` con texto seleccionado (`v`, `V`) escriben donde Vim: `I`, al principio de la primera línea; `A`, después del cursor en la última. Con cuenta, `.` y deshacer.
- Por qué: antes la tecla se perdía y lo escrito después corría como comandos (`vIhola` borraba y movía cosas). Es de las diferencias con Vim anotadas en #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3237, backend: tests: 368`. 108 casos sacados de Vim 9.1. En casos al azar quedan diferencias donde Vim corrompe bytes al repetir una `é` y donde una tecla que falla corta lo que sigue. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), contra Vim: el `.` tras `v$A` y tras una línea vacía escribía en otra columna. Arreglados, con sus casos. Queda anotado `i<C-o>vlIX`, que en Vim sigue escribiendo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `tech-debt` (de turno): miró el diff y sacó un bucle repetido a `replayInsert`.
- Issues: #207 (sigue abierto)
- PR: #295
- Siguiente: de #207, `<BS>` y espacio entre líneas; el operador `=`; `gi` y `gI`.

## Loop 172 · ISSUE · 2026-12-23
- Qué: «No quiero compartir mi racha», el ajuste de cada cuenta en la racha con amigos (#181). Está al final de la tarjeta y pide un «sí» antes. Borra las rachas compartidas, las solicitudes (también las vencidas), el código y la racha que los demás veían de la cuenta ese día, sin avisarle a nadie. Mientras siga así, no se puede crear ni usar un código, ni recibir solicitudes. Los bloqueos quedan, y volver a compartir no trae nada de antes. Backend: `FriendOptOut` (`friends/0002_opt_out`), `POST/DELETE /api/friends/opt-out/` y `sharing` en la lista. `clear_expired` borra además las rachas del día de días pasados.
- Por qué: el «Siguiente» del Loop 169. El parte dio ISSUE con #240 y #181 (#207 lo tenía otra corrida). #240 espera la decisión de Reiniciar en el modo legendario. Decisión provisional: el ajuste borra en vez de esconder, porque es la cuenta la que pidió quedar fuera, a diferencia del interruptor del servidor. Para los demás se ve igual que si los hubiera dejado. Un código viejo responde lo mismo que uno mal escrito, con las mismas consultas.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 368, frontend: tests: 3183`. Desvío de §4: edité el worktree mientras corría la base; salió verde igual. Pruebas nuevas: 10 de API en `OptOutTests`; al quitar las guardas de `accept` y de `redeem` fallan las suyas. 4 de pantalla con axe. 1 de `clear_expired`. 3 en `test_concurrency`, corridas en un PostgreSQL 16 temporal (puerto 5471): `Ran 88 tests … OK`. Sin `_lock` en `stop_sharing` fallan 2 de ellas (código usado, código creado). La de aceptar pasa igual, porque el UPDATE no encuentra la fila borrada, y queda como resguardo. La e2e `django/amigos.e2e.ts` se extendió con las mismas dos cuentas (el tope es 10 por hora), y en sus capturas a 390 px se miró la pregunta. Puerta sobre el SHA integrado con `origin/dev` (6419b0b72): `PUERTA VERDE · sello guardado`, con aviso `tests saltadas: 11 → 14 (con Frontera)`, que son las 3 de PostgreSQL. E2E completa con flock sobre ese SHA: `128 passed (2.9m)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): sin bloqueos. Arreglado: la pregunta no decía que lo borrado no vuelve, y decía «se terminan»; nada probaba el candado de `stop_sharing`. Menores: la racha del día de quien sale puede volver a guardarse si un amigo mira en ese instante (ahora `clear_expired` la borra al pasar el día); la e2e espera el foco antes de Tab.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `test-driven-development` (fija); `accessibility-review` (fija, axe y teclado); `design-critique` (de turno): con las capturas, la pregunta dejó de prometer que terminaba lo que no había y el texto de quien no comparte se acortó.
- Issues: Refs #181 (sigue abierto)
- PR: #296
- Siguiente: de #181, borrar la cuenta desde la app.

## Loop 175 · ISSUE · 2026-12-23
- Qué: Retroceso y el espacio pasan a la línea de al lado en normal, en visual y con operadores, como Vim con lo que trae puesto. Con un operador el salto de línea cuenta como un carácter: `d<BS>` en la columna 0 une las dos líneas.
- Por qué: son las teclas con que se mueve quien recién llega, y se trababan en el borde de cada línea. El motor lo tenía anotado como pendiente. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 368, frontend: tests: 3345`. 61 casos sacados de Vim 9.1; en 1200 casos al azar no queda ninguna diferencia de estas teclas. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), contra Vim: `<C-o><BS>` escribía antes del último carácter y `d3<BS>` guardaba el registro por caracteres. Arreglados, con sus casos. Los pares de los ejercicios no cambian.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: las tres de turno se saltaron, con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #297
- Siguiente: de #207, el operador `=` (hoy `=ip` entra a escribir); `gi` y `gI`; `V~` deja el cursor donde estaba.

## Loop 177 · ISSUE · 2026-12-23
- Qué: `gi` vuelve a escribir donde se dejó de escribir y `gI` escribe en la columna 0, con cuenta y con `.`; está la marca `^`. `=` avisa que todavía no ordena la sangría. `V~`, `Vgu` y `VU` dejan el cursor al principio, y una marca que quedó pasada del final cae en el último carácter.
- Por qué: con `gi` y `gI` se perdía la `g` y lo escrito se ejecutaba como órdenes; `=ip` entraba a escribir y cambiaba el texto. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3411, backend: tests: 381`. 59 casos sacados de Vim 9.1 y 3000 al azar, sin diferencias propias. `gi` tras `R<CR>` sigue un carácter antes que en Vim. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada que bloquee. Quedan anotados: la marca `^` tras deshacer un `:m`, y que `=` corta la macro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento; revisión: subagente (opus) · high
- Skills: plain-language (de turno): el aviso de `=` dice qué usar, en dos frases cortas.
- Issues: #207 (sigue abierto)
- PR: #298
- Siguiente: de #207, `>`, `<`, `J`, `S`, `R`, `gp` y los objetos de texto en el bloque visual.

## Loop 176 · ISSUE · 2026-12-23
- Qué: «Borrar mi cuenta» en el perfil, con `POST /api/auth/delete/`. Pide la contraseña y borra la cuenta y todo lo suyo por CASCADE: progreso, XP del ranking, certificados (sus códigos dan 404) y la racha con amigos. Cierra la sesión y vacía el ranking en caché. Los fallos suman en el contador del login de ese nombre; una cuenta del staff da 409. Un `PUT /api/progress/` en vuelo al borrarla responde 401 y no 500. La pregunta trae «Borrar también lo jugado en este navegador», marcada (decisión provisional); sin marcar, avisa que la próxima cuenta que entre se lo lleva.
- Por qué: el «Siguiente» del Loop 172, de #181: borrar la cuenta desde la app. Hasta ahora solo se podía desde el admin.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 381, frontend: tests: 3350`. Puerta final sobre el SHA integrado con `dev` (685ac1062): `verificar: VERDE (115 s)`, backend `Ran 391 tests … OK (skipped=14)`, frontend `Tests 3485 passed`. La primera vuelta cayó en `Workshops.test.tsx` («no tiene pasos…», el foco tras el Tab): solo, falla 1 de cada 6 veces, sin que este cambio la toque. 10 pruebas de API nuevas. La de la caché del ranking y la de la sesión las vi fallar al quitar `forget_in_leaderboard()` y `logout()`; la carrera del PUT (`TransactionTestCase`) falló sin el arreglo en SQLite y en un PostgreSQL 16 temporal, donde `accounts progress friends` dio OK. 7 pruebas de pantalla con axe. La e2e de cuenta suma el borrado a 320 px con la cuenta que ya crea: la suite llega al tope de 10 registros por IP. E2e completa con candado: `128 passed`, antes y después de integrar `dev`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). La e2e completa quedaba roja: mi prueba creaba la cuenta 11.ª, recibía 429 y caía `ranking.e2e.ts`. Además, un PUT en vuelo daba 500, y lo jugado quedaba en el navegador para la próxima cuenta, con el nombre real de los certificados. Menores: ninguna prueba veía `logout()`, y al README le faltaban el bloqueo compartido y las filas de `django_session`. Todo arreglado en el segundo commit.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: `test-driven-development` (fija); `accessibility-review` (fija: axe, teclado, foco y 24 px); `accessibility-engineering` (de turno): con ella miré foco al abrir y al cerrar, Escape, el error ligado al campo y capturas a 390, 1280 y 320 px.
- Issues: Refs #181 (sigue abierto: lo que queda decide Benjamin)
- PR: #299
- Siguiente: de QA, `Workshops.test.tsx` «no tiene pasos…» falla 1 de cada 6 veces sola (el foco tras el primer Tab).

## Loop 178 · ISSUE · 2026-12-23
- Qué: el bloque visual (`Ctrl-v`) tiene `>` y `<` desde su columna, `J`, `gJ`, `S` y `R` con las líneas enteras, `gp` y `gP`, y los objetos de texto. `ip` con varias filas elegidas solo corre el cursor, `gv` tras `J` o tras cambiar varias líneas vuelve a lo que quedó, y `u` tras `2cc` deja el cursor en la segunda línea.
- Por qué: eran teclas que el bloque solo avisaba que no tenía. Con esto el bloque queda completo. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3478, backend: tests: 381`. 146 casos sacados de Vim 9.1 y unos 6000 al azar. Distinto a propósito: `<` con el borde a mitad de un carácter ancho lo borra en Vim, y aquí no. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): las comillas con varias filas elegidas, `Vipip` y `gv` tras `S`. Arreglados, con sus casos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: code-simplification (reserva): separó en dos ramas el cálculo de `>` y `<` y quitó una función de un solo uso. auth-and-authorization y cazar-bugs, saltadas con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #300
- Siguiente: de #240, guardar a medias la práctica y repasar por adelantado.

## Loop 180 · ISSUE · 2026-12-23
- Qué: `&`, `g&`, `:s`, `:&&` y `:sg` repiten la última sustitución, con cuenta y opciones, y `~` es el reemplazo anterior. `:sort` con `i`, `n` y `u`. Movimientos `go` y `gM`. `dv` y `dV`. `{` al principio y `}` al final no fallan, `:g` deja su patrón como lo último buscado y `:s` con `g` no cambia un vacío pegado a lo anterior.
- Por qué: `&` es la forma corta de repetir un `:s`, y aquí no hacía nada. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3631`. 51 casos sacados de Vim 9.1 y unos 8000 al azar. Queda fuera `d<C-v>` y `gm`; Vim recuerda que un `dv` anterior era inclusivo y lo aplica al `go` que sigue, y aquí no. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): repetir pisaba lo último buscado, `:sortu` ordenaba, `:s2` y `:si` no estaban, y un reemplazo con dos `~` crecía sin tope. Arreglados, con sus casos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna; click-path-audit, motion-foundations y postgres-patterns, saltadas con su motivo en el commit.
- Issues: #207 (sigue abierto)
- PR: #301
- Siguiente: de #207, las marcas de lo último cambiado (`[`, `]` y `.`) y la lista de saltos.

## Loop 179 · ISSUE · 2026-12-23
- Qué: la práctica (de una pista, de un mundo y el repaso rápido de un nivel) y repasar por adelantado se guardan a medias. Al recargar siguen en el mismo ejercicio, con la misma lista y los mismos errores, y el inicio las ofrece con «Seguir la partida» y su enlace. La práctica guarda su lugar y solo la retoma su enlace. Repasar por adelantado es de su día y cede ante el repaso de hoy. Ninguna de las dos pisa la partida a medias de un nivel, de un legendario ni de una prueba, y una práctica con un ejercicio que ya no está se olvida. El desafío sigue sin guardarse porque no tiene enlace propio (anotado en `docs/DISEÑO.md`).
- Por qué: issue #240, lo que faltaba según el comentario del Loop 160: práctica, desafío y repasar por adelantado.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3485`. `core/resume.test.ts` y `screens/ReanudarPractica.test.tsx` son nuevas: sin el cambio fallan 7 de 24. Cada prueba de la revisión se vio fallar al quitar su parte del código, en 5 mutaciones (5 de 5). Puerta tras la revisión: `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`, rojo de carga de `src/screens/Certification.test.tsx`, que pasó aislado. Después de integrar `origin/dev` (357bc5885): `verificar: VERDE (111 s)`. E2e completa con candado: `128 passed (3.0m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Sin bloqueos, y las trampas no funcionaron (XP doble, borrar errores, adelantado al día siguiente, legendario). Pidió pruebas que faltaban: la guarda de «Primero, el repaso de hoy» después de cargar las pistas, «Continuar» junto al repaso rápido del nivel que viene y `hard` al retomar. También pidió que la práctica no pisara un nivel ni una prueba guardados y que se borrara la práctica rota. Todo hecho, con su prueba. Revisó axe a 320 y 390 px y la e2e (128 passed).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (las pruebas se vieron fallar antes); cazar-bugs (de turno, para mirar el diff por persistencia, tiempo y dos pestañas); auth-and-authorization, saltada con su motivo en el commit.
- Issues: Refs #240 (sigue abierto: el desafío y la decisión de Reiniciar en el legendario)
- PR: #302
- Siguiente: de #240, guardar a medias el desafío. Necesita un enlace propio (o que la ruta del nivel lo retome) antes de poder guardarlo.

## Loop 181 · ISSUE · 2026-12-23
- Qué: `<C-o>` y `<C-i>` recorren la lista de saltos, con cuenta, en normal. En pantalla, Tab sigue saliendo del editor. La chuleta del Dojo suma estas teclas, `H M L`, `Ctrl+v` y `&`.
- Por qué: es la forma habitual de volver después de saltar, y aquí Ctrl+o abría un archivo en el navegador. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3683`. 52 casos sacados de Vim 9.1 y 2100 al azar. Queda: al deshacer un cambio en líneas separadas, los saltos de en medio van a la primera, y `r<C-i>` no vale por Tab. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): Ctrl+Shift+i y Ctrl+Shift+o quedaban tomados por el editor. Arreglado, con su prueba.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: teach (de turno): su idea de una hoja de referencia corta que se mantiene al día llevó a poner en la chuleta del Dojo las teclas que el editor ganó en estas iteraciones.
- Issues: #207 (sigue abierto)
- PR: #303
- Siguiente: de #207, las marcas `[`, `]` y `.` con `g;` y `g,`.

## Loop 183 · ISSUE · 2026-12-24
- Qué: el editor de Vim suma las marcas `.`, `[` y `]`, también en rangos de `:`, y `g;` y `g,` por la lista de cambios. La chuleta del Dojo suma `g;` y `g,`.
- Por qué: es como se vuelve a lo último editado o pegado. Issue #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3749`. 98 casos sacados de Vim 9.1 y unos 6000 al azar. Queda: tras deshacer con líneas iguales repetidas, `.` puede caer en otra fila, y `3J` en la última línea no anota el cambio. Puerta: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): `p` en visual dejaba las marcas en lo borrado, y `<<` sin sangría no contaba como cambio. Arreglados, con sus pruebas.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: testing-strategy (de turno): su orden de cubrir primero los bordes y los errores llevó a probar los límites de la lista de cambios (vacía, primera y última) y no solo las marcas.
- Issues: #207 (sigue abierto)
- PR: #304
- Siguiente: META: la prueba de borrar la cuenta que falla a ratos en la puerta.

## Loop 182 · ISSUE · 2026-12-24
- Qué: el desafío de una ronda limpia se guarda a medias, con su enlace `#desafio-<pista>--<nivel>`. Al aceptarlo, la barra pasa a ese enlace sin cambiar de pantalla (solo si quedó guardado) y la pestaña dice «Desafío: …». Recargar sigue en el mismo ejercicio, y el inicio lo ofrece con «Seguir la partida». Se guarda desde que se acepta. Una práctica no lo pisa, y él no pisa la partida a medias de otro nivel. Sin uno a medias, el enlace no arma otro y lleva al nivel. Si su nivel o un ejercicio ya no está, se olvida, también desde el inicio.
- Por qué: el «Siguiente» del Loop 179, de #240: era lo último que faltaba guardar a medias. Antes no tenía enlace por donde retomarlo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3696`. Sin el cambio fallaban 7 de 38 en `core/resume.test.ts`, `ui/ui.test.ts` y `screens/ReanudarDesafio.test.tsx` (nueva, con axe). La prueba que pide borrar en el inicio un desafío cuyo nivel ya no está falló sin ese arreglo. La e2e nueva de `nivel.e2e.ts` (ronda limpia, aceptar, recargar, seguir desde el inicio, salir) pasó 5 de 5 con `--repeat-each 5`. Puerta tras la revisión: `verificar: VERDE (113 s)`. E2e completa con candado: `129 passed (3.1m)`. Lo miré en Chromium a 320, 390 y 1280 px.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Nada bloqueante; las trampas no funcionaron (abrir el enlace a mano, dos pestañas, recargar). Pidió tres menores: un desafío con su nivel borrado quedaba ocupando el lugar hasta 24 h, el enlace se ponía aunque no se guardara (y decía «no quedó a medias») y la pestaña seguía con el nombre del nivel. Arreglados, con su prueba.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (fija: las pruebas se vieron fallar antes); accessibility-review (fija: axe, foco y 320 px); testing-strategy (reserva de turno: repartió las pruebas en lo guardado, la ruta, la pantalla y una e2e); teach, saltada con su motivo en el commit.
- Issues: Refs #240 (de lo pedido solo queda la decisión de Reiniciar en el modo legendario, que es del dueño)
- PR: #305

## Loop 184 · META · 2026-12-24
- Qué: las pruebas de pantalla llevan topes de tiempo más altos, en un solo lugar, y la de borrar la cuenta ya no depende de cuándo sale la subida inicial.
- Por qué: caían a ratos con la máquina ocupada y la puerta tenía que repetirlas aisladas; en el Loop 183 la línea base cayó por `DeleteAccount.test.tsx`.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3849, backend: tests: 391`. Con 12 procesos ocupando 4 núcleos, 155 pruebas de pantalla: 4 fallidas antes, 0 después. Queda: una pantalla que se ponga hasta 6 s más lenta ya no da rojo. Puerta: `verificar: VERDE`.
- Rinde: loop
- Revisión: subagente (`revisor-loop`): cuatro archivos conservaban esperas propias más cortas. Quitadas.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna de turno (security-review saltada: el cambio es de tiempos en pruebas).
- Issues: ninguno
- PR: #306
- Siguiente: QA: un enlace con un `%` de más deja la página en blanco.

## Loop 186 · QA · 2026-12-24
- Qué: un enlace con un `%` suelto abre la app; antes dejaba la página en blanco.
- Por qué: una invitación o un certificado se comparten por chat, donde el enlace puede llegar cortado o con algo pegado.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3857, backend: tests: 391`. En Chromium, con el build: `#%`, `#amigos-ABCDE23456%` y `#verificar-%F0%9F` daban página vacía y ahora abren; otros 22 enlaces raros (ids que no existen, `__proto__`, mundos fuera de rango) ya decían qué pasaba. Puerta: `verificar: VERDE`.
- Rinde: borde
- Revisión: subagente (`revisor-loop`): nada que bloquee; 160.424 enlaces válidos al azar dan lo mismo que antes. Anotó que `csrfToken` decodifica sin protección, con un valor que Django no produce.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: error-handling (de turno): su regla de tratar el error donde nace llevó a tolerar solo la parte que no se decodifica, y no a atrapar todo el cálculo de la ruta.
- Issues: ninguno
- PR: #319
- Siguiente: ISSUE #317: alto contraste en los ajustes de lectura.

## Loop 185 · ISSUE · 2026-12-24
- Qué: el editor de Vim suma `g?` (rot13) como operador: `g??`, `g?g?`, con cuenta, movimientos y objetos de texto, en visual y en el bloque, con `.` y `u`. La ñ y las vocales con tilde quedan como están, como en Vim. `docs/CONTENIDO.md` lo lista.
- Por qué: era una de las diferencias con Vim que quedaban en #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3857`. 53 casos sacados de Vim 9.1 con `loop.py vim --casos` en `engine.test.ts`: sin el cambio fallan todos. En 1500 casos al azar contra Vim, las 73 diferencias de `g?` son las mismas que da `g~` en los mismos casos (anteriores, anotadas en #207). Puerta tras integrar `origin/dev`: `verificar: VERDE (115 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada que bloquee; la refactorización con `changeCase` da lo mismo que `dev` en 1200 casos de `g~ gu gU ~`. Pidió dos menores: una fila (`<C-v>jlg?u`) que pasaba sin el cambio y nombrar `g?` en el comentario de `emptyDelete`. Hechas. Encontró tres diferencias anteriores, que quedan en #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (fija: la tabla se vio fallar antes); security-review (de turno): su punto de las operaciones caras con datos del usuario llevó a mirar que la cuenta de `g?` siga topada por `MAX_COUNT`, y lo está.
- Issues: Refs #207 (sigue abierto)
- PR: #320
- Siguiente: de #207, un operador de bloque que no cambia nada no deja su paso de deshacer (`op_tilde` guarda siempre).

## Loop 187 · ISSUE · 2026-12-24
- Qué: «Alto contraste» en los ajustes de lectura (según el sistema, sí o no): textos a 7:1 y bordes a 3:1, en claro y en oscuro.
- Por qué: issue #317; quien ve poco no tenía cómo pedir más contraste dentro de la app, y lo del sistema no se seguía.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3859, backend: tests: 391`. axe con `color-contrast-enhanced` en el build (inicio, perfil, mapa, lección, ejercicios y Vim), en los dos modos; con el ajuste en «No» falla. La primera puerta salió roja: la prueba del ícono de la pestaña leía también las tintas nuevas; corregida. Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada que bloquee; el nombre de los niveles bloqueados quedaba en 4,1:1 (axe no lo mide por `aria-disabled`) y el borde de las teclas en 1,4:1 en claro. Los dos arreglados, el primero con su comprobación en la e2e.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al segundo intento; revisión: subagente (opus) · high
- Skills: make-interfaces-feel-better (de turno): la opción elegida se nota por el grosor del borde y no solo por el color.
- Issues: #317
- PR: #321
- Siguiente: ISSUE #314: la línea de tiempo de lo completado en el perfil.

## Loop 189 · ISSUE · 2026-12-24
- Qué: «Días anteriores» en el reto de código: los de los últimos 30 días, cada uno con su enlace y su marca, sin XP ni racha.
- Por qué: issue #313; quien no jugó un día no podía volver a ese reto.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3920, backend: tests: 392`. e2e `retocodigo` en el build: uno de un día anterior queda marcado al recargar y la XP sigue en 0. Pruebas de la medianoche con la pantalla abierta, en los tres enlaces posibles. Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada que bloquee; encontró que pasada la medianoche «Ver el reto de hoy» seguía en el de ayer, que la fusión perdía el último día de un progreso viejo y que un enlace de otro año no lo decía. Los tres arreglados, con su prueba.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: accessibility (de turno): el área para tocar cada enlace de la lista pasa de los 24 px de la WCAG 2.2, y el estado va en texto y no solo en color.
- Issues: #313
- PR: #322
- Siguiente: ISSUE #311: el ejercicio de arreglar el error.

## Loop 188 · ISSUE · 2026-12-24
- Qué: «Lo que terminaste», la línea de tiempo del perfil: mundos terminados (el día de su último nivel jugado), jefes vencidos, talleres y labs, puzzles (con su tipo) y certificaciones, de lo más nuevo a lo más viejo, en un `<ol>` con `<time>`, de a 20 con «Ver más». Sale de una función pura, `core/timeline.ts`, y no agrega campos al progreso.
- Por qué: issue #314; el perfil no decía qué se terminó ni cuándo (`docs/replica/freecodecamp/features.csv`, `could`).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 391, frontend: tests: 3913`. `core/timeline.test.ts` falló sin el módulo; incluye un nivel saltado con la prueba y jugado después, que termina el mundo el día de `playedAt`. Con dos mutaciones, la prueba del huso (America/Santiago, 02:00 UTC) y la del orden por clave fallaron (`Tests 2 failed | 14 passed`), y volvieron a verde al restaurar. La nueva `e2e/estatico/lineadetiempo.e2e.ts` mira a 320 px con letra muy grande: sin desborde, «Ver más» con teclado y de 44 px, foco en lo nuevo y axe; a 195 px, nada sale de la card. Capturas en Chromium a 320, 1280 y 195 px. Tras integrar `origin/dev` (Loops 187 y 189): puerta `verificar: VERDE (126 s)` y la e2e completa `133 passed (3.1m)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): no bloqueó nada. Pidió seis cosas menores, todas hechas: una prueba del huso y un orden estable por clave, las dos con su prueba que falla sin el cambio; «N en total» en el título; «Ver más» que se parte con zoom; los textos de features.csv y recon.md; y el tipo del puzzle (`PUZZLE_KIND_NAMES` en `puzzles/catalog.ts`, atado por prueba al `name` de cada tipo).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: make-interfaces-feel-better (de turno): cifras de ancho fijo en las fechas, `text-wrap: pretty`, botón de 44 px y sin `transition: all`; test-driven-development; accessibility-review.
- Issues: #314
- PR: #323
- Siguiente: QA: a 195 px (320 px con zoom) y letra muy grande, «Tu semana» del perfil desborda la página (la página mide 296 px, lo vio la e2e de la línea de tiempo).

## Loop 190 · ISSUE · 2026-12-24
- Qué: ejercicio nuevo «Arregla el error» (`fix`): elegir la línea y escribirla corregida, con cuatro en Python y JavaScript.
- Por qué: issue #311; señalar un error no prueba que se sepa arreglar.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3929, backend: tests: 392`. Las 33 correcciones aceptadas se corrieron con Python y Node y dan lo que pide la consigna; el código con el error, no. e2e `arreglar` en el build, a 320 px y con axe. Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada que bloquee; encontró correcciones buenas que se marcaban como error, una consigna que admitía arreglar otra línea y Ctrl+número interceptado. Los tres arreglados. Queda: una app vieja abierta frente a un servidor con un tipo nuevo se queda sin ejercicio que contestar (ya pasaba con `trap`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: product-lens (de turno, reserva): su pregunta «cómo sabes que funciona» separó lo que mide cada ejercicio, y de ahí sale que acertar la línea y fallar la corrección tenga su propia respuesta. Saltada idempotency-and-side-effects: el cambio no escribe en ningún lado.
- Issues: #311
- PR: #324
- Siguiente: ISSUE #312: `fix` en cada mundo de cinco lenguajes.

## Loop 192 · ISSUE · 2026-12-24
- Qué: 25 ejercicios «Arregla el error»: uno en cada mundo de Python, JavaScript, TypeScript, Go y Rust (con los cuatro de #311, 29).
- Por qué: issue #312; el ejercicio existía, pero casi ningún nivel lo tenía.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3949, backend: tests: 393`. Un script corre cada fragmento con el error (falla o da otra cosa) y con cada corrección aceptada (da lo que pide la consigna): Python y Node, `tsc --strict`, `go run`, `rustc`. Dos variantes de JavaScript con `let` e `i = i + 1` se leyeron, no se corrieron. Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): cuatro ejercicios se podían arreglar en otra línea, la explicación del mutex de Go era falsa y faltaban formas buenas (`satisfies`, `defer mu.Unlock()`, `isinstance`). Todo arreglado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: performance-optimization (de turno): medir antes de decidir. Cada pista crece entre 0,5 y 1,7 KB comprimidos y se baja sola: no hay nada que optimizar.
- Issues: #312
- PR: #325
- Siguiente: ISSUE #316: una ronda de katas contra el reloj.

## Loop 193 · ISSUE · 2026-12-24
- Qué: una ronda de tres katas contra el reloj en Práctica, «Código», en JavaScript o Python, con la mejor marca de cada lenguaje en el dispositivo.
- Por qué: issue #316. Son dos fáciles y una media, no tres fáciles: el banco solo tiene tres fáciles y saldrían siempre las mismas.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3949, backend: tests: 393`. Pruebas de pantalla (la ronda entera, rendirse, la carga de Python que se detiene, falla o se corta), e2e `rondakatas` (2 passed) y capturas. Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): «Detener» perdía el foco y no se anunciaba, faltaban pruebas del reloj en las salidas anormales, y un texto ambiguo. Todo arreglado; escribir con el reloj detenido queda dicho en DISEÑO.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: cazar-bugs (de turno): por clase de error, sobre el reloj y lo guardado; las salidas anormales de una corrida son donde faltaban pruebas.
- Issues: #316
- PR: #326
- Siguiente: ISSUE #315: Ramas de Git, un puzzle con comandos.

## Loop 191 · ISSUE · 2026-12-24
- Qué: el editor de Vim suma `gn` y `gN` (copia de `current_search` de Vim, `frontend/src/vim/gn.ts`). En normal seleccionan la coincidencia, en visual agrandan la selección y con un operador la toman entera (`cgn` + `.` cambia una por una). Esc en visual deja como columna deseada la del cursor (`nv_esc`). `docs/CONTENIDO.md` los lista.
- Por qué: issue #207, de la lista que le sumó la tercera pasada de Falcon. Elegí entre los 8 pedidos libres con ICE; #311 lo tenía la otra corrida.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 392, frontend: tests: 3945`. En `engine.test.ts`, 76 filas sacadas de Vim 9.1 con `loop.py vim --casos`: sin el cambio fallan 72 y, sobre el primer commit, las 10 de la revisión. Al azar contra Vim: 1500 casos con patrones normales dan 7 diferencias, todas de un `d` que queda a medio escribir en Vim, con texto y cursor iguales. 800 con patrones de ancho cero dan 3, anteriores a este cambio (`n`/`N` y `d` en visual, en #207). 500 de visual con Esc y `j`/`k` dan 3 diferencias, contra 106 de `dev`, sin regresiones. `99999gN` con `/.` en 2000 líneas: 51 ms. Puerta tras la revisión: `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`; fue un rojo de carga, `src/screens/Workshops.test.tsx` pasó aislado. Puerta tras integrar `origin/dev`: `verificar: VERDE (122 s)`. `npx playwright test --trace off` completa, con flock: `137 passed (3.2m)`. En Chromium a 390 px, en «Vim libre», `/len<CR>gggn` muestra VISUAL sobre «len» y `cgnLENG<Esc>..` las cambia.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): nada bloqueante. Pidió dos arreglos, ya hechos con sus filas: `gn<Esc>j` no seguía la columna (Esc no ponía la columna deseada, y `v$<Esc>j` fallaba igual en `dev`), y `dvgn`/`dVgn` cambiaban la coincidencia. Menores, también hechos: `gN` costaba O(cuenta × coincidencias) (4 s), y `G$dgn2.` no repetía porque un `dgn` sin nada que borrar no quedaba para `.`. Lo de antes que encontró va a #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (fija: las filas se vieron fallar antes); product-lens (de turno, modo 4 ICE): elegir #207 entre los 8 pedidos; saltadas idempotency-and-side-effects y performance-optimization (no calzan con el motor de Vim).
- Issues: Refs #207 (sigue abierto)
- PR: #327
- Siguiente: de #207, `n`/`N` con una coincidencia de ancho cero en el salto de línea (`/$`, `?$`), como el `searchit` de Vim.

## Loop 194 · ISSUE · 2026-12-24
- Qué: «Ramas de Git», un puzzle de ocho retos que se resuelve escribiendo comandos hasta que el grafo de commits quede como el objetivo.
- Por qué: issue #315.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 3964, backend: tests: 393`. 300 secuencias (56 guardadas en la prueba) dan el mismo grafo que Git 2.43 (`generate-git.mjs`); e2e `ramas` (3 passed, a 320 px, con axe). Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), no bloqueó; 4 hallazgos y 7 menores, todos arreglados (`checkout HEAD` soltaba HEAD, `-m"…"` pegado se rechazaba, `-c` y `-b` no tomaban la palabra que sigue, `-` sin explicación), con 5 secuencias nuevas contra Git. Se deja a propósito que dé igual el orden de los padres de un merge.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: accessibility-engineering (de turno, reserva: auth-and-authorization no calza): su revisión visual con colores forzados encontró que el grafo podía quedar del color del fondo.
- Issues: #315
- PR: #328
- Siguiente: ISSUE #309: un taller y un lab de TypeScript.

## Loop 196 · ISSUE · 2026-12-24
- Qué: Talleres suma TypeScript, con un taller de 10 pasos («Manifiesto de carga») y un lab («Control de acoplamiento»), revisados con el compilador de verdad.
- Por qué: issue #309.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4159`. Cada paso falla con su partida y pasa con su solución; pantalla con axe; e2e `talleres` (8 passed). Puerta final: `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), no bloqueó; 5 hallazgos. Arreglados con su prueba: `// @ts-nocheck` y los campos `any` hacían pasar pasos mal tipados, un fragmento calzaba con el programa roto, y el revisor guardado se perdía a las dos actualizaciones. Se deja que `readonly Cargo[]` no valga por `Cargo[]`: el paso pide ese tipo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: plain-language (de turno): tres textos del taller, más cortos.
- Issues: #309
- PR: #329
- Siguiente: ISSUE #310: un taller y un lab de SQL.

## Loop 197 · ISSUE · 2026-12-24
- Qué: Talleres suma SQL (#310): el taller «La bodega en tablas» (10 pasos) y el lab «Horas de vuelo», sobre SQLite de verdad, en el worker del Misterio SQL. La certificación de SQL pide los dos, sin quitársela a quien ya la tiene.
- Por qué: SQL era la pista con más ejercicios sin un proyecto donde escribir un archivo entero que corra.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 4185, backend: tests: 393. Cada paso falla con su código de partida y pasa con su solución; una tabla sin clave primaria no pasa; pantalla con axe; e2e `talleres` y `misterio`: 19 en verde. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueaba; cuatro de cinco hallazgos arreglados con su prueba (clave primaria sin comprobar, el aviso de `PRAGMA foreign_keys`, `ON CONFLICT ROLLBACK`, SQLite que no carga mostrado como error del jugador). Queda que el paso del `UPDATE` mira el texto y acepta uno que no cambia nada si además se corrige el `INSERT`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: query-discipline (de turno): las consultas del taller nombran sus columnas y ninguna usa `SELECT *`; indexar la clave foránea no se agregó, porque con cuatro filas no se vería.
- Issues: #310
- PR: #330
- Siguiente: ISSUE #308: la pista de Java.

## Loop 195 · ISSUE · 2026-12-24
- Qué: C suma un cuarto mundo, «Bits, enums y archivos» (`bits-enums-y-archivos`): bits y máscaras, enum y switch, archivos con `fopen`/`fgets`/`fprintf`/`fclose`, y su jefe. Son 45 ejercicios con `feedback` y `lineFeedback` completos y 3 trampas (`&` por `&&`, un `case` sin `break` y el `NULL` de `fopen`). Lleva su `WORLD_SINCE` sin fecha en los tres archivos, y el README trae los totales recontados (153 mundos, 597 niveles, 6773 ejercicios, 78 trampas). Las pruebas de «todos los niveles» de `Certification.test.tsx` pasan de C a Go, que no tiene talleres ni mundos sin fecha.
- Por qué: issue #307.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4045`. Cada salida, aviso y caída se comprobó con gcc 13.3 y clang 18 (`-Wall -Wextra -std=c17`, a -O0 y -O2, con `-fsanitize=address,undefined` y `-fno-sanitize-recover=undefined` para lo indefinido). La primera puerta salió `ROJO (frontend: tests, backend: tests)`: las pruebas de la certificación usaban C, y las `vars` de las animaciones no venían en el orden de PostgreSQL. Arreglado. Guía del mundo mirada en Chromium a 390 px: los comentarios cortados se movieron. E2e completa con flock: `137 passed (3.2m)`, `141 passed (3.3m)` tras integrar `origin/dev`, y tras integrar el Loop 197 `1 failed, 141 passed`. La que falló fue `arreglar.e2e.ts` (la ronda «Dominar» de Python, nada de C), y sola pasó: `1 passed (9.0s)`. La primera puerta sobre lo integrado salió roja en `Workshops.test.tsx` (TypeScript, del Loop 196) con `Denied ID …/node_modules/typescript/lib/lib.decorators.d.ts?raw`. Fallaba igual en un worktree limpio de `origin/dev` con `node_modules` enlazado: Vite niega leer fuera de `server.fs.allow`, y el enlace lleva a `/home/claude/poliglota`. Con `typescript` copiado dentro del worktree pasa (9 passed), y la puerta quedó `verificar: VERDE`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): 3 arreglos y 4 menores, todos confirmados y hechos. `-fsanitize=undefined` avisa y sigue, no detiene (corregido también en la lección `comportamiento-indefinido`). Once `lineFeedback` dejaban encontrar la línea mala por descarte. «Un enum es un int» no es exacto: con gcc y clang la variable es unsigned. Los menores: el feedback del 4 en XXL, un código en línea que desbordaba a 320 px y dos comentarios largos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (puerta roja por la certificación de C); revisión: subagente (opus) · high
- Skills: design-critique (de turno): la guía del mundo a 390 px, que dejó los comentarios fuera de la caja; auth-and-authorization saltada (contenido, sin cuentas ni claves).
- Issues: #307
- PR: #331
- Siguiente: META: el modo paralelo (LOOP.md §3) enlaza `node_modules`, y así la prueba de TypeScript de `Workshops.test.tsx` sale roja (`Denied ID`): `loop/entorno.sh` o `server.fs.allow` (archivo de la puerta) tienen que dejar leer la ruta real. CONTENIDO: C, los punteros a función con `qsort`, que quedaron fuera de #307 para no meter dos ideas en un nivel. El mundo nuevo tiene menos ejercicios `input` que los mundos 1 a 3. Unos 200 `lineFeedback` del repo usan «el problema es…» y dejan encontrar la línea mala por descarte.

## Loop 198 · ISSUE · 2026-12-24
- Qué: una pista de Java (#308): «Fundamentos» y «Clases y objetos», 8 niveles con sus jefes, 90 ejercicios y 6 trampas con los errores clásicos (`==` entre String, división entera, `NullPointerException`). Totales del README al día (venían atrasados en 29 ejercicios).
- Por qué: Java es el lenguaje de los primeros ramos de informática en Latinoamérica, y el primero de la lista de pistas pendientes.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4211. Cada programa se compiló y corrió con OpenJDK 21.0.13. Pruebas de contenido y puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueaba; seis hallazgos, los seis arreglados (un `fix` que aceptaba algo que no compila, dos `order` con más de un orden válido, `HashMap.get` sin enseñar, dos variantes de un `fix` y `DISEÑO.md`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: typescript-patterns (de turno): leída; el cambio de TypeScript son dos líneas de datos ya tipados y no pidió nada.
- Issues: #308
- PR: #332
- Siguiente: JUEGO: el código se dibuja sin ligaduras en toda la app.

## Loop 200 · ISSUE · 2026-12-24
- Qué: el editor entiende varios comandos en una línea de `:` separados con `|`, y suma `:left`, `:center`, `:right`, `:undo` y `:redo`. En `:g`, un `:s` sin coincidencia ya no corta.
- Por qué: issue #207: `:s/a/b/|w` es de lo más escrito en Vim y aquí daba error.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 190, frontend: tests: 4215, backend: tests: 393. Los casos de la tabla salen de Vim 9.1; sin el cambio fallan 90. Tras la revisión, 399 casos más con `:normal u`, `:g` y tabuladores: quedan 8 distintos, todos por `<C-r><CR>` escrito en la línea de comandos. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueaba; cinco hallazgos, los cinco arreglados con su prueba donde cabía (`:d|norm u`, dos casos que no probaban `@:`, tabulador en `:center` y `:right`, `:und`, un comentario suelto).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ux-copy (de turno): leída; sirve para los mensajes de error, y el cambio no agrega ninguno.
- Issues: #207
- PR: #333
- Siguiente: ISSUE #207: direcciones con patrón (`:/a/,/b/d`). Falta `@:`.

## Loop 202 · TERMINAR · 2026-12-24
- Qué: rescate de `loop/199`, una iteración de REPARAR cuya corrida (2026-12-24, reclamo de las 03:17Z) se cortó después de empujar el cambio, sin PR. En el modo paralelo (LOOP.md §3) el worktree enlaza `frontend/node_modules`, y Vite negaba lo que se importa con `?raw` desde su destino real (`server.fs.allow: ['..']`): ahora `fsAllow` (`frontend/src/fsAllow.ts`) suma ese destino, y nada más del checkout principal. Las e2e esperan dos cuadros antes de axe, para que llegue el `tabindex` que la app pone a lo que desborda. En el rescate, por la revisión, `fsAllow` devuelve la raíz real y hay dos casos más (enlace dentro del repo, checkout bajo un enlace). Anoté `loop/199 8364d12 RECUPERADO` en `loop/VEREDICTOS.md`.
- Por qué: el parte dio TERMINAR (`loop/199` [REPARAR] y `loop/201` [issue #207] varadas); tomé la primera. El turno de la rotación fue un relevo de otra cuenta.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4343`.
  - En un worktree desde `dev` con `node_modules` enlazado, `npx vitest run src/screens/Workshops.test.tsx` → `Test Files  1 failed (1)`, `Denied ID …/node_modules/typescript/lib/lib.decorators.d.ts?raw`; con el rescate → `Tests  10 passed (10)`.
  - `npx vitest run src/fsAllow.test.ts` → `Tests  5 passed (5)`; con el `fsAllow.ts` anterior → `1 failed | 4 passed (5)` (el checkout bajo un enlace).
  - Puerta: `verificar: VERDE (217 s)` y, tras la revisión, `verificar: VERDE (184 s)`, las dos `PUERTA VERDE · sello guardado` (aviso de Frontera por `vite.config.ts`, con su línea en `e33f487`).
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`, worktree propio enlazado). Sin bloqueos; confirmó que `/@fs` sirve el `node_modules` principal y da 403 a sus fuentes, su `.git` y `/etc/passwd`. Arreglado en el rescate: la raíz real y los casos que faltaban. Queda: la espera de dos cuadros es una heurística (40 de 40 vueltas); esperar la condición sería determinista.
- Modelos: contexto, puerta y cierre: comando; TERMINAR/REPARAR: la sesión (opus) · high, al primer intento no (dos casos tras la revisión); revisión: subagente (opus) · high
- Skills: accessibility (skill de turno de skillsf99: la espera antes de axe no salta reglas; nada que cambiar); `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: sin pedidos
- PR: #334
- Siguiente: que las e2e esperen la condición (ningún bloque desbordado sin `tabindex`, con tope) en vez de dos cuadros

## Loop 203 · TERMINAR · 2026-12-24
- Qué: rescate de `loop/201`, una iteración de ISSUE (#207) cuya corrida (2026-12-24, reclamo de las 03:59Z) se cortó después de empujar el cambio, sin PR. La línea de `:` acepta direcciones con patrón (`:/x/d`, `:?x?`, `:/a/,/b/d`, encadenadas como `:/ana//dos/d`) y `N;M`, y `@:` repite la última línea de `:`. En el rescate, por la revisión y comparado con Vim 9.1: `@:` guarda la línea aunque un comando suyo falle (`:d|nada|d`), `@:` sin línea antes falla (E30) y corta la macro o el `:normal`, y hay un caso para la línea de `:` que corre desde una macro. Anoté `loop/201 fa4b303 RECUPERADO` en `loop/VEREDICTOS.md`.
- Por qué: el parte dio TERMINAR (`loop/201` [issue #207] varada); toma el «Siguiente» del Loop 200. El turno de la rotación fue un relevo de otra cuenta.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4348`.
  - Con lo de `loop/201`: `verificar: VERDE (159 s)`, `PUERTA VERDE · sello guardado`.
  - `loop.py vim` (Vim 9.1) desde [0,0]: `:d|nada|d<CR>j@:` → `  dos\ncuatro b/c\n  cinco dos\nfin` [1,0]; `:norm @:x<CR>` → sin cambios [0,0]; `qaj@:xq@a` → `uno ana\n dos\ntres ana…` [2,0]; `qa:d<CR>q:s/a/X/<CR>@aj@:` → `tres ana\ncuXtro b/c…` [1,0].
  - `npx vitest run src/vim/engine.test.ts` → `Tests  1955 passed (1955)`; con el `engine.ts` de `loop/201` → `5 failed | 1950 passed`; sin `this.depth === 0` → `1 failed | 1954 passed`.
  - Puerta: `verificar: VERDE (152 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 110 casos comparados con Vim 9.1). Arreglados: `@:` tras una línea que falló (y su prueba), `@:` sin línea, la condición de macro sin prueba, la prueba de la recursión marcada como frontera (Vim no termina). Quedan: una búsqueda después de un desplazamiento (`:/ana/+/dos/d`) y el rango al revés, que el motor intercambia callado (dentro de `:g` borra de más: `:g/dos/;/ana/d`), que viene de `dev`.
- Modelos: contexto, puerta y cierre: comando; TERMINAR/ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: cazar-bugs (de turno): los casos de borde de `@:` y de las direcciones; make-interfaces-feel-better saltada (sin pantalla). `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #335
- Siguiente: VIM: un rango al revés dentro de `:g` no se ejecuta, como Vim (`:g/dos/;/ana/d`, `:g/cinco/.,1d`), y una búsqueda después de un desplazamiento en una dirección (`:/ana/+/dos/d`)

## Loop 204 · ISSUE · 2026-12-24
- Qué: dentro de `:g`, un rango al revés (`:g/dos/;/ana/d`, `:g/cinco/.,1d`) falla y corta el `:g`, como Vim, en vez de darse vuelta y borrar de más. Las direcciones se leen en vueltas, como `get_address`: otro patrón después de un desplazamiento busca desde ahí (`:/ana/+/dos/d`), un número solo vale por `+número` (`:.2d`), se aceptan espacios (`:/ana/ +1d`) y el desplazamiento pegado al patrón queda dentro del archivo (`:/dos/-3d`). Un rango solo va a su segunda dirección (`:5,2`), y si un `:s` cambió algo en el `:g`, el cursor termina en el primer no blanco (`global_need_beginline`), con `:s` en la columna 0 mientras corre.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 203. El turno de la rotación fue un relevo de otra cuenta.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4436`.
  - `loop.py vim --casos` (Vim 9.1) contra el motor, unos 160 casos de direcciones y `:g`: todos iguales salvo cuatro con un tabulador en la línea de `:` (en Vim el Tab completa: límite del arnés).
  - `npx vitest run src/vim/engine.test.ts`: 32 casos nuevos; con el `engine.ts` de `dev`, `22 failed | 1956 passed (1978)`, y con el del primer commit, `8 failed | 1979 passed (1987)`; con el cambio, `Tests  2000 passed (2000)` en `src/vim/`.
  - Puerta: `verificar: VERDE (151 s)` y, tras la revisión, `verificar: VERDE (159 s)`, las dos `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 200 casos comparados con Vim 9.1). Sin bloqueos. Arreglados: la regresión de `:g/uno/.,/dos/-2d` (el desplazamiento de la búsqueda no se recortaba), el patrón tras una dirección por encima de la primera línea, `:s` con `n` en `:g` y la columna 0 de `:s` en `:g`. Quedan, de `dev`: `:-9` salta a la primera línea en vez de fallar (E16) y `:2, 4d` con un espacio después de la coma no hace nada.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: plain-language (de turno): el mensaje del error dice qué hacer («pon primero la línea de más arriba»). `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #336
- Siguiente: VIM: `:-9` falla con E16 sin mover el cursor, y `:2, 4d` acepta el espacio después de la coma, como Vim

## Loop 205 · ISSUE · 2026-12-24
- Qué: `:-9` (un rango solo cuya segunda dirección cae antes de la línea 0) falla con E16 sin mover el cursor, como Vim (`:2,-9` también; `:-9,2` va a la 2). Las direcciones saltan los espacios de delante, como `get_address`: `:2, 4d`, `:2 , 4d`, `:1;  +1d`. `;` deja el cursor en su dirección, dentro del archivo, aunque después algo falle (`:2;-9`), y si cayó antes de la primera línea lo que sigue se cuenta desde ahí (`:-9;+2` falla, `:-9;+12` va a la última, un patrón empieza en la primera).
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 204.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4468`.
  - `loop.py vim --casos` (Vim 9.1) contra el motor, 700 casos de direcciones al azar: `dev` 150 diferencias, la rama 30, todas de límites sabidos (`>` con tabs en el Vim crudo, el aviso de un rango al revés fuera de `:g`, una tecla que se come un aviso).
  - `npx vitest run src/vim/engine.test.ts`: 30 casos nuevos, `Tests  2015 passed (2015)`; con el `engine.ts` de `dev` fallan 20 (lo midió el revisor).
  - Puerta: `verificar: VERDE (164 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, 28 casos de la prueba y 60 propios contra Vim 9.1: 58 iguales, 2 del arnés). Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: idempotency-and-side-effects (de turno): que el estado nuevo de `;` no quede para la línea de `:` siguiente ni al repetir con `@:`, con dos casos; testing-strategy y auth-and-authorization saltadas. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #337
- Siguiente: VIM: fuera de `:g`, un rango al revés pregunta si se da vuelta (la tecla siguiente es la respuesta), como Vim

## Loop 206 · ISSUE · 2026-12-24
- Qué: fuera de `:g`, un rango al revés de la línea de `:` (`:4,2d`) pregunta «¿lo doy vuelta? (y/n)», como `ask_yesno` de Vim, y la tecla siguiente responde, también la de una macro o la de `@:`. `y` lo da vuelta y sigue con lo que va después del `|`; `n`, Esc y Ctrl-c no hacen nada (tampoco lo de después del `|`); otra tecla se come y se vuelve a preguntar. La respuesta corta el deshacer (`:1d|3,1d<CR>yu` deshace solo lo segundo). Pregunta antes de mirar si las líneas existen (`:9,2d` da E16 después del `y`) y no por un comando que no existe (`:4,2foo`). Un `:normal` sin teclas responde que no, y `<C-o>` en insertar vuelve a escribir después de la respuesta.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 205. Turno de la rotación, sesión 2 de 5.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4496`.
  - `loop.py vim --casos` (Vim 9.1) con 150 casos al azar (rangos al revés × comandos × respuestas): 140 que terminan; el motor de `dev` da 82 de 140 iguales y la rama 137 de 140. Las 3 que quedan son `:ri` con tabuladores del Vim crudo (límite del arnés).
  - `npx vitest run src/vim/engine.test.ts`: 35 casos nuevos; con el `engine.ts` de `dev`, `19 failed | 2028 passed (2047)`; con el cambio, `Tests  2062 passed (2062)` en `src/vim/`. Sin la guarda de `afterCtrlO`, la prueba de `<C-o>` falla.
  - Puerta: `verificar: VERDE (183 s)` y, tras la revisión, `verificar: VERDE (160 s)`, las dos `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, 188 casos contra Vim 9.1: todos los de la pregunta iguales). Sin bloqueos. Arreglado: pruebas para `<C-o>` y `:sort`, y `YNy` (pasaba sin el cambio) por `3Ny`; la `q` grabada queda dicha como fidelidad. Quedan, de `dev`: `:4,2u`, `:4,2p` (Vim pregunta; el motor no tiene `:undo N` ni `:print`), `:2,4noh|1d` (Vim da E481), `:2,4s/a/X/|1d<CR>u` (cursor), y el `@` de un registro por líneas no termina en Enter. `vimGoalReached` no ve la pregunta abierta (ninguna semilla usa un rango al revés).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (pruebas tras la revisión); revisión: subagente (opus) · high
- Skills: product-lens (de turno): quién ve la pregunta (la barra del editor ya muestra `message`), nada que cambiar; accessibility-engineering y click-path-audit saltadas. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #338
- Siguiente: VIM: el `@` de un registro por líneas termina cada línea en Enter, como Vim (`"ayy@a`)

## Loop 207 · ISSUE · 2026-12-24
- Qué: `@` con un registro escrito con `y` o `d` corre su texto como `do_execreg` de Vim: cada salto de línea es un `<NL>` (`<C-j>`), y un registro por líneas termina cada línea en uno, también la última (`"ayy@a` corre la línea y baja). `<C-j>` baja como `j` en normal, visual y con un operador (`d<C-j>`), y es Enter en insertar, en reemplazar y en la línea de `:` o de búsqueda. El texto del registro se tipea carácter por carácter (un emoji, una tecla): «<C-j>» escrito en la línea son cinco letras, no una tecla.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 206. Turno de la rotación (relevo de la cuenta principal), sesión 2 de 5.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4530`.
  - `loop.py vim --casos` (Vim 9.1): 24 casos a mano, `dev` 21 diferencias y la rama 0; 200 al azar (líneas de comandos × `"ayy@a`, `"a2yy@a`, `vj"ay@a`, `@@`, `u`…) con `--set ai`: `dev` 149 diferencias y la rama 8, todas de antes (`.` sin cambio previo no corta la macro, la columna tras Esc con sangría automática, `pendiente` del arnés).
  - `npx vitest run src/vim/engine.test.ts -t "C-j"`: con el `engine.ts` de `dev`, `2 failed | 2049 skipped`; con el cambio, `Tests  2064 passed (2064)` en `src/vim/`.
  - Puerta: `verificar: VERDE (162 s)` y, tras la revisión, `verificar: VERDE (204 s)`, las dos `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 90 casos contra Vim 9.1). Sin bloqueos. Arreglado: el texto del registro se leía como notación (`<C-j>` escrito en la línea se volvía tecla), lo que también quita el caso de `:<C-r>` con el salto. Quedan, de `dev`: `i<C-v><C-j>` parte la línea (Vim inserta NUL), `r<CR>` no parte la línea, `@.` no hace nada, `.` sin cambio previo no corta la macro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: error-handling (de turno): nada que cambiar en el diff; dejó anotado que `.` sin cambio previo calla en vez de fallar. security-review y migration-safety saltadas. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #339
- Siguiente: VIM: `.` sin un cambio antes falla y corta la macro, y `r<CR>` parte la línea, como Vim

## Loop 208 · ISSUE · 2026-12-24
- Qué: `r<CR>` y `r<C-j>` cambian los caracteres por un solo salto de línea, como `nv_replace` de Vim: con la sangría de la línea (que el motor pone siempre, como `autoindent`), sin ella si no queda nada después, en un solo paso de deshacer, con `.` y en macros; `` `] `` y la marca `^` de `gi` quedan después de la sangría. Antes el parser rechazaba `r<CR>` y no hacía nada. `.` sin un cambio que repetir falla, como `start_redo`: corta la macro (`"ay$j@a` con «.x» ya no borra), pero lo tecleado después sigue.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 207. Turno de la rotación (relevo de la cuenta principal), sesión 5 de 5.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4532`.
  - `loop.py vim … --set ai` (Vim 9.1): 30 casos a mano antes del cambio y 11 más después (rehacer, `<C-o>`, `ggr<CR>`, `J`, `:s`, marcas); todos iguales salvo `v…r<CR>`, de antes (abajo).
  - `npx vitest run src/vim/engine.test.ts -t "r<CR> parte"`: con el `engine.ts` de `dev`, los 3 `it` nuevos fallan; con el cambio, `Tests  2067 passed (2067)` en `src/vim/`.
  - Puerta: `verificar: VERDE (169 s)` y, tras la revisión, `verificar: VERDE (170 s)`, las dos `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 100 casos contra Vim 9.1). Sin bloqueos. Arreglado: la marca `^` (`gi`, `` `^ ``) y `` `] `` tras `r<CR>` con sangría. Quedan: con sangría y un solo carácter ASCII después del corte, Vim deja el cursor en la sangría y el motor una columna antes (rareza de la salida de `edit()`); `r<C-m>` e `i<C-m>` no parten la línea (el motor no lee `C-m` como Enter); `v…r<CR>` en visual no hace nada (Vim pone `\r` literales). Todo de antes o fuera de este cambio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: performance-optimization (de turno): nada que cambiar, el cambio es O(largo de la línea) por tecla y la skill pide no optimizar sin medida. plain-language y design-critique saltadas. `.claude/skills/engineering-code-review/SKILL.md` la leyó el revisor.
- Issues: #207
- PR: #340
- Siguiente: VIM: `<C-m>` es Enter (en insertar, en `:` y en `r<C-m>`), como Vim

## Loop 209 · ISSUE · 2026-12-24
- Qué: Ctrl+m vale por Enter y Ctrl+h por Backspace en todos los modos (`r<C-m>` parte la línea, `:2<C-m>` corre el comando), y `<C-i>` es Tab al insertar y al reemplazar. `<C-j>`, que el motor ya entendía, llega desde el teclado (`VimEditor`). Con Ctrl+Shift, `h`, `i`, `j`, `m` y `o` quedan para el navegador.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 208. Sesión con dos iteraciones en paralelo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 111 casos; `dev` da 14 iguales y la rama 103. Los 8 que quedan son de antes: el Tab inserta siempre 4 espacios y no hasta la parada siguiente. Otros 1200 al azar de teclas comunes: 1197 iguales, los 3 distintos de antes (`>` en líneas con tabulador).
  - `npx vitest run src/vim`: con las fuentes de `dev`, las 2 pruebas nuevas fallan; con el cambio, `2069 passed`.
  - Puerta: `verificar: VERDE (336 s)`, `PUERTA VERDE · sello guardado` (con otra puerta a la vez).
- Rinde: producto
- Revisión: subagente (ojos frescos, casos contra Vim 9.1). Sin bloqueos. Dos menores de redacción quedan para la próxima iteración de Vim: el título de la prueba dice «en todos los modos» y `<C-i>` es solo al insertar; `CONTENIDO.md` no dice que Ctrl+i tecleado sigue siendo del navegador. Quedan, de `dev`: `r<C-h>`, `lr<C-i>`, `:s/b/x<C-i>/`, `/b<C-i>c`, `:normal A<C-i>` y `g<C-h>`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus)
- Skills: motion-foundations (de turno): nada que cambiar, no se agregó ningún efecto. postgres-patterns saltada (el cambio no toca la base).
- Issues: #207
- PR: #341
- Siguiente: VIM: `\u \U \l \L \e \E` en el reemplazo de `:s`, como Vim

## Loop 210 · JUEGO · 2026-12-24
- Qué: la misión difícil de aciertos seguidos pide 10 y no 12, lo que cabe en una sesión de práctica entera. `SESSION_SIZE` pasa de `Sessions.tsx` a `core/rounds.ts`, y la prueba compara la meta con ese tamaño.
- Por qué: el parte dio JUEGO con #207 tomado por la otra corrida. Una ronda normal trae 9 o 10 ejercicios: con 12 había que jugar un jefe o un examen, y quien todavía no llega a uno no podía cumplir las tres misiones del día.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Recorrido de los 365 días de 2027: 43 pedían la difícil.
  - `npx vitest run src/core/quests.test.ts`: con 12, la prueba nueva falla (2027-01-03); con 10, `31 passed`.
  - Puerta: la primera, `PUERTA VERDE` con un rojo de carga, `src/puzzles/fabrica/Fabrica.test.tsx`, que pasó aislado (corría otra puerta a la vez); tras la revisión y traer `dev`, `verificar: VERDE (206 s)`, `PUERTA VERDE · sello guardado`, sin repetidos.
- Rinde: producto
- Revisión: subagente (ojos frescos). Sin bloqueos. Arreglado: el comentario de la meta también nombra el examen. Quedan dichos: una misión ya guardada con 12 sigue así ese día, y 17 de los 155 jefes tampoco llegan a 12.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus)
- Skills: cazar-bugs (de turno): su clase «bordes» llevó a comparar cada meta con lo que cabe en una ronda. motion-foundations saltada (ya usada en el Loop 209).
- Issues: sin pedidos
- PR: #342

## Loop 211 · ISSUE · 2026-12-24
- Qué: `\u`, `\l`, `\U`, `\L` y `\e` (o `\E`) en el reemplazo de `:s`, como `vim_regsub_both`: los dos primeros cambian el carácter que sigue y mandan sobre `\U` y `\L`, que valen hasta `\e`; cada coincidencia parte de cero. Antes la letra se escribía tal cual («uuno»). También, los dos menores de redacción que dejó la revisión del Loop 209.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 209.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 424 casos (24 a mano y 400 al azar de patrones × reemplazos × `g`): `dev` 120 iguales, la rama 424. Tres más tras la revisión, iguales.
  - `npx vitest run src/vim`: `2070 passed`; con el `pattern.ts` de `dev`, la prueba nueva falla.
  - Puerta, tras la revisión y traer `dev`: `PUERTA VERDE · sello guardado` con un rojo de carga, `src/screens/profile/DeleteAccount.test.tsx`, que pasó aislado (corría la revisión de otra rama a la vez).
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, 940 casos contra Vim 9.1). Sin bloqueos. Arreglado: la frase de Ctrl+i, un comentario y tres casos más en la prueba. Quedan: `\\` justo antes del delimitador rompe `:s` (de `dev`), `İ` con `\L`, y `\=`, `\v`, `\%V` y `\n` en el patrón, que el motor no tiene.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: product-lens (de turno, desde la reserva): ¿para quién es?; quedó nombrado en `CONTENIDO.md` y no se agregó un nivel. auth-and-authorization saltada (no toca cuentas).
- Issues: #207
- PR: #343
- Siguiente: VIM: `:s/a\\/b/` termina el patrón después de la barra escapada, como Vim

## Loop 212 · VIM · 2026-12-24
- Qué: una macro se graba en el mismo registro que usan `y` y `p`, como texto (Esc es `\x1b`, Enter `\r`, Backspace `<80>kb`), igual que `stuff_reg` de Vim: `"ap` la pega, se corrige, `0"ay$` la copia de vuelta y `@a` corre la corregida. `qA` le agrega, copiar en `"a` la reemplaza, se graba también en `"0` a `"9`, y `@A` y `"Ap` leen `a`. `<C-r>a` la corre como si se tecleara hasta el primer comando que falla. Una tecla que no completa ningún comando (`dq`) corta la macro. En pantalla un carácter de control se ve como en Vim (`^[`), ocupa sus dos columnas, y el lector de pantalla lo nombra.
- Por qué: el parte dio VIM con #207 tomado por la otra corrida. Pegar y corregir una macro es la manera habitual de arreglarla, y aquí `"ap` no pegaba nada.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 921 casos (21 a mano y 900 al azar: grabar, pegar, agregar, corregir, correr). `dev` da 406 iguales; la rama, 849 de 887 que se pueden comparar. Los 38 que quedan son de antes (una cuenta sobre `J` con `!`, lo que Vim descarta al fallar `p` sin registro) o teclas que quedan esperando.
  - 1200 casos al azar de teclas comunes: 1197 iguales, los mismos 3 distintos que `dev`.
  - `npx vitest run src/vim`: `2074 passed`; con el `engine.ts` de `dev`, las 3 pruebas nuevas de la primera vuelta fallan.
  - Puerta: la primera, `PUERTA VERDE · sello guardado`; tras la revisión, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unas 230 secuencias contra Vim 9.1). Dos bloqueos, arreglados con su prueba: `qad<Esc>xq@a` se cortaba en el Esc, y un registro que se trae a sí mismo con `<C-r>` desbordaba la pila. Arreglado también: `<C-r>a` seguía después de un comando que falla, `"Ap` y `""` cuando apunta al registro grabado. Quedan: `<C-h>` grabado se pega como `<80>kb` y no `^H`, en visual una tecla inválida no corta la macro, `<C-r>a` en la línea de `:`, y `]<Esc>`.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (los dos bloqueos); revisión: subagente (opus) · high
- Skills: accessibility-engineering (de turno): el carácter de control pegado no se anunciaba; ahora se nombra `^[`, y el color no es la única señal.
- Issues: #207
- PR: #344
- Siguiente: VIM: `<C-r>{registro}` y `<C-w>` en la línea de `:` y de búsqueda, como Vim

## Loop 213 · ISSUE · 2026-12-24
- Qué: el patrón y el reemplazo de `:s`, y el patrón de `:g`, terminan donde termina en Vim (`skip_regexp`): `\\` antes del delimitador es una barra (`:s/a/x\\/g` escribía «x/g»), el delimitador dentro de `[]` es un carácter más (`:s/[/]/-/`, `:g/[/]/d`), y el patrón conserva sus barras (en `:s+a\+b+x+`, `\+` es «uno o más»). Un `]` al principio de `[]` es literal. En una dirección (`:/[/]b/d`) Vim no mira los `[]`, y el motor tampoco. Un patrón que no compila en `:s` o `:g` corta lo que sigue al `|`.
- Por qué: el parte dio ISSUE (#207); toma el «Siguiente» del Loop 211.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 135 casos de `:`, 131 iguales; los 4 que quedan son `[[:alpha:]]`, que el motor no traduce, y `n` después de una dirección que falla. Con búsquedas incluidas, `dev` daba 86 iguales de 174 (faltan los `/patrón/e`, que el motor no tiene).
  - 1200 casos al azar de teclas comunes: 1197 iguales, los mismos 3 distintos que `dev`.
  - `npx vitest run src/vim`: `2075 passed`; con el `engine.ts` y el `pattern.ts` de `dev`, la prueba nueva falla.
  - Puerta, tras la revisión y traer `dev`: `verificar: VERDE (227 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, 5878 casos contra Vim 9.1, casi todos al azar). Sin bloqueos. Arreglado: un patrón inválido no cortaba lo que sigue al `|`, `\?` dentro de `[]` y `[:backspace:]`. Quedan: `\` y las clases con nombre dentro de `[]` se traducen distinto (`[\/]`, `[[:alpha:]]`), y `^` a mitad del patrón.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: code-simplification (de turno): el corte de un patrón estaba escrito de tres maneras; queda una función por cada regla de Vim.
- Issues: #207
- PR: #345
- Siguiente: VIM: lo que va dentro de `[]` como en Vim (`[[:alpha:]]`, `[\/]`), y el desplazamiento de una búsqueda (`/patrón/e`, `/patrón/+1`)

## Loop 214 · CONTENIDO · 2026-12-24
- Qué: valen respuestas correctas que la app marcaba como error en Go (`float32`), Rust (`to_string`, `to_owned`, `2f64`, `or_insert_with(|| 0)`, `"…".into()`, `.ok().unwrap_or(0)`, `if let Ok(v)`), Java (campo `public` o `protected`, `i = i + 1`) y Python (`set([])`). El `order` de goroutines de Go, que tenía dos órdenes buenos, dice cuál pide y por qué; su clave del repaso pasa a la nueva en `renamedKeys.ts`.
- Por qué: el parte dio CONTENIDO con #207 tomado por la otra corrida. Marcar como error una respuesta que compila y hace lo pedido enseña algo falso.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - El código de unos 900 ejercicios con salida, corrido: calzan python 230/245, javascript 146/155, typescript 158/174, go 162/206, rust 203/224, bash 51/87 y c 68/93. Lo que no calza se miró: es el formato de la opción, archivos u objetos que el ejercicio supone o límites del arnés; ninguna respuesta equivocada.
  - Cada `order` con dos líneas vecinas cambiadas: solo el de goroutines daba otro orden de verdad bueno.
  - `npx vitest run src/content src/core`: `658 passed`; con las semillas de `dev`, 2 pruebas fallan. Tras la revisión, `src/content`: `120 passed`.
  - Puerta: `PUERTA VERDE · sello guardado` (la primera quedó sin sello porque se editó mientras corría).
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio). Un bloqueo, arreglado con su prueba: `private` en Java se aceptaba porque se había probado con una clase local, y desde otra clase no compila. Menores: la explicación de goroutines, arreglada; `2F64` pasa porque la comparación no mira mayúsculas, y queda así.
- Modelos: principal Opus 5.6; revisión Opus.
- Skills: iteracion; de turno, error-handling (sus casos de `Result` llevaron a mirar los `fix` de errores: `.ok().unwrap_or(0)` también vale).
- Issues: sin pedidos
- PR: #346

## Loop 215 · ISSUE · 2026-12-24
- Qué: las búsquedas llevan desplazamiento, como `do_search` de Vim: `/x/e` (al final de lo encontrado), `s±N` y `b±N` (desde el principio), `/x/+N` (líneas), con `n`, `N`, operadores (`e` incluye la letra; un desplazamiento de líneas toma líneas enteras), visual, macros y `.`. `//` lo quita, `/<CR>` lo conserva, `:s` y `:g` no lo tocan y `:/x/+1` lo deja. `/x/;/y/` encadena. `docs/CONTENIDO.md` lo cuenta con ejemplos.
- Por qué: #207. `/x/e` buscaba el texto «x/e», y `d/x/e` es la manera directa de borrar hasta el final de algo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1), 1500 al azar con desplazamientos: `dev` da 641 iguales; la rama, 1407 en la primera vuelta. De los 1097 con patrones que encuentran algo, 1090 iguales. Los demás: `e` sobre un encuentro vacío (`^`, `$`, `x*`), una cuenta con operador delante de `?x?+1`, y `n` después de una cadena de dos direcciones.
  - 1200 casos al azar de teclas comunes: 1197 iguales, los mismos 3 distintos que `dev`.
  - `npx vitest run src/vim`: `2076 passed`; con el `engine.ts` de `dev`, la prueba nueva falla.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`, con un rojo de carga: `src/screens/profile/DeleteAccount.test.tsx` pasa aislado.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 2700 casos contra Vim 9.1). Nada bloqueó. Tres arreglados con su prueba: `n` se quedaba pegado cuando el desplazamiento topa con el borde del texto, `d/x/;y` borraba en vez de fallar, y `:/x/+1` no dejaba el desplazamiento para `n`; también que `//e` sin búsqueda anterior no cortaba la macro. Queda anotado: en visual, `s+1` después de la última letra del texto.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, plain-language (la guía de contenido dice qué hace cada desplazamiento con un ejemplo, en vez de solo nombrarlo)
- Issues: #207
- PR: #347
- Siguiente: de #207, `[[:alpha:]]` y lo que va dentro de `[]`, y `:s///c`

## Loop 216 · BACKEND · 2026-12-24
- Qué: en la racha con amigos, repetir un pedido cuya respuesta se perdió ya no da un error falso. Enviar otra vez el código usado contesta 200 con la lista al día (antes, «Ese código no sirve» con la solicitud ya hecha, o «ya compartes con 5» si era la quinta), y aceptar otra vez lo aceptado no falla ni mueve el día desde el que cuentan. El id de la solicitud sale del código con la clave del servidor, sin guardar el código ni migrar.
- Por qué: el parte dio BACKEND (más deuda, 119) con #207 tomado por la otra corrida. No tomé su «Siguiente» (404 y 400 en JSON): hay un parche sin publicar de otra corrida.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `manage.py test friends` en PostgreSQL 16 local: `Ran 92 tests … OK`, con dos envíos del mismo código a la vez. En SQLite, tras la revisión, `OK (skipped=11)`.
  - Con el `service.py` de `dev`, las pruebas nuevas fallan.
  - Puerta: la primera, roja por una prueba saltada más en SQLite (14 → 15), que quedó explicada con `Frontera:`. Después, `PUERTA VERDE · sello guardado`, con un rojo de carga: `src/vim/engine.test.ts` pasa aislado.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, con PostgreSQL). Nada bloqueó. Un código usado cuando ya había una solicitud entre los dos no deja otra, y repetirlo sigue dando 404: quedó escrito y con su prueba, porque cambiar el id de la fila rompería el botón que la otra persona tiene en pantalla. Queda: repetir un bloqueo también da 404 (la lista que se recarga sí lo muestra).
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion; de turno, idempotency-and-side-effects (su pregunta «¿qué pasa si esto corre dos veces?», hecha a cada POST, encontró estos dos)
- Issues: sin pedidos
- PR: #348
- Siguiente: que repetir un bloqueo (`POST /api/friends/<id>/block/`) tampoco diga que lo quitó la otra persona

## Loop 217 · ISSUE · 2026-12-24
- Qué: la línea de comandos (`:`, `/` y `?`) tiene historial y se corrige en medio, como en Vim. ↑ y ↓ traen lo escrito antes que empieza igual, y `<C-p>` y `<C-n>`, todo; las búsquedas van aparte, con el patrón de `*`, `:s` y `:g`. ← →, `<C-b>` y `<C-e>` mueven el cursor, `<C-w>` y `<C-u>` borran hacia atrás desde él, y `<C-r>` pega un registro, `/`, `:`, la palabra (`<C-w>`), hasta los blancos (`<C-a>`) o la línea (`<C-l>`). `:s/,/, ` conserva el espacio del final, que se perdía. El cursor se ve en su lugar y el lector de pantalla dice sobre qué letra está.
- Por qué: #207. Corregir un `:s` mal escrito obligaba a borrarlo desde el final o a escribirlo de nuevo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): cinco tandas de 1000 casos al azar, entre 965 y 987 iguales en cada una; `dev` da 628 en la que se midió. Los que quedan son avisos de Vim que esperan una tecla, comandos que el motor no tiene (`:a`), y `@:` después de una línea dejada con Esc.
  - 1200 casos al azar de teclas comunes: 1197 iguales, los mismos 3 distintos que `dev`.
  - `npx vitest run src/vim`: `2078 passed`.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
  - Corrige la entrada del Loop 216: su rojo de carga fue `src/screens/profile/DeleteAccount.test.tsx`, no `src/vim/engine.test.ts`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 500 casos contra Vim 9.1, y Chromium para los estilos). Un bloqueo, arreglado: una fila de la prueba nueva esperaba algo que Vim no hace (el `/` del registro pegado cierra el reemplazo). También arreglado: el cursor no se veía sobre algunos espacios, `:g` y una búsqueda a medias dentro de `:normal` no quedaban en el historial, y `<C-r>` a la espera no se veía ni se oía. Queda: una letra con marca combinante se parte.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, security-review (su lista de entradas sin tope: `<C-r>:` repetido duplicaba la línea sin fin, y ahora para en 10.000 letras)
- Issues: #207
- PR: #349
- Siguiente: de #207, `[[:alpha:]]` y lo que va dentro de `[]`, y `:s///c`

## Loop 218 · QA · 2026-12-25
- Qué: en el teléfono, un ejercicio ya no tapa sus propios controles. Con Tab, el pie fijo tapaba entero «Reportar un error en este ejercicio» y, en un reto largo, «Reiniciar» y «Ver solución»; ahora la página deja ese espacio al desplazarse. Y el área que se toca de «¿Necesitas ayuda?» cubría el borde de abajo del control de encima: ahora hay un margen.
- Por qué: tocar cerca del borde de «Reiniciar» abría la ayuda y mandaba el ejercicio al repaso, y quien usa el teclado no veía dónde estaba (WCAG 2.4.11).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `npx playwright test movil objetivos lectura nivel --project=estatico`: `25 passed`. Con el CSS de antes, `2 failed`: «¿Necesitas ayuda?» tapa parte de «Tu respuesta», y el foco tapado en cuatro controles.
  - Tras la revisión, `npx playwright test movil --project=estatico`: `6 passed`; la prueba de la pantalla baja falla (`ejercicio 4 (input)`) sin el arreglo de `Player.tsx`.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
  - Del Loop 217 faltó anotar su rojo de carga: `src/vim/engine.test.ts`, verde al repetirlo aislado.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, worktree propio, Chromium). Un bloqueo, arreglado: tras una corrección, el campo del ejercicio siguiente se enfocaba con el alto del pie anterior, y en 375×553 la consigna quedaba fuera de la pantalla. También arreglado: la prueba con Tab dependía del reto del día, y ahora cubre la ayuda de un reto de Vim.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, accessibility (su punto de foco visible, 2.4.11, y el del tamaño del toque llevaron a los dos fallos)
- Issues: sin pedidos
- PR: #350

## Loop 219 · ISSUE · 2026-12-25
- Qué: los patrones de `/`, `?`, `:s`, `:g` y `gn` se traducen con un analizador propio, como los lee Vim: `\v \m \M \V`, `\c \C`, `\{n,m}` y `\{-}`, `\1` dentro del patrón, `\zs \ze`, `\& \@= \@! \@<= \@<!`, `\%( \%[ \%d \%x \%u`, todas las clases de una letra y `[]` con `[[:alpha:]]`. Con `\c`, `\u` y `[[:upper:]]` siguen siendo mayúsculas. `n` sale del final de la línea con `/$`, y `.*` va de línea en línea.
- Por qué: #207. Eran lo que más se usa después de lo básico (`:%s/\v(\w+) (\w+)/\2 \1/`), y daban error o encontraban otra cosa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): de 1500 patrones al azar, `dev` acertaba 811; con el cambio, 2474 de 2500 en la última tanda. Quedan `\_s` cruzando líneas, `\V\[`, y repeticiones sobre `\zs` o `\ze`.
  - 1197 de 1200 casos de teclas comunes, 1090 de 1097 de búsquedas con desplazamiento y 424 de 424 de reemplazos: igual que `dev`.
  - `npx vitest run src/vim src/content`: `2268 passed`.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 16.000 casos contra Vim 9.1). Un bloqueo, arreglado y con prueba: `\zs…\ze` dentro de `\@<=` repetía la búsqueda sin fin. También arreglado: `\%^` no avisaba, y `\y` y `\0` daban error. Límites que quedan: sin distinguir mayúsculas y con `\1`, `\u` toma las dos; un grupo repetido pierde lo que guardó en vueltas anteriores; y un patrón con repeticiones anidadas (`\(\w\+\s\?\)*$`) puede tardar segundos en una línea larga, como antes.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, make-interfaces-feel-better (nada que cambiar: trata de bordes, sombras y animaciones, y aquí no cambia ninguna pantalla)
- Issues: #207
- PR: #351
- Siguiente: de #207, `d/$` deja la última letra en Vim y aquí la borra; y `:s///c`

## Loop 220 · META · 2026-12-25
- Qué: la puerta nombra en su última línea las pruebas que solo cayeron por la carga, y `cierre` no deja cerrar si la Verificación no las anota, también las de una puerta anterior de la misma rama.
- Por qué: anotarlas era de memoria, y falló dos veces seguidas: el Loop 216 nombró otro archivo y el 217 lo olvidó. `loop.py salud` cuenta lo que dice la bitácora para decir qué prueba conviene acelerar.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`. `python3 -m unittest loop.test_loop`: `Ran 191 tests … OK`; la prueba nueva da `FAILED (failures=1)` con el `loop.py` de `dev`. Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: loop
- Revisión: subagente (`revisor-loop`, worktree propio, con casos sobre un repo de prueba). Un bloqueo, arreglado: `leer_bitacora` no leía los subpuntos, y `cierre` pedía anotar lo ya anotado ahí. También arreglado: se perdía el rojo de una puerta que no selló, y `cierre` podía cobrar el de otra iteración. Queda: la puerta reusada no repite los nombres, pero `cierre` los pide igual.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, cazar-bugs (sus entradas de persistencia dieron dos casos: el sello reescrito por una segunda puerta y el que queda de la iteración anterior)
- Issues: sin pedidos
- PR: #352
- Siguiente: META: `reclamar` y `contexto` tardan uno o dos minutos con más de 200 ramas `loop/N`

## Loop 221 · ISSUE · 2026-12-25
- Qué: `:s///c` pregunta en cada coincidencia, con el cursor en ella y lo cambiado a la vista: `y`, `n`, `a` (las que quedan), `l` (esta y fin), y `q`, Esc o Ctrl-c (fin). Lo que sigue al `|`, el deshacer por pasos, las macros, `&`, `g&` y las marcas quedan como en Vim. La pregunta de un rango al revés usa el mismo camino, y con una abierta un reto no se da por resuelto. La lección de `:s` nombra la `c`.
- Por qué: #207. La `c` se aceptaba y se cambiaba todo sin preguntar: quien la practicaba aprendía otra cosa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 1500 casos al azar de `:s///c` con respuestas al azar, 1481 iguales. 1197 de 1200 teclas comunes, 1090 de 1097 búsquedas y 424 de 424 reemplazos, igual que `dev`.
  - `npx vitest run src/vim src/content`: 2308 pruebas en verde.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, worktree propio, unos 1500 casos contra Vim 9.1). Sin bloqueos. Arreglado: un reto se daba por resuelto con la pregunta abierta, la lección se contradecía con el deshacer, `u` dejaba el cursor en la columna 0, y faltaba la prueba en pantalla. Límites: dentro de `:g` no pregunta, `@:` con Esc sigue con lo del `|`, y `<C-o>@a` con una macro que deja la pregunta abierta vuelve a insertar.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, teach (su regla de una sola cosa por lección: la pregunta dice qué hace cada tecla, y la lección suma solo `y` y `n`)
- Issues: #207
- PR: #353
- Siguiente: de #207, `d/$` deja la última letra en Vim y aquí la borra; y un ejercicio que se resuelva con `:s///c`

## Loop 222 · JUEGO · 2026-12-25
- Qué: la meta diaria y la de racha siguen la última elección entre dispositivos, también si fue quitar la de racha. `goalsAt` (campo opcional del progreso, validado en el servidor) anota cuándo se eligió cada una (`core/goalTimes.ts`). Sin fechas, una diaria elegida le gana a la de entrada y de dos de racha queda la más larga.
- Por qué: la fusión tomaba la meta diaria del dispositivo de aquí, así que un navegador nuevo subía sus 50 XP encima de los 100 de la cuenta; y de las de racha, la más larga, así que quitarla o acortarla se deshacía al fusionar.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `goalTimes.test.ts` (8) y las dos expectativas de `game.test.ts` y `storage.test.ts` que aceptaban perder la meta diaria. Backend, `progress`: 148 en verde.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
  - rojo de carga: `src/core/goalTimes.test.ts` pasa aislado. Cayó en la primera puerta porque lo de la revisión se escribió mientras corría; en la segunda, con el árbol quieto, no cayó.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, 3000 tríos al azar de la fusión). Sin bloqueos. Arreglado: volver a elegir una meta ya cumplida en otro dispositivo la daba por cumplida, `docs/DISEÑO.md` contaba la regla vieja, y la bienvenida no tenía prueba. Límite: una elección hecha en una app sin actualizar no lleva fecha y puede perder contra una anterior que sí.
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, migration-safety (su regla de sumar sin renombrar: un campo opcional al lado, que una app vieja lee sin perder la meta)
- Issues: sin pedidos
- PR: #354

## Loop 223 · ISSUE · 2026-12-25
- Qué: una búsqueda que cae después de la última letra (`/$`) vuelve a ella, salvo en Visual y tras `<C-o>`: `d/$`, `c/$` e `y/$` dejan la última. Con el desplazamiento `e`, algo sin letras (`$`, `^`, `x*`) termina donde empieza y se cuenta como en `searchit`. Un `e` en cualquiera de varias búsquedas con `;` incluye la última letra para el operador, uno que pasa el final del texto queda después de la última letra, y `n` con un desplazamiento de líneas no se salta una coincidencia.
- Por qué: #207, y el «Siguiente» del Loop 221.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - `loop.py vim --casos` (Vim 9.1): 3000 casos al azar con patrones sin letras, 3000 iguales. 1197 de 1200 teclas comunes, 1097 de 1097 búsquedas (en `dev`, 1090) y 424 de 424 reemplazos.
  - 38 pruebas nuevas en `engine.test.ts`; con el motor de `dev` fallan 21 de las 32 primeras.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, unos 20.000 casos contra Vim 9.1). Sin bloqueos. Arreglado: el desplazamiento que pasa el final del texto (empeoraba una cadena de dos búsquedas) y tres condiciones sin prueba. Límites, que ya estaban: `d<C-v>/…` y `gn` con coincidencias vacías.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, testing-strategy (mirar qué no cubrían las pruebas: casos al azar solo de patrones sin letras, que sacaron los otros errores)
- Issues: #207
- PR: #355
- Siguiente: de #207, `\n` en los patrones (`/a\nb`, `:%s/\n/, /`)

## Loop 224 · CONTENIDO · 2026-12-25
- Qué: en las pistas de terminal, las opciones de una letra (`-v`, `+x`, `u=rwx`) se comparan con sus mayúsculas (`shellOptions` en `core/answers.ts`). Bash (9 ejercicios) y Git (7) aceptan más respuestas que hacen lo mismo, y cinco explicaciones dicen qué hace la otra caja.
- Por qué: la corrección no miraba mayúsculas, y `chmod +X`, `grep -V`, `docker run -D` o `kubectl get pods -L` se daban por buenas. En Bash ningún ejercicio llevaba `caseSensitive`. Al revés, `ls -lA` o `cp -a` se marcaban como error.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Cada respuesta nueva, corrida en un directorio o un repo recién hecho y comparada con la primera: misma salida y mismos archivos, ramas y registro.
  - `answers.test.ts` tiene la regla con 7 pares; sin el cambio, falla. `src/content`: en verde.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin bloqueos. Arreglado: dos respuestas nuevas abrían el mismo hueco (`%H` por `%h`, `u=rwX` por `u=rwx`), y la explicación de `git switch -c` no decía por qué `-C` no vale. Límite: una opción larga con mayúsculas (`--STAGED`) sigue pasando.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, ux-copy (qué pasó, por qué y cómo se arregla: la explicación dice qué hace la mayúscula); saltada, motion-foundations (no hay animación)
- Issues: sin pedidos
- PR: #356

## Loop 225 · VIM · 2026-12-25
- Qué: los patrones pasan de una línea a la siguiente (`\n`, `\_s`, `\_.`, `\_[]`, `[\n]`) en `/`, `?`, `d/…`, `gn`, `:s` y `:g`. Busca en las líneas unidas (`vim/multiline.ts`). `:s/\n//` une como `gJ`.
- Por qué: `:%s/\n/, /` es de lo más buscado de Vim y el editor lo rechazaba.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Al azar contra Vim 9.1: `:s` 1000 de 1000, búsquedas 998 de 1000, `gn` 679 de 679. Los casos de iteraciones anteriores, sin cambios.
  - 50 casos en `engine.test.ts`, con lo que dejó Vim; sin el cambio, fallan. 5000 líneas, en menos de 2 s.
  - En la primera puerta, antes de la revisión, rojo de carga: `src/vim/engine.test.ts`, `src/vim/pattern.test.ts` pasa aislado.
  - Esa corrida no fue carga de la máquina: la sesión editaba esos módulos mientras corría. La puerta final no repitió ninguno.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 2650 casos. Arreglado: `:s` tomaba por principio de línea lo que acababa de unir; sin `g` seguía buscando; `gN` lanzaba un error con `\_s*`; `/\n\zs` se quedaba en la línea del cursor; `[\n]` buscaba la letra n. Quedan, por raros: `\u&` con el salto adelante, las marcas si el reemplazo agrega líneas y `gN` con dos saltos al final. `/\_.*zzz` sin coincidencias tarda 5,7 s con 3000 líneas.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, error-handling (fallar a la vista: `:s` con `c` dice que no pregunta, en vez de reemplazar sin preguntar); saltada, auth-and-authorization (no hay permisos)
- Issues: #207
- PR: #357
- Siguiente: que `:s///c` pregunte por un patrón que pasa de línea

## Loop 226 · VIM · 2026-12-25
- Qué: teclas de insertar `<C-t>`, `<C-d>` (con `0` y `^`), `<C-y>`, `<C-e>` y `<C-a>`. El editor las toma solo al escribir.
- Por qué: el editor las ignoraba, y corregir la sangría sin salir de insertar es de uso diario.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Al azar contra Vim 9.1: de 572 a 1155 de 1200 iguales; lo que queda es del comparador (`` `. ``, Backspace con `sts=4`) y de marcas tras flechas, que ya diferían.
  - 68 casos en `engine.test.ts` con lo que dejó Vim y una prueba en `VimEditor.test.tsx`; sin el cambio, fallan.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 3030 casos. Arreglado: la sangría de `^<C-d>` pasaba a la inserción siguiente; un bloque visual copiaba la sangría de `<C-t>` a las otras líneas; `<C-a>` tras `<C-o>` y tras `r`; `<C-a><C-a>` en una macro crecía sin tope; un error de antes en `c` de bloque. Queda `A` de bloque con `<C-t>` justo tras la sangría, donde Vim copia de más.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, design-critique (qué tecla es de quién en cada modo: Ctrl+d, e, t e y siguen siendo del navegador en normal); saltadas, product-lens (usada en el 211) y postgres-patterns (no toca la base)
- Issues: #207
- PR: #358

## Loop 227 · VIM · 2026-12-25
- Qué: `U` (devuelve la última línea que cambió), marcas con mayúscula, y `":` y `"/` para poner el último comando y la última búsqueda. `u` tras `X` deja el cursor donde Vim.
- Por qué: `U` está en la primera hora de `vimtutor` y aquí no hacía nada; `":p` ponía otra cosa sin avisar.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Al azar contra Vim 9.1, tres tandas de 1000: 999, 997 y 998 iguales. Los casos de iteraciones anteriores, sin cambios.
  - 86 casos en `engine.test.ts` con lo que dejó Vim; sin el cambio, la mayoría falla (los demás comprueban que no pase nada).
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 2867 casos. Arreglado: `U` pisaba otra línea después de `:t`, `r<CR>`, `O`, `2o` o `cj`; devolvía cambios de varias líneas; en visual `":d` borraba; `":>>` fallaba; una marca con mayúscula se perdía con su línea. Queda: `":cc` y `":s` no entran a insertar, y `:g/a/>>` seguido de `U` no hace nada.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, plain-language (los avisos dicen qué pasa y qué hacer: «solo se lee: ponlo con p»)
- Issues: #207
- PR: #359
- Siguiente: `".`, `:delm` y `<C-v>` al insertar

## Loop 228 · QA · 2026-12-25
- Qué: con la letra «Muy grande» en un teléfono de 320 px, el nombre de cada pista cabe en la pantalla, y lo que no cabe se parte con guion.
- Por qué: el nombre de 9 de las 34 pistas ensanchaba la página (375 px «Arquitectura de computadores», 360 px «Mecanografía») y había que moverla de lado, justo a quien agranda la letra (WCAG 1.4.10). La prueba que había miraba 360 px y tres niveles.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 190, backend: tests: 393, frontend: tests: 4535`.
  - Recorrido propio en Chromium a 320 px: 107 vistas (mapa, primera lección y guía de las 34 pistas, y cinco pantallas más), con «Muy grande» y también con el espaciado de WCAG 1.4.12. Antes, 9 mapas se salían, y con el espaciado, también varias lecciones; ahora ninguna.
  - `npx playwright test lectura --project=estatico`: `17 passed`, y junto con `movil`, `22 passed` antes de la revisión. Las tres pruebas nuevas, con el CSS de `dev`: `3 failed`, «la página mide 360 px de ancho en una pantalla de 320 px».
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Nada que bloquee. Arreglado: algunos títulos se partían con guion aunque la palabra cabía (por `text-wrap: balance`), y las pruebas prometían más de lo que medían. Con la letra normal cambian dos cosas a 320 px: el ícono baja en 7 mapas de nombre largo, y cinco guías con un código largo ya no ensanchan la página (402 px la de Desarrollo web). Queda: tres pantallas que aún se desplazan de lado con la letra del navegador al 200 %, sin comparar con lo de antes.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · high, al primer intento no (el guion solo dejaba el ícono al lado y partía de más: lo vi en la captura); revisión: subagente (opus) · high
- Skills: iteracion; de turno, accessibility-engineering (su revisión a mano, con reflujo a 320 px y texto espaciado, encontró lo que axe no ve)
- Issues: sin pedidos
- PR: #360
- Siguiente: con la letra del navegador al 200 % a 320 px, `#nivel-etica-y-profesion--marcos-eticos` (397 px), `#pista-computacion-grafica` (386) y `#pista-seguridad` (359)

## Loop 229 · ISSUE · 2026-12-25
- Qué: el registro `.` (lo último que se escribió): `".p`, `".P`, `".gp` y `".gP` lo vuelven a escribir con su cuenta, también tras `<C-o>`; `<C-r>.` lo pone al insertar y en la línea de comandos, y `@.` lo corre. Borrar o copiar en él falla. `:delm` borra marcas sueltas, rangos (`a-d`, `A-Z`) y `^ . [ ] < >`, y `:delm!` las de minúscula con la lista de cambios.
- Por qué: #207, y el «Siguiente» del Loop 227. `".p` decía que el registro estaba vacío y `:delm` no era un comando.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 4917`.
  - `loop.py vim --casos` (Vim 9.1): 400 casos al azar de marcas, `".p`, `<C-r>.` y `:delm`, con `--set ai`: 372 iguales; los 28 distintos miran `` `. `` o `g;` tras insertar, que ya diferían en `dev` (`axy<Esc>0`.`: Vim [0,1], el editor [0,2]).
  - 164 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el motor de `dev` fallan 98 de los 153 primeros, y los 10 de `<C-o>` fallan sin su arreglo.
  - En la primera puerta, rojo de carga: `src/screens/profile/DeleteAccount.test.tsx` pasa aislado.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 170 casos contra Vim 9.1. Arreglado: `<C-o>".p` salía de insertar. Quedan: `:put .` y `".p` sobre una selección (dicen que no se puede), `A<C-o>".P` sin nada escrito no retrocede el cursor como Vim, el cursor de `:s` cuando `<C-r>.` trae un Enter, y `".dd` (como `":dd`) no lleva el cursor a la columna 0.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, cazar-bugs (sus clases de entrada, bordes y lotes que se cortan a mitad, dieron los casos de `:delm` con un error a mitad y de `".p` con una cuenta enorme); saltadas, performance-optimization (nada que pese) y security-review (no toca cuentas ni lo que se dibuja)
- Issues: #207
- PR: #361
- Siguiente: `:put .` y `".p` sobre una selección, y `<C-v>` al insertar

## Loop 230 · ISSUE · 2026-12-25
- Qué: `".p`, `".P`, `".gp` y `".gP` sobre una selección (`v`, `V` y bloque) la borran y vuelven a escribir lo último que se escribió, como Vim: con `i`, o con `a` si el cursor quedó antes de lo borrado. Un `u` deshace las dos cosas y `.` repite lo escrito. `:put .` y `:put! .` escriben lo último en la columna del cursor cuando termina la línea de comandos (`:put .|s/a/b/` cambia primero; `:g/./put .` escribe todo al final y se deshace de una vez; dentro de `:norm`, al terminar cada comando).
- Por qué: #207, y el «Siguiente» del Loop 229. Los dos decían que no se podía, y en Vim es la manera de reemplazar lo seleccionado por lo que se acaba de escribir.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5081`.
  - `loop.py vim --casos` (Vim 9.1), al azar: 500 casos de selecciones, `".p` y `:put .` con `u`, `.`, `<C-r>` y `""p` después, 496 iguales; tras la revisión, otros 500 con `o`, `gv`, marcas, `:norm`, ñ y emojis, 493 iguales. Lo distinto es la sangría automática del motor con `<CR>`, `u` en visual sobre un bloque sin cambios, `gv` y `'>` tras `V` + `".p`, y `gvd` tras un bloque con `o`.
  - 451 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el motor de `dev` fallan 406 (los 45 que pasan comprueban que no pase nada), y los 24 de la revisión fallan sin su arreglo.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 1100 casos contra Vim 9.1. Arreglado: `:put .` dentro de `:norm @a` escribía al final de todo; `'>` y `gv` tras `".p` con el cursor al principio de la selección (`o`, `vh`, `vk`); `:2put .` tomaba la columna en caracteres y Vim en bytes (con una ñ antes, otra letra). Queda, de antes: dos registros seguidos (`"a".p`, `"_".p`) no funcionan.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, click-path-audit (seguir en orden borrar, escribir y rehacer el paso de deshacer mostró que `'<` y `'>` quedaban en lo escrito); saltadas, idempotency-and-side-effects (no toca el progreso) y product-lens (el trabajo lo daba el issue)
- Issues: #207
- PR: #362
- Siguiente: dos registros seguidos (`"a".p`, `"_"ap`), como Vim, que se queda con el último

## Loop 231 · ISSUE · 2026-12-25
- Qué: dos o más registros seguidos (`"a".p`, `"_"ap`, `"x"ayiw`), en normal y en visual, como Vim: manda el último registro y las cuentas se multiplican todas (`2"a3"0p` pega seis veces), con el mismo tope de 9999. Un registro que no existe en medio (`"a"!x`) corta la cadena, y `"a"<Esc>` la cancela.
- Por qué: #207, y el «Siguiente» del Loop 230. El segundo `"` caía como un comando inválido y la letra que venía después entraba a insertar: `"_"ap` escribía `p` en el texto.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5532`.
  - `loop.py vim --casos` (Vim 9.1): 400 secuencias al azar con dos y tres registros, cuentas en medio y `p`, `P`, `gp`, `y`, `d`, `c`, `~`, `.`, `u` y visual. Con el motor de `dev`, 292 distintas; con el cambio, 84, y las 84 dan lo mismo en el motor con un solo registro (el último, con la cuenta multiplicada): son diferencias de antes, como la cuenta antes de `v`/`V` (`3V`), `>>` con tabulador y `":cw`/`"/cw`, que Vim deja cambiar.
  - 27 pruebas nuevas en `engine.test.ts` (25 casos con lo que dejó Vim, más `parseNormal` y el tope); con el motor de `dev` fallan 18 y pasan 9, que dan el mismo texto por casualidad (`yiw"_"0p`) o protegen de regresiones (`"a"<Esc>x`, `"a"!x`).
  - En la puerta, rojo de carga: `src/screens/profile/DeleteAccount.test.tsx` pasa aislado.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 40 casos contra Vim 9.1 (`.`, macros, `:normal`, `<C-o>`, operador pendiente, `gv`, bloque). Nada que bloquee. Arreglado: ningún caso visual con dos registros y cuenta fallaba sin el cambio; van `yiwv2"a3"0p` y `yiwv3"_2"0p`. Quedan, de antes y con un solo registro: `dddd"ap.` repite `dd` (en Vim no hace nada), `V"=p` pega en vez de abrir la expresión y `v"%p` sale de visual.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión pidió un caso visual con cuentas); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling (revisar la cadena con un registro inválido o a medias dio el caso `"a"!x`); saltadas, auth-and-authorization (es el editor Vim, sin cuentas ni claves) y accessibility (no toca ninguna pantalla)
- Issues: #207
- PR: #363
- Siguiente: una cuenta antes de `v`, `V` o `<C-v>` (`3V`, `2v`) que en Vim toma varias líneas o letras, y `":cw`, que Vim deja cambiar

## Loop 232 · ISSUE · 2026-12-25
- Qué: una cuenta antes de `v`, `V` o `<C-v>`, como en Vim. Sin un operador visual antes, `3v` y `3<C-v>` toman tres letras (hasta el salto de línea) y `3V` tres líneas; si no hay nada que tomar, falla y la selección queda. Después de un operador en visual (`vlld`, `Vjy`, un bloque, `:`, `J`, `r`, `I`…), `3v` vuelve a tomar tres veces lo mismo desde el cursor y en el modo de entonces, sea cual sea la tecla: las líneas por la cuenta y, en una línea o en un bloque, el ancho por la cuenta; tras `$`, hasta el final. `D`, `X`, `Y`, `C`, `S` y `R` lo dejan por líneas, y `.` no lo cambia.
- Por qué: #207, y el «Siguiente» del Loop 231. La cuenta se perdía: `3V` tomaba una línea y `2v` una letra, y `vlld` seguido de `3v` no volvía a tomar nueve.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5559`.
  - `loop.py vim --casos` (Vim 9.1): 2000 secuencias al azar con operadores visuales, una cuenta antes de `v`, `V` o `<C-v>` y algo después, en textos con tabs, emojis y ñ. Con el cambio, todas iguales salvo las que ya se apartaban sin la cuenta: `>` (el motor corre con 4 espacios y Vim con un tab), `q` en visual, el cursor tras un `:'<,'>` vacío y `G$vd.` con una ñ en la línea.
  - 70 casos nuevos en `engine.test.ts` con lo que dejó Vim: con el motor de `dev` fallan 44 de los 49 primeros; los 21 de la revisión fallan 17 con el primer commit de la rama.
  - Puerta, tras la revisión: `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unas 4500 secuencias al azar contra Vim 9.1 y el motor de `dev`. Arreglado: `D`, `X`, `Y`, `C`, `S` y `R` quedaban en el modo de la selección y no por líneas (y `D`/`C` en un bloque, con ancho fijo); después de `Nv` la columna deseada quedaba en la calculada y `j` saltaba de más; la prueba de `.` pasaba sin su guarda. Quedan, de antes: un operador de bloque que no cambia nada no deja paso de deshacer, y `gv` tras `c` sobre un emoji.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, tech-debt (juntó en `byteColIn` la columna en bytes que ya repetía `:put .`, y el ancho de la selección en `visualChange`); saltada, migration-safety (no toca migraciones ni el progreso)
- Issues: #207
- PR: #364
- Siguiente: `":cw`, que Vim deja cambiar, y `dddd"ap.`, que en Vim no hace nada

## Loop 233 · ISSUE · 2026-12-25
- Qué: un operador del modo normal en un registro que solo se lee (`:`, `/`, `.` y ahora `%`) hace lo que Vim: el cursor va adonde empieza lo que tomó (`":db`, `":X`, `":dd`), no borra ni copia, y `c` igual entra a insertar ahí (`":cw`, `":cc`, `":S`, `":C`, `":s`, también en una línea vacía). `":dw` es lo que repite `.`, sin paso de deshacer, y un `":cw` repetido se queda escribiendo. Un `p`, `P`, `gp` o `gP` que no pega (`"ap` con `"a` vacío) también es lo que repite `.`, así que `dddd"ap.` ya no vuelve a borrar; con un registro común deja un paso de deshacer vacío que no cambia la línea de `U`. `"%` y `"#` son registros: no pegan nada y `"#dw` guarda en `"0`.
- Por qué: #207, y el «Siguiente» del Loop 232 (`":cw`, que Vim deja cambiar, y `dddd"ap.`, que en Vim no hace nada). `":cw` no hacía nada, `"%dw` borraba con `%` como movimiento y `.` repetía el cambio de antes del `p` fallido.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5629`.
  - `loop.py vim --casos` (Vim 9.1): 2198 casos con los cinco registros (`:`, `/`, `.`, `%`, `#`), cinco comienzos y 29 órdenes, más 23 de `p` fallido con `.`. Con el motor de `dev`, 706 distintos; con el cambio, 75, todos `>>` (el motor corre con 4 espacios y Vim con un tab).
  - 3000 secuencias al azar con registros, operadores, `.`, `u`, `U`, `@a` y visual: `dev` 615 distintas, la rama 336. Solo 2 son nuevas, y las dos vienen de diferencias de antes que ahora quedan a la vista: un registro antes de `.` (`"A2.`) que el motor no usa, y `cc`, que conserva la sangría y Vim sin `ai` no.
  - 65 casos nuevos en `engine.test.ts` con lo que dejó Vim (texto, modo y cursor), más el mensaje y `parseNormal` con `"%` y `"#`: con el `engine.ts` de `dev`, `55 failed | 3072 passed (3127)`; con la rama, `3127 passed`.
  - 32 casos más, de la revisión: con el primer commit de la rama fallan 24; con la rama, `3159 passed (3159)`.
  - Puerta: `verificar: VERDE (165 s)` y, tras la revisión, `verificar: VERDE (162 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 37000 casos contra Vim 9.1 y el motor de `dev`. Arreglado: un `c` en un registro que solo se lee dejaba un paso de deshacer aunque no se escribiera nada (`x":cw<Esc>u` no deshacía la `x`); un rango vacío (`":X` en la columna 0, `":x` en una línea vacía) no dejaba su paso vacío; `"_p` no era lo que repite `.`. Quedan, de antes: `".p` sin nada escrito todavía no es lo que repite `.`, y un `w` que falla al final del buffer no corta la macro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, plain-language (el comentario del issue y el cuerpo del PR, con lo que cambia primero y una idea por oración); saltada, motion-foundations (el motor de Vim no tiene animaciones)
- Issues: #207
- PR: #365
- Siguiente: un registro antes de `.` (`"a.`, `"A2.`), que Vim usa cuando lo repetido no trae uno, y `".p` sin nada escrito, que en Vim es lo que repite `.`

## Loop 234 · ISSUE · 2026-12-25
- Qué: un registro escrito antes de `.` se usa si lo repetido no trae uno, como en Vim (`nv_dot` lo deja puesto): `dw"a.` borra a `"a`, y el `.` siguiente repite `"adw`. Si lo repetido trae su registro, manda ese (`"bdw"a.` sigue en `"b`). Con un registro, la cuenta del `.` se multiplica por sí misma, como en Vim (`opcount`): `"a3.` sobre `dw` borra nueve palabras. Vale también para un operador visual repetido (`viwd"a.`), que ahora además avanza el registro numerado (`viw"1d.` borra a `"2`). `".p` antes de escribir nada falla, pero es lo que repite `.`: `x".p.` ya no vuelve a borrar, y `".gp` mueve igual con su `l`.
- Por qué: #207, y el «Siguiente» del Loop 233 (un registro antes de `.`, como `"a.` o `"A2.`, y `".p` sin nada escrito). El motor ignoraba el registro de antes del `.`, y `x".p.` repetía la `x`.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5728` (con un rojo de carga que pasó aislado: src/screens/Workshops.test.tsx).
  - `loop.py vim --casos` (Vim 9.1): 1500 secuencias al azar con registros, cuentas y `.` en tres textos, más 40 fijas. Con el motor de `dev`, 334 de 1540 distintas; con la rama, 165, de ellas 162 por `>>` (el motor corre con 4 espacios y Vim con un tab), 1 que Vim deja esperando una tecla y 2 de `X` en una línea vacía, que ya eran distintas.
  - 83 casos nuevos en `engine.test.ts` con lo que dejó Vim (texto, modo y cursor): con el `engine.ts` de `dev` fallan 50 de los 76 primeros; los 7 de la revisión fallan con el primer commit de la rama; con la rama, `Tests  3242 passed (3242)`.
  - Puerta: `verificar: VERDE (137 s)` y, tras la revisión, `verificar: VERDE (140 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 6000 casos contra Vim 9.1 y el motor de `dev`: ninguno que antes coincidía queda distinto. Arreglado: repetir un operador visual no avanzaba el registro numerado (`viwd"1..` dejaba todo en `"1`). Queda, de antes: un `c` visual en un registro que solo se lee (`viw":c`) no entra a insertar.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, security-review (reserva: la cuenta que ahora se eleva al cuadrado queda bajo `MAX_COUNT`, nada que cambiar); saltadas, query-discipline (el motor no hace consultas a una base de datos) y make-interfaces-feel-better (no toca ninguna pantalla)
- Issues: #207
- PR: #366
- Siguiente: un `c` visual en un registro que solo se lee (`viw":c`, `viw"%c`), que en Vim entra a insertar, y `X` en una línea vacía, que en Vim queda como lo que repite `.`

## Loop 235 · ISSUE · 2026-12-25
- Qué: un cambio visual en un registro que solo se lee (`viw":c`, `V"%c`, `<C-v>j".c`, y `s`, `C`, `S`, `R`) entra a insertar sin borrar, como en Vim (`op_change` sigue después del `op_delete` que falla): donde empieza la selección; por líneas, en la columna 0, o en el cursor si quedó arriba del ancla; en un bloque, en su columna, y Esc copia lo escrito en las demás líneas sin paso de deshacer para lo copiado, como Vim. `.` vuelve a entrar a insertar en el cursor, sin lo escrito, como `":cw`. Un `d`, `x` o `D` visual rechazado (`viw":d`) es lo que repite `.`, como `":dw`.
- Por qué: #207, y el «Siguiente» del Loop 234 (un `c` visual en un registro que solo se lee, y `X` en una línea vacía). Antes, el motor salía de visual sin hacer nada. Lo de `X` resultó ser otra cosa: en Vim, un buffer al que se le borraron todas las líneas queda vacío (`ML_EMPTY`) y ahí `op_delete` sale antes de tocar registros o deshacer (`"_ddxu` deshace el `dd`; `dd.pp` pega la línea). Es un cambio aparte: va en «Siguiente».
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5811`.
  - `loop.py vim --casos` (Vim 9.1): 2500 secuencias al azar con selecciones, registros, operadores, `.`, `u`, `<C-r>` y `gv` en tres textos. Con el motor de `dev`, 1232 distintas; con la rama, 558, y ninguna que coincidía queda distinta (lo que queda es `>>`, la sangría automática tras `<CR>`, `gi` y otros que ya eran distintos). 376 fijas: 7 distintas, todas de antes (`>`, `":p` en visual, que Vim deja en visual, `<CR>` con sangría y `J` visual que falla). 120 de bordes (línea vacía, bloque con líneas cortas, emojis, tab, `$`, macros, `:norm .`): 0 distintas.
  - 66 casos nuevos en `engine.test.ts` con lo que dejó Vim: con el `engine.ts` de `dev` fallan 51 de los 52 primeros (el otro es el control de `":y`, que no es un cambio); los 14 de la revisión fallan 9 con el primer commit (5 son controles); con la rama, `Tests  3308 passed (3308)`.
  - Puerta: `verificar: VERDE (183 s)` y, tras la revisión, `verificar: VERDE (206 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 4000 casos contra Vim 9.1 y el motor de `dev`: 0 regresiones, 639 arreglados. Arreglado: por líneas con el cursor arriba del ancla Vim entra en el cursor, no en la columna 0, y `gv` tras un `C` de bloque rechazado no tomaba hasta el final. Queda: si antes hubo otro cambio, deshacerlo borra lo que el bloque copió (Vim deshace por líneas y lo deja), y un `X`, `D`, `Y` o `V…d` visual rechazado deja el cursor en el principio de la selección y no en la columna 0 (de antes).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (sus bordes sobre el diff, 120 casos contra Vim: nada que cambiar); saltadas, testing-strategy y product-lens (reservas, no hicieron falta)
- Issues: #207
- PR: #367
- Siguiente: un buffer al que se le borraron todas las líneas (`ML_EMPTY`): ahí `d`, `x` o `X` no tocan registros ni dejan paso de deshacer (`"_ddxu`, `dd.pp`); y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado, que Vim lleva a la columna 0

## Loop 236 · ISSUE · 2026-12-25
- Qué: el buffer vacío de Vim (`ML_EMPTY`): cuando se borran todas las líneas (`dd`, `dG`, `Vd`, `:d`, `:g/…/d`), la línea vacía que queda no es de nadie y `op_delete` sale antes de todo. `x`, `X`, `dd`, `D`, `dw`, `c`, `s`, `S`, `C`, `vd`, `<C-v>d` y `:d` no guardan en ningún registro ni dejan paso de deshacer (`ddxu` deshace el `dd`; `dd"add"ap` no pega nada), y `.` los repite igual. Lo que no cambia el texto (`i<Esc>`, `cw<Esc>`, `>>`, `guu`, `J`) lo deja así; escribir lo apaga, y `u` y `<C-r>` devuelven el estado de cada paso (`UH_EMPTYBUF`). `vp` con un registro por líneas no deja la mitad de abajo (`ddvp` da dos líneas, no tres), y pegar en una sola línea vacía la guarda para `U` (`u_save(0, 2)` de `do_put`: `yyddPU` la deja vacía otra vez). Un `dd` sobre la última línea ya vacía, sin ser el buffer vacío, sí deja su paso (`xxxxddu`).
- Por qué: #207, y el «Siguiente» del Loop 235 (un buffer al que se le borraron todas las líneas: ahí `d`, `x` o `X` no tocan registros ni dejan paso de deshacer). Antes, `"_ddxu` no deshacía el `dd` y `dd.pp` pegaba una línea vacía. Lo del cursor de un `X`, `D`, `Y` o `V…d` visual rechazado queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5877`.
  - `loop.py vim --casos` (Vim 9.1): 2604 secuencias que vacían el buffer y siguen con borrados, registros, `.`, `u`, `<C-r>`, `U` y visual. Con el motor de `dev`, 57 distintas; con la rama, 0. Otras 3000 al azar en siete textos (tabs no, sangría, emojis, ñ): `dev` 151 distintas, la rama 94, ninguna nueva (lo que queda es `>>` con 4 espacios contra un tab, `cc` que conserva la sangría y `J`).
  - 74 casos nuevos en `engine.test.ts` con lo que dejó Vim, más uno de registros: con el `engine.ts` de `dev` fallan 36 de los 55 primeros; los 9 de la revisión fallan con el primer commit de la rama; con la rama, `Tests  3380 passed (3380)`.
  - Puerta: `verificar: VERDE (153 s)` y, tras la revisión, `verificar: VERDE (196 s)`, las dos con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 4100 casos contra Vim 9.1 y el motor de `dev`. Arreglado: `:g/./d` que borraba todo no dejaba el buffer vacío, y el `dd` siguiente dejaba un paso que rompía `u`; en el buffer vacío `:g/^/d` guardaba en los registros; un `dd` sobre una línea en blanco común volvía a guardarla para `U`. Con sus casos, otra vez: 0 regresiones salvo 2 de `dd:normal dd<CR>ddU`, que viene de antes (`:normal dd` guarda para `U` la línea que borró, también en `dev`) y ahora se ve.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, typescript-patterns (juntó en `oneBlankLine` la condición de una sola línea vacía, que se repetía tres veces); saltada, design-critique (el motor de Vim no tiene pantalla)
- Issues: #207
- PR: #368
- Siguiente: `:normal dd`, que guarda para `U` la línea que borró y Vim no; `<C-a>` en una línea vacía, que en Vim deja un paso de deshacer; y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado, que Vim lleva a la columna 0
## Loop 237 · ISSUE · 2026-12-25
- Qué: `<C-a>` y `<C-x>` en normal sobre una línea sin número. En Vim, `op_addsub` llama a `u_save_cursor` y a `prep_redo_cmd` antes de buscar el número: aunque no cambie nada, deja un paso de deshacer vacío (el `u` siguiente lo deshace y deja el cursor donde estaba, en vez de deshacer lo de antes) y `.` repite ese `<C-a>` con su cuenta. Antes, `xj<C-a>u` deshacía el `x` y `<C-a>j3<C-a>k.` sumaba 1 en vez de 3. También vale en macros, con `<C-o>` y en el buffer vacío.
- Por qué: #207, y el «Siguiente» del Loop 236 (`<C-a>` en una línea vacía, que en Vim deja un paso de deshacer). Lo de `:normal dd` y `U`, y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado, queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5949`.
  - `loop.py vim --casos` (Vim 9.1): 1500 secuencias al azar con `<C-a>`, `<C-x>`, cuentas, `u`, `<C-r>`, `.`, `U`, macros y visual en cuatro textos (emojis, ñ, hexadecimales): con el motor de `dev`, 308 distintas; con la rama, 273, ninguna nueva. Lo que queda es `<C-a>` en visual (el motor no lo tiene y se queda en visual) y los hexadecimales (`0x1f`).
  - 18 casos nuevos en `engine.test.ts` con lo que dejó Vim: con el `engine.ts` de `dev` fallan 14; con la rama, pasan los 18.
  - Puerta: `verificar: VERDE (188 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 505 casos contra Vim 9.1 y el motor de `dev` (macros, `:norm`, `:g/./norm @q`, `<C-o><C-a>`, `U`, registros, buffer vacío, `.` con cuenta): 0 regresiones, 218 arreglos; los 27 que fallan igual en las dos vienen de `g-`/`:undo 0`, que el motor no tiene, y de `<C-a>` escrito en la línea de `:norm`. Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, saltadas teach (el cambio es del motor de Vim, no de una lección), accessibility (el motor no tiene pantalla) y auth-and-authorization (no toca cuentas ni claves)
- Issues: #207
- PR: #369
- Siguiente: `<C-a>` y `<C-x>` en visual (el motor se queda en visual sin sumar) y con hexadecimales (`0x1f`); `g-`, `g+` y `:undo N`; `<C-a>` escrito en la línea de `:normal`; y lo que dejó el Loop 236: `:normal dd` con `U` y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado

## Loop 238 · ISSUE · 2026-12-25
- Qué: `<C-a>` y `<C-x>` en normal con hexadecimales, binarios y octales, como `do_addsub` de Vim con su `nrformats` de siempre (`bin,octal,hex`). `0x1f` y `0b101` se leen en su base aunque el cursor esté en medio, `007` es octal (pasa a `010`) y `08` o `0009` siguen decimales. Los ceros de adelante se conservan (`0x0f` → `0x10`, `0100` → `0077`). La última letra decide las mayúsculas (`0XAb` → `0Xac`, `0xAB` → `0xAC`). El `-` delante de un hexadecimal no es su signo. Las cuentas son de 64 bits sin signo: `0x0` con `<C-x>` da `0xffffffffffffffff`, y un decimal que se pasa da la vuelta con su signo. Antes el motor sumaba solo decimales: `0x1f` + `<C-a>` daba `0x2f`.
- Por qué: #207, y el «Siguiente» del Loop 237 (`<C-a>` y `<C-x>` con hexadecimales, `0x1f`). `<C-a>` en visual, `g-`, `g+`, `:undo N` y `<C-a>` en la línea de `:normal` quedan para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 5967`.
  - `loop.py vim --casos` (Vim 9.1, `-Nu NONE`): 1500 casos al azar con prefijos, signos, letras y cuentas mezclados, más `.` y `u`. Con el motor de `dev`, 336 distintos de Vim; con la rama, 0.
  - 47 casos nuevos en `engine.test.ts` con lo que dejó Vim. Con el `engine.ts` de `dev` fallan 36; con la rama pasan los 47.
  - Puerta: `verificar: VERDE (145 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 323 casos borde escritos a mano (prefijos raros, signos, octales límite, desbordes de 64 bits, multibyte delante, el cursor en cada columna, macros, `u`, `U`, `.`), 3000 al azar y 42 de marcas `` `[ `` `` `] `` y `g;`: 0 diferencias con Vim 9.1. Sin hallazgos. Anotó dos cosas menores: `MAX` se define dos veces, y la cuenta tope de 9999 ya era distinta de Vim antes de este cambio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling (nada que cambiar: sin `catch` ni fallas silenciosas); saltadas, idempotency-and-side-effects (no toca progreso ni datos guardados) y click-path-audit (sin pantallas)
- Issues: #207
- PR: #370
- Siguiente: `<C-a>` y `<C-x>` en visual (el motor se queda en visual sin sumar), con `g<C-a>`; `g-`, `g+` y `:undo N`; `<C-a>` escrito en la línea de `:normal`; y lo que dejó el Loop 236: `:normal dd` con `U` y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado

## Loop 239 · ISSUE · 2026-12-26
- Qué: `<C-a>` y `<C-x>` en visual, por caracteres, por líneas y en bloque, con `g<C-a>` y `g<C-x>`, como `op_addsub` de Vim con una selección. Antes el motor se quedaba en visual sin sumar. En cada línea suma el primer número dentro de lo seleccionado; con `g`, cada línea que cambia suma una vez más (`VGg<C-a>` sobre `1`, `2`, `3` da `2`, `4`, `6`). Un `-` cuenta solo si está adentro (`lv<C-a>` sobre `-5` da `-6`), y el número se lee hasta el borde (`12345` con `23` elegido da `12445`), salvo tras `$`. El cursor vuelve al principio de la selección (por líneas, a la columna 0), es un solo paso de deshacer aunque no cambie nada, `.` repite con la misma cuenta y `U` guarda la línea solo si la selección es de una (tras `v$`, que llega al salto de línea, ya no).
- Por qué: #207, y el «Siguiente» del Loop 238 (`<C-a>` y `<C-x>` en visual, con `g<C-a>`). `g-`, `g+`, `:undo N`, `<C-a>` en la línea de `:normal` y lo del Loop 236 quedan para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6014`.
  - `loop.py vim --casos` (Vim 9.1, `-Nu NONE`): 1500 casos al azar (selecciones en los tres modos, cuentas, signos, prefijos, y después `.`, `u`, `<C-r>`, `U`, `gv`, `` `[ `` y `` `] ``). Con el motor de `dev`, 1104 distintos de Vim; con la rama, 0. Otras siete tandas de 1500 con otras semillas y más prefijos: 0. Quedan fuera dos diferencias que ya había con cualquier operador visual: `v$` seguido de `.` (Vim desborda `curswant` y vuelve a la columna 0) e `ip`/`iw` dentro de un bloque.
  - 40 casos nuevos en `engine.test.ts` con lo que dejó Vim. Con el `engine.ts` de `dev` fallan 35; con la rama pasan los 40.
  - Mutaciones: sin el `-` de adentro, sin la suma de `g`, sin el borde del número, sin el `U` de una línea, sin la primera línea de `<C-r>` y sin el salto de línea de `v$`, falla al menos una prueba cada vez (4, 5, 4, 1, 1 y 1).
  - Puerta: `verificar: VERDE (163 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (162 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 213 casos a mano (los tres modos, `o`/`O`, `$`, bordes que cortan un número, signos, prefijos, desbordes, tabs, emojis y ñ en el borde del bloque, `.`, `gv`, `u`, `<C-r>`, `U`, marcas, registros y macros) y 2400 al azar: 0 diferencias que vengan de este cambio. Un hallazgo menor, arreglado: `docs/CONTENIDO.md` no nombraba `<C-a>` ni `<C-x>` en visual ni en bloque. Anotó diferencias que ya había con cualquier operador: `` `[ `` tras `u`, `.` de una selección que empieza en un tab, y el tope de cuenta de 9999.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, plain-language (el comentario del issue y esta entrada: primero qué cambia, con un ejemplo por regla); saltadas, performance-optimization (el cambio no toca tamaños ni carga) y accessibility-engineering (el motor no tiene pantalla)
- Issues: #207
- PR: #371
- Siguiente: `g-`, `g+` y `:undo N`; `<C-a>` escrito en la línea de `:normal`; lo que dejó el Loop 236 (`:normal dd` con `U` y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado); y, con cualquier operador visual, `v$` seguido de `.` (Vim desborda `curswant` y vuelve a la columna 0) e `ip`/`iw` dentro de un bloque

## Loop 240 · ISSUE · 2026-12-26
- Qué: `<C-v>` y `<C-q>` en la línea de comandos escriben la tecla siguiente tal cual o un carácter por su código, como `get_literal` de Vim: hasta tres cifras decimales con tope 255 (`<C-v>065`, `<C-v>999` da `ÿ`), `x` con dos hexadecimales, `o` con tres octales, `u` y `U` con cuatro u ocho (`<C-v>u00e9`, `<C-v>U0001F600`). La tecla que corta la cuenta hace lo suyo después (`<C-v>65B`), sin cifras entra tal cual (Esc como `^[`, `<Left>` con su nombre). `<C-a>`, `<C-x>`, `<C-t>` y las demás teclas de Ctrl que la línea no usa se escriben solas, salvo `<C-a>`, `<C-d>` y `<C-l>` mientras se escribe el nombre del comando, donde Vim completa. `:normal` corre lo escrito como teclas (`textToKeys`): `:norm <C-v><C-a>` suma y `<Esc>` escrito son cinco letras. Un `<C-a>` o `<C-x>` sin número pita, avisa y corta una macro o un `:normal` (`:norm <C-v><C-a>x` no borra), y `<C-a>` al insertar antes de la primera inserción es un error (E29) que también los corta.
- Por qué: #207, y el «Siguiente» del Loop 239 (`<C-a>` escrito en la línea de `:normal`). Antes el motor ignoraba `<C-v>` y `<C-a>` en la línea de comandos: `:norm <C-v><C-a>` no hacía nada.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6054`.
  - `loop.py vim --casos` (Vim 9.1, `-Nu NONE`): 800 casos al azar con `:norm`, `:%norm`, `:g/./norm` y `:s` con códigos y teclas de Ctrl, más `u`, `.`, `<C-r>` y `@:`. Con el motor de `dev`, 450 distintos de Vim; con la rama, 16, todos ya distintos en `dev` (el `<C-v>` al insertar, el Enter que quita la sangría y un error dentro de `:g` que no lo corta). Otra tanda de 1500: `dev` 819, rama 15, 0 que coincidían y dejaron de coincidir.
  - 61 casos nuevos en `engine.test.ts` con lo que dejó Vim, y una prueba del aviso. Con el `engine.ts` de `dev` fallan 43 de los 55 primeros.
  - Mutaciones: sin el pitido, sin E29, con `parseKeys` en `:normal`, sin el tope de 255, sin volver a procesar la tecla que corta y sin `<C-a>` suelto, falla al menos una prueba cada vez (3, 1, 19, 1, 3 y 2).
  - Puerta: `verificar: VERDE (147 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (148 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 106 casos contra Vim 9.1 y el motor de `dev`. Dos hallazgos, arreglados: `<C-d>` y `<C-l>` escribían un `^D` mientras se escribe el nombre del comando, donde Vim completa (`:s<C-d>/1/Z/`); y `docs/CONTENIDO.md` prometía `<C-v>` en la línea de comandos, que en el navegador pega. Menores, para después: el cursor tras `:s` con un salto literal en el reemplazo, el `^` de un `<C-v>` pendiente en pantalla, y un registro con flechas pegado con `<C-r>` en `:normal`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, ux-copy (el aviso de `<C-a>` sin número dice qué pasó y dónde buscó); saltadas, security-review (no toca cuentas ni lo que escribe la persona en el servidor) y postgres-patterns (sin datos guardados)
- Issues: #207
- PR: #372
- Siguiente: `<C-v>` al insertar (tal cual y por su código, `ia<C-v>x41`); un error dentro de `:g/…/norm` (E29, `"zp` vacío) que corta el `:g`; el cursor tras `:s` con un salto literal en el reemplazo; `g-`, `g+` y `:undo N`; y lo que dejó el Loop 236 (`:normal dd` con `U` y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado)

## Loop 241 · ISSUE · 2026-12-26
- Qué: `<C-v>` y `<C-q>` al insertar y al reemplazar escriben la tecla que sigue tal cual o un carácter por su código, con el mismo `get_literal` de la línea de comandos, ahora compartido (`literalStep`): `ia<C-v>x41` escribe `A`, `<C-v><Esc>` deja un `^[` sin salir, `<C-v><Tab>` un tabulador, `<C-v><Left>` las letras `<Left>`, y la tecla que corta una cuenta hace lo suyo después (`ia<C-v>1<Esc>` sale a normal). El carácter 0 y `<C-v><C-j>` dejan un NUL sin partir la línea. En reemplazar, el nombre de una tecla pisa un solo carácter. `.`, la cuenta, `<C-a>` y `".` repiten `<C-v>` con el carácter (una cifra por su código, `<C-v>048`), así que un `0` escrito así no es `0<C-d>`; tras una flecha el primer carácter queda como tecla, como en Vim, que pierde ese `<C-v>` (`a<Left><C-v><Esc>b<Esc>.` sale de insertar en el Esc). Antes el motor ignoraba `<C-v>` al insertar: `ia<C-v>x41` escribía `ax41`.
- Por qué: #207, y el «Siguiente» del Loop 240 (`<C-v>` al insertar, tal cual y por su código, `ia<C-v>x41`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6116`.
  - `loop.py vim --casos` (Vim 9.1, `--set ai`): 600 casos al azar (`<C-v>` y `<C-q>` con códigos, teclas de Ctrl, nombres y emojis tras `i`, `a`, `A`, `I`, `o`, `O`, `R`, `cw`, `s`, `gi` y cuentas, con `.`, `u`, `<C-r>`, `<C-a>`, `".p`, marcas y macros). Con el motor de `dev`, 495 distintos de Vim; con la rama, 18, todos de diferencias que ya había (Tab de 4 espacios, `<C-q>` en normal, `<C-l>` que el motor no escribe, `bs=` de `-u NONE`, `` `[ `` y `` `] `` tras una flecha) salvo dos de `R<C-v><Left>` con `<C-w>`/`<C-u>`.
  - 98 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 92.
  - Mutaciones: sin anotar el carácter como tecla tras una flecha, sin pisar un solo carácter con el nombre, sin el NUL, sin `insLast` vacío, sin el código de las cifras y sin dejar a normal el resto de `<C-a>`: falla al menos una prueba cada vez (1, 2, 1, 5, 3 y 1).
  - Puerta: `verificar: VERDE (141 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (142 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 951 casos contra Vim 9.1 (rama 848 iguales, `dev` 221) y ninguna regresión real. Tres hallazgos, arreglados: `<C-a>` y `".` tras una flecha repetían el carácter en vez de correrlo como tecla; `<C-v>x30<C-d>` se tomaba por `0<C-d>`, también al repetir; y `Array.prototype.with`, que Firefox 114 no tiene. Menores, para después: `<C-v><C-h>` escribe `<BS>` (el motor lee `<C-h>` como Backspace antes), y el motor no escribe `<C-l>`, `<C-z>` ni `<C-\>` al insertar.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró lo de `<C-a>` y `0<C-d>`); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, saltadas teach (arma lecciones en un espacio de aprendizaje; el cambio es del motor), security-review (no toca cuentas ni el servidor) y migration-safety (no toca el progreso guardado)
- Issues: #207
- PR: #373
- Siguiente: `<C-v><C-h>` (que el motor lee como Backspace) y `<C-l>`, `<C-z>` y `<C-\>` al insertar, que Vim escribe; `<C-q>` en normal, que en Vim abre el visual por bloque; `^V` en el reemplazo de `:s` (`<C-r>.` de un `ia<C-v>x41`); un error dentro de `:g/…/norm` que corta el `:g`; el cursor tras `:s` con un salto literal en el reemplazo; `g-`, `g+` y `:undo N`; y lo del Loop 236 (`:normal dd` con `U` y el cursor de un `X`, `D`, `Y` o `V…d` visual rechazado)

## Loop 242 · ISSUE · 2026-12-26
- Qué: `<C-q>` en normal y en visual es `<C-v>`, como en Vim (`nv_cmds` los manda los dos a `nv_visual`). En normal abre el visual por bloque, con cuenta, registro, `gv`, `.`, macros y `<C-o>`. En visual cambia a bloque, o sale si ya lo era. En una macro se guarda tal cual (`^Q`). `parseNormal` lo lee como `<C-v>` y `visualKey` lo trata igual. Antes el motor lo ignoraba: `<C-q>jlx` borraba una letra. `docs/CONTENIDO.md` dice que vale en las soluciones y en `:normal`, porque el editor de la app deja Ctrl+q al navegador.
- Por qué: #207, y el «Siguiente» del Loop 241 (`<C-q>` en normal, que en Vim abre el visual por bloque). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6214`.
  - `loop.py vim --casos` (Vim 9.1): 600 casos al azar con `<C-q>` en normal, en visual, tras operadores y en macros. Con el motor de `dev` había 306 distintos de Vim; con la rama quedan 140, y los 140 son iguales a los que da el mismo caso con `<C-v>`: el operador forzado por bloque (`d<C-v>j`, 98) y `:let` en las macros.
  - 23 bordes de `<C-q>` como argumento (`r`, `f`, `m`, `"`, `g`, `z`, `@`, `q`, cuentas, `<C-o>`). Con `dev` había 13 distintos y con la rama quedan 2, `r<C-q>x` y `2d<C-q>jx`, que también lo son con `<C-v>`.
  - 22 casos nuevos en `engine.test.ts`, con lo que dejó Vim. Con el `engine.ts` de `dev` fallan los 22.
  - Mutaciones: sin el arreglo en `visualKey` fallan 3; sin el arreglo en `parseNormal`, 17.
  - Puerta: `verificar: VERDE (164 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (152 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con los 22 casos y otros 35 propios contra Vim 9.1, todos iguales, y sin regresiones en insertar, reemplazar, la línea de comandos ni `:normal`. Arreglé dos hallazgos: los casos `l<C-q>v` y ``<C-q>jl<C-c>`>`` pasaban también sin el cambio, y la doc no decía que `VimEditor` no toma Ctrl+q. Quedan tres menores para después: `<C-w><C-q>` abre el bloque, porque el motor no tiene `<C-w>` (le pasaba igual a `<C-w><C-v>`); `r<C-v>` no lee un carácter literal; y `d<C-v>j` no fuerza el bloque.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró dos casos que no probaban el cambio); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs, de reserva (23 bordes de `<C-q>` como argumento de otros comandos); saltada, design-critique (el cambio es del motor y no toca ninguna pantalla)
- Issues: #207
- PR: #374
- Siguiente: el operador forzado por bloque (`d<C-v>j`, `y<C-q>jP`, `g~<C-v>e`), que es lo que más difiere de Vim con `<C-v>`; `r<C-v>` con un carácter literal (`r<C-v>065`); `<C-v><C-h>`, que el motor lee como Backspace, y `<C-l>`, `<C-z>` y `<C-\>` al insertar, que Vim escribe; un error dentro de `:g/…/norm` que corta el `:g`; el cursor tras `:s` con un salto literal en el reemplazo; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 243 · ISSUE · 2026-12-26
- Qué: el operador forzado por bloque (`o_CTRL-V`): con `<C-v>` o `<C-q>` entre el operador y el movimiento (`d<C-v>j`, `y<C-q>jP`, `g~<C-v>e`, `c<C-v>jX<Esc>`), el operador toma el bloque visual que va de donde estaba el cursor (el principio del objeto, con un objeto de texto) a donde lo dejó el movimiento, incluido, como `do_pending_operator` de Vim. Tras `$` o `g_` el bloque llega al final de cada línea; `dd` y `_` bajan a la fila de la cuenta (`y`, a la columna deseada de la pantalla; los demás, al primer no blanco); `a"` y `2i"` incluyen lo que sigue; un movimiento que termina pasado el final toma el último carácter. `.` repite el operador con el movimiento desde el cursor, y `gv`, `'<` y `'>` vuelven al bloque. Un movimiento que no se movió (`d<C-v>0` en la columna 0) no borra con `d` ni con `c`, pero deja el bloque para `gv`. Aparte, `.` ya no se come el `0` de `dv0` o `d<C-v>0` como si fuera una cuenta. Antes el motor ignoraba el `<C-v>`: `d<C-v>j` borraba dos líneas enteras.
- Por qué: #207, y el «Siguiente» del Loop 242 (el operador forzado por bloque, `d<C-v>j`, `y<C-q>jP`, `g~<C-v>e`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6236`.
  - `loop.py vim --casos` (Vim 9.1): 1500 casos al azar con `d y c g~ gu gU g?` y `<C-v>`/`<C-q>` tras cuentas, registros y marcas, con unos 55 movimientos y objetos, y `u`, `.`, `gv`, `1v`, `P`, `p` y marcas después. Con el motor de `dev`, 1044 distintos de Vim; con la rama, 4, todos de antes (un objeto que falla deja un salto que usa `<C-o>`, `di"` fallido con `k`, y columnas de marcas con multibyte tras un cambio). Otros 1000 con otra semilla: 712 con `dev`, 5 con la rama, de las mismas clases y `"_y` que mueve `` `[ `` y `` `] ``.
  - 73 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 57 de los primeros 65, y los 8 de la revisión fallan con el primer commit.
  - Mutaciones: sin el último carácter, sin el vacío de `d`/`c`, sin el `gv` del vacío, sin las comillas, sin el `0` de `.`, sin la columna del `y` doble, sin `_`, sin el `.` de `c`, sin `$` y sin el `.` de `d`: falla al menos una prueba cada vez (4, 5, 1, 2, 1, 2, 2, 1, 1 y 2).
  - Puerta: `verificar: VERDE (154 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (157 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 5918 casos al azar y unos 60 dirigidos contra Vim 9.1 (`.` con cuentas, macros, `:norm`, `:g`, `gn`, registros, `dv`/`dV` y el bloque visual normal sin regresiones). Dos hallazgos, arreglados: `d<C-v>g_` no llegaba al final de cada línea, y `y<C-v>2_` buscaba la otra línea por bytes y no por columna de la pantalla. Lo demás que vio ya era distinto sin `<C-v>`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró `g_` y la columna del `y` doble); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, tech-debt (el diff solo agrega el aviso `forcedBlockDone` entre `execOperator` y `execNormal`; a pendientes, que `>` y `<` en un bloque usan espacios donde Vim pone tabuladores)
- Issues: #207
- PR: #375
- Siguiente: `r<C-v>` con un carácter literal (`r<C-v>065`); `<C-v><C-h>`, que el motor lee como Backspace, y `<C-l>`, `<C-z>` y `<C-\>` al insertar, que Vim escribe; un objeto de texto que falla (`ci(` sin paréntesis) y deja un salto que `<C-o>` usa, que Vim no deja; `"_y`, que en Vim no mueve `` `[ `` ni `` `] ``; un error dentro de `:g/…/norm` que corta el `:g`; el cursor tras `:s` con un salto literal en el reemplazo; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 244 · ISSUE · 2026-12-26
- Qué: `r<C-v>` y `r<C-q>` ponen un carácter literal, como `nv_replace` de Vim con `get_literal`: `r<C-v>065`, `r<C-v>x41`, `r<C-v>o101` y `r<C-v>u00e9` ponen el carácter de ese código; `r<C-v><Esc>` un `^[`, `r<C-v><CR>` un `^M` que no parte la línea, y el carácter 0 o el salto (`r<C-v><C-j>`, `r<C-v>010`) un NUL, como al insertar. Esc y Ctrl+c tras `r<C-v>` son el carácter, no cancelan. La tecla que corta la cuenta (`r<C-v>65l`) hace lo suyo después, como `vungetc`, también tras `i<C-o>`, donde se escribe. `.` repite el carácter (se anota `r<C-v>U` con su código), con cuenta. Una tecla sin código (`r<C-v><Left>`) no pone nada. Antes `r<C-v>` fallaba y lo que seguía se leía como comandos sueltos.
- Por qué: #207, y el «Siguiente» del Loop 243 (`r<C-v>` con un carácter literal). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6309`.
  - `loop.py vim --casos` (Vim 9.1): 400 casos al azar de `r<C-v>`/`r<C-q>` con 20 formas del carácter, prefijos y `.`, `u`, `p` después: con `dev`, 324 distintos de Vim; con la rama, 0. Otros 600 con otra semilla, con `i<C-o>`, `A<C-o>`, `<C-a>`, `".p` y macros: con `dev`, 427; con la rama, 5, de dos rarezas de Vim que no se copian (al repetir con `.` un carácter que es una cifra, como `r<C-v>o8`, Vim vuelve a leer el código y pone `^H`; y grabar con `q` alrededor de `r<C-v>` mete una tecla de espera en el registro).
  - 34 casos nuevos en `engine.test.ts`: 33 en la tabla, con lo que dejó Vim, de los que fallan 30 con el `engine.ts` de `dev` (los otros 3 comprueban que nada cambia); y el de la grabación, que falla con el primer commit.
  - Puerta: `verificar: VERDE (135 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (143 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 150 casos contra Vim 9.1 y `dev` (macros llenadas con `"ay$`, `.`, `<C-o>`, `r` normal, `z`, `d<Esc>`, visual sin cambios). Un hallazgo arreglado: la `q` que corta la cuenta y cierra la grabación quedaba en la macro. Quedan tres menores: en `:normal` la tecla devuelta corre enseguida y Vim la descarta (o la pasa a la línea siguiente con `:%norm`); un `:normal` que termina con el literal a medias no lo completa (igual que en `dev`); y tres casos solo comprueban que nada cambia.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró la `q` grabada); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, plain-language (para el comentario del issue y el PR; nada que cambiar en el código); saltadas, motion-foundations y auth-and-authorization (el cambio no toca pantallas, animación, cuentas ni claves)
- Issues: #207
- PR: #376
- Siguiente: `r<C-v>` en visual (`vlr<C-v>065`, `<C-v>jr<C-v>x41`); la tecla devuelta de `r<C-v>` dentro de `:normal` y `:%norm`, y un `:normal` que termina con el literal a medias; `<C-v><C-h>`, que el motor lee como Backspace, y `<C-l>`, `<C-z>` y `<C-\>` al insertar, que Vim escribe; un objeto de texto que falla (`ci(` sin paréntesis) y deja un salto que `<C-o>` usa; `"_y`, que en Vim no mueve `` `[ `` ni `` `] ``; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 245 · ISSUE · 2026-12-26
- Qué: `r<C-v>` y `r<C-q>` en visual (por caracteres, por líneas y en bloque) ponen un carácter literal en toda la selección, como `nv_replace` de Vim con `VIsual_active`: `vlr<C-v>065`, `vlr<C-v>x41`, `Vr<C-v>u00e9`, `<C-v>jlr<C-v>065`, `vlr<C-v><Esc>` (un `^[`), `vlr<C-v><CR>` (un `^M` que no parte la línea) y el NUL de `vlr<C-v>010`. La tecla que corta la cuenta (`vlr<C-v>65l`) hace lo suyo después, ya en normal; una tecla sin código (`vlr<C-v><Left>`) no reemplaza y deja la selección, como en Vim. `.`, `u` y `gv` siguen igual que con `r` normal. Aparte, en el reemplazo por bloque un carácter de control (`^C`, `^[`, `^M`, un tab, el NUL) ocupa una columna, y uno que se ve como `<85>` cuenta dos, como `op_replace` de Vim, que solo mira si `mb_char2cells` pasa de 1. Antes, `vlr<C-v>065` salía del visual sin reemplazar y leía `065` como comandos.
- Por qué: #207, y el «Siguiente» del Loop 244 (`r<C-v>` en visual, `vlr<C-v>065`, `<C-v>jr<C-v>x41`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6343`.
  - `loop.py vim --casos` (Vim 9.1): 500 casos al azar de `r<C-v>`/`r<C-q>` tras 15 formas de abrir el visual (`v`, `V`, `<C-v>`, `<C-q>`, con cuenta, `$`, `w`, `e`), con 20 formas del carácter y `.`, `u`, `<C-r>`, `gv`, `x`, `p` después. Con el motor de `dev`, 471 distintos de Vim; con el primer arreglo, 88; con el ancho de los caracteres de control en el bloque, 35. De esos 35, 31 son la rareza de Vim que no se copia (al repetir con `.`, Vim vuelve a leer el carácter crudo: `^V` empieza otro literal, Esc sale y Enter parte la línea) y 4 son la columna del cursor tras `gv` con caracteres anchos, que ya era distinta con `r` sin `<C-v>` (`<C-v>j$r😀gv`, `2vlr😀gv`, `<C-v>2lrÿgv`, comprobado con el motor de `dev`).
  - 33 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 30 de los 31 primeros (el que pasa comprueba que `u` vuelve al texto).
  - Mutaciones: sin el ancho de los caracteres de control fallan 7; sin devolver la tecla que corta la cuenta en visual, 3; en bloque, 2.
  - Puerta: `verificar: VERDE (146 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (151 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con los 31 casos y unos 25 propios contra Vim 9.1 (`<C-q><C-q>`, `Vr<C-v><CR>`, `3vr<C-v>065`, `i<C-o>vlr<C-v>65l`, `<Del>`, `<BS>`, la tecla devuelta con `"ayl` y `:`), todos iguales. Dos hallazgos, arreglados: un carácter de U+0080 a U+009F (que se ve como `<85>`) dividía el bloque por 4 en vez de por 2, y el comentario daba `r<C-v>065` como ejemplo del NUL.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró el `<85>`); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, saltadas make-interfaces-feel-better (el cambio es del motor, sin pantalla), query-discipline (no toca el progreso) y error-handling (no hay errores ni red que manejar)
- Issues: #207
- PR: #377
- Siguiente: la columna del cursor tras `gv` después de reemplazar con un carácter ancho (`<C-v>j$r😀gv`, `2vlr😀gv`); `r<Esc>` en visual por caracteres, que en Vim deja la selección y el motor la cierra; la tecla devuelta de `r<C-v>` dentro de `:normal` y `:%norm`; `<C-v><C-h>`, que el motor lee como Backspace, y `<C-l>`, `<C-z>` y `<C-\>` al insertar; un objeto de texto que falla y deja un salto que `<C-o>` usa; `"_y`, que en Vim no mueve `` `[ `` ni `` `] ``; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 246 · ISSUE · 2026-12-26
- Qué: `"_y` y `:y _` ya no mueven `'[` ni `']`, por caracteres, por líneas y en bloque, como `op_yank` de Vim, que sale antes de anotarlos con el agujero negro: `jyw"_yiwk`]` vuelve al final de la copia de antes, y sin una copia antes `` `] `` falla y el cursor no se mueve. Con `"a"_yw` no los mueve y con `"_"ayw` sí (manda el último registro). Aparte, `r<Esc>` en visual por caracteres y por líneas cancela el `r` y deja la selección, como `normal_cmd` de Vim (`clearop` sin salir del visual), y la tecla siguiente actúa sobre ella (`vlr<Esc>d` borra la selección); en bloque ya era así.
- Por qué: #207, y el «Siguiente» del Loop 245 (`"_y`, que en Vim no mueve `` `[ `` ni `` `] ``, y `r<Esc>` en visual por caracteres). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6376` (un rojo de carga, `src/screens/Workshops.test.tsx`, que pasó aislado).
  - `loop.py vim --casos` (Vim 9.1): 22 casos dirigidos, con el motor de `dev` 13 distintos y con el arreglo 1 (`vlr<C-c>`, que el arnés manda como `^C` literal). 380 casos al azar (`"_y` con 18 formas, después de 11 preparaciones y antes de 15 comprobaciones de marcas, `gv`, `p`, `u` y `.`; `r<Esc>` tras 11 formas de abrir el visual, con macros): 14 distintos, todos de antes de este cambio (una `q` en visual no cierra la grabación de la macro: `qqvq@q` ya era distinto en `dev`) o del arnés («pendiente» tras un operador a medias o un `"_y` en visual). `:y _`: 8 casos, todos iguales.
  - 31 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 19 de los 27 primeros (los que pasan comprueban lo que ya andaba).
  - Puerta: `verificar: VERDE (134 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (153 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con las 27 pruebas y 63 casos propios contra Vim 9.1. Un hallazgo arreglado: `:y _` todavía movía las marcas. Dos de antes, que quedan en el «Siguiente»: `r` seguido de otra tecla especial en visual (`vlr<Up>d`, `vlr<BS>d`) cierra la selección, y `vlr<Tab>`/`vlr<CR>` no reemplazan; y una `q` en visual no cierra la grabación de la macro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró `:y _`); revisión: subagente (opus) · high
- Skills: iteracion; de turno, code-simplification (sobre el diff; nada que cambiar); saltada, security-review (el cambio es del motor, sin cuentas, claves, red ni datos de la persona)
- Issues: #207
- PR: #378
- Siguiente: `r` seguido de una tecla especial en visual (`vlr<Up>d`, `vlr<BS>d`), que en Vim deja la selección, y `vlr<Tab>`/`vlr<CR>`, que en Vim reemplazan con `\t` y `\r`; una `q` en visual que cierre la grabación de la macro (`qqvq@q`, `qavlq<Esc>0@a`); la columna del cursor tras `gv` después de reemplazar con un carácter ancho; la tecla devuelta de `r<C-v>` dentro de `:normal` y `:%norm`; `<C-v><C-h>` y `<C-l>`, `<C-z>` y `<C-\>` al insertar; un objeto de texto que falla y deja un salto que `<C-o>` usa; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 247 · ISSUE · 2026-12-26
- Qué: `r` seguido de una flecha, `<BS>` o `<Del>` en visual cancela el `r` y deja la selección, como `nv_replace` de Vim (`clearopbeep` sin salir del visual), y la tecla siguiente actúa sobre ella (`vlr<Up>d` borra la selección); el pitido corta lo que queda de una macro, también en bloque (`qavlr<Up>dqj0@a` deja la segunda línea intacta y en visual). `<Tab>` y `<C-i>` ponen un tab en cada carácter de la selección, por caracteres, por líneas y en bloque, y `<CR>` (o `<C-m>`) un `\r` por carácter, sin partir la línea, por caracteres y por líneas. Antes, `vlr<Up>d` salía del visual sin reemplazar y `vlr<Tab>` no hacía nada.
- Por qué: #207, y el «Siguiente» del Loop 246 (`r` seguido de una tecla especial en visual, `vlr<Up>d`, `vlr<BS>d`, y `vlr<Tab>`/`vlr<CR>`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6407`.
  - `loop.py vim` (Vim 9.1): 38 casos dirigidos (`vlr<Up>`, `<Down>`, `<Left>`, `<Right>`, `<BS>`, `<Del>`, `Vr<Up>d`, `vjr<BS>x`, `<C-v>jr<Up>d`, `vlr<Tab>`, `vlr<CR>`, `<C-i>`, `<C-m>`, `Vr<Tab>`, `vjr<CR>`, `3vr<CR>`, `u`, `gv`, `.`, bloque con `<Tab>` y `<C-i>`, y cinco macros); lo que dejó Vim va en la prueba.
  - 26 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 20 de los 21 primeros (el que pasa, `<C-v>jr<Up>d`, ya andaba en bloque). Con el primer arreglo, las cuatro macros del pitido fallaban.
  - Puerta: `verificar: VERDE (148 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (166 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con los 21 casos y unos 50 propios contra Vim 9.1 (macros, `.`, `gv`, `u`/`<C-r>`, cuenta, bloque, `:normal`). Un hallazgo arreglado: sin el pitido, `r<Up>` en visual no cortaba la macro y lo que seguía operaba sobre la selección (en bloque ya pasaba antes). Quedan distintos de Vim, de antes: `vlr<C-h>` (el motor lee `<C-h>` como `<BS>`), `vlr<C-a>` y otros Ctrl, que en Vim ponen el carácter de control, `vlr<C-j>` y `<C-v>jr<CR>`, que en Vim parten la línea, y `:normal vlr<Tab><CR>`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró el pitido); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, saltadas teach (arma lecciones en un espacio de enseñanza; no calza con un borde del motor), accessibility y click-path-audit (no hay pantalla ni recorrido tocados)
- Issues: #207
- PR: #379
- Siguiente: `r` con un Ctrl en visual (`vlr<C-a>`, `vlr<C-h>`), que en Vim pone el carácter de control; `vlr<C-j>` y `<C-v>jr<CR>`, que en Vim parten la línea; `:normal vlr<Tab><CR>`; una `q` en visual que cierre la grabación de la macro (`qqvq@q`); la columna del cursor tras `gv` después de reemplazar con un carácter ancho; la tecla devuelta de `r<C-v>` dentro de `:normal`; un objeto de texto que falla y deja un salto que `<C-o>` usa; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 248 · ISSUE · 2026-12-26
- Qué: `q` en visual cierra la grabación de la macro y deja la selección, como `nv_record` de Vim (`qqvq@q` graba `v`; `qavlq<Esc>0@a` vuelve a seleccionar), y con un registro detrás abre una con la selección puesta (`vqad`), en los tres modos visuales. `@` en visual corre el registro sobre la selección, como `nv_at`, con cuenta y con `@@` (`qqwqvl2@qd`). Mientras corre un registro, la `q` en visual no graba, no cierra y no espera un registro (`reg_executing`); dentro de `:normal`, sí. Antes el motor ignoraba `q` y `@` en visual.
- Por qué: #207, y el «Siguiente» del Loop 247 (una `q` en visual que cierre la grabación de la macro, `qqvq@q`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6433`.
  - `loop.py vim --casos` (Vim 9.1): 25 casos dirigidos; con el motor de `dev`, 20 distintos, y con el arreglo, ninguno. 160 casos al azar (grabar y cerrar en normal y en visual, `@` en visual con cuenta, tres textos y ocho formas de abrir el visual): 1 distinto, `qaVjxlqxj0@agv`, que ya era distinto en `dev`.
  - 22 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 18 de los 19 primeros.
  - Puerta: `verificar: VERDE (159 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (161 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 130 casos propios contra Vim 9.1 (mayúsculas, cuentas y registros delante de la `q`, `@:`, `@.`, macros recursivas, `.` y `u`, `:normal`). Un hallazgo arreglado: la `q` en visual obedecía dentro de `@` (`vqcd` en `@b` dejaba una grabación colgada). Quedan distintos de Vim, de antes: la `q` en normal dentro de `@` (`qcxq` en `@b`); un objeto de texto inválido en visual (`viZ`) que no falla ni corta la macro; un `j` que no baja en bloque y no corta la macro; `:normal` que termina en visual sale a normal; `"bq` en normal no cierra la grabación; `q:`, `q/` y `q?`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró la `q` dentro de `@`); revisión: subagente (opus) · high
- Skills: iteracion; de turno, testing-strategy (las pruebas cubren los tres modos, la cuenta, `@@`, el registro vacío y el contenido del registro)
- Issues: #207
- PR: #380
- Siguiente: la `q` en normal dentro de `@`, que en Vim no graba ni espera un registro (`qcxq` en `@b`); un objeto de texto inválido en visual (`viZ`, `ab` sin paréntesis) que en Vim falla y corta la macro; un `j` que no baja en bloque dentro de una macro; `:normal` que termina en visual, que en Vim deja la selección; `"bq` en normal, que en Vim cierra la grabación; `r` con un Ctrl en visual (`vlr<C-a>`, `vlr<C-h>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna del cursor tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`; y lo del Loop 236

## Loop 249 · ISSUE · 2026-12-26
- Qué: la `q` en normal mientras corre un registro (`@`) no graba, no cierra y no espera un registro, como `reg_executing` de Vim (`qcxq` en `@b` deja a la `c` como comando; grabando por fuera, la `q` de adentro no cierra). Grabando, una `q` con cuenta o registro delante (`2q`, `"bq`, `"_q`, `"qq`) cierra la grabación y el prefijo queda en el registro (`qax"bq` guarda `x"b`), como `normal_cmd_needs_more_chars` y `nv_record`. `@:` ya no cuenta como registro en curso: un `:normal` corrido con `@:` graba y cierra con `q`, en normal y en visual.
- Por qué: #207, y el «Siguiente» del Loop 248 (la `q` en normal dentro de `@`, `qcxq` en `@b`; `"bq` en normal, que en Vim cierra la grabación). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6455`.
  - `loop.py vim --casos` (Vim 9.1): 8 casos dirigidos y 10 de borde; 200 casos al azar (un registro `b` con `q`, `x`, `l`, `w`, `2`, `d` corrido con `@b`, y grabaciones con `qa`, `"bq`, `2q`, `"b2q`, `@a`, `@@`, `u`): con el motor de `dev`, 36 distintos; con el arreglo, ninguno. De los de borde queda distinto `qaxgqx@a` (el motor no tiene `gq`), que ya era distinto en `dev`.
  - 19 casos nuevos en `engine.test.ts` con lo que dejó Vim; con el `engine.ts` de `dev` fallan 12 de las 13 primeras pruebas.
  - Puerta: `verificar: VERDE (163 s)` con `PUERTA VERDE · sello guardado`; tras el arreglo de la revisión, `verificar: VERDE (169 s)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con casos propios contra Vim 9.1 (prefijos, `@` anidados, `:normal`, `<C-o>` en insertar, `.` y `u`). Un hallazgo arreglado: `@:` subía el contador de registros en curso y la `q` de un `:normal` corrido con `@:` dejaba de grabar (`:norm qcxq<CR>@:`), y el mismo arreglo dejó como Vim la `q` en visual con `@:`. Quedan distintos de Vim, de antes: `<C-o>q` sin prefijo guarda el `<C-o>` en el registro; `gq` grabando; los bytes especiales de `r<C-v>65` en el registro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró `@:`); revisión: subagente (opus) · high
- Skills: iteracion; de turno, cazar-bugs (bordes de la `q` contra Vim: `"_q`, `"qq`, `dq`, `gq`, `:normal "bq`, `2q` dentro de `@`); saltada, product-lens (un borde del editor, sin decisión de producto)
- Issues: #207
- PR: #381
- Siguiente: `<C-o>q` sin prefijo, que en Vim no deja el `<C-o>` en el registro (`qaix<C-o>qy<Esc>"ap`); `gq` como operador; un objeto de texto inválido en visual (`viZ`) que en Vim falla y corta la macro; un `j` que no baja en bloque dentro de una macro; `:normal` que termina en visual, que en Vim deja la selección; `r` con un Ctrl en visual (`vlr<C-a>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 250 · ISSUE · 2026-12-26
- Qué: `<C-o>q` cierra la grabación sin guardar el `<C-o>` en el registro, como `get_recorded` de Vim 9.1 (con `restart_edit` y un Ctrl-O al final): `qaix<C-o>q` guarda `ix`, y `ix<C-o>qay<C-o>q` guarda `y`. Con un prefijo (`<C-o>2q`, `<C-o>"bq`) o con otra tecla antes de la `q` (`<C-o>vq`), el `<C-o>` queda, como en Vim. Antes el motor guardaba el `<C-o>`, y `@a` lo volvía a teclear.
- Por qué: #207, y el «Siguiente» del Loop 249 (`<C-o>q` sin prefijo, que en Vim no deja el `<C-o>` en el registro, `qaix<C-o>qy<Esc>"ap`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6474`.
  - `loop.py vim` (Vim 9.1): 12 casos dirigidos (insertar, reemplazar, `A`, prefijos, `<C-o>v`, grabación abierta con `<C-o>qa`); lo que dejó Vim va en la prueba. `loop.py vim --casos` con 200 casos al azar (grabaciones con `i`, `a`, `A`, `R`, `I`, `<C-o>`, `q`, `2q`, `"bq`, `"ap`, `@a`, `u`, `.`): con el motor de `dev`, 17 distintos; con el arreglo, ninguno.
  - 12 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 8 (los 4 que pasan cuidan que el `<C-o>` quede cuando no es lo último antes de la `q`).
  - Puerta: `verificar: VERDE (123 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 55 casos propios contra Vim 9.1 (reemplazo, `.`, visual con `<C-o>v`, prefijos, `:normal`, `@b` corriendo, `qA`, grabaciones encadenadas). Sin hallazgos que arreglar; uno menor: el comentario de `stopRecording` nombra solo `<C-o>q`, y la regla también vale con `<C-o>v<C-o>q` (el código ya hace lo de Vim). Quedan distintos de Vim, de antes: grabar en el registro sin nombre (`q"ix<Esc>qp`); `gR` no existe en el motor.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, saltadas auth-and-authorization (un borde del editor, sin cuentas ni claves), postgres-patterns (no toca datos) y ux-copy (no cambia textos de pantalla)
- Issues: #207
- PR: #382
- Siguiente: grabar en el registro sin nombre (`q"ix<Esc>qp`, que en Vim guarda y pega); `gq` como operador; un objeto de texto inválido en visual (`viZ`) que en Vim falla y corta la macro; un `j` que no baja en bloque dentro de una macro; `:normal` que termina en visual, que en Vim deja la selección; `r` con un Ctrl en visual (`vlr<C-a>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 251 · ISSUE · 2026-12-27
- Qué: grabar con `q"` cuando todavía no se copió ni se borró nada deja la macro en `""`, como en Vim 9.1: con `y_previous` vacío, Vim lee `""` de `"0`, así que `q"ix<Esc>qp` la pega y `q"ix<Esc>q@"` la corre. Lo mismo vale para `q0xqp`. Antes el motor no pegaba ni corría nada. Si antes se borró o se copió algo, `""` sigue siendo eso (`xq"iy<Esc>qp` pega la `u`).
- Por qué: #207, y el «Siguiente» del Loop 250 (grabar en el registro sin nombre, `q"ix<Esc>qp`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6486`.
  - `loop.py vim` (Vim 9.1, `--set ai --set et --set sw=4 --set backspace=indent,eol,start`): 9 casos dirigidos; lo que dejó Vim va en la prueba. `loop.py vim --casos` con 200 casos al azar que empiezan grabando (`q"`, `q0`, `qa`, `"_xq"`, `ylq"`) y después pegan o corren (`p`, `P`, `@"`, `""p`, `"0p`, `.`, `@@`, `u`): con el motor de `dev`, 36 distintos; con el arreglo, ninguno. Otros 300 al azar más generales: 0 distintos antes y después.
  - 7 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 4 (los 3 que pasan cuidan que `""` siga siendo lo borrado).
  - Puerta: `verificar: VERDE (150 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 69 secuencias propias contra Vim 9.1 (`"_`, borrados que fallan, grabar en otros registros, `u`, órdenes de `:`, `<C-r>"`, visual, `<C-o>q`). No encontró nada; confirmó que la prueba falla con el `engine.ts` de `dev`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, typescript-patterns (nada que cambiar); saltadas motion-foundations (sin animación ni pantallas) y plain-language (sin textos para el jugador)
- Issues: #207
- PR: #383
- Siguiente: `gq` como operador; un objeto de texto inválido en visual (`viZ`) que en Vim falla y corta la macro; un `j` que no baja en bloque dentro de una macro; `:normal` que termina en visual, que en Vim deja la selección; `r` con un Ctrl en visual (`vlr<C-a>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 252 · ISSUE · 2026-12-27
- Qué: un objeto de texto o un movimiento que falla en visual corta la macro, como en Vim 9.1 (`nv_object` y los movimientos llaman a `clearopbeep`): `iZ`, `a;`, un `i(` sin paréntesis o sobre `()`, `it` sin etiqueta, `v9iw` sin tantas palabras, `j` en la última línea, `l` al final, `fz` sin la letra. La selección sigue y lo que quedaba de la macro no corre. Antes la macro seguía y borraba de más (`qqlviZd<Esc>xq@q`). Un `<Esc>` después de `i` solo cancela y la macro sigue; `<C-c>` la corta. Fuera de una macro no cambia nada.
- Por qué: #207, y el «Siguiente» del Loop 251 (un objeto de texto inválido en visual, `viZ`, que en Vim falla y corta la macro; con él, un `j` que no baja en bloque dentro de una macro). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6486`.
  - `loop.py vim --casos` (Vim 9.1): 1980 casos de objetos en visual (23 objetos × `i`/`a` × 5 cursores × 3 textos, sueltos y en macros): con el motor de `dev`, 928 distintos; con el arreglo, 0. Otros 900 al azar de movimientos y objetos en visual con `--set ai --set et --set sw=4 --set backspace=indent,eol,start`, sueltos y en macros con `@q`, `2@q` y `@@`: `dev` 338 distintos, el arreglo 22, de los que 21 ya estaban y 1 es `w` al final del texto, que en el motor no falla (anterior al cambio, va al «Siguiente»).
  - 23 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 18 de los 22 de la tabla (los 4 que pasan son de control) y el de `v9iw` falla al quitar su línea.
  - Puerta: `verificar: VERDE` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 3428 casos propios contra Vim 9.1 (unos 120 movimientos y objetos en v, V y bloque, sueltos, en macros y en `:normal`) y 56 dirigidos (cuentas, `<Esc>`/`<C-c>` tras `i`, `gn`, `*`, `@:`, `.`): 0 regresiones, 410 casos arreglados. Encontró dos `fail()` sin prueba (`v9iw` y `vi(` sobre `()`), ya cubiertos, y `w` al final del texto, anterior al cambio.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling (nunca tragarse un error en silencio: es el arreglo, y dejó a la lista la tecla inexistente en visual); saltadas make-interfaces-feel-better (sin pantallas) y security-review (un borde del editor, sin cuentas ni claves)
- Issues: #207
- PR: #384
- Siguiente: `w`, `W` y `<C-v>w` sobre el último carácter del texto, que en Vim fallan (`fwd_word`) y cortan la macro, en normal y en visual; una tecla que no existe en visual, que en Vim pita y corta la macro; `gq` como operador; `:normal` que termina en visual, que en Vim deja la selección; `r` con un Ctrl en visual (`vlr<C-a>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 253 · ISSUE · 2026-12-27
- Qué: `w` y `W` que empiezan en el último carácter del texto (o en la última línea vacía) fallan como en Vim 9.1 (`fwd_word`): sin operador pitan y cortan lo que quedaba de la macro, en normal y en visual (`qqwxq@q` desde la última palabra ya no borra una letra de más). Una vuelta que se sale del texto a mitad de camino termina bien y no corre las que faltan (`2w` desde la penúltima palabra no falla). El último carácter incluye sus marcas combinantes (el FE0F de ❤️), como `utfc_ptr2len`, y fuera de visual el cursor vuelve a su principio. Con un operador no cambia nada.
- Por qué: #207, y el «Siguiente» del Loop 252 (`w`, `W` y `<C-v>w` sobre el último carácter del texto, que en Vim fallan y cortan la macro, en normal y en visual). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6509`.
  - `loop.py vim --casos` (Vim 9.1), tres tandas. 6240 dirigidos (`w`/`W`/`2w`/`3W` en normal, `v`, `V` y `<C-v>`, en macros, con `u`, operadores y `:normal`): con el motor de `dev`, 1313 distintos; con el arreglo, 0. 1200 al azar (emojis, varias líneas, `@@`, `2@q`, `:normal`): `dev` 182, el arreglo 28, todos `:normal` que termina en visual (ya estaban). 500 con marcas combinantes: `dev` 308, el arreglo 201, todos ya distintos en `dev` (el cursor sobre la marca, `x` que la deja suelta). Ningún caso empeora.
  - 15 casos nuevos en `engine.test.ts`; con el `engine.ts` y el `text.ts` de `dev` fallan 8 (los 7 que pasan son controles: con operador, desde antes del final, fuera de una macro).
  - Puerta: `PUERTA VERDE · sello guardado (rojo de carga: src/screens/Workshops.test.tsx)`. Rojo de carga: `src/screens/Workshops.test.tsx` pasa aislado.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 1474 casos propios contra Vim 9.1 (cuentas hasta `10W`, `@@`, `2@q`, `:normal @q`, visual tras `$`, `cw`/`dw`/`yw`/`gUw` con `.`, última línea vacía, emojis). Encontró dos cosas, arregladas: el último carácter no contaba sus marcas combinantes (`:normal wx` sobre el ❤ de ❤️ borraba el FE0F) y 4 pruebas que `dev` ya cumplía, cambiadas por casos que distinguen.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, teach (mirar si un reto enseña `w` al final del texto y su `solution` depende del cambio: la puerta corre todas; nada que cambiar); saltadas migration-safety (no toca el progreso) y accessibility (sin pantallas)
- Issues: #207
- PR: #385
- Siguiente: el cursor que queda sobre una marca combinante (`$` en `abc ❤️`) y `x` que la deja suelta; una tecla que no existe en visual, que en Vim pita y corta la macro; `gq` como operador; `:normal` que termina en visual, que en Vim deja la selección; `r` con un Ctrl en visual (`vlr<C-a>`); `vlr<C-j>` y `<C-v>jr<CR>`; la columna tras `gv` después de reemplazar con un carácter ancho; un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 254 · ISSUE · 2026-12-27
- Qué: una marca combinante (el FE0F de ❤️, el U+20E3 de 1️⃣, un acento suelto como e + U+0301) va con el carácter de antes, como `utfc_ptr2len` y `mb_head_off` de Vim. El cursor ya no queda sobre ella (`$` en `abc ❤️` queda sobre el ❤), `l`, `h`, `e`, `b` y los objetos de palabra la cruzan con su carácter, y `x`, `s`, `D`, `P`, `p`, `r`, `v…d`, `<Right>` y `<Del>` en insertar no la dejan suelta. `r` cuenta caracteres (`v$r-` sobre `1️⃣2 1️⃣` pone cuatro guiones; `2r-` sobre ❤️ falla). En la pantalla no ocupa columna: `j`, `|` y el borde de un bloque no caen sobre ella (`<C-v>Ay` sobre el ❤ de `x❤️ b` escribe después del ❤️).
- Por qué: #207, y el «Siguiente» del Loop 253 (el cursor que queda sobre una marca combinante, `$` en `abc ❤️`, y `x` que la deja suelta). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6524`.
  - `loop.py vim --casos` (Vim 9.1), cuatro tandas. 728 dirigidos (56 teclas × 13 textos con marcas): con el motor de `dev`, 262 distintos; con el arreglo, 13, todos `$gu` que Vim deja pendiente (ya estaban). 5500 al azar (emojis, marcas, varias líneas, insertar, visual, operadores): `dev` 1025, el arreglo 196; los 2 que el arreglo no hace como Vim y `dev` sí ya eran distintos y el FE0F suelto los tapaba (`S` sin `ai` conserva la sangría, `<Del>` al final de la línea sin `backspace=eol`). 2500 de visual de bloque con marcas: `dev` 509, el arreglo 1. 13 de la revisión: `dev` 8, el arreglo 0.
  - Tiempo del motor en una línea de 10 000 caracteres y otra con 8 000 marcas (skill de turno): `dev` 211-228 ms, el arreglo 227-239 ms, dentro del ruido.
  - 31 casos nuevos en `engine.test.ts`; con el `engine.ts` y el `text.ts` de `dev` fallan 29 (los 2 que pasan son controles sin marcas).
  - Puerta: `verificar: VERDE` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 18 550 casos propios contra Vim 9.1 y 6000 al azar sin marcas (0 diferencias con `dev`). Encontró una regresión, arreglada en el segundo commit: en visual de bloque, `j` y `|` caían sobre la marca (ancho 1 en el motor, 0 en Vim) y el cursor se corría un carácter a la izquierda (`<C-v>j~` desde la `c` de `abcdef` sobre `x❤️ b`). Dos menores quedan al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró el bloque); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, performance-optimization (medir antes de dar por bueno un paso más caro por carácter: dentro del ruido, nada que cambiar); saltadas design-critique (sin pantallas) y auth-and-authorization (un borde del editor, sin cuentas ni claves)
- Issues: #207
- PR: #386
- Siguiente: buscar una marca suelta (`/` + U+FE0F) parte dentro del carácter y `n` no avanza; un cursor inicial puesto sobre una marca; `R` y `<BS>` que dejan suelta la marca del carácter que reemplazan o borran; `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo; una tecla que no existe en visual, que en Vim pita y corta la macro; `gq` como operador; `:normal` que termina en visual; `r` con un Ctrl en visual (`vlr<C-a>`); un error dentro de `:g/…/norm` que corta el `:g`; `g-`, `g+` y `:undo N`

## Loop 255 · ISSUE · 2026-12-27
- Qué: al escribir, una marca combinante (el FE0F de ❤️, el U+20E3 de 1️⃣, un acento suelto como e + U+0301) también va con su carácter. En modo reemplazar, una letra pisa el carácter entero con sus marcas (`$Rz` sobre `abc ❤️` deja `abc z`, no `abc z` + FE0F) y Backspace lo devuelve entero; al insertar, Backspace, `<C-h>`, `<C-w>` y `<Left>` retroceden un carácter con sus marcas, como `ins_bs` de Vim sin `delcombine`, y `<C-w>` le da a la marca la clase de su carácter (`A<C-w>` sobre `éxy` con la é compuesta borra la palabra entera).
- Por qué: #207, y el «Siguiente» del Loop 254 (`R` y `<BS>` que dejan suelta la marca del carácter que reemplazan o borran). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6555`.
  - `loop.py vim --casos` (Vim 9.1, `--set backspace=indent,eol,start`, la opción que imita el motor). 243 dirigidos con marcas (`R`, `<BS>`, `<C-w>`, `<C-u>`, `<Left>`, `.`, `u` sobre 9 textos): con el motor de `dev`, 98 + 53 distintos; con el arreglo, 0. Sus 101 controles sin marcas: 0 y 0. 3000 al azar (emojis, marcas, insertar y reemplazar con flechas, Enter, Supr y `.`): `dev` 340, el arreglo 106; los 2 que el arreglo no hace como Vim y `dev` sí también fallan sin marcas (`<Del>` y Enter en reemplazar), y la marca suelta los tapaba.
  - 27 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 24 (los 3 que pasan son controles sin marcas).
  - Puerta: `verificar: VERDE (136 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 80 bordes propios contra Vim 9.1 (varias marcas seguidas, marca tras Tab o al principio, Tab y Enter en reemplazar, `.`, `u`, `3R` tras `R`): la rama 3 distintos, `dev` 38; los 3 ya estaban. Sin hallazgos que arreglar.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (entradas de borde sobre las cinco funciones tocadas: la tanda al azar; lo que encontró va al «Siguiente»); saltada accessibility-engineering (un borde del editor, sin pantallas)
- Issues: #207
- PR: #387
- Siguiente: `<Del>` y Enter en reemplazar que no hacen lo de Vim aun sin marcas (`R<C-h><Del><CR>Qz<Del>` sobre `é eQba`); una marca sin carácter base (al principio de la línea) que Vim pone en la clase de palabra y el motor en la de puntuación (`A<C-w>` sobre U+0301 U+0301 `abc`); Tab a media línea en reemplazar con `sts=4`; y lo que quedaba del Loop 254: buscar una marca suelta (`/` + U+FE0F), un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, una tecla que no existe en visual, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, un error dentro de `:g/…/norm`, `g-`, `g+` y `:undo N`

## Loop 256 · ISSUE · 2026-12-27
- Qué: al salir tras un Enter que sangró la línea, el cursor queda sobre el último carácter como en Vim 9.1 (`stop_insert`): si lo que quedó después del Enter es un solo carácter de un byte, Vim lleva el cursor al final antes de que Esc retroceda. Pasa al insertar (`$i<CR><Esc>` sobre `  ab` deja el cursor en la `b`, no en la sangría), al reemplazar (`R<CR>`, también con cuenta y tras `<Del>`) y con `r<CR>`, con su marca `^` (`gi` vuelve al final); `.` e `i` siguen desde ahí (`$i<CR><Esc>.` ya no se come la sangría). Con é o un emoji (más de un byte), tras una flecha o con algo escrito después, no cambia nada, como en Vim.
- Por qué: #207, y el «Siguiente» del Loop 255 (`<Del>` y Enter en reemplazar que no hacen lo de Vim aun sin marcas). Con `--set ai` (el motor sangra siempre), `<Del>` y Enter en reemplazar ya coincidían en 177 casos dirigidos; lo que quedaba distinto era el cursor al salir tras Enter, también al insertar. Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6582`.
  - `loop.py vim --casos` (Vim 9.1, `--set ai --set backspace=indent,eol,start`). 177 dirigidos de `<Del>` y Enter en reemplazar: `dev` 0 distintos. 120 + 190 dirigidos de Enter y salida (insertar y reemplazar, `.`, `u`, `gi`, `` `^ ``, `<C-c>`, cuentas, é, emoji): `dev` 69, el arreglo 8, todos `<C-t>` sin `et` (Vim pone un tab). De `r<CR>`, 20 con `dev`: 4 distintos; 99 con el arreglo: 0. 1500 al azar en reemplazar: `dev` 7, el arreglo 4 (é con `<C-w>` y `u<C-r>`, ya estaban). 3000 al azar de insertar y reemplazar con `--set et --set sw=4 --set sts=4`: `dev` 161, el arreglo 149; 12 mejoran y ninguno empeora.
  - 24 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 16 (los 8 que pasan son controles: é, emoji, otro carácter después, una flecha, algo escrito).
  - Puerta: `verificar: VERDE (150 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 2340 casos propios contra Vim 9.1 (`^i`, `0i`, `I`/`A<CR>`, `<C-o>`, `gi`, marcas, `3r<CR>`, `2o`, bloque `I`/`A`, macros, `:normal`, NBSP, `\f`, é, emoji), con `et` y sin él: 0 empeoran, 594 arreglados. Pidió cambiar `\s` por espacio y tab (`VIM_ISWHITE`) y decir en las pruebas que comparan sin `et`: hecho en el segundo commit. Encontró `R<CR><BS><Esc>` con sangría de 3 o más, anterior al cambio: va al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, product-lens (ICE sobre el «Siguiente» del Loop 255: el cursor tras Enter en código sangrado toca a cualquiera que escribe en un reto, y `<Del>` en reemplazar ya coincidía); saltadas ux-copy (sin textos ni pantallas) y query-discipline (no toca el progreso)
- Issues: #207
- PR: #388
- Siguiente: `R<CR><BS><Esc>` con sangría de 3 o más espacios (Vim deja el cursor una columna más a la derecha: `restoreBack` apaga la sangría automática); é (de dos bytes) con `<C-w>` en reemplazar y `u<C-r>`, que dejan el cursor una columna antes que Vim (`2lR<C-w>x<Esc>u<C-r>` sobre `é eQba`) y `l3R<C-w>zQ<Esc>.`; una marca sin carácter base al principio de la línea (`A<C-w>` sobre U+0301 U+0301 `abc`); Tab a media línea en reemplazar con `sts=4`; y lo que quedaba del Loop 254: buscar una marca suelta (`/` + U+FE0F), un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, una tecla que no existe en visual, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, un error dentro de `:g/…/norm`, `g-`, `g+` y `:undo N`
## Loop 257 · ISSUE · 2026-12-27
- Qué: en reemplazar, Backspace tras un Enter con sangría ya no apaga la sangría automática salvo que el cursor quede en la columna 0 o 1, como en Vim 9.1 (`did_ai` al final de `ins_bs`) y como ya hacía insertar. Con una sangría de 3 o más, `$R<CR><BS><Esc>` sobre `   ab` deja el cursor sobre la `b` ([1,2], antes [1,1]), y otro Enter borra la sangría que quedó sola en la línea (`$R<CR><BS><CR>`, `2R<CR><BS>`).
- Por qué: #207, y el «Siguiente» del Loop 256 (`R<CR><BS><Esc>` con sangría de 3 o más espacios: `restoreBack` apagaba la sangría automática). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6606`.
  - `loop.py vim --casos` (Vim 9.1, `--set ai --set backspace=indent,eol,start`), comparando el motor de `dev` y el de la rama empaquetados con rolldown. 6000 dirigidos (sangrías de 0 a 5, tab, é, emoji; `R<CR>`, `2R<CR>`, `i`/`a`/`A<CR>`, `o`, `O` con BS, `<C-w>`, `<C-u>`, Del, flechas; salida con Esc, `<C-c>`, `.`, `u`, `gi`): `dev` 84 distintos, la rama 37; 47 arreglados y 0 empeoran (quedan `R<CR><CR>` con BS que une líneas y `O<Del><BS><Esc>.` con 9 columnas, anteriores). 4000 al azar con `et sw=4 sts=4` y 1973 sin `et`: los mismos distintos en `dev` y en la rama (872 y 252), 0 empeoran.
  - 17 casos nuevos en `engine.test.ts`, de `loop.py vim`; con el `engine.ts` de `dev` fallan 10 (los 7 que pasan son controles: columna 1, algo escrito, una flecha, é, `<C-w>` e insertar).
  - Puerta: `verificar: VERDE (159 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 171.378 casos propios de reemplazar con sangría (2 a 8 espacios, cuentas, `<C-d>`, `<C-t>`, `0<C-d>`, `^<C-d>`, `<C-o>l`, é, emoji); de los 6516 en que `dev` y la rama difieren, 5476 mejoran y 0 empeoran contra Vim 9.1. Sin hallazgos que arreglar; notó, anterior al cambio, que al borrar una sangría sola con Esc el motor no guarda la columna a la que vuelve `j` (va al «Siguiente»).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, code-simplification (el comentario de `autoIndented` ahora dice la regla de `ins_bs`); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #389
- Siguiente: la columna deseada tras borrar con Esc una sangría automática que quedó sola (`$Rz<CR><Esc>j` sobre `    ab\n    cd`: Vim [2,4], el motor [2,0]; también `$az<CR><BS><Esc>j`); `R<CR><CR>` y Backspace que une líneas en reemplazar (`lR<CR><CR><BS><BS><BS><BS><Esc>` sobre `  ab` debe devolver `  ab`); é con `<C-w>` en reemplazar y `u<C-r>` (`2lR<C-w>x<Esc>u<C-r>` sobre `é eQba`); una marca sin carácter base al principio de la línea (`A<C-w>` sobre U+0301 U+0301 `abc`); Tab a media línea en reemplazar con `sts=4`; y lo que quedaba del Loop 254: buscar una marca suelta (`/` + U+FE0F), un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`

## Loop 258 · ISSUE · 2026-12-27
- Qué: al salir con Esc o `<C-c>` borrando la sangría automática que quedó sola, `j`, `k`, ↑/↓ y `gj`/`gk` vuelven a la columna en que estaba el cursor antes de Esc, como en Vim 9.1 (`ins_esc`: «When an autoindent was removed, curswant stays after the indent»). Tras `A<CR><Esc>` sobre `    ab\n    cd`, `j` llega a [2,4] (antes [2,0]); igual con `o`, `O`, `cc`, `S`, `R<CR>`, cuentas (`2o<Esc>jj`) y `<C-t>`.
- Por qué: #207, y el «Siguiente» del Loop 257 (la columna deseada tras borrar con Esc una sangría automática que quedó sola). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6623`.
  - `loop.py vim --casos` (Vim 9.1, `ai backspace=indent,eol,start`), motor de `dev` y de la rama empaquetados con rolldown. 12.348 dirigidos (7 textos con sangrías de 0 a 9, tab, é, emoji; `$a`, `A`, `$R`, `o`, `O`, `I`, `cc`, `S`, `2o`, `$hi`; Enter, BS, `<C-w>`, Del, flechas; Esc y `<C-c>`; luego `j`, `k`, `jj`, `+`, `-`, ↓, `gj`): `dev` 1404 distintos, la rama 84; 1320 arreglados, 0 empeoran (quedan los 84 de `2o<CR><Del>`, anteriores: el texto difiere). Con `et sw=4` (lo que el motor imita), 15.104 casos: `dev` 2863, la rama 1310; 1553 arreglados, 0 empeoran. Con tabs (`noet`) o `sts=4` empeoran 53 de 8515, todos donde el motor ya se apartaba de Vim antes de Esc (Backspace que en Vim borra un tab o 4 espacios y apaga `did_ai`; el motor no tiene tabs ni `sts`): `dev` acertaba por casualidad con la columna 0.
  - 15 casos nuevos en `engine.test.ts`, de `loop.py vim` con `et sw=4`; con el `engine.ts` de `dev` fallan 10 (los 5 que pasan son controles: algo escrito, una flecha, `<C-o>`, sangría con texto y Backspace hasta la columna 0).
  - Puerta: `verificar: VERDE (136 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 143 casos propios contra Vim 9.1 (cuentas, `.`, macros, `u`/`<C-r>`, `gi`, `<C-o>`, flechas, borrados en insertar, reemplazar, é y emoji, texto tras el cursor, bloque): 0 empeoran. Una nota menor, aplicada: el comentario dice que el borrado de la sangría se detecta por el texto.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno saltadas teach (enseña en un espacio de lecciones, no calza con el motor), security-review y error-handling (sin entrada externa ni red); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #390
- Siguiente: `2o<CR><Del><Esc>` con sangría (Vim junta la línea siguiente en la repetición y el motor no: `    ab\n    cd\n  efghij` da otro texto); y lo que queda del «Siguiente» del Loop 257: `R<CR><CR>` y Backspace que une líneas en reemplazar, é con `<C-w>` en reemplazar y `u<C-r>`, una marca sin carácter base al principio de la línea, Tab a media línea en reemplazar con `sts=4`, buscar una marca suelta, un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`

## Loop 259 · ISSUE · 2026-12-27
- Qué: la cuenta de `o` y `O` repite con un Enter donde quedó el cursor, como `start_redo_ins` de Vim 9.1, y no abriendo otra línea abajo. Tras `<Del>`, que une la línea siguiente, el Enter parte la línea unida: `2o<CR><Del><Esc>` sobre `    ab\n    cd\n  efghij` deja `    ab\n\n    \n\n    d\n  efghij` como Vim, sin juntar `efghij`; igual con `2o<Del>`, `2O<Del>`, `.` y `gi`. La última selección sigue bajando con cada línea repetida.
- Por qué: #207, y el «Siguiente» del Loop 258 (`2o<CR><Del><Esc>` con sangría: Vim junta la línea siguiente en la repetición y el motor no). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6638`.
  - `loop.py vim --casos` (Vim 9.1, `ai et sw=4 backspace=indent,eol,start`), motor de `dev` y de la rama empaquetados con rolldown. 5040 dirigidos (6 textos; `2o`, `3o`, `2O`, `3O`, `j2o`, `$2o` con 15 cosas escritas y 8 finales: `u`, `j`, `k`, `.`, `gi`, `` `[ ``, `` `] ``): `dev` 1713 distintos, la rama 782; 931 arreglados, 0 empeoran (quedan sangrías con tabulador, `<Tab>` y `` `[ `` tras `o`, anteriores). 3000 al azar de cuentas de insertar: `dev` 117, la rama 25; 92 arreglados, 0 empeoran. 2500 al azar con la última selección (`gv`, `'<`, `'>`, `:'<,'>`): `dev` 653, la rama 633; 20 arreglados, 0 empeoran.
  - 14 casos nuevos en `engine.test.ts`; con el `engine.ts` de `dev` fallan 8 (los 6 que pasan son controles: `u`, `gv`, algo escrito, `O` con Enter, nada escrito y `o` sin cuenta).
  - Puerta: `verificar: VERDE (143 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 3742 casos propios contra Vim 9.1: 370 mejoran, 0 empeoran. Una nota menor, aplicada en el segundo commit: el comentario avisa que la selección se corre a mano porque el Enter escrito todavía no la corre.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí (la primera idea, correr la selección en todo Enter, empeoraba 44 casos al azar y se dejó solo en la repetición); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno saltadas make-interfaces-feel-better (sin pantallas), postgres-patterns (no toca el progreso) y accessibility-engineering (sin pantallas)
- Issues: #207
- PR: #391
- Siguiente: un Enter escrito y los borrados que unen líneas en insertar (`<BS>`, `<Del>`, `<C-u>`) no corren la última selección (`jvj<Esc>ggoa<CR>b<Esc>gv<Esc>`: Vim [4,0], el motor [3,0]); `` `[ `` tras `o` u `O` (Vim columna 0); y lo que queda del «Siguiente» del Loop 257: `R<CR><CR>` y Backspace que une líneas en reemplazar, é con `<C-w>` en reemplazar y `u<C-r>`, una marca sin carácter base al principio de la línea, Tab a media línea en reemplazar con `sts=4`, buscar una marca suelta, un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`

## Loop 260 · ISSUE · 2026-12-27
- Qué: lo escrito tras `o` u `O` empieza en la columna 0 de la línea abierta, como `edit()` de Vim 9.1 con `startln` (`Insstart.col = 0`), y no después de la sangría automática. Al salir, `` `[ `` vuelve a la columna 0 (`oxy<Esc>`[` sobre `  ab\n  cd` deja [1,0], antes [1,2]; también tras `.` y con cuenta), y `<C-w>` y `<C-u>` paran ahí: un segundo toque borra la sangría entera (`o  z<C-w><C-w><Esc>` deja la línea vacía, antes `  `; `o  z<Left><C-w>` deja `z` sin sangría).
- Por qué: #207, y el «Siguiente» del Loop 259 (`` `[ `` tras `o` u `O`: Vim columna 0). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6652`.
  - `loop.py vim --casos` (Vim 9.1, `ai et sw=4 backspace=indent,eol,start`), motor de `dev` y de la rama empaquetados con rolldown. 5040 dirigidos de marcas tras insertar (`o`, `O`, `jo`, `2o`, `3o`, `A<CR>`, `i<CR>`, `cc`, `S`, `I<CR>`; `` `[ ``, `` `] ``, `'[`, `']`, `u`, `.`, `` `^ ``): `dev` 891 distintos, la rama 725; 166 arreglados, 0 empeoran (quedan `` `. ``, que con `feedkeys` Vim pone al principio de lo escrito de un tirón, sangrías con tabulador y `` u`[ ``, anteriores). 4000 al azar de insertar tras `o`/`O` con `<C-w>`, `<C-u>`, `<BS>`, `<C-t>`, `<C-d>`, flechas, `<C-o>`, é y emoji, con `sw=2`, `sw=4` y `sts=4`: `dev` 420, la rama 344; 76 arreglados, 0 empeoran. 6336 dirigidos de `<C-w>`, `<C-u>` y `<BS>` tras `o`/`O`, con `backspace` con `start` y con `nostop`: `dev` 755, la rama 11 (todos `nostop`, que el motor no imita); 744 arreglados, 0 empeoran.
  - 14 casos nuevos en `engine.test.ts`, de `loop.py vim`; con el `engine.ts` de `dev` fallan 9 (los 5 que pasan son controles: sin sangría, `A<CR>`, una flecha, un solo `<C-w>` y `` `] ``).
  - Puerta: `verificar: VERDE (143 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 540 casos propios contra Vim 9.1 (`` d`[ ``, `` c`[ ``, `` v`[d ``, bloque, `<C-t>`/`<C-d>`, `<C-o>`, cuentas, `.`, macros, `:normal!`, `gi`, `u`/`<C-r>`): 79 mejoran, 0 empeoran. Sin hallazgos que arreglar; notó, anteriores al cambio, `oab<C-o>:<CR><Esc>`[` (Vim conserva el `Insstart` de `o` tras `<C-o>`) y `Oab<Esc>uu<C-r>`[` (van al «Siguiente»).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, testing-strategy (a medias: es genérica; empujó a ampliar el plan de casos a `<C-w>`, `<C-u>` y `<BS>`, donde salió el efecto mayor); saltada cazar-bugs (produce hallazgos sin arreglos y la tarea estaba dada)
- Issues: #207
- PR: #392
- Siguiente: `<C-o>` que no mueve el cursor conserva el `Insstart` de `o` (`oab<C-o>:<CR><Esc>`[` sobre `  ab\n  cd`: Vim [1,0], el motor [1,3]); `` `[ `` tras `<C-r>` (`Oab<Esc>uu<C-r>`[`: Vim [0,0], el motor [1,0]) y tras `u` de un Enter (`$a<CR>xy<Esc>u`[`: Vim [0,0], el motor [1,0]); un Enter escrito y los borrados que unen líneas en insertar no corren la última selección (`jvj<Esc>ggoa<CR>b<Esc>gv<Esc>`: Vim [4,0], el motor [3,0]); y lo que queda del «Siguiente» del Loop 257: `R<CR><CR>` y Backspace que une líneas en reemplazar, é con `<C-w>` en reemplazar y `u<C-r>`, una marca sin carácter base al principio de la línea, Tab a media línea en reemplazar con `sts=4`, buscar una marca suelta, un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`
## Loop 261 · ISSUE · 2026-12-27
- Qué: un Enter al insertar o reemplazar baja una fila lo que `gv`, `'<` y `'>` tienen abajo de la fila partida (`mark_adjust` de `open_line` en Vim 9.1), y Backspace, `<C-w>` y `<C-u>` en la columna 0 y `<Del>` al final de la línea lo suben con la línea unida, corrido tanto como ella medía, como `J` (`do_join`). `jvj<Esc>ggoa<CR>b<Esc>gv<Esc>` sobre `a\nb\nc\nd\ne` deja el cursor en [4,0] como Vim (antes [3,0]); `jlvl<Esc>ggA<Del><Esc>gv<Esc>` sobre `abcd\nefgh\nij`, en [0,6] (antes la selección quedaba en una fila que ya no existía). La repetición de `o` y `O` con cuenta ya no corre la selección a mano: lo hace el Enter.
- Por qué: #207, y el «Siguiente» del Loop 260 (un Enter escrito y los borrados que unen líneas en insertar no corren la última selección). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6666`.
  - `loop.py vim --casos` (Vim 9.1, `ai et sw=4 backspace=indent,eol,start`), motor de `dev` y de la rama empaquetados con rolldown. 3000 al azar de 5 textos (é y emoji incluidos) × 9 selecciones (`v`, `V`, `<C-v>`) × 18 entradas (`o`, `O`, `A`, `I`, `a`, `i`, `R`, `S`) × 20 cosas escritas (Enter, BS, Del, `<C-u>`, `<C-w>`, flechas) × 9 finales (`gv`, `gvo`, `` `< ``, `` `> ``, `'<`, `'>`, `gvd`, `ugv`, `.gv`): `dev` 1131 distintos, la rama 0; 1131 arreglados, 0 empeoran. Otros 4000 con cuentas (`2o`, `3O`, `2A`) y finales `ugv`, `u<C-r>gv`, `:'<,'>d`, `uu<C-r>gvo`, `3.gv`, `@:gv`: `dev` 1710, la rama 0; 1710 arreglados, 0 empeoran.
  - 20 casos nuevos en `engine.test.ts`, de `loop.py vim`; con el `engine.ts` de `dev` fallan 12 (los 8 que pasan: 6 controles —deshacer, selección arriba de lo abierto, la fila partida, la fila que recibe la unión, Enter y BS que se anulan, un Enter abajo de todo— y 2 de los 4 que pidió la revisión).
  - Puerta: `verificar: VERDE (157 s)` con `PUERTA VERDE · sello guardado`; tras los casos de la revisión, `verificar: VERDE (155 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 552 casos propios contra Vim 9.1 (deshacer y rehacer, `.`, cuentas, macros, reemplazar, `<C-o>`, bloque, `$`, é y emoji, sangría, `<C-j>`): 156 mejoran, 0 empeoran. Una nota aplicada en el segundo commit: fijar con pruebas BS que une en reemplazar, `3A<CR>` y `.`. Notó, anteriores al cambio, `r<CR>` en normal que no corre la selección, `<C-g>u` que el motor no reconoce y `:normal` dentro de `<C-o>` (van al «Siguiente»).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, plain-language (`medir.py` marcó tres frases largas en los comentarios nuevos; se partieron dos); saltadas auth-and-authorization (sin cuentas ni claves) y click-path-audit (sin pantallas); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #393
- Siguiente: `r<CR>` en normal no corre la última selección (`jjvj<Esc>ggr<CR>gv<Esc>` sobre `a\nb\nc\nd\ne`: Vim [4,0], el motor [3,0]); `<C-g>u` en insertar (el motor no lo reconoce y `uu<C-r>` escribe una `u`); `:normal! gv` dentro de `<C-o>` (Vim sigue en insertar); y lo que queda del «Siguiente» del Loop 260: `<C-o>` que no mueve el cursor conserva el `Insstart` de `o`, `` `[ `` tras `<C-r>` y tras `u` de un Enter, `R<CR><CR>` y Backspace que une líneas en reemplazar, é con `<C-w>` en reemplazar y `u<C-r>`, una marca sin carácter base al principio de la línea, Tab a media línea en reemplazar con `sts=4`, buscar una marca suelta, un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`

## Loop 262 · ISSUE · 2026-12-27
- Qué: `r<CR>` y `r<C-j>` en normal bajan una fila lo que `gv`, `'<` y `'>` tienen abajo de la fila partida, como un Enter (`nv_replace` lo mete por `edit()`, y `open_line` llama a `mark_adjust` en Vim 9.1). Lo que estaba en la fila partida se queda en ella. `jjvj<Esc>ggr<CR>gv<Esc>` sobre `a\nb\nc\nd\ne` deja el cursor en [4,0] como Vim (antes [3,0]); igual con cuenta, `.`, macros y `u<C-r>`.
- Por qué: #207, y el «Siguiente» del Loop 261 (`r<CR>` en normal no corre la última selección). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6686`.
  - `loop.py vim --casos` (Vim 9.1, `ai et sw=4 backspace=indent,eol,start`), con el motor de `dev` y el de la rama empaquetados con rolldown. 3000 casos al azar: 5 textos (é y emoji incluidos) × 10 selecciones (`v`, `V`, `<C-v>`) × 15 formas de `r<CR>` (`lr`, `2r`, `3r`, `9r`, `r<C-j>`, `$r`, `.`, `j.`, `u`, `u<C-r>`, `qa…q@a`) × 8 finales (`gv`, `gvo`, `` `< ``, `` `> ``, `'<`, `'>`, `gvd`, `:'<,'>d`). `dev` da 1481 distintos de Vim y la rama 0: 1481 arreglados, 0 empeoran. Otros 780 de repeticiones (`.`, `3.`, `@a`, `@@`, `2@a`, `@:`, `uu<C-r>`, `2r<CR>.`). `dev` da 585 distintos y la rama 120: 465 arreglados, 0 empeoran. Los 120 que quedan son todos `:norm r<C-v><CR>` y ya estaban así en `dev`.
  - 15 casos nuevos en `engine.test.ts`, salidos de `loop.py vim`. Con el `engine.ts` de `dev` fallan 9; los 6 que pasan son controles: `r<C-j>` con la selección en la fila partida, deshacer, la selección antes del cursor en la misma fila (dos), una cuenta que no alcanza y la selección arriba de lo partido.
  - Puerta: `verificar: VERDE (166 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 5642 casos propios contra Vim 9.1 (bloque, `$`, tab, `gvJ`, `gv>`, `gvI`, `gvA`, `:'<,'>j`, `:'<,'>s`, `:'<,'>norm`, `U`, `gi`, `2.`, `@@`): 1451 mejoran y 0 empeoran. Sin hallazgos que arreglar. Notó cuatro problemas que ya estaban en `dev` y van al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, idempotency-and-side-effects (su pregunta «¿qué pasa si corre dos veces?» llevó a comparar las repeticiones contra Vim: la selección baja una vez por Enter); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #394
- Siguiente: `:norm r<C-v><CR>` escribe un `\r` literal donde Vim parte la línea; `$r<CR>k` sobre `    abc def` (Vim [0,4], el motor [0,0]: `replaceWithBreak` no guarda la columna de la sangría borrada); la sangría con tab con `et` en `r<CR>` e `i<CR>` (`wr<CR>` sobre `\tq r`: Vim `\t\n        r`); `3J` con una línea vacía en el medio (Vim deja dos espacios tras `c `); `` `] `` tras `gvy` de una selección que pasa el fin de línea (``jlvl<Esc>gvy`]`` sobre `ab\ncd\nef`: Vim [2,0], el motor [1,1]); `<C-g>u` en insertar; `:normal! gv` dentro de `<C-o>`; y lo que queda del «Siguiente» del Loop 260: `<C-o>` que no mueve el cursor conserva el `Insstart` de `o`, `` `[ `` tras `<C-r>` y tras `u` de un Enter, `R<CR><CR>` y Backspace que une líneas en reemplazar, é con `<C-w>` en reemplazar y `u<C-r>`, una marca sin carácter base al principio de la línea, Tab a media línea en reemplazar con `sts=4`, buscar una marca suelta, un cursor inicial sobre una marca, `<C-v>ld` y `<C-v>jrZ` con la marca en el borde izquierdo, `gq` como operador, `:normal` que termina en visual, `vlr<C-a>`, `g-`, `g+` y `:undo N`

## Loop 263 · ISSUE · 2026-12-28
- Qué: `r<CR>` y `r<C-j>` sin nada después de lo reemplazado (o solo espacios) dejan la columna deseada donde terminaba la sangría de `autoindent` que se borra al salir, como `A<CR><Esc>` (`ins_esc` de Vim 9.1). `$r<CR>k` sobre `    abc def` deja el cursor en [0,4] como Vim (antes [0,0]); igual con `j`, ↑/↓, `gj`, cuentas y `.`.
- Por qué: #207, y el «Siguiente» del Loop 262 (`$r<CR>k` sobre `    abc def`: `replaceWithBreak` no guarda la columna de la sangría borrada). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6701`.
  - `loop.py vim --casos` (Vim 9.1, `ai sw=4`, con y sin `et`), motor de `dev` y de la rama empaquetados con rolldown. 3000 al azar: 8 textos (sangrías de 0 a 8, tab, é y emoji, espacios al final) × 10 inicios × 4 formas (`r<CR>`, `2r<CR>`, `3r<CR>`, `r<C-j>`) × 21 finales (`k`, `j`, `gj`, ↑/↓, `u`, `.k`, `gi`, `O`, `u<C-r>k`, `dk`, `yjP`…). Con `et`, `dev` 139 distintos y la rama 61; 78 arreglados, 0 empeoran. Sin `et`, `dev` 149 y la rama 48; 101 arreglados, 0 empeoran. De lo que queda, todo es sangría con tab salvo `$b3r<CR><Down>`, que ya estaba en `dev`.
  - 16 casos nuevos en `engine.test.ts`, de `loop.py vim`; con el `engine.ts` de `dev` fallan 12 (los 4 que pasan son controles: algo después, sin sangría, texto a los dos lados y deshacer).
  - Puerta: `verificar: VERDE (160 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 4735 casos propios contra Vim 9.1 (cuentas, `.`, `u`/`<C-r>`, macros, `:normal`, `gi`, visual, bloque, `$`, é, emoji, tabs). Al azar: 247 mejoran y 0 empeoran. Tras 145 órdenes sueltas, 41 empeoran: todas fallan o el motor no las tiene (`U` en vacío, `==`, `gm`, `n` sin búsqueda, marcas sin poner, `gR`, `<Del>`, `!!`). En Vim reponen la columna deseada y en el motor no. Es el mismo error de `dev` tras `A<CR><Esc>`: antes salía bien de casualidad, con la columna en 0. Va al «Siguiente». La otra nota (falta la línea `Skill-de-turno`) se aplicó en el commit de la bitácora.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, teach (no sirvió: arma un espacio para enseñarle un tema a una persona, y esto es un arreglo del motor); saltadas error-handling (sin red ni errores) y performance-optimization (una línea, sin costo que medir); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #395
- Siguiente: las órdenes que fallan o que el motor no tiene no reponen la columna deseada (`$r<CR>Uk` y `A<CR><Esc>Uk` sobre `    abc def`: Vim [0,0], el motor [0,4]; `$nj` y `$gmj` sobre `abc\nxxxxxxxxx`: Vim [1,2], el motor [1,8]; también `==`, `'m` sin marca, `gR<Esc>`, `<Del>`, `!!<Esc>` y un `b` que falla, `$bj` sobre `x\n        abc`); `vr<C-j>` en visual no parte la línea (`$vr<C-j>` sobre `ab cd`: Vim `ab c\n\n`); `.` tras `v…r<CR>`; la marca `^` tras `r<CR>` sin sangría con un solo carácter después (`^r<CR>gix<Esc>` sobre `ab`: Vim `\nbx`); y lo que queda del «Siguiente» del Loop 262: `:norm r<C-v><CR>`, la sangría con tab con `et` en `r<CR>` e `i<CR>`, `3J` con una línea vacía en el medio, `` `] `` tras `gvy`, `<C-g>u` en insertar, `:normal! gv` dentro de `<C-o>` y lo que viene del Loop 260

## Loop 264 · ISSUE · 2026-12-28
- Qué: las órdenes que fallan reponen la columna deseada, como Vim 9.1 (`w_set_curswant` antes de intentar en `nv_wordcmd`, `nv_bck_word`, `normal_search`, `nv_brace`, `nv_findpar`, `nv_gomark` y `u_undoline`): `b B ge gE w W e E n N / ? ( ) { } ' `` ` `` y `U`, también con operador, en visual y en macros. Tras `$`, `j` y `k` ya no vuelven al final de la línea: `$bj` sobre `x\n        abc` da [1,0] (antes [1,10]); `$nj` sobre `abc\nxxxxxxxxx`, [1,2] (antes [1,8]); `$r<CR>Uk` sobre `    abc def`, [0,0] (antes [0,4]).
- Por qué: #207, y el «Siguiente» del Loop 263 (las órdenes que fallan o que el motor no tiene no reponen la columna deseada). De ese «Siguiente» tomé las que fallan; quedan las que el motor no tiene y lo demás.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6717`.
  - `loop.py vim --casos` (Vim 9.1, `bs=indent,eol,start`), motor de `dev` y de la rama con una prueba temporal de Vitest. 4200 casos (7 textos × 3 inicios × 100 órdenes × `j`/`k`): `dev` 387 distintos, la rama 347; 40 arreglados, 0 empeoran. 1110 desde la última línea (`w`, `e`, `9w`, `}`…): `dev` 149, la rama 75; 74 arreglados, 0 empeoran. 3000 al azar (`ai`, tabs, é y emoji, macros, visual): `dev` 27, la rama 10; 18 arreglados, 1 empeora: `k0db0vNgj<Esc>` sobre `\tab cd\nxxxxxxxxxxxx`, Vim [1,7] y la rama [1,0]. Vim usa el `w_virtcol` en caché del modo normal (fin del tab) recién entrado a visual, y `0vlhbj<Esc>` da [1,0]; en `dev` salía bien de casualidad.
  - 39 casos nuevos en `engine.test.ts`, todos de `loop.py vim`; con el `engine.ts` de `dev`, `35 failed | 4 passed` (los 4 son los controles `$lj`, `$fzj`, `$uj` y `v$bj<Esc>`).
  - Puerta: `verificar: VERDE (141 s)` con `PUERTA VERDE · sello guardado` y, tras la revisión, `verificar: VERDE (140 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unas 100 combinaciones propias contra Vim (cuentas, `c d y gU > g~`, `.`, macros, `:normal`, visual por líneas y bloque, `<C-o>`, `9|`, tabs, emojis, `U`). Sin bloqueos ni regresiones. Encontró que faltaban `/`, `?`, `(`, `)`, `{` y `}`, y la búsqueda con `/` sin operador: arreglado con 12 casos. Menores, de antes: `g;`/`g,` con la lista vacía, y `g'm`, `` g`m ``, `]'`, `['`, `[[`, `]]`, `[(`, `[{` que el motor no tiene; van al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, security-review (nada que cambiar: el diff solo toca la columna deseada del motor); saltadas design-critique y accessibility-engineering (sin pantallas)
- Issues: #207
- PR: #396
- Siguiente: el visual recién entrado sobre un tab (`0vNj<Esc>` sobre `\tab cd\nxxxxxxxxxxxx`: Vim [1,7], el motor [1,0]); `g;` y `g,` con la lista de cambios vacía (`$g;j`: Vim [1,0]); las que el motor no tiene: `]]`, `[[`, `gm` (`$]]k`, `$gmj`), `g'm`, `` g`m ``, `]'`, `['`, `[(`, `[{`; `==`, `gR<Esc>`, `!!<Esc>` y `<Del>` en normal (`$<Del>j` sobre `abc\nxxxxxxxxx`: Vim `ab` [1,1]); y lo que queda del «Siguiente» del Loop 263: `vr<C-j>` en visual, `.` tras `v…r<CR>`, la marca `^` tras `r<CR>`, `:norm r<C-v><CR>`, la sangría con tab con `et`, `3J` con una línea vacía, `` `] `` tras `gvy`, `<C-g>u` y `:normal! gv` dentro de `<C-o>`

## Loop 265 · ISSUE · 2026-12-28
- Qué: `<Del>` en normal es `x`, como en Vim 9.1 (`nv_abbrev`): toma la cuenta pero no el registro, así que `"a<Del>` borra al registro sin nombre, y `.` lo repite igual. En visual borra la selección y sí usa su registro. Mientras se escribe una cuenta, borra su última cifra (el bucle de la cuenta de `normal_cmd`): `23<Del>x` es `2x`, `d3<Del>w` es `dw`, `3"a2<Del>x` es `3x`, también tras `<C-o>` en insertar y con seis cifras o más. Antes el motor no hacía nada con `<Del>` en normal ni en visual: `$<Del>j` sobre `abc\nxxxxxxxxx` deja ahora `ab` [1,1] como Vim.
- Por qué: #207, y el «Siguiente» del Loop 264 (`<Del>` en normal). Lo demás de ese «Siguiente» queda para otra iteración. `g;` y `g,` con la lista vacía no se tocaron: `loop.py vim` arranca con un cambio en la última línea (`$g;` da [1,0] en Vim), así que ese caso no se puede comparar así.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6756`.
  - `loop.py vim --casos` (Vim 9.1), motor de `dev` y de la rama con una prueba temporal de Vitest. 600 al azar: 4 textos (é, emoji, tab, línea vacía) × 24 prefijos (cuentas, registros, operadores, visual, `<C-v>`, `qq`) × 5 formas de `<Del>` × 16 finales (`.`, `u<C-r>`, `p`, `"ap`, `@q`…). `dev` da 296 distintos y la rama 0: 296 arreglados, 0 empeoran. Hay 4 donde Vim queda con un operador pendiente (modo `no`), que el motor muestra en `pendingKeys`; se cuentan como iguales. Además, 11 bordes (`"3<Del>`, `r<C-v>6<Del>`, una cuenta de 11 cifras, `<C-o>`, `dv2<Del>l`, `:norm 2<Del>`): todos iguales a Vim.
  - 53 casos nuevos en `engine.test.ts`, todos de `loop.py vim`. Con el `engine.ts` de `dev` fallan 30 de los 45 primeros; los que pasan son controles (operador cancelado, cuenta borrada sin nada después, deshacer).
  - Puerta: `verificar: VERDE (159 s)` con `PUERTA VERDE · sello guardado`. Tras la revisión, `verificar: VERDE (156 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 148 casos propios contra Vim 9.1 (macros, `:normal`, `<C-o>`, registros, forzados, bloque, `.` con cuenta): 83 mejoran y 2 empeoran. Encontró dos fallos, arreglados en el segundo commit. Uno: `i<C-o>2<Del>` volvía a insertar (y el caso que lo probaba pasaba de casualidad). Otro: con seis cifras, la cuenta recortada hacía de `<Del>` una `x`. Dos casos ya fallaban en `dev` y van al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la revisión encontró dos bordes); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (a medias: es una pasada de caza sin arreglos; su tabla de bordes dio 11 casos contra Vim, y 5 entraron a las pruebas); saltadas query-discipline (sin datos) y code-simplification (dos funciones chicas); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #397
- Siguiente: `d123456<Del>w` (la cuenta del operador se recorta a 9999 antes de borrar la cifra) e `i<C-o>3<Del><Esc>` (Vim vuelve a insertar); y lo que queda del «Siguiente» del Loop 264: el visual recién entrado sobre un tab, `]]`, `[[`, `gm`, `g'm`, `` g`m ``, `]'`, `['`, `[(`, `[{`, `==`, `gR<Esc>`, `!!<Esc>`, `vr<C-j>` en visual, `.` tras `v…r<CR>`, la marca `^` tras `r<CR>`, `:norm r<C-v><CR>`, la sangría con tab con `et`, `3J` con una línea vacía, `` `] `` tras `gvy`, `<C-g>u` y `:normal! gv` dentro de `<C-o>`

## Loop 266 · JUEGO · 2026-12-28
- Qué: toda la app dibuja el código como se escribe. JetBrains Mono juntaba `!=`, `=>`, `==` o `<=` en un solo signo; ahora lo evita una regla en `styles.css`, que reemplaza las tres locales de los Talleres, el Banco y el editor de programas.
- Por qué: quien aprende veía `≠` y no sabía qué teclas tocar. Era el «Siguiente» del Loop 198.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6809. E2e nueva (una guía, un nivel, un taller y la práctica): pasa, y sin la regla cae con 128 piezas en la guía. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueaba; dos menores, arreglados (el comentario no decía que la regla toca también el texto corriente; el mensaje de la prueba con piezas SVG).
- Modelos: contexto, puerta y cierre: comando; JUEGO: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: plain-language (reserva): el texto del PR parte por lo que cambia; ux-copy (de turno) saltada: el cambio no toca textos.
- Issues: ninguno
- PR: #398
- Siguiente: BACKEND: un 404 y un 400 de `/api/` en JSON, para que la app no diga «sin conexión» con el servidor funcionando.

## Loop 268 · BACKEND · 2026-12-28
- Qué: en `/api/`, una ruta que no existe (404) y una petición que Django rechaza antes de la vista (400) contestan en JSON, sin el detalle. Y en el cliente, una cookie `csrftoken` con un `%` suelto ya no corta la petición.
- Por qué: respondían una página HTML, y la app la leía como «sin conexión» con el servidor funcionando. Pasa cuando la app y el servidor no son de la misma versión.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 191, frontend: tests: 6809, backend: tests: 400. Sin el cambio caen 3 pruebas del backend y 1 del cliente. Una petición con la cookie rota contesta 403 en JSON, corrida contra Django con la comprobación de CSRF puesta. Puerta VERDE.
- Rinde: borde
- Revisión: subagente (`revisor-loop`), nada bloqueaba; dos menores. Arreglado: el nombre de una prueba prometía más de lo que mira. Queda: el ranking y la sincronización del perfil no muestran el motivo del servidor, sino su aviso genérico.
- Modelos: contexto, puerta y cierre: comando; BACKEND: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: auth-and-authorization (reserva): se comprobó que la cookie rota falla cerrada; postgres-patterns (de turno) saltada: el cambio no toca la base de datos.
- Issues: ninguno
- PR: #399
- Siguiente: QA: una app más vieja que el servidor salta los ejercicios que no conoce. Y que el ranking y la sincronización muestren el motivo que da el servidor.

## Loop 267 · ISSUE · 2026-12-28
- Qué: `[(`, `[{`, `])` y `]}` llevan al paréntesis o a la llave sin pareja, como Vim 9.1 (`nv_bracket_block` con `findmatchlimit`). Con cuenta, cada paso busca desde el anterior, y si se acaban vale el último que encontró. Solo fallan si no hay ninguno. Son exclusivos (con la regla de `:h exclusive-linewise`) y un salto, y ponen la columna deseada. Saltan lo mismo que `%` (comillas dobles, `'('`, líneas que siguen con `\`) y los escapados (`\(`). Valen con operador, en visual, en macros, con `:normal` y con `<C-o>`. Antes `[` y `]` no hacían nada, y la tecla siguiente movía por oraciones o párrafos: `fb[(` sobre `f(a, (b), c)` deja ahora [0,5] como Vim.
- Por qué: #207, y el «Siguiente» del Loop 264 (`[(`, `[{`). Lo elegí con ICE entre lo que quedaba de ese «Siguiente». Lo demás queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 400, frontend: tests: 6809`.
  - `loop.py vim --casos` (Vim 9.1, `ai et sw=4 backspace=indent,eol,start`), con el motor de `dev` y el de la rama en una prueba temporal de Vitest. 566 casos: 12 textos (é, emoji, tabs, comillas, `\(`) × cuentas × `d c y gU > dv dV v V <C-v>` × `.`, `u`, `p`, más 27 bordes hechos a mano. `dev` da 446 distintos y la rama 0. Otros 1500 al azar (comillas impares, `\` al final, `''`, `<C-o>`, `qq…@q`, `:norm`, `i<C-o>`, `` `] ``, marcas, `"-`, `"0`): `dev` da 1059 y la rama 0. En total, 1505 arreglados y 0 empeoran.
  - 30 casos nuevos en `engine.test.ts`, todos de `loop.py vim`, y una prueba del parser. Con el `engine.ts` y el `text.ts` de `dev`, `28 failed | 3 passed` (los 3 son controles: `]}`` `` ``, `[(` sin nada que buscar y `[(x`).
  - Puerta: `verificar: VERDE (141 s)` con `PUERTA VERDE · sello guardado`. Tras la revisión e integrar `origin/dev`, `verificar: VERDE (121 s)` con `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). `%` da lo mismo que en `dev` en 760 casos, los cuatro coinciden con Vim en 1046 con semillas nuevas, `[x`/`]x` mejora en 160 sin empeorar ninguno y el parseo no se traga teclas en 114. Tarda de 20 a 40 ms con 50 000 líneas, y ninguna `solution` cambia. Sin bloqueos. Un menor, arreglado: el comentario de `unmatchedBracket` decía «no se fija en los escapados», y los salta. Lo que vio de antes va al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, product-lens (su modo 4, ICE, para elegir del «Siguiente»: `[(` y compañía salieron con más impacto y certeza por esfuerzo que `gm`, que depende del ancho de la pantalla, y que `==`); saltadas ux-copy y motion-foundations (sin pantallas); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #400
- Siguiente: `['`, `]'`, `]m`, `]M`, `[[`, `]]`, `[]` y `][`, que el motor no tiene; `` v%%y`] `` desde dentro de `/* } ) */` (`void g() { /* } ) */ k(); }` desde (1,12): Vim [1,12], el motor [1,14]; ya pasaba en `dev`); y lo que queda del «Siguiente» del Loop 265: `d123456<Del>w`, `i<C-o>3<Del><Esc>`, el visual recién entrado sobre un tab, `gm`, `g'm`, `` g`m ``, `==`, `gR<Esc>`, `!!<Esc>`, `vr<C-j>` en visual, `.` tras `v…r<CR>`, la marca `^` tras `r<CR>`, `:norm r<C-v><CR>`, la sangría con tab con `et`, `3J` con una línea vacía, `` `] `` tras `gvy`, `<C-g>u` y `:normal! gv` dentro de `<C-o>`

## Loop 269 · QA · 2026-12-28
- Qué: la app salta los ejercicios y las animaciones de un tipo que no conoce, y lo avisa en la consola. Un nivel que se queda sin ninguno sigue en su lugar y pide recargar, también en la prueba para saltar su mundo.
- Por qué: con la app instalada o la pestaña abierta desde antes de un tipo nuevo, el ejercicio no dibujaba dónde responder y la partida quedaba trabada.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 191, frontend: tests: 6813, backend: tests: 403. La prueba de pantalla falla sin el cambio. Una puerta ROJA antes de esta: la prueba nueva usaba una pista que otra del mismo archivo ya había dejado en memoria; ahora usa una propia. Puerta VERDE.
- Rinde: borde
- Revisión: subagente (`revisor-loop`), un hallazgo de fondo: al sacar niveles vacíos, los mundos de la pista no calzaban con los del mapa y la prueba para saltar uno evaluaba otro. Arreglado: los niveles quedan. Queda: el mapa cuenta también los ejercicios que se saltan.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: error-handling (reserva): lo que se salta queda avisado; make-interfaces-feel-better (de turno) saltada: el cambio no toca lo que se ve.
- Issues: ninguno
- PR: #401
- Siguiente: META: que `turno` no proponga lo que otra corrida ya tiene en curso.

## Loop 271 · META · 2026-12-28
- Qué: `loop.py contexto` pone aparte los issues con `loop:en-curso` y dice qué rama los tiene, si es la propia y cuándo quedan libres. Uno con `loop:necesita-humano` ya no vuelve a ser pedido por un `en-curso` olvidado.
- Por qué: salían entre «lo que espera al dueño», y el que retomaba no sabía que otra corrida los estaba haciendo.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 403, frontend: tests: 6849. Las pruebas nuevas fallan sin el cambio, y una corre el parte entero sobre un clon. Puerta VERDE.
- Rinde: loop
- Revisión: subagente (`revisor-loop`), nada bloqueaba. Arreglado: al retomar la rama propia decía «no tomar»; ninguna prueba corría el parte; y el título del reporte de un jugador salía sin marca.
- Modelos: contexto, puerta y cierre: comando; META: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: security-review (reserva): lo de gente ajena se sigue apartando; migration-safety (de turno) saltada: el cambio no toca la base de datos.
- Issues: ninguno
- PR: #402
- Siguiente: CONTENIDO: «Arregla el error» en C, SQL, Bash y React.

## Loop 270 · ISSUE · 2026-12-28
- Qué: `[[`, `]]`, `[]` y `][` llevan a la sección anterior o siguiente, como `findpar` de Vim 9.1 con `{` o `}`. Paran en la línea que empieza con `{` (o con `}`), con un salto de página o con una macro de nroff de 'sections' (`startPS` e `inmacro`). Con cuenta, fallan solo si falta más de un paso; en la última línea no fallan. Sin operador, también en visual, el cursor va al primer carácter que no es blanco. Con operador son exclusivos: si `]]` llega a la última línea incluye su último carácter, y `d]]` también para debajo de un `}`. Son un salto y ponen la columna deseada. `firstNonBlank` (`^`, `+`, `dd`…) y la regla de `:h exclusive-linewise` solo saltan espacios y tabs, como Vim; antes saltaban `\f`, `\v` y el espacio duro (`\S`). Antes `[[` no hacía nada.
- Por qué: #207, y el «Siguiente» del Loop 267 (`[[`, `]]`, `[]` y `][`). Lo demás de ese «Siguiente» queda para otra iteración.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 191, backend: tests: 403, frontend: tests: 6844`.
  - 50 casos nuevos en `engine.test.ts`, todos de `loop.py vim` (Vim 9.1). Con el `engine.ts` y el `text.ts` de `dev`, `46 failed | 3 passed` (los 3 son controles: `4]]`, `4[[` y `:norm 9]]x`); los 4 de la revisión, `4 failed` sin su arreglo. El archivo entero, `4324 passed`.
  - `loop.py vim --casos` (`ai et sw=4 backspace=indent,eol,start`) con el motor de `dev` y el de la rama en una prueba temporal de Vitest. Semilla 270, 900 casos (los cuatro × cuentas × `d c y gU dv dV v V <C-v>` × `.`, `u`, `p`, macros, `<C-o>`): `dev` da 243 distintos y la rama 0. Semilla 271, 900 que suman `^ _ + - dd cc >> J o I` con `\f`, `\v` y espacio duro: `dev` 102 y la rama 6, 96 arreglados y 0 empeoran (los 6 ya fallaban: `J` con `\v` o `\f`, `3J` con una línea vacía, `3>>` sobre un tab con `et` y `dv3dd.`).
  - Puerta: `verificar: VERDE (119 s)` con `PUERTA VERDE · sello guardado`. Tras el arreglo de la revisión, `verificar: VERDE (117 s)`, y tras integrar `origin/dev`, `verificar: VERDE (121 s)`, las dos con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia nada que se vea fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). 3796 casos contra Vim 9.1 con semillas propias, sin ninguna regresión real; las 306 `solution` dan lo mismo; `99999]]` en 50 000 líneas tarda de 2 a 11 ms. Un arreglo que ya quedó hecho: la regla de `exclusive-linewise` seguía con `/\S/` (`d]]` y `d}` después de un espacio duro, de `\f` o de `\u3000` borraban la línea entera). Los menores, que ya fallaban en `dev`, van al «Siguiente» y a #207.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, tech-debt (miró el diff: `{` y `}` podrían compartir `findpar` con `[[`); saltadas motion-foundations (sin pantallas) y error-handling (no toca red ni recargas); saltada accessibility (sin pantallas)
- Issues: #207
- PR: #403
- Siguiente: otros `\s` que no son los de Vim: `g_` sobre `ab\f`, `J` con `\u00a0b`, Enter con `ai` que pierde un espacio duro, y la línea en blanco de `ip` y `ap`. Las marcas `` `[ `` y `` `] `` después de `u` (`` d{u`[ ``, `` dhu`[ ``, `` d}u`] ``). `{` y `}` no paran en `\f` ni en las macros de 'paragraphs'. `['`, `]'`, `]m` y `]M`. `3>>` sobre un tab con `et`. `3J` con una línea vacía. Y lo que queda del «Siguiente» del Loop 267.

## Loop 272 · CONTENIDO · 2026-12-28
- Qué: 16 ejercicios «Arregla el error» nuevos, uno por mundo, en C, SQL, Bash y React. En SQL, la línea corregida vale con las palabras en mayúsculas o en minúsculas; lo que va entre comillas se compara tal cual.
- Por qué: los tenían Python, JavaScript, TypeScript, Go, Rust y Java, y estas cuatro pistas no.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6849. Cada programa falla como dice su consigna y cada respuesta lo arregla, corridos con gcc, bash y sqlite. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), un bloqueo: en SQL se rechazaba `ORDER BY edad desc`. Arreglado en la corrección, con su prueba. También: la consigna de `sed` pedía cambiar el archivo y las respuestas solo lo muestran; y faltaban dos formas de contar con `CASE`. Queda: varios repiten la idea del `bug` del mismo nivel, y dos de SQL no tienen uno antes.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: plain-language (reserva): textos medidos, sin frases de más de 25 palabras; accessibility (de turno) saltada: la pantalla del ejercicio no cambia.
- Issues: ninguno
- PR: #404
- Siguiente: CONTENIDO: en IA, la opción correcta deja de ser casi siempre la más larga.

## Loop 273 · ISSUE · 2026-12-28
- Qué: `J`, `VJ` y `:j` deciden el espacio como `do_join` de Vim: con el último carácter del trozo recién unido, no con el de la línea entera. Así, `3J` sobre «a␣», «» y «b» da «a␣␣b», porque tras una línea vacía el espacio se pone aunque la línea ya termine en uno. Su blanco es solo el espacio y el tab. Un espacio duro, uno ideográfico o un `\f` ya no se quitan de la línea siguiente ni evitan el espacio.
- Por qué: #207, y el «Siguiente» del Loop 270, en sus puntos «`J` con `\u00a0b`» y «`3J` con una línea vacía». Lo demás de ese «Siguiente» queda pendiente.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6902`.
  - 22 casos nuevos en `engine.test.ts`, todos de `loop.py vim`. Con el motor de `dev` fallan 17; los otros 5 son controles (`JJ`, `\n\nb`, `)`, final vacío, `gJ`).
  - `loop.py vim --casos` contra el motor, con una prueba temporal de Vitest: 36 casos a mano y 250 al azar (semilla 7; `J`, `2J` a `5J`, `gJ`, `3gJ`, `VGJ`, `:%j`, `:%j!`, `jJ` y `3Ju`). Con `dev` salen 61 distintos y con la rama 0.
  - Puerta: `verificar: VERDE (119 s)` con `PUERTA VERDE · sello guardado`, y lo mismo tras integrar `origin/dev`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin nada que arreglar: 2064 casos contra Vim, con 0 regresiones y 320 arreglados. Las 306 `solution` no cambian. `999J` en 50 000 líneas tarda 71 ms, y `:%j` baja de 3,8 a 1,6 s. Los menores ya fallaban en `dev` y van a #207:
  - `joinspaces`, que Vim 9.1 sin vimrc trae encendido: el motor se porta como `nojs`, y es una frontera a decidir.
  - El cursor de `:%normal J`.
  - El cursor al rehacer `3J` en líneas vacías.
  - `fo=tcqj`.
  - `loop.py vim --set fo+=j`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development. De turno, teach, saltada: arma lecciones, y esto es el motor. Saltadas también click-path-audit y accessibility: sin pantallas.
- Issues: #207
- PR: #405
- Siguiente: lo que queda del «Siguiente» del Loop 270, sin `J` con `\u00a0b` ni `3J` con una línea vacía. Además, los cursores de `:%normal J` y de `3Ju<C-r>` en líneas vacías.

## Loop 274 · CONTENIDO · 2026-12-28
- Qué: en la pista de IA se reescribieron 68 preguntas para que la opción correcta no se note por el largo: era la más larga en el 83 % y queda en el 29 %. Una prueba pone un tope de 45 % por pista, con la lista de las 11 que todavía lo pasan, y la regla está en `docs/CONTENIDO.md`. El repaso guardado sigue a cada pregunta (`renamedKeys.ts`).
- Por qué: se podía acertar sin leer.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6903. La prueba del tope falla con el contenido anterior. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; comparó las 68 y sus claves. Arreglado: cuatro respuestas vagas, una explicación que hablaba de la opción vieja y el tope de cuatro pistas, que tenía un punto de holgura. Queda: un empate de largo no cuenta como «la más larga» (no delata a ninguna) y la prueba no mira los `trap`.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: cazar-bugs (reserva): comparó cada opción acortada con su explicación, y dos perdían un consejo; query-discipline (de turno) saltada: no cambia ninguna consulta.
- Issues: ninguno
- PR: #406
- Siguiente: CONTENIDO: en Ingeniería de software y Seguridad, la correcta deja de ser la más larga.

## Loop 275 · ISSUE · 2026-12-28
- Qué: `:normal` con rango recorre el rango entero aunque las teclas borren o unan líneas, como `ex_normal` de Vim. Si una fila ya no existe, se recorta a la última, y las teclas corren otra vez ahí desde la columna 0. Antes el bucle se cortaba: `:%normal dd` en cuatro líneas dejaba dos, `:%normal xJ` borraba una letra menos, y `:%normal J` dejaba el cursor en [1,3] y no en [1,0].
- Por qué: #207, y el «Siguiente» del Loop 273, en su punto «el cursor de `:%normal J`»: la causa también cambiaba el texto.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6904`.
  - 9 casos nuevos en `engine.test.ts`, todos de `loop.py vim` sobre «a b\nc d\ne f\ng h» (`:%normal J` da `{"texto": "a b c d\ne f g h", "cursor": [1, 0]}`; `:%normal dd` da `""`). Con el motor de `dev` fallan 6 y 3 son guardas.
  - `npx vitest run src/vim/`: 4416 pasan.
  - Puerta: `verificar: VERDE (118 s)` con `PUERTA VERDE · sello guardado`; tras integrar `origin/dev`, `verificar: VERDE (121 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Sin nada que arreglar: 157 casos contra Vim, la rama da 157 y `dev` 120; `yyp` no entra en un bucle sin fin; las `solution` con `:norm` no cambian. Menores: los 3 casos que ya pasaban se marcan como guardas (hecho). Va a #207, ya fallaba en `dev`: el tope `budget = 20000` corta `:normal` en silencio en búferes grandes (`:%normal yyp` en 10 000 líneas da 16 666, Vim 20 000).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, typescript-patterns: miró el diff (sin `any` ni casts).
- Issues: Refs #207
- PR: #417
- Siguiente: el cursor al rehacer `3Ju<C-r>` y `VjjJu<C-r>` en un búfer de líneas vacías (el motor da [1,0], Vim [0,0]; también «a\n\n\n» con `3Ju<C-r>`).

## Loop 276 · CONTENIDO · 2026-12-28
- Qué: en Ingeniería de software y Seguridad se reescribieron 61 preguntas para que la opción correcta no se note por el largo. Era la más larga en el 64 % y el 58 %; queda en 14 de 77 y 16 de 72. Las dos pistas salen de la lista de excepciones de la prueba. El repaso guardado sigue a cada pregunta.
- Por qué: se podía acertar sin leer.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 6905, backend: tests: 403. La prueba del tope falla con el contenido anterior. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; comparó las 61 y sus claves. Arreglado: cinco opciones que al acortarse quedaron vagas o contradecían su explicación.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: plain-language (reserva): su lista de datos que no se pueden perder, sobre las 61; design-critique (de turno) saltada: no cambia ninguna pantalla.
- Issues: ninguno
- PR: #418
- Siguiente: CONTENIDO: en Ética y en Interacción humano-computador, la correcta deja de ser la más larga.

## Loop 278 · CONTENIDO · 2026-12-28
- Qué: en Ética y profesión y en Interacción humano-computador se reescribieron 65 preguntas para que la opción correcta no se note por el largo. Era la más larga en el 59 %; queda en 10 de 74 y 12 de 75. Las dos pistas salen de la lista de excepciones de la prueba. El repaso guardado sigue a cada pregunta.
- Por qué: se podía acertar sin leer.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 6906, backend: tests: 403. La prueba del tope falla con el contenido anterior. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; comparó las 65, sus claves y lo legal. Arreglado: diez opciones que al acortarse perdieron una condición o un paso. Queda: varios distractores usan absolutos («de ninguna forma», «todos sus datos»), que también ayudan a descartarlos.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: idempotency-and-side-effects (reserva): comprobó que aplicar dos veces las claves renombradas no mueve el progreso; auth-and-authorization (de turno) saltada: no se tocan cuentas ni permisos.
- Issues: ninguno
- PR: #419
- Siguiente: VIM: `]p` y `[p`, pegar con la sangría del cursor.

## Loop 279 · VIM · 2026-12-28
- Qué: el editor suma `]p`, `[p`, `]P` y `[P`, que pegan lo copiado con la sangría de la línea del cursor: en normal, con cuenta, con `.` y sobre una selección.
- Por qué: los pide el #207, y quien viene de Vim los usa para mover código entre bloques.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6906. 46 casos fijos sacados de Vim 9.1 y unos 3.400 al azar. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin hallazgos en el cambio: unos 110 casos propios contra Vim 9.1. Queda, de antes: `U` tras pegar por caracteres en varias líneas no deshace la línea partida (también con `p`). Y diferencias menores: `` `[ `` tras un registro vacío o tras `dd`, un registro vacío sobre una selección, `v$` en una última línea vacía y copias por caracteres con cuenta.
- Modelos: contexto, puerta y cierre: comando; VIM: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: code-simplification (reserva): tres llamadas repetían la misma condición y ahora la lleva la función; product-lens (de turno) saltada: la tarea ya estaba elegida.
- Issues: #207 (sigue abierto; faltan `gm`, `=` de verdad, `gq`, `:retab`, `gR`, `gr` y `:let @a`)
- PR: #420
- Siguiente: QA: con la letra del navegador al 200 %, ninguna vista de una pista se desplaza de lado.

## Loop 280 · QA · 2026-12-28
- Qué: con la letra del navegador al 200 % y a 320 px, ningún mapa, guía ni lección de una pista se desplaza de lado. Una palabra que no cabe se parte con guion; un código, sin él; una tabla se desplaza en su caja. En el mapa, «¡Aquí!» baja a otro renglón y el nombre del nivel se lee entero.
- Por qué: 105 de 794 vistas se desplazaban de lado, porque la palabra más larga mandaba sobre el ancho de la página.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6952. Las 794 vistas medidas en el navegador antes y después. Tres pruebas nuevas en `lectura.e2e.ts`, que fallan sin el cambio; el archivo entero pasa. Puerta VERDE.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Arreglado: el nombre de un jefe bajaba debajo de su nodo, que es más ancho; la prueba ahora mira todas las filas. Queda, de antes: con esa letra, los puzzles Crucigrama de regex, Ramas de Git y Transmisiones se desplazan de lado, y un nivel terminado con sus dos atajos al lado deja 110 px para su nombre.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · medium, al primer intento no; revisión: subagente (opus) · high
- Skills: ux-copy (reserva): mirar los botones con la letra al 200 % mostró «modo-s» en el mapa; error-handling (de turno) saltada: aquí cambian estilos.
- Issues: ninguno
- PR: #422
- Siguiente: QA: los tres puzzles que se desplazan de lado con la letra del navegador al 200 %.

## Loop 277 · ISSUE · 2026-12-28
- Qué: al terminar el examen de una certificación, una lista dice cuántas preguntas salieron bien en cada mundo, del más flojo al mejor y sin mostrar las respuestas. Si no se aprobó (también si el intento no cuenta), el mundo más flojo trae «Practicar <mundo>», la práctica del final de ese mundo (`examWorlds` y `examByWorld` en `core/certification.ts`, y `ExamResults` en `Player.tsx`).
- Por qué: #413. Quien reprobaba veía solo «n de 20» y no sabía qué repasar.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6906. Hay 3 pruebas de reglas y 3 de pantalla con axe. Contra el código de `dev`, fallan las 5 nuevas: «examWorlds is not a function» y «Unable to find … list "Cómo te fue en cada mundo"». `loop.py puerta` salió VERDE (119 s) y, tras la revisión, otra vez VERDE (124 s); sobre lo integrado con origin/dev, VERDE (175 s). La e2e completa con flock dio 148 passed; sobre lo integrado dio 147 passed y 1 failed (`examen.e2e.ts`, que aislada dio 1 passed), y la siguiente corrida completa dio 148 passed. En Chromium (`vite preview` en el puerto 5411), a 320 px, a 320 px con la letra al 200 % y a 390 px, no hubo desborde (`scrollWidth` igual al ancho) y el enlace mide 44 px de alto.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Rindió un examen reprobado en la app a 320 px con la letra al 200 %: el desglose sumó 20 y el enlace abrió `#practica-c--0`. Menores arreglados: (1) el enlace aparece también en un intento que no cuenta. Se deja así, y lo dicen el README, el comentario y una prueba. (2) La aserción `queryByText('4')` pasaba también sin el cambio; se reemplazó por el texto exacto de cada fila. (3) Se comprobó, corriéndolas, que las pruebas fallan contra dev.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: test-driven-development (las pruebas primero, vistas fallar); accessibility-engineering (reserva): lista con nombre, enlace que se entiende solo, letra al 200 % y objetivo de 44 px; no hubo lector de pantalla de verdad. auth-and-authorization (de turno) saltada: no se tocan cuentas ni permisos.
- Issues: Refs #413
- PR: #421
- Siguiente: JUEGO: el desglose del examen en una pista de un solo mundo (hoy no sale) y el foco al llegar al resultado del examen (queda en `<body>`; venía de antes).

## Loop 281 · ISSUE · 2026-12-28
- Qué: la primera tanda de #410. Son 13 ejercicios `fix`, uno por mundo, en Algoritmos (Python), Sistemas operativos (C) y Sistemas distribuidos (Go). Cada uno va al final de un nivel que ya tiene un `bug` de la misma idea y cuya lección enseña el error. La lección de `inodos-y-permisos` ahora dice que en C el octal lleva `0` y qué es la `T`. También se actualizaron los totales del README (6892 ejercicios, y 3343 en computación) y la línea de `fix` de `docs/DISEÑO.md`.
- Por qué: #410, porque las pistas de computación no tenían ningún `fix`. El issue propone tandas, y esta es la primera que sugiere.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6957. El script `verificar.py` (en el scratchpad de la sesión) corre el código con el error y cada respuesta aceptada con `python3 -I`, con `gcc -std=c17 -Wall -pthread` (más `ls -l` del archivo, en el de `chmod`) y con `go run` (go1.27.5). Las versiones con el error dieron: `binary_search` rc=124 (no termina), `contar` 2 y AttributeError, `power` RecursionError, `contains` False, `min_coins` 0, «el hijo salió con 768», `depositar` rc=124, «desplazamiento 5», `--w------T`, «fatal error: all goroutines are asleep - deadlock!», `2 7 8`, `55 80` y `mayoria` 2 y 2 para 4 y 5. Todas las respuestas aceptadas dieron lo esperado: -1, 3/0, 32, True, 2, 3, `saldo 200100`, 2849, `-rw-r-----`, 100, `3 8 9`, `55 55` y 3/3. Para la búsqueda binaria se comprobó que ningún arreglo de una línea en otra línea sirve. `chmod` con 644 decimal da `--w----r-T`, como dice la lección. El test de contenido de las tres pistas pasó. `loop.py puerta` salió VERDE (120 s) y, tras la revisión, VERDE (119 s). `dev` no avanzó, así que no hubo que integrar. No se corrió e2e porque no cambió ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Las 13 versiones con el error fallan como se dice, las 39 respuestas arreglan, y `go vet`, gcc y clang pasan limpios. Se arregló: (1) el explain del `defer c.mu.Lock()` decía «sale con el mutex tomado», pero en realidad se queda esperando en el Lock diferido; la consigna ahora dice que el runtime avisa deadlock porque no queda nada más corriendo. (2) El mutex tomado dos veces dice «en Linux», porque en POSIX es indefinido. (3) La lección de permisos explica el `0` octal y la `T`. (4) `chmod` acepta las seis permutaciones de `S_IRUSR | S_IWUSR | S_IRGRP`. (5) Páginas acepta `dir % 0x1000` y `dir & (4096 - 1)`. (6) Hay un lineFeedback en `c.mu.Lock()`. (7) `fork-exec-wait` deja solo `WEXITSTATUS(status)`, lo que enseña el nivel, porque `status >> 8` vale solo en Linux. Todo se volvió a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). security-review (de turno) se usó sobre el diff y no encontró nada: el contenido se dibuja como React, sin secretos ni dependencias, y el `chmod` enseña `0640`. postgres-patterns y motion-foundations se saltaron porque no calzan.
- Issues: Refs #410 (queda abierto para las tandas siguientes)
- PR: #423
- Siguiente: ISSUE #410, la tanda siguiente: Matemáticas, Aprendizaje automático, Seguridad y Compiladores (Python).

## Loop 282 · ISSUE · 2026-12-28
- Qué: la segunda tanda de #410. Son 16 ejercicios `fix`, uno por mundo, en Matemáticas, Aprendizaje automático, Seguridad y Compiladores (Python). Cada uno va al final de un nivel que ya tiene un `bug` de la misma idea y cuya lección enseña el error: `cuantificadores`, `funciones`, `permutaciones`, `mcd-y-primos`, `minimax-y-alfa-beta`, `regresion-lineal`, `metricas`, `perceptron`, `minimo-privilegio`, `hashes-y-contrasenas`, `inyeccion`, `incidentes`, `objetos`, `ambito-y-closures`, `analisis-lexico` y `bytecode-y-pila`. README con los totales (6908 ejercicios, 3359 en computación) y la línea de `fix` de `docs/DISEÑO.md`, que ahora nombra las 8 pistas que faltan.
- Por qué: #410, el «Siguiente» del Loop 281 (la tanda siguiente: Matemáticas, Aprendizaje automático, Seguridad y Compiladores).
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6957. El script `verificar.py` (en el scratchpad de la sesión) corre con `python3 -I` (3.13.18, numpy 2.5.3) el código con el error y cada respuesta aceptada, con casos extra. Las versiones con el error dieron: `todos_aprobados` False/True al revés, `es_inyectiva` True, `podios(8, 3)` 512, `mcd(84, 36)` 18, minimax 5, `1.67 1.67`, `0.67 0.67`, `[0, 0, 0, 0]`, `puede` True, `ana == beto` True, los dos alumnos con la inyección, `clave=gato123` en el registro, 1500, `SyntaxError: no binding for nonlocal 'visitas' found`, `NUMBER 3` y `NUMBER 14`, y -6. Todas las respuestas aceptadas dieron lo esperado (los mcd contra `math.gcd` en 1..59, los podios contra `math.perm`). El test de contenido de las cuatro pistas pasó. `loop.py puerta` salió VERDE (122 s) y, tras la revisión, VERDE (117 s). `dev` no avanzó, así que no hubo que integrar. No se corrió e2e porque no cambió ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos: los 16 fallan como dicen y las respuestas arreglan. Se arregló: (1) regresión lineal acepta cuatro formas más del gradiente de `w`; (2) inyección acepta `{'curso': curso}`; (3) incidentes ya no acepta la f-string (la lección enseña `%s`, y en logging es mala práctica, pylint W1203) y el explain dice por qué `%s`; (4) objetos acepta `return km * 100 + self.base()`; (5) mcd tenía `lineFeedback` en todas las líneas sanas menos el `def`, así que delataba la mala por descarte: queda uno solo. Todo se volvió a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). teach (de turno) sirvió para revisar que cada lección enseñe lo que su `fix` pide medir; de ahí salió que la ayuda de la sal nombra `os`, porque la lección de hashes no muestra `os.urandom`. testing-strategy y make-interfaces-feel-better se saltaron porque no hay módulo de código ni pantalla.
- Issues: Refs #410 (queda abierto para las tandas siguientes)
- PR: #424
- Siguiente: ISSUE #410, la tanda siguiente: Sistemas embebidos y Arquitectura (C) y Bases de datos (SQL). Menores de la revisión: en el perceptrón `lr = -0.1` también «arregla»; scrypt con `n=2**14` queda bajo lo que pide OWASP; `mcd-y-primos` no tiene un `bug` de Euclides antes de su `fix`.

## Loop 283 · ISSUE · 2026-12-28
- Qué: #411, «Escuchar» la lección. Se agrega un botón «Escuchar» / «Detener» en la lección del nivel (`screens/Player.tsx`) y otro por nivel en la guía del mundo (`screens/Guide.tsx`). La lectura la hace `ui/Listen.tsx`, que habla con `speechSynthesis` y lee un trozo por bloque. No lee el código: en su lugar dice «Ejemplo de código». Las teclas se dicen separadas y por su nombre. Un `role="status"` anuncia cuándo empieza y cuándo se detiene la lectura. La voz la elige `core/speech.ts` (`pickSpanishVoice`):
  - Solo usa voces que el navegador marca como del dispositivo (`localService`).
  - Prefiere la del idioma del sistema; si no hay, sigue el orden es-CL, es-419, es-US, es-MX, las demás de América y es-ES.
  - La lectura se calla con «Detener», al tocar otro botón, al pasar a los ejercicios y al salir de la pantalla. Al cambiar de pestaña sigue sonando.
  - Si `speak` falla, cancela toda la lectura.
  - El README («Ajustes de lectura») explica en qué casos no aparece el botón, lo de Android y que la voz puede pisarse con un lector de pantalla.
- Por qué: #411, pedido del dueño (cuarta pasada de Falcon). Elegí este issue y no otra tanda de #410 porque las dos iteraciones anteriores ya fueron de #410.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6957.
  - `src/core/speech.test.ts` (8) y `src/screens/Escuchar.test.tsx` (12): `Tests 19 passed (19)` en la última corrida conjunta. Usan un `speechSynthesis` simulado que, como Chrome, avisa después los errores de lo cancelado. Varias de esas pruebas pasan axe.
  - Las pruebas se vieron fallar antes del arreglo:
    - Sin el módulo, falla la carga.
    - Sin el `cancel` al desmontar, fallan 2.
    - Comprobando el dueño en vez de la lectura, falla la del aviso tardío.
    - Con un `speak` que tira error, fallaba con «Unable to find … "Escuchar la lección"».
    - Antes del arreglo de la revisión salía «aaEscape» y la región de estado no existía.
  - Volcado de `lessonSpeechParts` sobre todas las semillas (5262 trozos): no quedan teclas pegadas ni nombres repetidos. Los signos sueltos que quedan vienen del código en línea.
  - En Chromium, con `vite preview` en el puerto 5471, a 390 px y con voces simuladas: el botón mide 44 px, se activa con Enter y lee en es-CL. Sin simular, Chromium headless tiene `speechSynthesis` pero 0 voces, así que el botón no aparece.
  - `loop.py puerta`: VERDE (124 s) y, tras la revisión, VERDE (129 s).
  - E2E completa con flock: primero `150 passed` y 1 falla de `e2e/django/examen.e2e.ts` («No encuentro el ejercicio de la consigna «¿Qué imprime?»»). Aislada ×4, pasó 3 y falló 1; el revisor la vio fallar 1 de 5 en `dev`. Tras la revisión, `151 passed (3.4m)`.
  - `dev` no avanzó, así que no hubo que integrar.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos: que no quede sonando, el cambio entre botones, `pickSpanishVoice`, axe y 5 mutaciones salieron bien. Se arregló:
  1. Las teclas pegadas («aaEscape», «f,,», «retroceso (retroceso)») y los signos sin nombre. Ahora cada tecla va entre espacios, se nombran los signos y no se repite el nombre que ya viene entre paréntesis; el código en línea queda intacto. Se descartó decir «mayúscula», porque en mecanografía [[F]] es la tecla F.
  2. El README prometía de más: ahora dice que usa la marca del navegador y aclara lo de Android y los casos en que no aparece.
  3. Se agregó el aviso `aria-live` y la línea sobre el lector de pantalla, y se decidió que al cambiar de pestaña la lectura sigue.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (pruebas primero, vistas fallar); accessibility-review (botón de 44 px, nombre que contiene lo visible, teclado, axe, aviso al lector); cazar-bugs (de turno), sobre el diff: el `speak` que lanza error dejaba el botón en «Detener» sin sonido (arreglado, con su prueba), y el aviso tardío de lo cancelado (con su prueba).
- Issues: Refs #411
- PR: #425
- Siguiente: QA: `e2e/django/examen.e2e.ts:91` falla 1 de cada 5 veces en `dev`; parece que lee la consigna antes de que el ejercicio siguiente termine de dibujarse. Menores de #411:
  - Si las voces cambian durante la lectura, el botón desaparece mientras habla.
  - El código en línea se lee tal cual («^», «:=»).
  - Hay trozos de más de 500 caracteres (se podrían partir por oración).
  - En Vim, «A» suena igual que «a».

## Loop 284 · ISSUE · 2026-12-28
- Qué: la tercera tanda de #410. Son 12 ejercicios `fix`, uno por mundo:
  - Sistemas embebidos (C): `gpio-y-registros`, `temporizadores`, `uart` y `energia`.
  - Arquitectura: `flotantes-y-texto`, `circuitos-combinacionales` y `caches`, en C, y `ensamblador`, en RISC-V.
  - Bases de datos (SQL): `relaciones-y-claves`, `desnormalizar`, `planes-de-consulta` y `acid`.

  Cada uno va al final de un nivel que ya tiene un `bug` de la misma idea y cuya lección enseña el error, con un solo `lineFeedback`, puesto en una línea sana. Se actualizaron los totales del README (6920 ejercicios y 3371 en computación) y la línea de `fix` de `docs/DISEÑO.md`.
- Por qué: #410, el «Siguiente» del Loop 282 (la tanda de Sistemas embebidos, Arquitectura y Bases de datos).
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6976.
  - Un script (`verificar.py`, en el scratchpad de la sesión) tomó cada ejercicio de la semilla y corrió la versión con el error y cada respuesta aceptada: el C con gcc y con clang (`-std=c17 -Wall -Wextra`), el RISC-V con clang `--target=riscv32 -march=rv32i` en el emulador unicorn 2.1.4 (instalado en un venv de mktemp) y el SQL en un PostgreSQL 16.16 local.
  - Las versiones con el error dieron:

    | Ejercicio | Salida con el error |
    |---|---|
    | GPIO | `pin5=1 pin6=0` |
    | Temporizador | `millis=3596403` (3,6 s menos por hora) |
    | UART | `10000` |
    | Energía | `612 horas` |
    | Dígito | `55` |
    | Medio sumador | acarreo 1 con 1+0 |
    | Ensamblador | `[10, 30, 0]` |
    | Caché | `33` |
    | Claves | (1,20) rechazada |
    | Contador | `42:0` |
    | Plan | sin `actual time` |
    | ACID | `10 ventas=0` |

  - Todas las respuestas aceptadas dieron lo esperado: 156 casos y `FALLAS: 0` en la última corrida. La caché se comparó contra `(dir >> 6) & 15` en un millón de direcciones.
  - El test de contenido de las tres pistas pasó.
  - `loop.py puerta` salió VERDE (123 s) y, tras la revisión, VERDE (121 s).
  - `dev` no avanzó, así que no hubo que integrar.
  - No se corrió la e2e porque no cambió ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos: los 12 fallan como dicen sus consignas, sin UB. Se arregló:
  1. El `fix` de `planes-de-consulta` repetía el `bug` 4, que trata de transacciones (`ROLLBACK`). Ahora es de planes: un `EXPLAIN` sin `ANALYZE` no trae tiempos reales.
  2. En GPIO se quitó `^=`, porque invertir un bit no es apagarlo.
  3. En claves se quitaron las `UNIQUE`, porque dejan la tabla sin clave primaria.
  4. Se aceptan más formas correctas, que el corrector de C rechazaba por distinguir mayúsculas: `0xdf`, `1U`, `1UL`, `999u`, `2400.f`, `(float)2400`, `(c - '0')`, `(a & b)`, siete de la caché, tres de la UART, `a0`/`t2` en RISC-V, y `END WORK;` y `END TRANSACTION;` en ACID. Las de SQL van siempre con su `;`, como la línea original.
  5. El hint de la caché y la consigna del contador quedaron más claros.

  Todo se volvió a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). Se usó accessibility (de turno) para revisar que cada `explain` y `lineFeedback` diga qué corregir (WCAG 3.3.3, sugerencias ante un error). auth-and-authorization y migration-safety se saltaron: no se tocan cuentas, permisos ni migraciones.
- Issues: Refs #410 (queda abierto para las tandas siguientes)
- PR: #426
- Siguiente: ISSUE #410, la última tanda: Redes y Nube y DevOps (Bash), Desarrollo web y Computación gráfica (JavaScript) e Ingeniería de software (TypeScript). Menor de la revisión: varios `fix` de esta tanda repiten los números del `bug` de su nivel (caches, temporizadores, flotantes, desnormalizar, ensamblador, relaciones) y rinden poco como reto.

## Loop 285 · ISSUE · 2026-12-28
- Qué: un tercer mundo de Java, «Errores, interfaces y colecciones» (`errores-interfaces-y-colecciones`), al final de `java.json`. Trae tres niveles y su jefe:
  - `excepciones`: `try`, `catch`, `finally`, `throw` y `throws`, comprobadas o no.
  - `interfaces`: interfaces y `@Override`.
  - `mapas-y-enums`: `HashMap`, `enum` y el `for` mejorado.
  - `jefe-errores-interfaces-y-colecciones`.

  Son 45 ejercicios, con `feedback` en cada opción equivocada, `lineFeedback` en cada `bug` y `fix`, y un `fix` por nivel. Tiene tres trampas:
  - un `catch` del tipo equivocado (compactadora);
  - `equals(Base)`, que no reemplaza a `equals(Object)` (teletransporte);
  - borrar dentro del `for` mejorado, que da `ConcurrentModificationException`; con `int t`, `remove` borra por posición (reactor).

  El README pasa a 156 mundos, 609 niveles, 6965 ejercicios y 87 trampas. No lleva `since`: Java no está publicada (no aparece en `publicado.json`).
- Por qué: issue #407 del dueño. Java tenía 2 mundos y 8 niveles, y le faltaban `try`, `interface` y `enum`. El turno ISSUE dejaba elegir, y #410 ya había tomado tres de las últimas cuatro iteraciones.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6976.
  - Se armó un programa por caso (`gen.py`, en el scratchpad de la sesión) y se compiló y corrió con `javac`/`java` 21.0.13. Se comprobó así cada salida, cada error de compilación (con la línea que marca `javac`), las tres opciones de cada trampa (por ejemplo, `salto a la base` / `destino desconocido` ×2 y `reactor frío` / `ConcurrentModificationException` / `IndexOutOfBoundsException: Index 90 out of bounds for length 3`) y cada respuesta aceptada de los `fix`. Todas imprimieron lo esperado: `14\nno es un número: siete`, `2` y `[7, 5]`. `int n` da `[7, 1]` y por eso no se acepta.
  - En la trampa de `equals` va `instanceof` sin patrón: con patrón, la opción `equals(Base o)` no compila en Java 17.
  - El backend rechazó al principio la semilla porque exportaba `vars` con las claves cortas primero; se reordenaron y quedó idéntica (`manage.py test content`: OK).
  - `medir.py`, de plain-language, encontró una frase de 28 palabras y se partió. Después: INFLESZ 78, «bastante fácil».
  - `loop.py puerta`: VERDE (144 s) y, tras la revisión, VERDE (127 s). `dev` no avanzó.
  - Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Volvió a correr con java 21 las 26 salidas, los 7 errores de compilación, las 3 trampas y las 20 respuestas. Lo que se arregló:
  1. Se quitó el `since: null` de Java, que vino de una instrucción equivocada. La pista no está publicada, y con él `fechar` eximiría a quien apruebe Java el día de la promoción.
  2. `ConcurrentModificationException` pasa a ser «casi siempre». Comprobado: borrar el penúltimo da `ab [a, c]`, sin excepción.
  3. `finally` corre siempre, salvo con `System.exit`.
  4. Lo público en una interfaz es el método sin cuerpo (ahora también hay `default`, `static` y `private`), y `@Override` es opcional.
  5. La demo del jefe ya no muestra un `HashMap` con claves `enum` en un orden fijo.
  6. El `fix` acepta `IllegalArgumentException | ArithmeticException` en los dos órdenes.
  7. `mapas-y-enums` empieza con un `choice`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). plain-language, la de turno, midió las lecciones con `medir.py` y se partió la única frase de más de 25 palabras.
- Issues: Refs #407 (se cierra al fusionar)
- PR: #427
- Siguiente: ISSUE #409 (IA, embeddings y RAG) o #414 (una tarea por enlace). #410 sigue con su última tanda.

## Loop 286 · ISSUE · 2026-12-28
- Qué: una tarea por enlace (#414).
  - Ruta `#tarea-<pista>/<nivel>,…--<título>`, que se lee y se escribe en `core/assignment.ts`:
    - lleva como mucho 20 niveles;
    - los ids que no son kebab-case se descartan;
    - el título pierde los caracteres de control, las marcas de dirección y los de ancho cero, y se corta por grafemas en 60.
  - Pantalla `screens/Assignment.tsx`, con el encabezado fijo «Tarea compartida» y el título citado («Título escrito por quien te mandó el enlace»).
    - Cada nivel muestra su estado en el progreso de quien la abre: jugado con sus estrellas, sin jugar, bloqueado (con cuál lo abre), saltado con la prueba, o «Nivel que ya no está».
    - Lleva un botón para jugar el siguiente que ya está abierto.
    - Al terminarla, ofrece un resumen para copiar, sin nombre.
  - En la guía de cada mundo, «Armar una tarea con estos niveles».
  - README y `docs/DISEÑO.md`.
- Por qué: es el issue #414 del dueño, el que ofrecía el «Siguiente» del Loop 285.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 6976.
  - Pruebas nuevas: `core/assignment.test.ts` (20) y `screens/Tarea.test.tsx` (8, con axe).
  - Quité el `key={link}` del botón de copiar y la prueba falló como se esperaba.
  - La primera puerta salió ROJA en `state.test.tsx` («Found multiple elements with the text: printf y tipos»): el armador cerrado repetía los nombres de los niveles. Ahora el armador solo dibuja su contenido al abrirse. La siguiente puerta salió VERDE (128 s) y, después de la revisión, VERDE (147 s).
  - `temas.e2e.ts` suma la tarea y la guía con el armador abierto (axe con contraste, sin scroll horizontal a 360 px).
  - La e2e completa bajo flock:
    - primero: 150 pasaron y 1 falló, `examen.e2e.ts:91` (la falla conocida, que también falla en dev); sola, pasó;
    - después de la revisión: 151 de 151.
  - Lo miré en Chromium a 390 px.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Probó el flujo en la app real. Lo que se arregló:
  1. El título del enlace era el h1 y el título de la pestaña, con la voz de la app (`…entra a evil.com/login`). Ahora el h1 es fijo, el título va citado con su autor y la pestaña dice «Tarea compartida».
  2. Quitar U+200B, U+200C, U+2060, U+FEFF y U+00AD. U+200D se queda, porque va dentro de los emoji compuestos.
  3. «1 de 1 nivel jugado» en singular.
  4. «★» pasa a «estrellas».
  5. Cortar por grafemas con `Intl.Segmenter`.
  6. En `temas.e2e.ts`, corregir el comentario y abrir el `<details>` por su rol.
  7. Que la región `role=status` exista siempre.
  8. «Ver la tarea…» a 44 px de alto.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la puerta roja y lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (las pruebas de `core/assignment.ts` y de pantalla) y accessibility-review (axe, 24 a 44 px para tocar, la región de estado). click-path-audit, la de turno, encontró que «Copiado» seguía puesto después de cambiar el enlace: se arregló con `key={link}`, con su prueba.
- Issues: Refs #414 (se cierra al fusionar)
- PR: #428
- Siguiente: ISSUE #409 (IA, embeddings y RAG). Sobre #414 queda:
  - el armador solo junta niveles de un mundo;
  - al terminar un nivel, el jugador vuelve al mapa y no a la tarea;
  - la guía se desborda a 320 px con la letra al 200 %, por el texto de la lección (no es de esta rama).
## Loop 287 · ISSUE · 2026-12-28
- Qué: la pista de IA suma un séptimo mundo, «Buscar en tus documentos» (`buscar-en-tus-documentos`, #409).
  - Va al final de `ia.json`, así nadie pierde el acceso a un mundo que ya jugaba.
  - Trae los niveles `embeddings` (vector y similitud del coseno), `buscar-por-parecido` (trozos, solapamiento, los k más cercanos, palabra frente a parecido) y `rag` (recuperar, aumentar, generar, citar y cuándo no alcanza), más `jefe-rag`.
  - Son 46 ejercicios, con `feedback` y `lineFeedback`, en Python y sin llamadas a una API. La animación de tabla de `buscar-por-parecido` muestra la búsqueda de los trozos más cercanos.
  - `WORLD_SINCE` lleva `ia/buscar-en-tus-documentos` sin fecha en `certification.ts`, `certification.py` y el fixture.
  - El README trae los totales: 157 mundos, 613 niveles y 7011 ejercicios.
- Por qué: es el issue #409 del dueño, el «Siguiente» del Loop 286.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7004.
  - Corrí con python3 cada salida, el código malo de cada `bug` y `fix`, y cada respuesta aceptada (`scratchpad/rag/verif.py`). Antes del commit, dos textos resultaron falsos y los corregí: la consigna de un `bug` (el redondeo cambia el orden) y el `explain` de un `fix`.
  - Sin las entradas `since`, falla `certification.test.ts` («lo que ya está publicado…»), con los cuatro niveles de `ia/buscar-en-tus-documentos`.
  - `test_seeds` falló primero por el orden de las claves de las animaciones; lo arreglé con `demo_rules.ordered`.
  - La puerta salió VERDE (129 s) y, después de la revisión, VERDE (124 s).
  - La e2e completa, bajo flock, pasó entera: 151 de 151.
  - Miré las cuatro animaciones en Chromium a 390 px con `vite preview` en el puerto 5401.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos. Lo que se arregló:
  1. Un `.format` aceptado en el `fix` de `rag` se aplicaba al prompt entero: con un trozo con llaves, `KeyError`.
  2. «perro» y «gato» sí comparten una letra.
  3. El `bug` del jefe se podía arreglar también en la línea del índice; ahora la consigna fija qué está indexado.
  4. Cinco `lineFeedback` delataban la línea mala por descarte.
  5. Textos: «sobre todo el significado», «se le pide que responda solo…», el límite de la ventana de contexto, opciones de relleno en `rag` cambiadas por errores típicos, y «la recuperación» entre las respuestas aceptadas.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija, porque el cambio es contenido y `docs/CONTENIDO.md` es la regla. performance-optimization, la de turno: `ia.json` con gzip pasó de 82,9 KB a 95,8 KB. Se baja solo al abrir la pista y `budget.test` pasa.
- Issues: Refs #409 (se cierra al fusionar)
- PR: #429
- Siguiente: CONTENIDO o ISSUE.
  - El tablero de `embeddings` no está a escala; los puntos solo respetan el orden de los vectores.
  - `ia.json` pasa a ser la semilla más pesada (95,8 KB con gzip) y no hay tope por semilla: si sigue creciendo, conviene medir la primera carga de la pista.
  - Quedan pedidos #408, #410 y #412.
## Loop 288 · ISSUE · 2026-12-28
- Qué: Python se puede guardar en el dispositivo para usarlo sin conexión (#412).
  - En Perfil › Ajustes, «Guardar Python para usarlo sin conexión» (`screens/profile/PythonOffline.tsx`):
    - dice lo que ocupa (13,5 MB, medido por el build en `pythonFiles`);
    - muestra el avance en MB y un aviso al terminar o al fallar;
    - ya guardado, ofrece quitarlo;
    - avisa que el navegador puede borrarlo y lo de Safari en iPhone y iPad.
  - El service worker atiende `poliglota:python` (`status`, `save`, `remove`) por un puerto (`pwa/worker.ts`):
    - baja su propia lista al mismo caché que ya llenaba `keepOnUse`, que lleva la versión de Pyodide en el nombre;
    - avisa el avance también dentro de cada archivo;
    - no guarda respuestas fallidas ni redirecciones, y ahora `keepOnUse` tampoco guarda redirecciones.
  - `pwa/device.ts` (`askPython`) da el plazo por perdido a los 120 s sin ningún aviso.
  - El aviso sin conexión pone Python en «Funciona» cuando está guardado entero.
  - README y `docs/DISEÑO.md` al día; «menos de 200 líneas» del worker pasa a «unas 240».
- Por qué: es el issue #412 del dueño, el primero que listaba el parte (el turno solo dice ISSUE).
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7004.
  - La puerta salió VERDE (160 s) y, después de la revisión, VERDE (141 s).
  - Las pruebas nuevas de `worker.test.ts` y `PythonOffline.test.tsx` fallan con mutaciones: se quita el avance dentro del archivo, o el reinicio del plazo al recibir un aviso, o el «no se pudo» de un guardado que termina sin Python, o el `!res.redirected` de `keepOnUse`.
  - La e2e `sinconexion.e2e.ts` en Chromium guarda Python desde el perfil, corta la red, corre Python sin haberlo usado antes («¡Meta cumplida!») y lo quita.
  - La e2e completa con flock pasó: 142 + 10 antes de la revisión y 152 de 152 después.
  - Lo miré a 390 px en Chromium, con `http.server` en el puerto 5402 sobre `e2e/dist`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; confirmó que la e2e falla si no se guarda nada. Lo que se arregló:
  1. El plazo de 120 s daba por perdida una descarga lenta del wasm (el 71 %): ahora hay avance dentro del archivo y el plazo cuenta desde el último aviso.
  2. Un guardado que terminaba sin Python guardado (por un `remove` cruzado) dejaba el aviso vacío.
  3. `keepOnUse` guardaba redirecciones.
  4. Faltaba decir que el navegador puede borrarlo y lo de Safari en iPhone y iPad.
  5. Textos: Python parecía solo de los talleres, «unos 13 MB» y el README en segunda persona.
  6. El ajuste separaba la nota de lo que no se cobra de «Tus datos».
  7. Las pruebas de pantalla dejaban un `save` pendiente y el estado del módulo de una prueba a otra (`resetDevice`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (las pruebas del worker y de pantalla) y accessibility-review (axe, el foco que se queda en el mismo botón, la región de estado que existe siempre). security-review, la de turno, revisó cuatro cosas: la lista blanca de mensajes, que el worker nunca baje una URL que venga en el mensaje, que no se guarden redirecciones y que los errores no muestren detalles.
- Issues: Refs #412 (se cierra al fusionar)
- PR: #430
- Siguiente: ISSUE #408 o #410. Sobre #412 queda:
  - pedir `navigator.storage.persist()` al guardar Python, para que el navegador no lo borre por falta de espacio (hoy solo se pide en la app instalada);
  - el avance cuenta bytes sin comprimir, y con un servidor que mande otra cosa se topa por archivo.
## Loop 289 · ISSUE · 2026-12-28
- Qué: una pista de C++ (`cpp`) con sus dos primeros mundos (#408).
  - «De C a C++» trae `string-y-cout`, `vector` y `referencias-y-auto`, más su jefe. «Clases y recursos» trae `clases`, `constructores-y-raii` y `unique-ptr`, más su jefe.
  - En total, 8 niveles y 86 ejercicios: un `fix` en cada nivel y 5 trampas.
  - La trampa que pide el issue es borrar de un vector avanzando con `++i`. Las otras: un parámetro por valor, un literal más un número, un objeto sin nombre o `Apagon a()`, y `std::move` cuando se quería una copia.
  - La app suma el resaltado `cpp` en `Code.tsx`: alias `c++` y `cxx`, preprocesador, `1'000` como número y una plantilla que se llama como llamada.
  - También: `SYNTAXES` en los dos lados, `Track.Syntax` con la migración `0011_resaltado_cpp`, el logo `siCplusplus`, y `order.json` y `path.ts` con C++ después de C.
  - README con 35 pistas, 159 mundos, 621 niveles y 7097 ejercicios (92 de ellos, trampas); `docs/DISEÑO.md` al día.
- Por qué: es el issue #408 del dueño. El parte listaba #410 primero, pero el anterior (Loop 288) fue de pantallas y el encargo pedía alternar; es el «Siguiente» del Loop 288.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7020.
  - La puerta salió VERDE (149 s) y, después de la revisión, VERDE (133 s).
  - `verify.py` (en el scratchpad) compiló y corrió 159 programas con 0 diferencias: cada salida, cada «no compila», cada comportamiento indefinido o fuga, cada respuesta aceptada y cada opción de las trampas.
    - g++ 13.3 con `-std=c++20 -Wall -Wextra -fsanitize=address,undefined`.
    - clang++ 18.1 con `-std=c++20 -Wall -Wextra`, sin sanitizers: en esta máquina faltan `libclang_rt.asan`. Lo indefinido y las fugas los midió solo g++.
  - Las advertencias que mencionan los textos se vieron: `-Wstring-plus-int` solo en clang; `-Wvexing-parse` y la referencia a un local, en los dos.
  - La prueba nueva del resaltado falló sin el cambio, y también su segunda parte (separador y plantilla).
  - La e2e completa con flock pasó: 152 de 152 antes y después de la revisión.
  - Lo miré a 390 px en Chromium, con vite preview en el puerto 5491: la pista y una guía resaltada.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; volvió a compilar 157 programas y todo coincidió. Lo que se arregló:
  1. Faltaba `std::erase_if` en la lección de `vector`.
  2. No se decía que la pista usa C++20 (tampoco para `auto` en un parámetro).
  3. «`std::move` pasa el dueño» pasó a «`auto b = std::move(a)` le pasa el dueño a `b`».
  4. Dos frases del jefe 2, y su `order` no decía qué es `Nave`.
  5. Se resaltaba `1'000` como carácter y `make_unique<Nave>(3)` no salía como llamada.
  6. Faltaban dos respuestas que compilan: `const auto a = ...` y `auto hangar(std::move(nave));`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: test-driven-development (el resaltado de `cpp`). product-lens, la de turno, sirvió de lente: que cada lección enseñe lo que miden sus ejercicios. Por eso se sumaron el `const char*` de `auto`, `to_string` y el recorrido hacia atrás antes de usarlos. query-discipline saltada: el cambio no tiene consultas.
- Issues: Refs #408 (se cierra al fusionar)
- PR: #432
- Siguiente: ISSUE #410. Sobre C++ queda:
  - en el resaltado de `cpp`, los sufijos de los números (`10u`, `1.5f`, `2'000ul`), que vienen de C;
  - los mundos siguientes (plantillas, la STL a fondo y concurrencia).

## Loop 290 · ISSUE · 2026-12-28
- Qué: la cuarta tanda de #410. Son 8 ejercicios `fix`, uno por mundo:
  - Redes (Bash): `medir-red` (bits y bytes), `subredes` (el broadcast es `red + bloque - 1`), `tcp` (el ACK es `seq + bytes`) y `http` (los 4xx son del cliente, en un `case`).
  - Nube y DevOps: `kubernetes` (`targetPort: 80` en vez del 8000 de los pods, en YAML), y en Bash `pipelines` (producción desplegaba `:latest` en vez de la imagen del commit), `slo-y-presupuesto` (`gastado=$c` en vez de sumar las caídas) y `cache-y-cdn` (la clave de la caché sin el id del producto).

  Cada uno va al final de un nivel que ya tiene un `bug` de la misma idea y cuya lección enseña el error, sin `since` (no es un nivel nuevo), con uno o dos `lineFeedback` en líneas sanas. README con los totales recontados (7105 ejercicios y 3379 en computación), la línea de `fix` de `docs/DISEÑO.md` y, en `docs/CONTENIDO.md`, que un nivel con el banco lleno puede llegar a 13 con su `fix`.
- Por qué: #410, el «Siguiente» del Loop 284 (la tanda de Redes y Nube y DevOps), retomado por el «Siguiente» del Loop 289.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7024.
  - `verificar.py` (en el scratchpad de la sesión) corrió con bash 5.2.21 la versión con el error y cada respuesta aceptada, también con otros datos: en subredes, cada último número con /24 a /32 contra `ipaddress` de Python; en medir-red, 30 pares de tamaño y velocidad; en el SLO, 6 juegos de caídas; en la caché, un id con espacios y que la segunda consulta no vaya a la base; en el pipeline, con `docker`, `npm` y `desplegar` simulados y `set -euo pipefail`. Última corrida: 359 casos y `FALLAS: 0`.
  - Las versiones con el error dieron: `Tarda unos 2 s`, `broadcast 10.0.5.128`, `ack=3200`, `error del servidor` con 404, `targetPort: 80`, `desplegar produccion [reg.ejemplo.com/tienda:latest]`, `Hay margen: quedan 792 s` y `precio-de-7` dos veces.
  - shellcheck 0.12.0 (en un venv de mktemp): solo notas SC2004 en las respuestas con `$var` dentro de `$(( ))`; se sacaron las variantes con `let` (SC2219) y `4*)`, que clasifica mal un `4000`.
  - El Service de Kubernetes solo se leyó con PyYAML 6.0.3: en la máquina no hay clúster ni daemon de Docker.
  - El test de contenido pasó (126 de 126). `loop.py puerta` salió VERDE (137 s) y, tras la revisión, VERDE (131 s). `dev` no avanzó: no hubo que integrar. No se corrió la e2e: no cambió ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos: salidas, shellcheck y conteos coincidieron. Se arregló:
  1. En `http`, el `*)` decía «no es un código de estado» también para los 1xx; ahora dice «código desconocido».
  2. En `subredes`, el comentario dice «de /24 a /30»: con /31 y /32 no hay broadcast (RFC 3021).
  3. En `pipelines`, «desplegó en staging», y el `explain` dice que una etiqueta se puede volver a subir y solo el digest es inmutable.
  4. Más variantes con `$var` en la aritmética de `medir-red`, `tcp` y el SLO.
  5. La regla de los 13 ejercicios en `docs/CONTENIDO.md`.

  Todo se volvió a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). design-critique, la de turno, sirvió de lente de consistencia y usabilidad del ejercicio: cada consigna dice qué tiene que hacer y qué hace, y termina igual que las demás («Arregla la línea con el error.»).
- Issues: Refs #410 (queda abierto para la última tanda)
- PR: #433
- Siguiente: ISSUE #410, la última tanda: Desarrollo web y Computación gráfica (JavaScript) e Ingeniería de software (TypeScript). Menor: el `fix` de `kubernetes` no se pudo correr en un clúster; si alguna corrida tiene `kind` o similar, vale comprobarlo.

## Loop 291 · ISSUE · 2026-12-28
- Qué: la quinta y última tanda de #410. Son 12 ejercicios `fix`, uno por mundo:
  - Desarrollo web: `diseno-adaptable` (la base de mobile first en tres columnas), `dom-y-eventos` (`matches` en vez de `closest` con un ícono dentro del botón), `apis-rest` (`res.status === 500` en vez de `!res.ok`) y `offline-y-pwa` (primero la red con `then` en vez de `catch`).
  - Computación gráfica: `peso-de-una-imagen` (`i += 3` en un `ImageData`), `transformaciones-2d` (escalar alrededor de `c` sin sumarlo de vuelta), `triangulos-y-profundidad` (el z-buffer limpio en 0) e `interpolacion` (`t` sin tope en 1).
  - Ingeniería de software (TypeScript): `cascada-scrum-kanban` (el límite WIP con `<=`), `patrones-de-diseno` (el observador que reemplaza la lista), `tdd-y-cobertura` (`toBeGreaterThan(0)`) y `revision-y-refactorizacion` (`||` en vez de `&&`).

  Cada uno va al final de un nivel que ya tiene un `bug` de la misma idea y cuya lección enseña el error, sin `since`, con uno o dos `lineFeedback` en líneas sanas. README con los totales recontados (7117 ejercicios y 3391 en computación) y la línea de `fix` de `docs/DISEÑO.md`, que ya no tiene pistas pendientes.
- Por qué: #410, el «Siguiente» del Loop 290 (la última tanda). Con ella quedan 15 pistas de computación con un `fix` por mundo.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7024.
  - Los scripts de `v291/` en el scratchpad de la sesión corrieron la versión con el error y cada respuesta aceptada, con otros datos además de los del ejercicio:
    - node 22: `fetch` contra un servidor HTTP de verdad (200, 201, 302, 403, 404 y 500), `invert` con 1 a 10 píxeles, `scaleAround` con 4 casos, el z-buffer con dos triángulos en los dos órdenes y `balloon` con 6 tiempos. 53 casos, `FALLAS: 0`.
    - TypeScript: `tsc --strict` del frontend y después node; la prueba de TDD, con vitest contra una implementación buena y otra con el error. 33 casos, `FALLAS: 0`.
    - Chromium 1243 con Playwright, en el puerto 5401: columnas del CSS a 360, 899, 900 y 1200 px; clics reales en el ícono, la palabra y fuera del botón; un service worker real con la red arriba y con el servidor apagado. 59 casos, `FALLAS: 0`.
    - Un vitest temporal comprobó que el `checkFix` real acepta las 114 respuestas y rechaza cada línea mala.
  - Las versiones con el error dieron:
    - el `404` y el `403` devueltos como pedido;
    - con 3 píxeles opacos, todo el alfa en 0;
    - `{ x: 4, y: 8 }`;
    - todo el cuadro del color del cielo;
    - a los 3000 ms de 2000, `x` 400 y 55 px;
    - `true` con 3 de 3;
    - solo `puntos`;
    - la prueba verde con el error;
    - `true` con 15 años;
    - tres columnas a 360 px;
    - el ícono no borra;
    - el SW con red devuelve lo instalado, y lo no guardado falla.
  - `loop.py puerta` salió VERDE (130 s) y, tras la revisión, VERDE (131 s). `dev` no avanzó: no hubo que integrar. No se corrió la e2e: no cambió ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos: las 12 líneas malas y las respuestas se comprobaron. Se arregló:
  1. En `dom-y-eventos`, la matriz completa de comillas, con y sin `;`, con `=== null` y con `{ return; }`.
  2. En `tdd-y-cobertura`, la función pasa a ser `montoDescuento`: el `bug` del nivel usa `calcularDescuento` como tasa.
  3. Más respuestas: `Number.MAX_VALUE`, `let` con `Math.min(…, 1)` y `edad >= EDAD_MINIMA && !bloqueado`.
  4. `lineFeedback` en otra línea candidata de cuatro ejercicios.
  5. Tres arreglos de redacción.

  Todo se volvió a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: ninguna fija de CONTENIDO (manda `docs/CONTENIDO.md`). motion-foundations, la de turno, sirvió de lente en `interpolacion`: la animación termina en su estado final y no lo pasa. Sus reglas de `motion/react` no aplican a una semilla.
- Issues: Refs #410 (se cierra a mano al fusionar: es la última tanda)
- PR: #434

## Loop 292 · ISSUE · 2026-12-28
- Qué: cuando se rehace un `J` que unió líneas vacías, el cursor vuelve a la línea del `J`, como `u_undoredo` de Vim 9.1. `join()` anota esa línea (el `u_save` de `do_join`) y `pushUndo` la guarda como `from` del paso. `runEx` conserva el `from` del primer cambio de adentro: Vim toma la entrada de más arriba, así que es una aproximación. Antes, `3Ju<C-r>` sobre cuatro líneas vacías daba [1,0] y Vim da [0,0]. Vale para `J`, `gJ`, `VJ`, `:j`, `:s/\n//`, `:g/^$/j`, `:normal`, macros e `i<C-o>3J`.
- Por qué: #207, el «Siguiente» del Loop 275 (el cursor al rehacer `3Ju<C-r>` y `VjjJu<C-r>` en un búfer de líneas vacías).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7024`.
  - Test nuevo en `engine.test.ts` con 24 casos, todos sacados de `loop.py vim --casos`. Por ejemplo, `3Ju<C-r>` sobre «\n\n\n» da `{"texto": "\n", "cursor": [0, 0]}`. Sin el cambio falla: el motor daba [1,0].
  - Comparado al azar con `loop.py vim`, sin ningún caso que empeore:
    - 1500 casos: 35 distintos de Vim en `dev`, 19 en la rama.
    - 76 de borde: 42 → 0.
    - 800 de `:normal`: 145 → 131.
  - `npx vitest run src/vim/`: pasan 4462.
  - Puerta: `verificar: VERDE (142 s)` con `PUERTA VERDE · sello guardado`. Tras el comentario de la revisión, `verificar: VERDE (141 s)`. El repo no tiene linter: la puerta cubre los tipos con `tsc --noEmit`.
  - Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada que bloquee: los 24 casos coinciden con Vim (en `dev` fallaban 21), 454 secuencias sin regresión y `joinFrom` no queda colgado. Menores, ya hechos:
  - el comentario de `runEx` dice que tomar el primer cambio es una aproximación (`:normal GxggJ` sobre «a».. «e» sigue distinto);
  - esta entrada nombra `:s/\n//`;
  - el «Siguiente» generaliza el `from`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs. Su tabla de clases (estado que queda colgado, lotes que se cortan) sirvió para atacar el diff con macros, `:g`, `:normal` e insertar. No sembró nada aparte.
- Issues: Refs #207
- PR: #444
- Siguiente: VIM (#207): llevar el `from` de `u_save` a `dd`, `o`, `p`, `:d` y `:m`. Casos donde hoy difiere:
  - `jddu<C-r>` sobre «\n\n\n»: Vim [1,0], motor [2,0];
  - `:3,4j|u<CR>:6m0<CR>u<C-r>`: Vim [0,0], motor [5,0];
  - `o<Esc>ku<C-r>` sobre cinco líneas vacías: Vim [4,0], motor [6,0].

## Loop 293 · ISSUE · 2026-12-28
- Qué: un tipo de ejercicio nuevo, `match` (emparejar). Lleva de 3 a 5 pares, que la app baraja en dos listas (lado a lado; en un teléfono, una debajo de la otra). Se toca un texto y después su pareja, en cualquier orden, y tocar uno ya unido lo suelta. Se juega con Tab, flechas y Enter o Espacio (lo mismo que tocar), y se comprueba con «Comprobar». Un aviso de estado dice cada unión. Cubre:
  - el tipo, `MatchView`, `Player.tsx`, `known.ts`, el repaso, el reto del día, la dificultad (−0.7, entre `choice` y `order`) y «Reportar un error»;
  - la validación en `validate.ts` y en `exercise_rules.py`, con `models.py` y la migración `0012_emparejar`: rechaza menos de 3 o más de 5 pares, textos vacíos, saltos de línea y un texto repetido en su lista;
  - un `match` por nivel en el primer mundo de Git (5), y `docs/CONTENIDO.md`, el README y `DISEÑO.md`.
  Decisiones provisionales, pendientes del OK de Benjamin:
  1. Un par cruzado cuesta una vida en total, no una por par: se comprueba el ejercicio entero, como `order`, y vuelve sin las uniones. El issue lo describía par por par.
  2. Las dos listas se llaman «Primera lista» y «Segunda lista»: en un teléfono no son columnas.
  4. `match` no lleva `feedback`: `explain` repasa los pares que más se confunden.
- Por qué: #439, pedido del dueño (quinta pasada de Falcon). Desbloquea #440.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 403, frontend: tests: 7025`.
  - Pruebas nuevas, cada una vista fallar sin su cambio:
    - la validación de `match` en `content.test.ts` y en `test_rules.py`;
    - `MatchView.test.tsx`, que juega un `match` entero con teclas de verdad (con un error y con aciertos) y pasa axe;
    - la distribución de las listas con las semillas del reproductor;
    - el aviso de estado.
  - `e2e/estatico/emparejar.e2e.ts`, a 320 px: el jefe de Git trae su `match`, sin desborde y con axe en el navegador.
  - Cada afirmación de las semillas, corrida en git: `check-ignore -v` con `*.log`, `/build`, `__pycache__/`, `!` y `#`; `commit -a` sin el archivo nuevo; `diff` contra `diff --staged`; `rm --cached`; `log -- archivo`.
  - Puerta: `verificar: VERDE (161 s)`, `verificar: VERDE (153 s)` y, tras la revisión, `verificar: VERDE (149 s)`, cada una con `PUERTA VERDE · sello guardado`.
  - e2e completa con flock: `153 passed (3.7m)` antes de la revisión y `153 passed (3.7m)` después. `dev` no avanzó: no hubo que integrar.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Un bloqueo, arreglado: `matchColumns` barajaba las dos listas con `seed` y `seed + 1`, y con las semillas del reproductor la pareja quedaba a la misma altura el 42 % (4 pares) y el 48 % (5) de las veces; con 3, un patrón salía en 51 de 60 turnos. Ahora cada lista usa su semilla mezclada (splitmix32) y se rebaraja si coinciden; una prueba mide la distribución. También se arregló:
  - en 4 de los 5 `match`, una derecha repetía el nombre de su izquierda (`app.py`, `.log`, `build`, `.env`, `servidor.log`): reescritas;
  - Enter con todo unido comprobaba: ahora hace lo mismo que tocar;
  - el aviso de estado, los saltos de línea y `pairs` que no es lista, y el 13 de CONTENIDO.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development, accessibility-review; de turno, tech-debt. Sirvió para mirar el diff: `Player.tsx` repite listas de tipos en unos 6 lugares (el foco, las teclas numeradas, la respuesta correcta…), y sumar un tipo obliga a tocarlos todos. Queda como pendiente: una tabla por tipo.
- Issues: Refs #439
- PR: #446
- Siguiente: JUEGO: `shuffledIndices` de `choice` y `trap` recibe las mismas semillas chicas y seguidas (`index*7919 + attempt*104729 + 1`) con xorshift sin mezclar. Medir si el lugar de la correcta se repite de un turno al siguiente y, si se repite, mezclar la semilla como `matchColumns`. Baraja solo la vista: no toca el progreso.

## Loop 294 · ISSUE · 2026-12-28
- Qué: las opciones de `choice` y `trap` se barajan con `optionOrder`, de forma uniforme (Fisher-Yates sin excluir el orden original). La semilla del turno, `turnSeed(index, attempt, key)` en `core/answers.ts`, mezcla la clave del ejercicio (fnv1a) con splitmix32 (`mixSeed`, que pasa aquí desde `views.tsx`). `shuffle(idx, rand)` es el Fisher-Yates común con `shuffledIndices`, que sigue sin dejar el orden original para `order`. La semilla nueva también llega a `order` y `match`: cambia su orden en pantalla, no lo que se guarda.
- Por qué: #447, pedido del dueño; es el «Siguiente» del Loop 293. Medido con la fórmula del reproductor (20 turnos, 200 inicios de partida):
  - 9 de cada 10 semillas ponen la correcta en el índice 0, y `shuffledIndices` nunca deja el orden original: con tres opciones salía arriba 0,198 de las veces; con dos (una trampa), nunca;
  - con cuatro opciones, la correcta quedaba abajo dos turnos seguidos 88 de 1008 veces, cuando el azar da unas 252; en general se repetía 0,170 de las veces, frente a 0,25;
  - (lo halló la revisión) sin la clave, el turno t de una partida sin errores usaba la misma semilla en cualquier nivel: la primera pregunta tenía la correcta siempre abajo.
  Después: con tres opciones, 0,326/0,336/0,338; abajo dos turnos seguidos, 258 de 975; en el turno 0 de 1000 niveles con cuatro opciones, 267/253/262/218.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7030`.
  - Pruebas nuevas en `core/answers.test.ts`, cada una vista fallar con el código de antes: el lugar de la correcta cerca de 1/n (fallaba con n=2); el mismo turno en 1000 partidas distintas (fallaba con n=2, turno 0); la repetición entre turnos y al reintentar (fallaba con n=2). Solo uniforme y sin mezclar, falla la de repetición con n=3.
  - `Reanudar.test.tsx`: retomada, la pregunta muestra el mismo orden; con una semilla al azar, falla.
  - El progreso no cambia: la partida guardada lleva el índice, el turno y la clave (`core/resume.ts`), y la respuesta se guarda por su índice.
  - Puerta: `verificar: VERDE (153 s)`, `verificar: VERDE (164 s)` tras la revisión y `verificar: VERDE (163 s)` sobre `dev` integrado (avanzó con la pista de Rattle, #445), cada una con `PUERTA VERDE · sello guardado`.
  - e2e completa con flock: `152 passed, 1 failed` antes de la revisión (`examen.e2e.ts`, la línea 91 conocida; el archivo solo, `--repeat-each 4`: `4 passed`); sobre el SHA integrado, `153 passed (3.6m)`.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Un hallazgo, arreglado: la semilla no llevaba nada del ejercicio y el lugar de la correcta era una secuencia fija por turno en cualquier nivel, examen o repaso (con n=4: 4,3,3,4,2,3,4,3); mi prueba lo escondía al promediar inicios desplazados. Ahora `turnSeed` lleva la clave del ejercicio, con prueba sin desplazamiento. Menores, hechos: `shuffle` común y el reintento del mismo ejercicio en la prueba de repetición.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, teach (reserva): «varía el lugar de la correcta; no des pistas por el orden». Se saltó auth-and-authorization: el cambio no toca cuentas. Pendiente que sembró: opciones de largo muy distinto delatan la correcta.
- Issues: Refs #447
- PR: #448
- Siguiente: CONTENIDO: medir en los `choice` cuántas veces la correcta es la opción más larga (la skill `teach` pide opciones del mismo largo) y emparejar los largos en la pista que más lo delate.

## Loop 295 · ISSUE · 2026-12-28
- Qué: la hoja de referencia de un mundo, `#referencia-<pista>--<mundo>` (`screens/Reference.tsx`). Por cada nivel muestra su título, sus bloques de código, las viñetas que nombran un código o una tecla y sus consejos `>`, sacados de la lección por `referenceSheet` (`ui/reference.ts`, función pura), sin la prosa ni la animación. Las teclas `[[…]]` se ven como teclas. «Imprimir» llama a `window.print`, y `@media print` deja la hoja sola: sin la barra, el riel de atlas, las migas ni los botones, en blanco y negro y a dos columnas; un nivel con una línea de código de más de 44 caracteres va a todo el ancho. Se llega desde la guía del mundo y desde su cabecera en el mapa. El README («Guía») lo cuenta.
- Por qué: #443, pedido del dueño (turno ISSUE, el primero del parte). La guía muestra las lecciones enteras: sirve para releer, no para consultar rápido ni imprimir.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7039`.
  - Pruebas nuevas, cada una vista fallar sin su cambio. En `ui/reference.test.ts`: dos bloques y un consejo dan esos tres en orden, un nivel sin código da solo su título, una lista se queda con las viñetas de teclas o código, el ancho del código, y la ruta en los dos sentidos con sus hashes malos. En `screens/Referencia.test.tsx`: Python mundo 1 con sus títulos, su código y sus consejos, sin la prosa, «Imprimir» y axe; Vim mundo 1 con h, j, k y l como `<kbd>`; el nivel vacío; el camino desde el mapa y desde la guía, y un mundo que no existe.
  - Captura de la vista de impresión a 1280 px y PDF de Chromium (Python 1, Vim 1 y 2, Rust 4), y la pantalla a 390 px (la hoja, la guía y el mapa).
  - Puerta: `verificar: VERDE (147 s)` y, tras la revisión, `verificar: VERDE (147 s)`, cada una con `PUERTA VERDE · sello guardado`.
  - e2e completa con flock: `153 passed (3.6m)` antes de la revisión y `153 passed (3.6m)` después. `dev` no avanzó: no hubo que integrar.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Un hallazgo, arreglado: en Vim y mecanografía la hoja perdía justo los comandos, que están en listas (`- [[h]] va…`). En Vim, 13 de 34 niveles quedaban solo con consejos; en mecanografía, 19 de 20. Ahora entran las viñetas que nombran un código o una tecla, con prueba. Menores, hechos: al imprimir, el código partido perdía la sangría (ahora el nivel ancho va a todo el ancho y la letra es más chica); un nivel vacío lo dice; `(.+?)` en `#referencia-`; fuera la clase `reference-link`, que no tenía estilo.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, accessibility-review, test-driven-development; de turno, ux-copy (reserva): verbos al frente («Imprimir», «Leer la guía del mundo») y un estado vacío que dice dónde está la idea. Se saltó idempotency-and-side-effects: es una pantalla de solo lectura.
- Issues: Refs #443
- PR: #449
- Siguiente: QA: la primera visita a la guía o a la hoja de referencia deja el foco en `<body>`, porque el `h1` todavía no existe cuando App mueve el foco: la pista completa llega después. Viene de antes. Probarlo con una prueba de pantalla y llevar el foco al título cuando la pista llega.

## Loop 296 · ISSUE · 2026-12-28
- Qué: un tipo de puzzle nuevo, `automatas` (`frontend/src/puzzles/automatas/`), con 8 puzzles sobre {a, b} y {0, 1}. Se arma un AFD con una tarjeta por estado: el inicial, la aceptación y una lista por símbolo. El diagrama SVG es ayuda visual, fuera del lector. «Probar» corre los ejemplos o una cadena paso a paso. «Enviar» compara con la referencia recorriendo a lo ancho el autómata producto (`difference`, con la cadena más corta que los separa). El par es el mínimo de estados por refinamiento de Moore (`minimalStates`), sin contar el estado trampa; una transición que falta rechaza. El tipo entra en el catálogo, los nombres, `KIND_LOOK`, la validación del backend y la e2e. La lección `teoria-de-la-computacion/afd` enlaza al puzzle (`LEVEL_PUZZLES`) y nombra el estado trampa de un AFD parcial. README (87 puzzles; decía 68), `backend/README.md` y `docs/DISEÑO.md` actualizados.
- Por qué: #442, pedido del dueño (turno ISSUE, el primero del parte).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7048`.
  - Pruebas nuevas:
    - `dfa.test.ts`: correr, equivalencia y la cadena más corta comparada con todas las cadenas hasta largo 8; estados útiles, mínimo y estrellas.
    - `puzzles.test.ts`: cada referencia contra su lenguaje escrito como función, en todas las cadenas hasta largo 10, más que es mínima y que los ejemplos del enunciado son verdad.
    - `Automatas.test.tsx`, con axe y teclado (Tab, flechas y espacio).
    - En `Puzzles.test.tsx`, el enlace de la lección y un puzzle de cada tipo.
    - En el backend, `test_optional_fields` con `automatas/…`, visto fallar sin el cambio en `validation.py`.
  - `automatas.e2e.ts` (320 y 390 px) mide las tarjetas y cada control (44 px) y arma el autómata solo con teclas. Con la tabla anterior falla (`TimeoutError` en `.afd-states`).
  - En Chromium, sin scroll horizontal a 320 y 390 px.
  - Puerta: `verificar: VERDE (160 s)`; después de la revisión, `verificar: VERDE (165 s)`; sobre el SHA integrado con `origin/dev` (que avanzó con #450), `verificar: VERDE (149 s)`. Las tres con `PUERTA VERDE · sello guardado`.
  - e2e completa con flock: `153 passed (3.7m)` antes de la revisión y `155 passed (3.8m)` con todo integrado.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó la teoría: referencias hasta largo 10, Hopcroft da los mismos pares, 0 diferencias en 3000 AFD al azar. Dos hallazgos, arreglados:
  - A 320 y 390 px la columna «Con b» quedaba fuera de la vista (la tabla medía 436 px en una caja de 286 o 356). Ahora hay tarjetas por estado y una e2e que mide el ancho.
  - Los controles medían menos de 44 px.
  - Menores, hechos: los avisos repetidos se vuelven a anunciar; prueba solo con teclado; la lección `afd` daba la respuesta de «Termina en ab», que pasó a «Contiene ab»; la lección nombra el estado trampa; `validation.py` dice 87; las referencias se prueban hasta largo 10.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development, accessibility-review; de turno, accessibility. Por ella: el foco pasa al título de lo resuelto cuando «Enviar» desaparece, el resultado se dice con texto y no solo con color, y (tras la revisión) los controles miden 44 px.
- Issues: Refs #442
- PR: #452
- Siguiente: ISSUE: el diagrama de 4 estados o más junta etiquetas donde hay flechas en los dos sentidos; repartirlas mejor (`layout.ts`) con una prueba de que no se tocan.

## Loop 297 · ISSUE · 2026-12-28
- Qué: un tipo de puzzle nuevo, `compuertas` (`frontend/src/puzzles/compuertas/`), con 8 puzzles. Va de NOT con una NAND a AND, OR, XOR, multiplexor, medio sumador, sumador completo y sumador de 2 bits, y lo armado en cada uno queda como pieza en los siguientes.
  - Simulador puro (`circuit.ts`): ordena las piezas por su cableado y evalúa solo las que llegan a una salida.
    - Errores con código, que el componente traduce: `output-open`, `input-open`, y `cycle` con sus piezas en orden.
    - Compara fila por fila con la tabla pedida.
  - «Probar» corre la tabla entera y marca con texto cada fila que falla. No cuesta nada: las estrellas son por piezas, como en Tuberías.
  - El tipo entra en catálogo, nombres, `KIND_LOOK`, validación del backend, `LEVEL_PUZZLES` (`arquitectura/compuertas`) y la e2e.
  - La lección ya no da «`A NAND A` es `NOT A`», que era la respuesta del primer puzzle.
  - README (95 puzzles, decía 87; doce juegos), `backend/README.md` y `docs/DISEÑO.md` actualizados.
  - Decisión provisional, para el dueño: sin la cuadrícula ni el «mover» del issue. Hay tarjetas por pieza con una lista por entrada, para el teclado y el lector. El diagrama SVG es ayuda visual: no baja del 92 % de su tamaño y se desplaza en su caja.
- Por qué: #441, pedido del dueño (turno ISSUE, el primero del parte).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7106`.
  - Pruebas nuevas:
    - `circuit.test.ts`. Sin la detección de ciclos falla con `Maximum call stack size exceeded`.
    - `puzzles.test.ts`: búsqueda exhaustiva con par − 1 piezas, sin ningún circuito. Los pares son 1, 2, 3, 3, 3, 2, 3, 2. Prueba también las soluciones que nombran las explicaciones.
    - `Compuertas.test.tsx`, con axe y `user.keyboard`. El aviso repetido falla sin `key={tries}`.
    - `Puzzles.test.tsx`: enlace de la lección, uno de cada tipo y el último de la sección.
    - En el backend, `test_progress` con `compuertas/…` falla sin el cambio en `validation.py`.
  - `compuertas.e2e.ts` (320 y 390 px) arma el sumador de 2 bits con flechas y Enter. Mide las cajas sin desplazamiento lateral y los 12 controles de 44 px. Capturas a 320 px en Chromium.
  - Puerta: `verificar: VERDE (142 s)`; después de la revisión, `verificar: VERDE (137 s)`. Las dos con `PUERTA VERDE · sello guardado`. `dev` no avanzó.
  - e2e completa con flock: `157 passed (3.7m)` y, después de la revisión, `157 passed (3.6m)`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó los pares con una búsqueda propia en Python, las explicaciones, los ciclos y la pantalla a 320 px en claro y en oscuro. Lo que encontró, arreglado:
  - El aviso de ciclo («cada una depende de la otra») solo valía con dos piezas. Ahora sigue el orden del ciclo, con una prueba de tres piezas.
  - Nada probaba que el aviso repetido se volviera a montar.
  - El diagrama achicaba el texto en circuitos largos.
  - «Solo con NAND» en la explicación de XOR.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development, accessibility-review; de turno, error-handling. Por ella: los errores del circuito son valores con código (resultado tipado, sin excepciones) y el mensaje para el jugador se arma aparte, en el componente.
- Issues: Refs #441
- PR: #453
- Siguiente: ISSUE: una tanda secuencial de Compuertas (flip-flop, registro), si el dueño acepta las tarjetas en vez de la cuadrícula.

## Loop 298 · ISSUE · 2026-12-28
- Qué: primera tanda de #440. 13 ejercicios `match` (emparejar), uno por mundo, al final del nivel cuya lección enseña cada par (nunca en el jefe):
  - Ética y profesión: `marcos-eticos`, `anonimizar`, `patentes-marcas-ia`, `sesgo-algoritmico`.
  - IHC: `heuristicas-nielsen`, `memoria-hick-fitts`, `wcag-y-pour`, `investigar-con-usuarios`.
  - Teoría de la computación: `expresiones-regulares`, `pila-y-chomsky`, `detencion-y-rice`, `problemas-dificiles`, `compuertas-y-entrelazamiento`.
  - README recontado: decía 7241 ejercicios y había 7246 (el Loop del #439 no sumó sus cinco); ahora 7259, y 3404 en ciencias de la computación. `docs/DISEÑO.md` dice qué falta.
- Por qué: #440, pedido del dueño (turno ISSUE, el primero del parte).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7133`.
  - Regex con `python3 -I` y `re.fullmatch` contra todas las cadenas sobre {a, b} de hasta 8 letras: cada una calza con una sola descripción. X, H, H·H y CNOT con sus matrices.
  - Un script confirmó que ninguna derecha repite una palabra (de más de 3 letras) de su izquierda.
  - `npx vitest run src/content/content.test.ts` → `Tests 52 passed (52)`.
  - Puerta: `verificar: VERDE (146 s)` y, tras la revisión, `verificar: VERDE (156 s)`, las dos con `PUERTA VERDE · sello guardado`. `dev` no avanzó. Sin e2e: no cambia ninguna pantalla (el revisor midió 320 px sin desborde).
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Las 13 matrices tienen una sola solución, las regex y las compuertas están bien, sin desborde a 320 px y los conteos coinciden. Tres menores de texto, arreglados: la derecha de «casos pequeños» era un sinónimo de su izquierda; las consignas de `memoria-hick-fitts` y de las compuertas no se entendían solas en el repaso; «en él» pasó a «en esa persona».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, plain-language (frases cortas y una idea por derecha, todas de la misma forma); saltada typescript-patterns (sin TypeScript en el cambio).
- Issues: Refs #440
- PR: #454
- Siguiente: ISSUE: segunda tanda de #440 (Git, los mundos que faltan, Docker y Kubernetes). Para probar un `match` en la ronda 2 hace falta un nivel con `mastery: 1`.

## Loop 299 · ISSUE · 2026-12-28
- Qué: segunda y última tanda de #440. 13 ejercicios `match` (emparejar), uno por mundo, al final del nivel cuya lección enseña cada par (antes de la trampa, nunca en el jefe):
  - Git (los mundos que faltaban): `ramas-y-head`, `corregir-commits`, `traer-y-subir`.
  - Docker: `ciclo-de-vida`, `primer-dockerfile`, `volumenes`, `compose-dia-a-dia`.
  - Kubernetes: `cluster-y-reconciliacion`, `rollout-y-vuelta`, `k8s-service`, `k8s-exponer-afuera`, `k8s-volumenes-persistentes`, `k8s-diagnostico`.
  - README recontado con un script: 7259 → 7272 ejercicios (ciencias de la computación no cambia: las tres son `tools`). `docs/DISEÑO.md` dice que la tanda está hecha.
- Por qué: #440, pedido del dueño (turno ISSUE, el primero del parte); el «Siguiente» del Loop 298.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7133`.
  - Git 2.43 en un repo temporal: `reset --soft` deja `M `, sin modo ` M`, `--hard` el árbol limpio; `--amend --no-edit` cambia el hash y suma lo preparado; `fetch` no mueve `main`; `pull --rebase` deja el commit propio encima; `--force-with-lease` sale `! [rejected] main -> main (stale info)`; `branch -d` falla con `not fully merged` y `-D` borra.
  - Docker sin daemon aquí: opciones vistas con `--help` del CLI y de Compose v5.8.1 (`down -v`, `run --rm`, `up --build`, `logs -f`, `stop -t`). Kubernetes sin kubectl aquí: las líneas YAML pasan por PyYAML (`python3 -I`) y el resto sale de la lección de cada nivel.
  - Un script: ninguna derecha repite palabra, subpalabra (ClusterIP → IP) ni prefijo de 4 letras de su izquierda; derechas de 32 a 62 caracteres, parejas dentro de cada ejercicio.
  - `npx vitest run src/content/content.test.ts` → `Tests 52 passed (52)`.
  - Puerta: `verificar: VERDE (153 s)` y, tras la revisión, `verificar: VERDE (142 s)`, las dos con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Dos repeticiones de palabra («Pod» en `describe pod`, «IP» en ClusterIP), arregladas; menores, arreglados: la derecha de `set image` también valía para `rollout restart`; `git branch` lista solo las locales; la consigna de `k8s-service` decía «línea» y el selector no lo es; «máquina» era a la vez el computador y el nodo; `docker stop` (10 s), el rango de NodePort y `FROM` ahora dicen «por omisión» o «casi siempre».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno saltadas: security-review (texto de contenido, sin código, cuentas ni claves), make-interfaces-feel-better (no cambia pantallas) y postgres-patterns (no toca datos).
- Issues: Refs #440
- PR: #455

## Loop 300 · ISSUE · 2026-12-28
- Qué: C++ suma un tercer mundo, «Plantillas y la STL» (`plantillas-y-la-stl`), con tres niveles y su jefe:
  - `plantillas`: el `T` deducido, `<double>` a mano y `Caja<T>`;
  - `map-y-unordered-map`: `[]` crea al leer; `contains`, `find` y `at`; `unordered_map` no guarda orden;
  - `algoritmos-y-lambdas`: `sort` con comparador, `count_if`, `find_if` y las capturas por copia y por referencia;
  - `jefe-plantillas-y-la-stl`.
  - Son 45 ejercicios, con `feedback` y `lineFeedback` completos y un `fix` por nivel. Hay tres trampas: un `T` `int` que divide enteros, `carga["sal"]` que agrega un tanque (y `at`, que lanza) y una captura por copia que se queda con el 60.
  - C++ ya está en `master` (`publicado.json` la trae desde la promoción de hoy, #451), así que el mundo lleva su `since` sin fecha en `certification.ts`, `certification.py` y el fixture, y en la lista de `certification.test.ts`.
  - README recontado con un script: 163 mundos, 639 niveles, 7317 ejercicios y 98 trampas. `docs/DISEÑO.md` deja abiertos la concurrencia, `std::set` y los rangos.
- Por qué: #435, pedido del dueño (turno ISSUE, el primero del parte).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7133`.
  - `verify3.py` (en el scratchpad) compiló y corrió 104 programas y, después de la revisión, 108, con 0 problemas. Usó g++ 13.3 con `-std=c++20 -Wall -Wextra -fsanitize=address,undefined` y clang++ 18.1 sin sanitizers; lo indefinido lo midió solo g++, con ASan.
    - Cubre cada salida, cada «no compila», el `*it` sobre `v.end()`, cada respuesta aceptada, cada opción de las trampas, y las lecciones y las animaciones.
    - Los `fix` se compilan sin preludio. Con libstdc++, `unordered_map` con a, b y c sale `cba` en los dos compiladores.
  - g++ y clang++ marcan el error de `mayor(p, q)` en el `return` y apuntan a la llamada.
  - `npx vitest run src/content/ src/core/certification.test.ts` → `Tests 160 passed (160)`; `manage.py test content progress` → `Ran 243 tests`, OK.
  - Puerta: `verificar: VERDE (140 s)` y, tras la revisión, `verificar: VERDE (145 s)`, las dos con `PUERTA VERDE · sello guardado`. `dev` no avanzó. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; compiló por su cuenta 119 programas, sin diferencias. Lo que encontró, arreglado:
  1. El feedback de «c, b, a» en `unordered_map` decía que ninguna regla da ese orden, y libstdc++ lo da: ahora dice que depende de la implementación.
  2. En el `bug` de `mayor(p, q)`, los compiladores marcan el `return`: la consigna pregunta por la llamada, y esa línea lleva su `lineFeedback`.
  3. Cuatro ejercicios usaban `mayor` o `Caja` «de la lección», y en el examen y el repaso salen sueltos: ahora traen la definición.
  4. Menores: frases que hablaban de la máquina como persona; la correcta era la más larga en dos trampas; dos líneas de la animación pasaban de 48 caracteres; «tarda lo mismo» pasó a «los pasos no crecen»; dos `answers` más.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, product-lens: que cada lección enseñe lo que miden sus ejercicios sin regalarlos. Por eso cambiaron `mayor(3, 2.5)`, `<double>` y el comparador. Saltada: accessibility-engineering (no toca pantallas).
- Issues: Refs #435
- PR: #456
- Siguiente: ISSUE #436 (Java: comprobar en `publicado.json`, porque también está en `master`). Sobre C++ queda un cuarto mundo de concurrencia.

## Loop 301 · ISSUE · 2026-12-28
- Qué: una pista nueva de Kotlin (`kotlin`) con sus dos primeros mundos (#438).
  - «De Java a Kotlin» trae `val-y-var`, `fun-if-y-when` y `null-safety`, más su jefe. «Clases y colecciones» trae `data-class`, `listas-y-lambdas` y `funciones-de-extension`, más su jefe.
  - En total, 8 niveles y 86 ejercicios, con un `fix` en cada nivel y 4 trampas: `$nombre.length` en una plantilla, `!!` sobre un `null` (el issue lo pide), `===` entre dos data class iguales (también lo pide) y un `filter` que no se guarda.
  - La app suma el resaltado `kotlin` en `Code.tsx`: alias `kt`, y un nombre seguido de una lambda (`map {`) se marca como llamada.
  - También: `SYNTAXES` de los dos lados, `Track.Syntax` con la migración `0014_resaltado_kotlin`, el logo `siKotlin`, y `order.json` y `path.ts` con Kotlin después de Java.
  - La prueba del validador que usaba «kotlin» como resaltado desconocido ahora usa «haskell».
  - README con 37 pistas, 165 mundos, 647 niveles y 7403 ejercicios (102 de ellos, trampas), recontados con `totales.py`; `docs/DISEÑO.md` al día. Es una pista nueva: no lleva `since`.
- Por qué: #438, pedido del dueño; el turno ISSUE y el primero del parte sin `loop:necesita-humano`.
- Verificación: LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7133.
  - kotlinc 2.1.0 (bajado al scratchpad), sobre la JVM 21. `build.py` arma la semilla y la comprueba: 220 comprobaciones y, después de la revisión, 232, con 0 fallas.
    - Cubre cada salida, cada «no compila» con la línea que marca el compilador, cada `NullPointerException`, cada respuesta aceptada, cada opción de las trampas, el código de las lecciones y las animaciones, y la advertencia de la extensión tapada.
    - Del `order` de `data-class` se compilaron las 6 permutaciones: solo una compila.
  - `build.py` también revisa la forma: la correcta nunca es la más larga (ni empatada), lecciones de 80 a 250 palabras, líneas de animación de 48 caracteres o menos, sin «dice», «pregunta», «ve» ni «recuerda».
  - La prueba nueva del resaltado falló sin el cambio de `Code.tsx`.
  - Puerta: `verificar: VERDE (171 s)` y, tras la revisión, `verificar: VERDE (170 s)`, con `PUERTA VERDE · sello guardado`. `dev` no avanzó.
  - La e2e completa con flock pasó 157 de 157, antes y después de la revisión.
  - En Chromium (vite preview en el 5491), a 390 y 320 px: la pista, las dos guías resaltadas y la tarjeta del inicio con el logo. axe (wcag2a, 2aa y 21aa) sin violaciones; `scrollWidth` igual al ancho.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; compiló 160 programas propios y todo coincidió. Lo que se arregló:
  1. «Una extensión solo llega a lo público» era falso (también lee lo `internal` del módulo): ahora dice «lo visible desde fuera: no lo private ni lo protected».
  2. El `order` de `data-class` admitía la clase al final, en estilo script: ahora se ordena el cuerpo de `main`.
  3. Cinco respuestas que compilan: `(s ?: "").length`, `(apodo ?: "").length`, `nums.filter(Int::esPar)`, `p -> p * 9 / 10` y otros nombres de parámetro en el `fix` del jefe 2.
  4. El resaltado suma `catch`, `finally`, `const` y `suspend`, con su prueba.
  5. El «por qué» de la etapa Programar encadenaba dos «y».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, click-path-audit: el camino del jugador hasta la pista nueva, mirado en el navegador (inicio, pista, guías). Saltada: cazar-bugs (deja tests y hallazgos, no arreglos, y esto es contenido).
- Issues: Refs #438 (se cierra al fusionar)
- PR: #457
- Siguiente: ISSUE #436 o #437. Sobre Kotlin quedan los mundos siguientes: interfaces y `sealed class`, mapas y conjuntos, `let` y `apply` (sin corrutinas ni Android, como dice #438).

## Loop 302 · ISSUE · 2026-12-28
- Qué: Git suma un quinto mundo, «Investigar la historia» (`investigar-la-historia`), con tres niveles y su jefe:
  - `buscar-en-la-historia`: `git log -S`, `-G`, `--grep`, `-p -- archivo` y `git blame -L`;
  - `bisect`: `start`, `good`, `bad`, `run` (0, 125, y 1 a 127 normalmente malo) y `reset`;
  - `cherry-pick`: un commit nuevo con otro hash, `-x`, rangos `A..B`, conflictos y `-m 1` en una fusión;
  - `jefe-investigar-la-historia`.
  - Son 49 ejercicios, con `feedback` y `lineFeedback` completos y un `fix` por nivel. Hay tres trampas: `-S PUERTO`, que no ve el cambio de 8000 a 5000; `bisect` sin `reset`, que hace nacer `arreglo` en `9a856cc`; y `cherry-pick` de una fusión sin `-m`.
  - Git ya está en `master` (`publicado.json` y `origin/master` lo traen), así que el mundo lleva su `since` sin fecha en `certification.ts`, `certification.py`, el fixture y la lista de `certification.test.ts`. Con las opciones nuevas, Git quedó en el tope de «la correcta es la más larga» y salió de `DEUDA` en `content.test.ts`.
  - README recontado con un script: 166 mundos, 651 niveles, 7452 ejercicios y 105 trampas. `docs/DISEÑO.md` suma una nota del mundo con lo que queda fuera (hooks, submódulos, worktrees, `git describe` y `cherry-pick` en el puzzle).
- Por qué: #437, pedido del dueño (turno ISSUE, el primero del parte sin `necesita-humano`).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7137`.
  - `build.sh` (en el scratchpad) arma `recetas` con Git 2.43 y fechas fijas, así que los hashes son de verdad. Tiene una variante con la fusión de `ayuda` para la trampa.
  - `verify.py` hizo 143 comprobaciones y, tras la revisión, 144, con 0 fallas. Cubre cada salida de las animaciones, cada respuesta aceptada de `input` y `fix`, cada opción y salida de las trampas, 125 que salta, 128 que detiene y 127 que da `bogus exit code`. También cuenta unos 10 pasos con 1000 commits y unos 8 con 200, en repos sintéticos.
  - `ordenes.py` y `orden1.py` corrieron todas las permutaciones de los cuatro `order`: cada uno tiene un solo orden válido. Las reglas son que un hash no se usa antes de que una salida lo muestre, y que `good` o `bad` van después de probar el commit donde está `HEAD`.
  - `npx vitest run src/content/ src/core/certification.test.ts` → `Tests 162 passed (162)`; `manage.py test content progress` → `Ran 243 tests`, OK.
  - Puerta: `verificar: VERDE (165 s)` y, tras la revisión, `verificar: VERDE (139 s)`, las dos con `PUERTA VERDE · sello guardado`. `dev` no avanzó. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin bloqueos; armó su propio `recetas` y le dieron los mismos hashes. Lo que encontró, arreglado:
  1. Un `feedback` de `cherry-pick` citaba la salida de la animación («la salida dice `Author: Bruno`»): ahora se entiende solo.
  2. Lenguaje antropomórfico en `bisect` («¿Cómo sabe…?», «responda solo», «responde según…») y, buscando, «ve» y «responde» en otros textos.
  3. Menores: la trampa de `bisect` dice «Peuco está en `main`»; «1 a 127, malo» pasó a «normalmente malo», con 126 y 127 en la lección; la animación del conflicto muestra la línea `error: could not apply …`. Para que esa línea quepa en 48 caracteres, el tercer commit de `buscar` pasó a «Puerto 8080» (`4c924c8`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, migration-safety (reserva): la compatibilidad hacia atrás de la certificación, con `since` sin fecha, ids nuevos y sin migración. Saltadas: code-simplification (no hay código que simplificar) y auth-and-authorization (no toca cuentas).
- Issues: Refs #437
- PR: #458
- Siguiente: ISSUE #436 (Java, cuarto mundo). Sobre Git quedan `git describe` con etiquetas anotadas y `cherry-pick` en el puzzle Ramas de Git.

## Loop 303 · ISSUE · 2026-12-28
- Qué: Java suma un cuarto mundo, «Lambdas, streams y Optional» (`lambdas-streams-y-optional`), con tres niveles y su jefe:
  - `lambdas`: `Function` y `Predicate`, cuerpos con llaves, referencias a métodos, `removeIf`, `forEach` y variables efectivamente finales;
  - `streams`: `filter`, `map`, `sorted`, `toList()` (Java 16+, inmodificable), `count`, `groupingBy`, la terminal que hace correr la cadena y el stream que se recorre una vez;
  - `record-y-optional`: `record` y `Optional` (`findFirst`, `max`, `orElse`, `map`, `ifPresent`, `ofNullable`, y `get()` y `of(null)` que lanzan);
  - `jefe-lambdas-streams-y-optional`.
  - Son 45 ejercicios con `feedback` y `lineFeedback` completos, un `fix` por nivel y dos trampas: el stream usado dos veces y `Optional.get()` sobre un vacío.
  - Java ya está en `master` (`publicado.json`): `since` sin fecha en `certification.ts`, `certification.py`, el fixture y la lista de `certification.test.ts`. README recontado con `totales.py`: 167 mundos, 655 niveles, 7497 ejercicios y 107 trampas.
  - `MAX_REVIEW_ITEMS` (y `MAX_LEARNED`) baja de 2000 a 1900, en un commit aparte: con el mundo, `budget.test.ts` daba 524514 bytes de 524288; con 1900, 510114. `docs/DISEÑO.md` anota que la próxima vez conviene subir `MAX_BODY_BYTES`.
- Por qué: #436, pedido del dueño (turno ISSUE, el primero del parte sin `necesita-humano`); el «Siguiente» del Loop 302.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7137`.
  - `j4/build.py` (scratchpad) corre cada programa con javac y java 21 en un solo proceso (`Runner.java`): 2530 comprobaciones y, tras la revisión, 2563, con 0 fallas. Cubre cada salida, cada respuesta aceptada, cada «no compila» con su línea (y, tras la revisión, que javac marque una sola), cada excepción con su línea, cada opción de las trampas, las lecciones y las animaciones, el número que pide cada `fix`, y las 720, 720, 120 y 720 permutaciones de los cuatro `order`: en cada uno corre una sola.
  - `build.py` revisa la forma: la correcta nunca es la más larga ni empata, lecciones de 80 a 250 palabras, animaciones de 48 caracteres o menos por línea, `lineFeedback` que no delata por descarte y sin «dice», «pregunta», «ve», «sabe», «decide» ni «responde».
  - `npx vitest run src/content/ src/core/` → `Tests 717 passed (717)`; `manage.py test content progress` → OK.
  - En la primera puerta, rojo de carga: `src/screens/profile/DeleteAccount.test.tsx` pasa aislado.
  - Puerta: `PUERTA VERDE · sello guardado (rojo de carga: src/screens/profile/DeleteAccount.test.tsx)`, que pasó aislado y ya salía así en `dev` (Loops 183 y 216); tras la revisión, `verificar: VERDE (137 s)` y `PUERTA VERDE · sello guardado`. `dev` no avanzó. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Aceptó el tope de 1900 (el servidor acepta 5000 y la app recorta al cargar y al fusionar). Lo que encontró, arreglado:
  1. El `fix` de streams pedía imprimir 9 y daba 12: ahora suma «luna» y «marte»; `build.py` compara el número del enunciado con la salida arreglada.
  2. El `bug` «¿Qué línea no compila?» de streams tenía dos líneas marcadas por javac: las de después ya no dependen del tipo, y `build.py` exige una sola.
  3. Menores: «variables locales de afuera» en el jefe; la animación de streams cuenta que cada número pasa por `filter` y `map` antes que el siguiente; `esPar` acepta `n -> (n % 2 == 0)` y el cuerpo con `return`; la holgura del tope en `docs/DISEÑO.md`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, teach: la lección da el conocimiento y el ejercicio lo recupera (la lambda de dos líneas del ejercicio dejó de ser la de la lección; la correcta cambia de lugar y no se adivina por el largo). Saltadas: motion-foundations y design-critique (no hay pantallas).
- Issues: Refs #436
- PR: #459
- Siguiente: ISSUE #207. Sobre Java quedan hilos y concurrencia, y en streams `flatMap`, `reduce` y más `Collectors`.

## Loop 304 · ISSUE · 2026-12-28
- Qué: `<C-r>` vuelve a la primera línea que guardó el cambio (`u_save` de Vim) también en `dd`, `o`, `O`, `p`, `P`, `:d`, `:t`, un Enter y `:m` hacia arriba, no solo en `J`. `joinFrom` pasa a `savedFrom`: lo anota `splice` (y `:m` su destino) con la fila más alta y cuántas líneas quedan ahí. El paso guarda eso como `from` y `fromSize` (el `newsize` de la entrada de Vim). `redoCursor` vuelve al cursor guardado si cae en `[from-1, from+fromSize]`, aunque esas líneas sean iguales a las de al lado. `feed` olvida lo anotado si ningún paso lo tomó. Antes, `jddu<C-r>` sobre «\n\n\n» daba [2,0] y Vim da [1,0].
  - Frontera: una línea de `:` con varios comandos (`|`) se queda como en `dev`, con `plainFrom`: solo la línea de un `J` o la cima de un bloque. Vim lleva una entrada por cada `u_save`.
- Por qué: #207, el «Siguiente» del Loop 292 (llevar el `from` de `u_save` a `dd`, `o`, `p`, `:d` y `:m`).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7137`.
  - Los tres casos del «Siguiente», con `loop.py vim`:
    - `jddu<C-r>`: [1,0];
    - `:3,4j|u<CR>:6m0<CR>u<C-r>`: [0,0];
    - `o<Esc>ku<C-r>` sobre «\n\n\n\n»: [0,0]. La entrada del Loop 292 decía [4,0], pero con ese texto Vim da [0,0].
  - Test nuevo en `engine.test.ts` con 28 casos de `loop.py vim --casos`. Sin el cambio fallan 24: el primero es `jddu<C-r>`, que daba [2,0]. `npx vitest run src/vim/`: pasan 4463.
  - Comparado al azar con Vim en 9 baterías (13 050 casos: tres de esta corrida y seis del revisor, entre ellas cadenas con `|`): de 2590 casos distintos en `dev` quedan 1544, y ninguno empeora.
  - Puerta: `verificar: VERDE (133 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (142 s)`. `dev` no avanzó. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Con 5500 casos de su propio generador, los comandos solos no empeoraban. Encontró una regresión en las líneas de `:` con `|`: juntar en un rango lo que guardó cada comando, con `:>` y `:<`, que guardan sin `splice`, daba otra fila. En 800 cadenas al azar mejoraban 76 y empeoraban 17. Tres casos:
  - `2G:5t5|2d<CR>3Gu<C-r>`: Vim [1,0];
  - `4G:>|2d<CR>6Gu<C-r>`: Vim [2,0];
  - `3G:4m0|5t$<CR>u3G<C-r>`: Vim [0,0].
  - Se arregló volviendo a lo de `dev` en esas líneas, y los tres casos entraron a la prueba. Menor: `j:m0<CR>ku<C-r>` ya pasaba en `dev`; se sacó, y el conteo es 24, no 25.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling: su regla de no tragarse un error en silencio llevó a que `feed` olvide a propósito, y con comentario, lo anotado que ningún paso tomó. Saltada: security-review (el cambio es del motor, sin cuentas ni código de la persona).
- Issues: Refs #207
- PR: #460
- Siguiente: VIM (#207): guardar en el paso el `uh_cursor` de Vim aparte del cursor que deja `u` (`exUndoAt`). Con eso se arreglan `:m` hacia abajo y `:t` con el cursor lejos: `G:1,2m4<CR>ggu<C-r>` sobre `x` ×5 da [4,0] en Vim y [0,0] en el motor. Después, una entrada por cada `u_save` para las líneas de `:` con `|`.

## Loop 305 · QA · 2026-12-28
- Qué: `e2e/django/examen.e2e.ts:91` ya no falla al azar. Corrige lo que decía el «Siguiente» del Loop 283: no era una carrera de lectura. El ejercicio de `enum-y-switch` en `c.json` tiene la opción `"uno "` (lo que imprime `printf("uno ")`), que termina en espacio. El textContent del botón también lo trae, pero la prueba lo recortaba con `b.trim()` y lo comparaba contra la opción cruda. Así nunca reconocía ese ejercicio, y fallaba cada vez que el examen lo sacaba: 5 de los 45 del último mundo de C, cerca de 1 vez de cada 9. Ahora `plano()` junta los espacios y quita los de los bordes en los dos lados; el comentario avisa que en `bash.json` confundiría «hola mundo» con «hola    mundo».
- Por qué: el «Siguiente» del Loop 283 (QA: la e2e del examen falla 1 de cada 5 en `dev`). El parte daba ISSUE solo por el paraguas #207 (Vim), que ya tomaron los Loops 292 y 304; la sesión que lanzó esta corrida en paralelo pidió variar, y esta e2e fallaba en cada revisión con la e2e completa.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7138`, con un rojo de carga en `src/screens/Workshops.test.tsx`, que pasó aislado.
  - Sonda temporal (sin commitear) en `estatico`: 38 exámenes de C seguidos con el buscador de `dev` reconocen 145 de 147 ejercicios, y sus 3 fallas son todas «¿Qué imprime?» con el `switch` de «uno »; con el arreglo, 38 exámenes y 0 fallas.
  - Determinista: una copia de la e2e con `Math.random` fijo en 0,2 hace que el examen traiga ese ejercicio. La de `dev` falló 3 de 3 («No encuentro el ejercicio de la consigna «¿Qué imprime?»»); la de la rama pasó 3 de 3.
  - La e2e real con flock, en tandas de 10 (el backend limita a 10 cuentas por hora): `dev` falló 1 de 10 y después 1 de 20, siempre en la línea 91; la rama pasó 30 de 30.
  - Puerta: `verificar: VERDE (129 s)` con `PUERTA VERDE · sello guardado` y, tras la revisión, `verificar: VERDE (129 s)`. La e2e completa con flock: `157 passed (3.5m)`. `dev` no avanzó.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`), sin bloqueos; con semilla fija, `dev` falló 2 de 2 y la rama pasó 2 de 2. Menor, arreglado: el comentario decía que el botón se veía sin el espacio, y el que lo quitaba era el `trim()` de la prueba; se sumó la advertencia sobre `bash.json`. Encontró dos cosas que ya estaban en `dev` y van al «Siguiente».
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, testing-strategy (reserva): la prueba de punta a punta depende del azar del contenido y nada prueba su buscador de forma determinista, un pendiente. Saltada: query-discipline (no hay consultas a la base).
- Issues: sin pedidos
- PR: #461
- Siguiente: CONTENIDO: en `teoria-de-la-computacion.json`, nivel `pila-y-chomsky`, la opción `a*b*` (y su `explain`) pasa por la cursiva de `ui/Markdown.tsx` y se dibuja «ab»: va entre comillas invertidas. En `bash.json`, `comillas-y-expansion`, «hola mundo» y «hola    mundo» tienen el mismo nombre accesible: un lector de pantalla oye dos opciones iguales. Después, QA: un buscador determinista para la e2e del examen.
## Loop 306 · QA · 2026-12-28
- Qué: `Inline` (`ui/Markdown.tsx`) leía como cursiva o negrita el `*` de código escrito sin comillas invertidas, y el jugador veía otra cosa. Se arreglaron seis textos:
  - Teoría de la computación, `pila-y-chomsky/11`: la opción y el `explain` con `a*b*`, que se dibujaba «ab».
  - Go, `decidir-y-repetir/11`: «7*7 es 49 … 8*8 es 64» se veía «77 … 88».
  - Rust, `prestamos/8` y `genericos/9`: los mensajes de rustc se cortaban en el `*` de `*s` y de `*x`. Ahora van entre «» y completos, como los da `rustc`.
  - Compiladores, `analisis-sintactico/0`: «2 ** 9» abría una negrita que cerraba dentro del código siguiente.
  - En Bash, `comillas-y-expansion/9`, «hola mundo» y «hola    mundo» tenían el mismo nombre accesible. Ahora las cuatro opciones dicen qué son: «con un solo espacio», «con los cuatro espacios», etc.
  - En teoría de la computación, la correcta ya no es la más larga: se quitó «las a primero».
  - Prueba nueva, `frontend/src/ui/Markdown.content.test.tsx`. Pasa por el `Inline` real cada texto de las semillas que la app dibuja con él: consigna, explicación, ayuda, feedback, lineFeedback, opciones (con la regla de `OptionText` sobre las resaltadas), pares, lección y demo. Falla si un énfasis queda pegado a una letra, un número o un paréntesis, si empieza o termina con espacio o si se traga una comilla invertida, y también si dos opciones de un ejercicio suenan igual.
- Por qué: el «Siguiente» del Loop 305. El parte daba ISSUE solo por el paraguas #207, y la sesión que lanzó esta corrida en paralelo pidió variar, como en el Loop 305.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7138`.
  - Un script pasó por la regex de `Inline` los 7570 énfasis de todas las semillas y los filtró por contexto pegado. Quedaron los 5 de la primera tanda; el revisor sumó el de compiladores, y el segundo sondeo ya no da ninguno en un texto que se dibuje.
  - Sin el arreglo, la prueba falla en rust, go, teoria-de-la-computacion y bash, y con la regla nueva también en compiladores. Con el arreglo: `Tests  76 passed (76)`.
  - Con la herramienta real: `go run` imprime 8; `rustc` da «cannot borrow `*s` as mutable, as it is behind a `&` reference» (E0596) y «cannot move out of `*x` which is behind a shared reference» (E0507); en `bash`, `echo $saludo` da «hola mundo».
  - Puerta: `verificar: VERDE (143 s)` y, tras la revisión, `verificar: VERDE (138 s)` con `PUERTA VERDE · sello guardado`. La e2e completa con flock, sobre el primer commit: `157 passed (3.6m)`; la revisión no tocó ningún componente. `dev` no avanzó.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`), sin bloqueos. Encontró dos cosas, ya arregladas:
  - La regla dejaba pasar `2 ** 9` en compiladores; se sumó la regla del espacio o la comilla invertida dentro del énfasis.
  - La trampa de Bash era la única opción descrita, y eso la delataba.
  - Menores: no pasar por `Inline` las opciones resaltadas, y aclarar que la prueba no cubre puzzles, talleres ni código del día. `a*b*` queda como la única opción en código de su ejercicio: no delata la correcta.
- Modelos: contexto, puerta y cierre: comando; QA: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, plain-language: los mensajes de rustc se citan enteros, no se reescriben. Saltada: ux-copy (el cambio no trae texto de interfaz).
- Issues: sin pedidos
- PR: #462
- Siguiente: QA: la misma prueba de énfasis para el contenido que vive en el frontend (puzzles, talleres y código del día), que esta no cubre. Después, un buscador determinista para la e2e del examen.

## Loop 307 · ISSUE · 2026-12-28
- Qué: `<C-r>` después de `:m` o `:t` vuelve al cursor de antes del comando, como Vim. `:m` y `:t` guardan (`u_save`) sin mover el cursor, así que el `uh_cursor` del paso es el de antes de `:`. El paso guardaba en su lugar dónde lo deja `u` (`exUndoAt`), y `<C-r>` decidía con ese: `G:1,2m4<CR>ggu<C-r>` sobre cinco «x» daba [0,0] y Vim da [4,0].
  - Ahora el paso lleva ese cursor aparte (`Snapshot.at`, anotado por `noteExUndo`), solo en `:m` y `:t`. `:d`, `:j`, `:s` y `:>` llevan antes el cursor a su rango, y ahí los dos coinciden: ponerlo en todos rompía 102 casos de la primera batería.
  - En una línea con `|`, el paso suma la cima de lo guardado si lleva `at` (`4G:3t0|s/./Q/<CR>u<C-r>`: Vim [0,0]).
  - Un paso que en neto no cambia líneas vuelve a la línea que guardó (`gg:t$|d<CR>u<C-r>`: Vim [5,0]).
- Por qué: el «Siguiente» del Loop 304 (VIM, #207). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7214`.
  - Lo esperado sale de `loop.py vim` (p. ej. `G:1,2m4<CR>ggu<C-r>` → `"cursor": [4, 0]`).
  - La prueba nueva («rehacer un :m o un :t vuelve al cursor de antes del comando», 21 casos) falla con el `engine.ts` de `dev` (`AssertionError` en el primer caso) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4464.
  - Dos baterías al azar contra Vim: 1481 casos (`:m`, `:t`, `:d`, `:j`, `:s`, `:>`, `:g`, líneas con `|`) y 1483 (`:m` y `:t` dentro de `:normal`, `:g`, macros y `:u` en la misma línea). Las diferencias bajan de 369 a 240 (129 arregladas) y de 419 a 287 (132 arregladas), y ninguna es nueva.
  - Puerta: `verificar: VERDE (176 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (175 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 10 500 casos de su propio generador: arreglados 101, 398 y 184, y nuevos 3, 85 y 7. Encontró dos causas:
  - Un paso sin cambio neto de líneas iba al cursor de antes (`gg:t$|d<CR>u<C-r>`). Se arregló, y sus dos casos entraron a la prueba.
  - Con varias entradas de `u_save` (más de un comando con `|`, o una macro con cuenta), el cursor de antes se compara con el cambio entero y no con la entrada más alta (`5G:5t0|co4<CR>u<C-r>`: Vim [0,0], rama [4,0]). Queda anotada como frontera en `runEx` y va al «Siguiente»: quitar `at` en esos pasos perdía 398 arreglados.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (reserva): probar el contrato del campo nuevo en macros, `:normal`, `:g` y líneas con `|` dio el caso de `:3t0|s`. Saltadas: auth-and-authorization (el cambio es del motor, sin cuentas ni claves) y accessibility (no toca pantallas).
- Issues: Refs #207
- PR: #463
- Siguiente: VIM (#207): guardar el `newsize` de la entrada más alta del paso, para que `<C-r>` compare el `uh_cursor` solo con ella (`5G:5t0|co4<CR>u<C-r>` sobre «ab cd», «ef», «», «gh», «ij kl», «m»: Vim [0,0]; `ggqa:1,3co3<CR>5GqG2@au<C-r>` sobre cinco líneas vacías: Vim [3,0]). Después, las dos entradas de `u_save` de `do_move` (`G:1m3<CR>u<C-r>` sobre «a», «», «b», «», «c», «»: Vim [3,0]).
## Loop 308 · ISSUE · 2026-12-29
- Qué: `<C-r>` después de un `:m` vuelve a la línea que elige Vim. `do_move` guarda dos entradas de deshacer, primero donde entran las líneas (`u_save(dest, dest + 1)`) y después de donde salen, y `u_undoredo` las rehace en ese orden: el cursor de antes vuelve si cae en las que entran o al lado (hacia abajo, también en la primera que sale o la de encima); si no, va a la primera que entró, contada antes de borrar las de origen. El motor iba a la primera línea que cambió del texto entero: `G:1m3<CR>u<C-r>` sobre «a», «», «b», «», «c», «» daba [0,0] y Vim da [3,0].
  - El `:m` calcula esa fila (`moveRedoRow`) y el paso la lleva (`Snapshot.redoRow`) solo si ese `:m` es todo el cambio neto de la línea de `:` (`exMove`, con las líneas de antes y de después).
  - Con destino `$`, Vim trae la fila a la última antes de mirar si cayó a una de distancia del cursor de antes (`2G:1,2m3<CR>u<C-r>` sobre «», «x», «x»: Vim [1,0]).
- Por qué: el «Siguiente» del Loop 307 (VIM, #207), su segunda parte (las dos entradas de `u_save` de `do_move`). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7215`.
  - Lo esperado sale de `loop.py vim` (p. ej. `G:1m3<CR>u<C-r>` → `"cursor": [3, 0]`).
  - La prueba nueva («rehacer un :m vuelve a la línea que elige Vim con las dos entradas de do_move», 18 casos) falla con el `engine.ts` de `dev` (`AssertionError` en el primer caso) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4465.
  - Baterías al azar contra Vim: 1500 `:m` solos (diferencias de 306 a 0), 96 `:m$` dirigidos (0), 2000 mezclados (`:m` con `|`, `:g`, `:normal`, macros, `:t`: de 434 a 285, 149 arregladas, ninguna nueva) y, tras la revisión, 1500 de macros con cuenta, `@:` y `:normal` (de 389 a 221, 168 arregladas, ninguna nueva).
  - Puerta: `verificar: VERDE (176 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (173 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con cinco baterías propias (12 674 casos). Encontró dos regresiones frente a `dev`, arregladas y con sus casos en la prueba:
  - Una macro con cuenta, `@:` o `@a@@` junta sus pasos en el primero, que conservaba el `redoRow` del primer `:m` (`2Gqa:.-1m.+1<CR>q2@au<C-r>`: Vim [2,0], rama [4,0]). `executeMacro` lo borra al juntar.
  - Otro comando después del `:m` en la misma línea puede guardar deshacer sin cambiar el texto (`j:1m3|norm x<CR>u<C-r>`: Vim [1,0], rama [3,0]). Ahora cualquier comando que siga al `:m`, o un `:normal` que dejó pasos, le quita la fila.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, typescript-patterns: la forma anónima del `:m` anotado, repetida, pasó a la interfaz `MoveRedo`. Saltadas: idempotency-and-side-effects (el cambio es del motor, sin progreso ni rachas) y teach (no toca lecciones).
- Issues: Refs #207
- PR: #464
- Siguiente: VIM (#207): guardar el `newsize` de la entrada más alta del paso, para que `<C-r>` compare el `uh_cursor` solo con ella (`5G:5t0|co4<CR>u<C-r>` sobre «ab cd», «ef», «», «gh», «ij kl», «m»: Vim [0,0]; `ggqa:1,3co3<CR>5GqG2@au<C-r>` sobre cinco líneas vacías: Vim [3,0]). Lo mismo para un `:m` dentro de un paso que junta varios (`2Gqa:.-1m.+1<CR>q2@au<C-r>` ya coincide, pero por la regla vieja).

## Loop 309 · ISSUE · 2026-12-29
- Qué: `<C-r>` después de un cambio que guardó varias entradas de deshacer (una línea de `:` con `|`, una macro con cuenta, `@a@@`, `:g`) sigue cada entrada, como `u_undoredo` de Vim 9.1: las rehace de la primera a la última, una que queda más arriba que la fila ya elegida decide otra vez, el cursor de antes vuelve si cae en ella o justo al lado, si no va a su primera línea que cambia, y una que solo borra o pone las mismas líneas no decide (salvo la última, si nadie decidió). El motor comparaba el cursor con el cambio entero: `5G:5t0|co4<CR>u<C-r>` sobre «ab cd», «ef», «», «gh», «ij kl», «m» daba [4,0] y Vim da [0,0].
  - `splice` anota cada entrada (`SavedEntry`: fila, `newsize` y cuántas líneas quedaron iguales) y `redoEntriesRow` aplica la regla. Pasada la última línea, la fila vuelve a la última antes de mirar si quedó justo debajo del cursor de antes (`3G:2,3co4|2,3d<CR>u<C-r>`: Vim [2,0]).
  - En una línea de `:`, solo si todo lo guardó `splice` (sin `J` ni `:m`) y nada cambió más arriba sin guardar; en una macro, cada paso es una entrada, y un `:m` al principio decide siempre en su primera entrada, que solo inserta.
- Por qué: el «Siguiente» del Loop 308 (VIM, #207). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7216`.
  - Lo esperado sale de `loop.py vim` (p. ej. `ggqa:1,3co3<CR>5GqG2@au<C-r>` sobre cinco líneas vacías → `"cursor": [3, 0]`).
  - La prueba nueva («rehacer un cambio de varias entradas sigue cada una…», 17 casos) falla con el `engine.ts` de `dev` (`AssertionError` en el primer caso) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4466.
  - Baterías al azar contra Vim (distintos en dev → rama, arreglados, nuevos): líneas con `|` 2000 (220 → 148, 72, 0) y 1500 (455 → 418, 37, 0); macros 2000 (64 → 17, 47, 0) y 1500 (127 → 97, 30, 0); mezcla con `:g`, `@:` y macros anidadas 2000 (159 → 90, 69, 0); macros con `:m` del revisor 2000 (485 → 398, 87, 0); `:normal` 1500 y un solo comando 1500, sin cambios.
  - Puerta: `verificar: VERDE (122 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (119 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con seis baterías propias (16 000 casos: 724 arreglados, 7 nuevos). Las 7 regresiones eran una: una macro que empieza con `:m` perdía el `redoRow` antes de juntar y su primera entrada, que en `do_move` solo inserta, no decidía si la línea movida quedaba igual a la de ahí (`qa:m0<CR>:s/./Q/<CR>:.t.+1<CR>q3G@a@@u<C-r>`: Vim [0,0], rama [2,0]). Arreglada, con dos casos en la prueba.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, security-review: nada que cambiar (las entradas anotadas tienen tope, `MAX_ENTRIES`, y lo que compara `splice` no pasa de sus líneas). Saltadas: click-path-audit (no toca pantallas) y motion-foundations (no toca animación).
- Issues: Refs #207
- PR: #465
- Siguiente: VIM (#207): los pasos que no pasan por `splice` (`J`, `:m` dentro de una línea con `|`, `:s`, `:>`) todavía deciden con el cambio entero; anotar su entrada (`J`: desde su línea, con `newsize` 1) sumaría las líneas de `:` que hoy quedan fuera (en la batería de `|`, 148 de 2000 siguen distintos).

## Loop 310 · ISSUE · 2026-12-29
- Qué: `<C-r>` después de una línea de `:` con `|` que trae un `:j` sigue también la entrada del `J`, como Vim 9.1. `do_join` guarda una sola entrada desde la línea del `J` (`newsize` 1) y borra las que une con `del_lines(…, FALSE)`, sin guardarlas aparte. El motor no anotaba esa entrada y, con ella, dejaba de seguir las demás: `<C-r>` comparaba el cursor de antes con el cambio entero. `1G:3,3t1|3j|j<CR>u<C-r>` sobre «x», «x», «x» daba [2,0] y Vim da [0,0].
  - `join` anota su entrada al final, con `same` 1 si lo unido no agregó nada (líneas vacías), y sus `splice` no anotan otras (`joining`). `runEx` ya no exige que no haya `J` para seguir las entradas.
- Por qué: el «Siguiente» del Loop 309 (VIM, #207), su primera parte (`J`). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7217`.
  - Lo esperado sale de `loop.py vim` (p. ej. `1G:3,3t1|3j|j<CR>u<C-r>` → `"cursor": [0, 0]`).
  - La prueba nueva («rehacer una línea de : con un :j sigue también la entrada del J», 14 casos) falla con el `engine.ts` de `dev` (`AssertionError` en el primer caso) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4467.
  - Baterías al azar contra Vim (distintos en dev → rama, arreglados, nuevos): líneas de `:` con `:j` y `|`, 2000 (216 → 101, 115, 0) y otras 2000 (178 → 74, 104, 0); `:g/…/j`, `:normal J` y macros con `J`, 2000 (0 → 0).
  - Puerta: `verificar: VERDE (159 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (143 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con baterías propias (unos 14 400 casos: 250 arreglados, 0 regresiones). Un hallazgo menor, arreglado: ninguna prueba cubría la guarda de `splice` durante un `J`, que solo cambia el resultado con un `:j` de más de 32 líneas (`MAX_ENTRIES`). Entró un caso a la prueba (`38G:5,38j|2j<CR>Gu<C-r>`: Vim [1,0]; sin la guarda, [3,0]).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, tech-debt: el comentario de `noteSaved` todavía decía que un `J` invalida las entradas, y se corrigió. Saltadas: error-handling (el cambio es del motor, sin red ni recargas) y plain-language (no toca lecciones).
- Issues: Refs #207
- PR: #466
- Siguiente: VIM (#207): un `:m` dentro de una línea de `:` con `|` sigue invalidando las entradas (`7G:4j|m0<CR>u<C-r>` sobre «ef», «  c», «ab cd», «e», «e», «ef», «(z»: Vim [0,0], motor [3,0]); anotar sus dos entradas de `do_move`. Después, `:s` y `:>`, y la columna de `<C-r>` tras un `:j` (`3G:1j 3|1j<CR>u<C-r>` sobre «ef», «x y», «  c»: Vim [0,2], motor [0,1]).

## Loop 311 · ISSUE · 2026-12-29
- Qué: `<C-r>` después de una línea de `:` con `|` que trae un `:m` sigue sus dos entradas, como `do_move` de Vim 9.1: primero donde entran las líneas (ninguna vieja, `n` nuevas), después de donde salen (`newsize` 0). Antes, un `:m` hacía que `<C-r>` comparara el cursor de antes con el cambio entero: `7G:4j|m0<CR>u<C-r>` sobre «ef», «  c», «ab cd», «e», «e», «ef», «(z» daba [3,0] y Vim da [0,0].
  - `moveLines` anota las dos entradas; hacia abajo solo las suma, sin correr el rango del paso (`noteSaved(…, range)`), y `runEx` ya no exige que no haya `:m` para seguirlas.
  - La regla de `u_savecommon`: una entrada de una línea no se guarda otra vez si una de las diez anteriores ya guardó esa fila y el número de líneas no cambió desde entonces (la última, desde que se guardó). La vieja pasa a ser la última, del tamaño que deja el cambio (`mergeSaved`). `:3s/./Q/|.d` deja una sola entrada, que borra y no decide.
- Por qué: el «Siguiente» del Loop 310 (VIM, #207), su primera parte (`:m`). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7218`.
  - Lo esperado sale de `loop.py vim` (p. ej. `7G:4j|m0<CR>u<C-r>` → `"cursor": [0, 0]`).
  - Las dos pruebas nuevas («rehacer una línea de : con un :m sigue sus dos entradas», 14 casos; «una entrada de una línea en la fila que otra ya guardó se junta con ella», 9 casos) fallan con el `engine.ts` de `dev` (`AssertionError`) y pasan con el cambio. `npx vitest run src/vim/`: pasan 4469.
  - Mutaciones: sin la unión, sin mirar el número de líneas o dando la línea por igual, falla la prueba. Cambiar la fila de la segunda entrada de un `:m` hacia arriba es equivalente: nunca decide, queda bajo la que eligió la primera.
  - Baterías al azar contra Vim (distintos en dev → rama, arreglados, nuevos): líneas con `:m` y `|` más mezcla y sin `:m`, 6500 (730 → 68, 662, 0); macros con `:m`, 2000 (94 → 89, 5, 0); las de la revisión, 4000 (754 → 44, 710, 0), 6000 (859 → 409, 450, 0) y 3456 (600 → 252, 348, 0).
  - Puerta: `verificar: VERDE (132 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (125 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con seis baterías propias (23 456 casos). Encontró 12 regresiones de un patrón, arregladas y con dos casos en la prueba: al juntar con una entrada que no es la última, Vim la mueve al final y le da el tamaño nuevo; conservar su lugar y su `same` daba otra fila (`3G:4t4|1s/$//|2s/./R/|1s/^/QQ/<CR>u<C-r>`: Vim [0,0], rama [2,0]). Anotó aparte que el cursor de `u` tras `:.m0|+1m-1` sale mal también en `dev` (Vim [2,0], motor [5,2]).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (lo de la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, ninguna calzó. Saltadas: postgres-patterns (el cambio es del motor, sin base de datos), design-critique y accessibility-engineering (no toca pantallas).
- Issues: Refs #207
- PR: #467
- Siguiente: VIM (#207): el cursor de `u` después de dos `:m` en una línea con `|` (`6G:.m0|+1m-1<CR>u` sobre «ab cd», «ef», «», «a», «ef», «  c»: Vim [2,0], motor [5,2]). Después, la columna de `<C-r>` tras un `:j` (`3G:1j 3|1j<CR>u<C-r>` sobre «ef», «x y», «  c»: Vim [0,2], motor [0,1]) y `:>`.

## Loop 312 · ISSUE · 2026-12-29
- Qué: `u` después de una línea de `:` con `|` sigue sus entradas de deshacer de la última a la primera, como `u_undoredo` de Vim 9.1, con la misma regla que `<C-r>` y el tamaño que vuelve: el cursor de antes si cae en una o justo al lado, si no su primera línea que cambia; pasada la última línea, la última. El motor dejaba el cursor donde lo dejaba el primer comando: `6G:.m0|+1m-1<CR>u` sobre «ab cd», «ef», «», «a», «ef», «  c» daba [5,2] y Vim da [2,0].
  - Cada entrada anota cuántas líneas vuelven (`old`): `splice` ya lo hacía, y ahora también un `J` (las que une) y las dos de un `:m` (0 y `n`). `undoEntriesCursor` las recorre al revés con `redoEntriesRow`; el cursor de antes queda en `at` para `<C-r>`.
  - Fuera: una línea que corrió un `:g` (su cursor de antes es la línea donde corre el primer cambio) y un texto que queda vacío (`UH_EMPTYBUF`).
- Por qué: el «Siguiente» del Loop 311 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7220`.
  - Lo esperado sale de `loop.py vim` (p. ej. `6G:.m0|+1m-1<CR>u` → `"cursor": [2, 0]`).
  - La prueba nueva («deshacer una línea de : con | sigue sus entradas de la última a la primera», 20 casos) falla con el `engine.ts` de `dev` (`AssertionError`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4470.
  - Mutaciones: sin la guarda de `:g`, sin la del texto vacío o sin traer la fila a la última, falla la prueba.
  - Baterías al azar contra Vim (distintos en dev → rama, arreglados, nuevos): con `:m` 2000 (164 → 15, 149, 0) y 2000 (146 → 7, 139, 0); mezcla 2000 (218 → 16, 202, 0); sin `:m` 2000 (206 → 18, 188, 0); `:g`, `:normal`, macros y `@:` 2000 (180 → 83, 97, 0) y 2000 (203 → 88, 115, 0); con el destino al final 2000 (507 → 16, 491, 0).
  - Puerta: `verificar: VERDE (251 s)` con `PUERTA VERDE · sello guardado`; tras la fila al final, `verificar: VERDE (277 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sobre la punta 6b3a098, con dos baterías propias (3000 casos amplios: 80 arreglados, 0 nuevos; 4000 dirigidos: 311 arreglados, 0 nuevos). Sin hallazgos que bloqueen; uno menor sin arreglar (un comentario de `undoEntriesCursor` de más de 120 columnas). Antes de ella, la batería con el destino al final dio 1 caso nuevo (`2G:$m0|co$<CR>ggu`: Vim [5,2], rama [5,0]), arreglado en 6b3a098 con su caso en la prueba. Encontró aparte un cuelgue que ya está en `dev`: `3G:v/x/d|g/e/t$<CR>@:` sobre «x y», «  c», «», «b», «ef», «a» no termina (también con `qa…q@a`).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la fila pasada la última línea); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (a medias): su tabla de bordes guió las baterías al azar contra Vim (texto vacío, `:g`, destino al final); no se sembró nada aparte porque el turno es de arreglar. Saltadas: ninguna.
- Issues: Refs #207
- PR: #468
- Siguiente: VIM (#207): el cuelgue de `3G:v/x/d|g/e/t$<CR>@:` sobre «x y», «  c», «», «b», «ef», «a» (Vim: «x y», «ef», «ef», [2,0]), que también le congelaría la pestaña a quien juega. Después, el cursor de `u` tras `:t` o `:co` hacia `$` (`1G:co2<CR>uu` sobre «ab cd», «(z»: Vim [0,0], motor [1,0]) y `:>`, `:<`, `:pu` sin `old`.

## Loop 313 · ISSUE · 2026-12-29
- Qué: un `:g` dentro de otro (`:v/x/d|g/e/t$`, `:g/e/g!/b/…`) mira solo la línea del cursor, como `ex_global` de Vim 9.1 con `global_busy` (`global_exe_one`): corre su comando ahí si calza; con un rango que no sea el texto entero da E147 y corta el de afuera. Antes recorría el texto entero en cada vuelta: `3G:v/x/d|g/e/t$<CR>` copiaba «ef» decenas de veces y con `@:` no terminaba, lo que le congelaba la pestaña a quien juega.
  - `globalPattern` reúne lo que el `:g` hace con su patrón (última búsqueda, historial, patrón de `:s`), y `globalOne` corre la versión anidada. El de adentro ya no pone `inGlobal` en falso al salir.
- Por qué: el «Siguiente» del Loop 312 (VIM, #207), su primera parte (el cuelgue). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7221`.
  - Lo esperado sale de `loop.py vim` (p. ej. `3G:v/x/d|g/e/t$<CR>@:` → `"texto": "x y\nef\nef"`, `"cursor": [2, 0]`).
  - La prueba nueva («un :g dentro de otro mira solo la línea del cursor…», 19 casos) falla con el `engine.ts` de `dev` (`AssertionError` en el primer caso) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4471. Mutación: sin la guarda del rango (E147), falla.
  - Batería al azar contra Vim (2500 casos: dos `:g` con `|`, uno dentro de otro, con rango; después `@:`, `u`, `<C-r>`), sin los de `>` (Vim usa tabs): 2162 casos, distintos en dev → rama 897 → 41, 856 arreglados, 0 nuevos; los 77 que no terminaban en dev (tope de 3000 líneas en `splice`) terminan. Los 41 que siguen son de antes: 34 del cursor de `u` tras un `:g`, 6 de `joinspaces` (`:j` tras `!`) y 1 del texto que queda vacío.
  - Puerta: `verificar: VERDE (177 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 110 casos propios contra Vim. Sin hallazgos que bloqueen. Tres menores, sin arreglar: un error dentro de un `:normal` no corta el `:g` de afuera (ya en dev, también con E147 por `:normal`); el historial de búsqueda tras un `:g` no sigue el orden de Vim (ya en dev); un patrón de varias líneas en el `:g` de adentro recorre el texto en cada vuelta (cuadrático, no se nota con los textos del juego).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, testing-strategy (sirvió): la batería se armó por formas del comando y por lo que viene después, y se comparó con dev con un tope para que el cuelgue no congele la prueba. Saltadas: auth-and-authorization (sin cuentas) y product-lens (no toca lecciones).
- Issues: Refs #207
- PR: #469
- Siguiente: VIM (#207): un error dentro de un `:normal` que corre un `:g` no corta el de afuera (`:g/o/norm :foo<C-v><CR><CR>` sobre «uno»…«seis»: Vim [0,0], motor [4,0]). Después, `joinspaces` en `J` y `:j` (`J` sobre «a!», «b»: Vim «a!  b») y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 314 · ISSUE · 2026-12-29
- Qué: un error dentro de un `:normal` (no un pitido) corta el `:g` que lo corre, como `emsg` de Vim con `global_busy`: un `:` que falla, una búsqueda sin resultado, una marca que no está, un registro vacío, `*` sin palabra, `@:`, `@@` o `@.` sin nada. El motor seguía con las demás líneas: `:g/o/norm :foo<C-v><CR><CR>` sobre «uno»…«seis» terminaba en [4,0] y Vim en [0,0].
  - `errored` anota un mensaje de error; el `:normal` lo pasa a `exFailed` solo dentro de un `:g`.
  - Lo que hacía falta para no dar casos nuevos distintos: `@` con un registro que nunca se puso falla y corta lo que sigue (`do_execreg`), salvo `"_`; la línea de `:` que escribió el jugador pasa a ser la de `@:` cuando termina otra de adentro, y no queda si corrió `@:`.
- Por qué: el «Siguiente» del Loop 313 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7222`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:g/o/norm :foo<C-v><CR><CR>` → `"cursor": [0, 0]`).
  - Dos pruebas nuevas («un error dentro de un :normal corta el :g…», 17 casos; «@ con un registro que nunca se puso…», 19 casos) fallan con el `engine.ts` de `dev` (`AssertionError`) y pasan con el cambio. `npx vitest run src/vim/`: pasan 4473. Mutaciones: sin el corte del `:g`, sin el fallo de `@` o guardando siempre la línea con `@:`, falla una prueba.
  - Baterías al azar contra Vim (distintos en dev → arreglados, nuevos): `:g` con `:normal` 2500 (595 → 572, 0); macros, `@:` y `:normal` 2496 (616 → 603, 0).
  - Puerta: `verificar: VERDE (124 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (124 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), unos 110 casos propios contra Vim. Encontró una regresión que bloqueaba (`:s/a/Y/<CR>:norm :norm @:…` daba «Yaaaaa», Vim «YYaaaa»: la línea de `@:` cambiaba al empezar la de adentro y no al terminar) y dos huecos (`@.` sin texto no cortaba el `:g`; `@@` sin macro no fallaba, ya en dev): los tres arreglados con su caso en la prueba. Uno menor sin arreglar, ya en dev: `gn` al final de un `:normal` dentro de un `:g`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la regresión de `@:`); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, ux-copy (nada que cambiar): el cambio no agrega textos que lea el jugador. Saltadas: accessibility (sin pantalla) y query-discipline (sin base de datos).
- Issues: Refs #207
- PR: #470
- Siguiente: VIM (#207): `joinspaces` en `J` y `:j` (`J` sobre «a!», «b»: Vim «a!  b»). Después, `ZZ` dentro de un `:normal` en un `:g` (Vim corta con E32), `gn` al final de un `:normal` en un `:g` y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 315 · ISSUE · 2026-12-30
- Qué: `J`, `VJ` y `:j` ponen dos espacios tras un `.`, `!` o `?`, como `do_join` de Vim con `joinspaces` (que Vim trae) y sin la `j` en `cpoptions`. Si el trozo ya termina en un espacio, se mira el carácter de antes y se suma uno solo («a. » + «b» da «a.  b»). `gJ` y `:j!` siguen sin espacio. El motor ponía siempre uno: `J` sobre «a!», «b» daba «a! b» y Vim «a!  b».
  - Cada carácter es el base de su celda (`MB_PTR_BACK` y `mb_ptr2char`): las marcas combinantes no cuentan.
- Por qué: el «Siguiente» del Loop 314 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7224`.
  - Lo esperado sale de `loop.py vim` (p. ej. `J` sobre «a!», «b» → `"texto": "a!  b"`, `"cursor": [0, 2]`; `:%j<CR>` sobre «a.», «b.», «c» → `"a.  b.  c"`).
  - La prueba nueva («J y :j ponen dos espacios tras un punto…», 32 casos) falla con el `engine.ts` de `dev` (`AssertionError`: «a! b» contra «a!  b») y pasa con el cambio; los casos de marcas combinantes fallan con el primer commit de la rama y pasan con el segundo. `npx vitest run src/vim/`: pasan 4474.
  - Batería al azar contra Vim (1500 casos: líneas con `.`, `!`, `?`, espacios, tabs, `)`, vacías y emoji; `J`, `3J`, `gJ`, `VjJ`, `:j`, `:j!`, `:%j`, `:g/./j`, `:normal`, `.`, `u`, `<C-r>`): distintos en dev → rama 606 → 0.
  - Puerta: `verificar: VERDE (251 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (244 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 91 casos propios contra Vim (marcas, `gv`, deshacer, `.`, visual, ex, edición después). Un hallazgo para arreglar: con una marca combinante tras el signo («a.\u0301») el motor ponía un espacio y Vim dos; arreglado con sus casos en la prueba. Fuera del diff: el motor no tiene `:execute` (`:exe "normal J"` no hace nada).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (las marcas combinantes); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, security-review (nada que cambiar): el cambio es una función pura del motor, sin red, cuentas ni HTML. Saltadas: error-handling (sin red ni recarga) y plain-language (no agrega textos).
- Issues: Refs #207
- PR: #471
- Siguiente: VIM (#207): `ZZ` dentro de un `:normal` en un `:g` (Vim corta con E32). Después, `gn` al final de un `:normal` en un `:g` y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 316 · ISSUE · 2026-12-30
- Qué: `ZZ` es un error, como en Vim con el texto del ejercicio (un buffer cambiado y sin nombre: `ZZ` es `:x` y da E32). Como todo `emsg`, corta lo que sigue en la macro o el `:normal` y, dentro de un `:g`, el `:g`. Tecleado, lo que sigue corre. `Z` con otra tecla que no sea `Z` ni `Q` solo suena. El motor dejaba el mensaje y seguía: `:g/o/norm ZZ` sobre «uno»…«seis» terminaba en [4,0] y Vim en [0,0]; `qaZZjq2@a` terminaba en [3,0] y Vim en [1,0].
- Por qué: el «Siguiente» del Loop 315 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7225`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:g/o/norm ZZ<CR>` → `"cursor": [0, 0]`; `:2,4norm xZZx<CR>` → `"texto": "uno\nos\nres\nuatro\ncinco\nseis"`, `"cursor": [3, 0]`; `:g/o/norm Zx<CR>` → `"cursor": [4, 0]`).
  - La prueba nueva («ZZ es un error (E32…», 18 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `qaZZjq2@a`: 3 contra 1) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4475.
  - Batería al azar contra Vim (700 casos: `ZZ`, `2ZZ`, `"aZZ`, `Zx`, `Zj` con `x`, `dd`, `p`, `u`, `A…` en `:g`, `:normal` con y sin rango, macros, `@:`): distintos en dev → rama 86 → 0, 86 arreglados, 0 nuevos.
  - Puerta: `verificar: VERDE (144 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 117 casos propios contra Vim (105 comparables coinciden; dev fallaba 44; los otros 12 son `ZQ`, que cierra Vim). Sin hallazgos que bloqueen. Dos menores sin arreglar: `ZQ` no corta nada en el motor (no se puede comparar: Vim sale) y el mensaje de `ZZ` y `ZQ` está escrito dos veces.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, performance-optimization (nada que cambiar): el cambio es una rama más de un `switch`, sin bucles ni red, y corta antes un `:g`. Saltadas: click-path-audit (no toca pantallas) y accessibility-engineering (sin pantalla).
- Issues: Refs #207
- PR: #472
- Siguiente: VIM (#207): `gn` al final de un `:normal` en un `:g`. Después, el cursor de `u` tras `:t` o `:co` hacia `$` (`1G:co2<CR>uu` sobre «ab cd», «(z»: Vim [0,0], motor [1,0]).

## Loop 317 · ISSUE · 2026-12-30
- Qué: un `:normal` que termina en visual deja la selección abierta, como `ex_normal` de Vim: `/o<CR>:norm gn<CR>d` borra lo encontrado, y en `:g/o/norm gn` cada `gn` la estira hasta lo siguiente. Solo una cuenta a medias (`:2norm v2`) lee el Esc que la cierra; una búsqueda a medias vuelve al visual. Antes el motor la cerraba siempre.
  - `:normal` y `:g` llevan el cursor a la columna 0 sin pedir la columna deseada (`w_set_curswant`): `/o<CR>:2norm j` llega a la columna 2 (Vim [2,2], motor [2,0]). Si un comando la dejó por recalcular, se toma de donde quedó el cursor (`:%norm gnd<CR>k`); terminar un `:normal` y abrir la línea de `:` la resuelven (`wantPending`, `wantHere`, `toLineStart`).
  - `:normal` salta los blancos antes de las teclas (`:norm  x`) y sin teclas es E471, que corta la macro o el `:g`.
- Por qué: el «Siguiente» del Loop 316 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7226`.
  - Lo esperado sale de `loop.py vim` (p. ej. `/o<CR>:g/o/norm gn<CR>x` → `"texto": "un\nseis"`, `"cursor": [0, 1]`; `/o<CR>:norm gn<CR>` → `"modo": "visual"`).
  - La prueba nueva («un :normal que termina en visual deja la selección abierta…», 27 casos) falla con el `engine.ts` de `dev` (`AssertionError`: «visual» contra «normal») y pasa con el cambio. `npx vitest run src/vim/`: pasan 4476. Mutaciones (sin cada una de las seis piezas): falla.
  - Baterías al azar contra Vim (distintos en dev → rama, nuevos): `:normal` y `:g` con visual y columna deseada 3000 (873 → 40, 0), columna deseada 2500 (814 → 134, 0; lo que queda es `<C-d>` y `>`, no comparables), macros, `|` y anidados 2500 (875 → 3, 0).
  - Puerta: `verificar: VERDE (125 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 410 casos propios contra Vim (bloque, `gv`, deshacer, `.`, macros, `<C-o>`, cuentas, registros): 0 regresiones, 164 arreglados. Sin hallazgos que bloqueen. Uno menor, ya en dev: `:norm!x` y `:norm|x` (sin blanco) no corren en el motor y en Vim sí.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento no (la columna deseada perezosa y la cuenta a medias salieron de las baterías); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, auth-and-authorization (nada que cambiar): el cambio es del motor, sin cuentas ni permisos. Saltadas: migration-safety (sin datos guardados) y teach (no toca lecciones).
- Issues: Refs #207
- PR: #473
- Siguiente: VIM (#207): `:norm!x` y `:norm|x` sin blanco tras el nombre (Vim corre `x`). Después, el cursor de `u` tras `:t` o `:co` hacia `$` (`1G:co2<CR>uu` sobre «ab cd», «(z»: Vim [0,0], motor [1,0]).

## Loop 318 · ISSUE · 2026-12-30
- Qué: `:normal` no pide un blanco tras su nombre, como `find_ex_command` de Vim: el nombre termina en la primera no letra, así que `:norm!x`, `:norm|x` (va a la columna 0 y borra), `:norma x` y `:2norm1x` corren sus teclas, y `:normaa` o `:normX` siguen sin ser comandos (E492). El motor pedía un blanco tras el nombre o el `!` y daba el resto por un comando desconocido. `splitBar` también deja la línea entera a un `:normal` pegado (`:norm|x|x`).
- Por qué: el «Siguiente» del Loop 317 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7227`.
  - Lo esperado sale de `loop.py vim` (p. ej. `3l:norm|x<CR>` sobre «uno»… → `"texto": "no\ndos…"`, `"cursor": [0, 0]`; `qa:normaa x<CR>jq@a` → `"cursor": [1, 0]`).
  - La prueba nueva («:normal no pide un blanco tras su nombre…», 19 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `3l:norm!x<CR>`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4477.
  - Batería al azar contra Vim (1500 casos de nombres, `!`, separadores, rangos, `:g`/`:v`, macros, `u`, `.`; quedan 970 comparables al sacar `<Tab>`, que en Vim completa, y `:nor`, que es `:noremap`): distintos en dev → rama 184 → 1, 183 arreglados, 0 nuevos. El que queda ya estaba en dev: un `:g` sin coincidencias corta la macro en el motor y en Vim no.
  - Puerta: `verificar: VERDE (126 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (125 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 234 casos propios contra Vim: 0 regresiones. Un hallazgo menor, arreglado: la fila `:norm!!x` pasaba también en dev; ahora va dentro de una macro (dev [1,0], Vim [2,0]). Fuera del diff, ya en dev: `:gl`/`:glob` no son `:global`, `::norm x` no salta los `:` de más, sin `:silent` ni `:execute`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (a medias): su tabla de bordes guió la batería, pero es de caza sin arreglo y el cambio ya estaba dado. Saltada: motion-foundations (sin animación).
- Issues: Refs #207
- PR: #474
- Siguiente: VIM (#207): un `:g` sin coincidencias no es un error en Vim (`qa:g/z/d<CR>jq@a`: Vim [2,0]) y el motor corta la macro. Después, `:gl`/`:glob` como `:global`, y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 319 · ISSUE · 2026-12-30
- Qué: un `:g` sin líneas marcadas (o un `:v`/`:g!` cuyo patrón está en todas) avisa pero no es un error, como `ex_global` de Vim (`smsg`, no `emsg`): no corta la macro, el `:normal` ni lo que sigue. `qa:g/z/d<CR>jq@a` baja dos líneas. El aviso de `:v` dice «El patrón está en todas las líneas: …» en vez de «Patrón no encontrado».
- Por qué: el «Siguiente» del Loop 318 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7228`.
  - Lo esperado sale de `loop.py vim` (p. ej. `qa:g/z/d<CR>jq@a` sobre «a», «b», «c» → `"cursor": [2, 0]`; `qa:g/z/d|norm x<CR>jxq@a` → `"texto": "a\n\n\nd"`).
  - La prueba nueva («un :g sin líneas marcadas lo dice, pero no es un error…», 13 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `qa:g/z/d<CR>jq@a`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4478.
  - Batería al azar contra Vim (900 casos de `:g`, `:v`, `:g!` con rangos, macros, cuentas, `u`, `n`, ``` `` ```): distintos en dev → rama 127 → 0, sin nuevos.
  - Puerta: `verificar: VERDE (136 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 51 casos contra Vim: 0 regresiones, 10 arreglados. Sin hallazgos en el diff. Uno menor, ya en dev: `:g//d` o `:g/` sin búsqueda anterior sale en silencio y Vim da E35, que corta la macro.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, plain-language (sirvió): el aviso nuevo de `:v` lleva verbo. Saltadas: design-critique (no toca pantallas) y typescript-patterns (tres líneas, sin tipos ni módulos nuevos).
- Issues: Refs #207
- PR: #476
- Siguiente: VIM (#207): `:g//d` o `:g/` sin búsqueda anterior es E35 en Vim y corta la macro (`qa:g//d<CR>jq@a` sobre «ab», «cd», «ef»: Vim [1,0], motor [2,0]). Después, `:gl`/`:glob` como `:global`, y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 320 · ISSUE · 2026-12-30
- Qué: un `:g` (o `:v`, `:g!`) con el patrón vacío y sin una búsqueda anterior es E35, como `ex_global` de Vim (`emsg`): corta la macro, el `|` de adentro y el resto de un `:normal`. `qa:g//d<CR>jq@a` sobre «ab», «cd», «ef» queda en [1,0]; el motor salía en silencio y la macro seguía. El aviso es «No hay una búsqueda anterior», el mismo de `n` y `gn`. Con una búsqueda anterior (un `/` o el patrón del `:g` de afuera) la toma, como antes.
- Por qué: el «Siguiente» del Loop 319 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7402`.
  - Lo esperado sale de `loop.py vim` (p. ej. `qa:g//d<CR>jq@a` → `"cursor": [1, 0]`; `qa:g//d|norm x<CR>jxq@a` → `"texto": "ab\nd\nef"`; `qa:g/./g//d<CR>jxq@a` → `"texto": ""`).
  - La prueba nueva («un :g sin patrón y sin una búsqueda anterior es E35…», 12 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `qa:g//d<CR>jq@a`: 2 contra 1) y pasa con el cambio.
  - Batería al azar contra Vim (580 casos de `:g//`, `:g/`, `:v//`, `:g!//`, `:s//`, anidados, rangos, macros, `:normal`, `u`, `n`): distintos en dev → rama 64 → 0, 0 nuevos.
  - Puerta: `verificar: VERDE (131 s)` con `PUERTA VERDE · sello guardado`; tras la revisión, `verificar: VERDE (128 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), 55 casos propios contra Vim: 9 arreglados, 0 regresiones. Un hallazgo menor, arreglado: el aviso llevaba el código `E35:`, único mensaje del editor con código de Vim.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, security-review (nada que cambiar): el aviso nuevo es fijo y el patrón sigue pasando por `compilePattern`. Saltada: postgres-patterns (motor de Vim, sin base de datos).
- Issues: Refs #207
- PR: #483
- Siguiente: VIM (#207): `:gl`/`:glob` como `:global`. Después, el cursor de `u` tras `:t` o `:co` hacia `$` (`1G:co2<CR>uu` sobre «ab cd», «(z»: Vim [0,0], motor [1,0]).

## Loop 321 · ISSUE · 2026-12-30
- Qué: `:g` se abrevia como en la tabla de Vim, `:g[lobal]` con `!` y `:v[global]` sin `!`. El nombre termina en la primera no letra, como en `find_ex_command`. `:gl/ab/d`, `:glob`, `:globa`, `:gl!`, `:vg` y `:vglobal` corren, y como en `do_one_cmd` los blancos que siguen al nombre se saltan: `:g /ab/d` y `:v /ab/d` corren. `:vlobal`, `:globall`, `:g!lobal`, `:v!` y una `\` como separador dan error y cortan la macro. El `!` que sigue al nombre es siempre el del comando, nunca el separador. `splitBar` le deja la línea entera a esos nombres (`:gl/ab/s/b/X/|s/a/Y/`).
- Por qué: el «Siguiente» del Loop 320 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7403`.
  - Lo esperado sale de `loop.py vim`. Por ejemplo, `:gl/ab/d<CR>` sobre «ab», «cd», «ab», «ef» da `"texto": "cd\nef"` y `"cursor": [1, 0]`, y `qa:vlobal/ab/d<CR>jq@a` deja el texto como estaba, en [1, 0].
  - La prueba nueva («:g se puede abreviar como en Vim…», 25 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `:gl/ab/d<CR>`) y pasa con el cambio. Con `npx vitest run src/vim/` pasan 4480.
  - Batería al azar contra Vim, de 600 casos: nombres, `!`, separadores, blancos, rangos, macros, `u`, `@:` y `:normal`. Quedan 442 comparables al sacar `<Tab>`, que en Vim completa. Los distintos bajan de 195 en dev a 1 en la rama, sin ninguno nuevo de verdad: el que queda es `:g!/norm/ x` (`:x` sale de Vim y no se puede comparar). Una primera vuelta encontró que `\` servía de separador (`:globa!\w!d`), que en Vim es E10, y se arregló.
  - Puerta: `verificar: VERDE (133 s)` con `PUERTA VERDE · sello guardado`. Tras la revisión, `verificar: VERDE (128 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 314 casos propios contra Vim: 0 regresiones y 60 arreglados. Encontró un hallazgo menor, ya arreglado: un caso de la prueba estaba repetido. Fuera del diff, ya en dev: un dígito o `_` no sirve de separador (`:g1ab1d`), `:g\/d` y `:g\&d` no toman la última búsqueda, y falta `:goto`.
- Modelos: contexto, puerta y cierre: comando. ISSUE: la sesión (opus) · high, no al primer intento (el `!` como separador y la `\` salieron de las baterías). Revisión: subagente (opus) · high.
- Skills: iteracion y test-driven-development. De turno, product-lens (a medias): su ICE puso por delante el blanco de `:g /x/` frente a `:gl`, y la batería lo confirmó, pero es de producto y el cambio ya estaba dado.
- Issues: Refs #207
- PR: #484
- Siguiente: VIM (#207): un dígito o `_` como separador de `:g` (`:g1ab1d` sobre «ab», «cd», «ab»…: Vim borra las «ab»), y `:g\/d` / `:g\&d` con la última búsqueda. Después, el cursor de `u` tras `:t` o `:co` hacia `$` (`1G:co2<CR>uu` sobre «ab cd», «(z»: Vim [0,0], motor [1,0]).

## Loop 322 · ISSUE · 2026-12-31
- Qué: como `check_regexp_delim` de Vim, solo una letra no separa el patrón de un `:g`: un dígito o un `_` sí (`:g1ab1d`, `:g_ab_d` borran las «ab»). Como `ex_global`, `:g\/` y `:g\?` toman la última búsqueda (`RE_SEARCH`: `/`, `?`, `*`, `#`, `n`, una dirección con patrón o un `:g`, no un `:s`) y `:g\&` la última sustitución (`RE_SUBST`: un `:s` o un `:g`). Sin ese patrón es un error que corta la macro. El motor guarda los dos aparte de `lastSearch`, que sigue siendo el último patrón usado (`//`).
- Por qué: el «Siguiente» del Loop 321 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7404`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:g1ab1d<CR>` sobre «ab», «cd», «ab», «ef» → `"texto": "cd\nef"`, `"cursor": [1, 0]`; `/cd<CR>:1s/ab/Q/<CR>:g\/d<CR>` → `"texto": "Q\nab\nef"`; `:s/ab/X/<CR>:g\/d<CR>` no cambia nada).
  - La prueba nueva («:g toma un dígito o un _ por separador, y \/, \? y \& reusan…», 35 casos) falla con el `engine.ts` de `dev` (`AssertionError` en `:g1ab1d<CR>`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4481.
  - Batería al azar contra Vim (1499 casos de separadores, `\/`, `\?`, `\&`, `\x`, búsquedas y sustituciones previas, macros, `u`, `n`): distintos en dev → rama 567 → 86. Ninguno de los 86 es de esta rama: son `:p` y `:s_a_X_` (con `_` por separador), que el motor no tiene, y el cursor de `u` tras `:t`. Cinco solo coincidían en dev porque los dos daban error.
  - Puerta: `verificar: ROJO (frontend: tests)`, con `rojo de carga: los 1 pasan aislados (src/screens/Workshops.test.tsx)` y `PUERTA VERDE · sello guardado`. Tras la revisión, `verificar: VERDE (129 s)`. Sin e2e: el cambio no se ve fuera del motor. Rojo de carga: `src/screens/Workshops.test.tsx` pasa aislado.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con su propio arnés contra Vim. Un hallazgo arreglado: `n`, `N`, `/<CR>` y `?<CR>` no dejaban su patrón como la última búsqueda (`:s/ab/X/<CR>n:g\/d<CR>`: Vim borra la «ab»). Fuera del diff, ya en dev: `:s` con la bandera `r` y patrón propio usa la última búsqueda, y faltan `:~` y `:sm`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (lo de `n` salió en la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, testing-strategy (a medias): su lista de bordes y errores ordenó la prueba, lo demás es genérico.
- Issues: Refs #207
- PR: #485
- Siguiente: VIM (#207): `:s` con `_` por separador (`:s_a_X_`: Vim da «Xb») y `:p` (`:g/ab/p` deja el cursor en la última «ab»). Después, `:s///r` con patrón propio, y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 323 · ISSUE · 2026-12-31
- Qué: como `do_sub` de Vim, un `_` separa el patrón de un `:s` (`:s_a_X_` da «Xb»), y no lo separan una letra, un dígito (la cuenta), `|` ni `"`. `:s[ubstitute]` se abrevia hasta `:s`, también para repetir (`:su_a_X_`, `:sub`, `:su 2`), y los blancos tras el nombre se saltan (`:s /a/Z/`, `:s &` con `&` por separador). `splitBar` reconoce las mismas formas: un `|` dentro de su patrón o su reemplazo es una letra más (`:%s_|_-_g`). `:s"a"X"` ya no sustituye con `"` por separador.
- Por qué: el «Siguiente» del Loop 322 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7405`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:s_a_X_<CR>` sobre «ab», «cd», «ab» → `"texto": "Xb\ncd\nab"`, `"cursor": [0, 0]`; `:s/b/Q/g<CR>j:sub<CR>` sobre tres «ab» → `"texto": "aQ\naQ\nab"`). Los 31 casos de la prueba coinciden con Vim.
  - La prueba nueva («:s toma un _ por separador, se abrevia como en Vim…») falla con el `engine.ts` de `dev` (`AssertionError` en `:s_a_X_<CR>`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4482.
  - Batería al azar contra Vim (437 casos comparables de nombres, abreviaturas, blancos, separadores, banderas, cuentas, rangos, macros, `u`, `g&`, `:&&`, `@:`): distintos en dev → rama 114 → 11. Ninguno de los 11 es de esta rama: un `\_` en el patrón (inválido en Vim) seguido de `g&` falla igual con `/` por separador, y `:s"…` y `:sub"…`, que en Vim repiten la última sustitución.
  - Puerta: `verificar: VERDE (136 s)` con `PUERTA VERDE · sello guardado`. Tras la revisión, `verificar: VERDE (133 s)`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con su propio arnés contra Vim (101 casos). Un hallazgo que bloqueaba, arreglado: `splitBar` seguía con el nombre y los separadores viejos y cortaba en el `|` del patrón (`:s_a|b_X_`). Dos menores, arreglados: el comentario de `:s"a"X"` decía que no cambia nada, y dos casos de la prueba pasaban sin el cambio. Fuera del diff, ya en dev: `:s"…` no repite, `:s&…` (con `&` pegado) no usa `&` de separador en `splitBar`, y `:s\/Z/` y `:s\&Z&` siguen mal.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (lo de `splitBar` salió en la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling (a medias): comprobó que ningún separador rechazado falla en silencio, lo demás no aplica. Saltadas: make-interfaces-feel-better y accessibility-engineering (sin pantalla).
- Issues: Refs #207
- PR: #486
- Siguiente: VIM (#207): `:s"…` y `:s g"…` repiten la última sustitución (el `"` es un comentario), y `:s&|…` con `&` por separador en `splitBar`. Después, `:p` (`:g/ab/p` deja el cursor en la última «ab»), `:s///r` con patrón propio y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 324 · ISSUE · 2026-12-31
- Qué: como `do_sub` de Vim, en `:s` un `"` después de las opciones y la cuenta empieza un comentario que se queda con el resto de la línea, `|` incluido. `:s"…`, `:s g"…`, `:sub"…`, `:s 2"…` y `:&&"…` repiten la última sustitución, y `:s/a/X/"…` o `:s/a/X/g 2"…` la hacen. Lo que sigue al `"` no corre (`:s/a/X/ "c|s/a/Y/`). En el reemplazo, `"` sigue siendo una letra. `splitBar` toma `&` de separador como el motor: un `|` en su patrón o su reemplazo es una letra más (`:s&a|&Q&`). Solo `:s` lleva una opción pegada: `:substituteg` y `:substitutegi` ya no repiten.
- Por qué: el «Siguiente» del Loop 323 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7406`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:s/a/X/<CR>j:s"c<CR>` sobre «aa», «aa», «a|b» → `"texto": "Xa\nXa\na|b"`, `"cursor": [1, 0]`; `jj:s&|&Q&<CR>` → `"texto": "aa\naa\naQb"`). Los 32 casos de la prueba coinciden con Vim.
  - La prueba nueva («en :s, un " empieza un comentario…») falla con el `engine.ts` de `dev` (`AssertionError` en `:s/a/X/<CR>j:s"c<CR>`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4483.
  - Batería al azar contra Vim (600 casos de nombres, separadores, `"`, `|`, opciones, cuentas, rangos, macros, `u`, `@:`): distintos en dev → rama 132 → 5, ninguno nuevo. La primera vuelta dio uno nuevo, `:substituteg"c`, y se arregló junto con `:substitutegi`. Los 5 que quedan son `|` de separador (Vim queda en la línea de comandos) y `:si"`.
  - Puerta: `verificar: VERDE (171 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 110 casos propios contra Vim y contra dev: 0 regresiones, 66 arreglados. Un hallazgo menor, ya en dev: `:si"c` no repite (`EX_AGAIN` acepta la `i` pegada solo al final). Fuera del diff, ya en dev: `:sI`, `:sr`, `:sc` (pregunta), `:~"c` y `:sort"c`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (`:substituteg` salió en la batería); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, idempotency-and-side-effects (nada que cambiar): «¿y si corre dos veces?» se respondió con `@:` y `u` tras un `:s"…`, ya en la prueba. Saltadas: auth-and-authorization (sin cuentas) y teach (sin lección).
- Issues: Refs #207
- PR: #487
- Siguiente: VIM (#207): `:si`, `:sI`, `:sr` y `:sc` como `:s` con esa opción pegada, también con `"` (`:s/a/X/<CR>j:si"c<CR>`: Vim «Xa», «Xa»), y `:~`. Después, `:p` (`:g/ab/p`), `:s///r` con patrón propio y el cursor de `u` tras `:t` o `:co` hacia `$`.

## Loop 325 · ISSUE · 2026-12-31
- Qué: como `find_ex_command` de Vim, `:s` con una opción pegada repite la última sustitución con esa opción: `:sg`, `:sI`, `:si` (no `:sim`, `:sil` ni `:sig`), `:sr` (no `:sre`) y `:sc` (no `:scs` ni `:scr`), con más opciones, cuenta y un comentario `"` (`:si"c`, `:sI"c|s/b/Y/`). `:~` repite la última sustitución con la última búsqueda, como `:&` con `r`, con rango, opciones, `&`, cuenta y comentario. Entre `i` e `I` manda la última (`:siI` distingue mayúsculas).
- Por qué: el «Siguiente» del Loop 324 (VIM, #207), su primera parte. El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7407`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:s/A/X/<CR>j:si"c<CR>` sobre «aA», «aA», «ab» → `"texto": "aX\nXA\nab"`, `"cursor": [1, 0]`; `:s/a/X/<CR>/A<CR>:~<CR>` → `"texto": "XX\naA\nab"`). Los 44 casos de la prueba coinciden con Vim.
  - La prueba nueva («:sg, :si, :sI, :sr y :sc repiten…») falla con el `engine.ts` de `dev` (`AssertionError` en `:s/A/X/<CR>j:si"c<CR>`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4484. La primera vuelta falló en `:siI`, y se arregló.
  - Batería al azar contra Vim (400 casos de nombres con opciones, `:~`, `:&`, rangos, cuentas, `"`, `|`, `u`, `@:`): distintos en dev → rama 92 → 1, que no es de esta rama (`:2sn2`, que en Vim es `:snext`).
  - Puerta: `verificar: VERDE (282 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 90 casos propios contra Vim y el motor: un hallazgo menor, no arreglado. `:sc|i` en Vim no es `:s` (mira el `i` tras el `|` antes de cortar) y termina en `:insert`, que el motor no tiene; el motor ahora pregunta y sustituye. Queda en el «Siguiente».
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (`:siI` salió en la prueba); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, cazar-bugs (a medias): su contrato probado con entradas de borde ordenó la batería contra Vim; sembrar sin arreglar no calza con ISSUE. Saltada: tech-debt (el cambio es de una regla, no de código repetido).
- Issues: Refs #207
- PR: #488
- Siguiente: VIM (#207): `:p` (`:g/ab/p` deja el cursor en la última «ab»), `:s///r` con patrón propio y el cursor de `u` tras `:t` o `:co` hacia `$`. Después, `:sc|i` como en Vim (no es `:s`).

## Loop 326 · ISSUE · 2027-01-01
- Qué: como `ex_print` de Vim, `:p[rint]`, `:P[rint]`, `:nu[mber]`, `:#` y `:l[ist]` dejan el cursor en el primer no blanco de la última línea del rango, o de las `cuenta` líneas desde ella (recortadas al final), con las opciones `l`, `#` y `p`, sin cambiar el texto ni guardar un paso de deshacer, y fijan la marca de salto (no dentro de un `:g`). `:g/ab/p` deja el cursor en la última «ab». Un `"` tras ellos es un comentario que se queda con el `|`, un nombre con mayúscula sigue con cifras (`:P2` es `:P`, `:1,2Pri2` muestra 1,2), `:#!` es un comentario, no admiten `!` y `:n` sigue sin ser `:number`.
- Por qué: el «Siguiente» del Loop 325 (VIM, #207), su primera parte (`:p`). El parte daba ISSUE por #207.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7408`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:g/ab/p<CR>` sobre «  ab», «xab», «\tab c», «d» → `"cursor": [2, 1]`; `:1,2Pri2<CR>` → `"cursor": [1, 0]`; `:1p<CR>''` desde [4, 0] → `"cursor": [4, 0]`). Los casos de la prueba coinciden con Vim.
  - La prueba nueva («:p, :P, :nu, :# y :l dejan el cursor…») falla con el `engine.ts` de `dev` (`AssertionError` en `:g/ab/p<CR>`) y pasa con el cambio; sus casos de la marca de salto fallan con el primer commit de la rama y pasan con el segundo. `npx vitest run src/vim/`: pasan 4485.
  - Batería al azar contra Vim: 300 casos (nombres, rangos, cuentas, opciones, `!`, `"`, `|`, `:g`, `:v`, `u`) → 6 distintos (comentario con `|` y `:Pri2`), arreglados → 0; otros 400 (con `@:`, emojis, `P2`, `Pr3`) → 1 (`:#!`), arreglado → 0.
  - Puerta: `verificar: VERDE (159 s)` con `PUERTA VERDE · sello guardado`, en los dos commits. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 150 casos propios contra Vim y el motor: un hallazgo (no fijaban la marca de salto: `:1p<CR>''` volvía a [0, 2] y no a [4, 0]), arreglado con su prueba. Uno menor sin arreglar: `:1p\|s/^/X/` en Vim muestra la línea 1 y el motor lo toma como sobrante.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la batería sacó el comentario con `|` y `:Pri2`); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, ux-copy (nada que cambiar): los mensajes de error reusan los del motor. Saltadas: accessibility (sin pantalla ni teclado nuevo), product-lens (no cambia qué enseña una lección).
- Issues: Refs #207
- PR: #489
- Siguiente: VIM (#207): `:s///r` con patrón propio y el cursor de `u` tras `:t` o `:co` hacia `$`. Después, `:sc|i` como en Vim (no es `:s`) y `:p\|…` (la barra escapada tras `:p`).

## Loop 327 · ISSUE · 2027-01-01
- Qué: como `do_sub` de Vim, la opción `r` de `:s` solo elige el patrón al repetir (`:&r`, `:sr`, `:~`): `:s/b/X/r` usa «b», que queda como última búsqueda y última sustitución (`n`, `:&&` y `:~` después la siguen). Como `u_undoredo`, deshacer líneas que `:t`, `:co` o `:put` pusieron después de la última deja el cursor en la última y, si el de antes estaba justo encima, vuelve a él con su columna; si no, al primer no blanco de la última.
- Por qué: el «Siguiente» del Loop 326 (VIM, #207), su primera parte. El parte daba ISSUE por #207. Turno de la rotación, relevo de la cuenta chatgpt-glock.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7409`.
  - Lo esperado sale de `loop.py vim` (p. ej. `/a<CR>:s/b/X/r<CR>` sobre «ab», «ab» → `"texto": "ab\naX"`, `"cursor": [1, 0]`; `:1t$<CR>u` desde [2, 2] sobre «a», «bb», «ccc», «  d» → `"cursor": [2, 2]`, desde [0, 0] → `"cursor": [3, 2]`). Los 17 casos de la prueba coinciden con Vim.
  - La prueba nueva («:s///r con su propio patrón…») falla con el `engine.ts` de `dev` (`AssertionError`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4486.
  - Batería al azar contra Vim (600 casos de `:s` con `r`, búsquedas, `:t`, `:co`, `:m`, `u`, `<C-r>`, `g&`, `@:`): distintos en dev → rama 153 → 0. Otras de `:t`/`:put` con `u` (690 casos): 140 → 0.
  - Puerta: `verificar: VERDE (172 s)` con `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con 5.960 casos propios contra Vim: la rama difiere en 51, todos ya en dev (dev falla 1.159), sin regresiones reales. Dos menores, fuera del diff: `:s/b/X/ g` (espacio antes de las opciones) en Vim es E488 y el motor sustituye; `:s/b/X/r&` en Vim guarda el reemplazo aunque falle.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, error-handling (nada que cambiar): no hay caminos de error nuevos. Saltadas: query-discipline (sin consultas), security-review (sin entrada nueva).
- Issues: Refs #207
- PR: #490
- Siguiente: VIM (#207): `:s/b/X/ g` da E488 como en Vim (un espacio antes de las opciones), y `:s/b/X/r&` guarda el reemplazo aunque falle. Después, `:sc|i` como en Vim (no es `:s`) y `:p\|…`.

## Loop 328 · ISSUE · 2027-01-01
- Qué: como `do_sub` de Vim, las opciones de un `:s` nuevo van pegadas a la última barra: `:s/b/X/ g` es E488 y no cambia nada (al repetir, `:& g`, el espacio se salta); tras el espacio solo caben la cuenta, `"` o el final. Un `:s` que falla en sus opciones o su cuenta deja su reemplazo y las opciones que leyó para `:&&` y `:~`, con el patrón de antes (o el de un `:g`); la última búsqueda y el `~` no cambian. El `~` se lee después de unir con `:s/\n//` y de compilar el patrón. `:s z` falla sin guardar nada (E146).
- Por qué: el «Siguiente» del Loop 327 (VIM, #207), su primera parte. El parte daba ISSUE por #207. Turno de la rotación.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7410`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:s/b/X/ g<CR>` sobre «ab», «ab» → `"texto": "ab\nab"`; `:s/a/Y/g<CR>u:s/a/X/ g<CR>j:&&<CR>` sobre «aa», «aa» → `"texto": "aa\nXa"`; `:s/b/Y/<CR>u:s/\(/X/<CR>:s/a/~/<CR>` → `"texto": "Yb\nab"`; `:s/a/Y/g<CR>u:s z<CR>j:&&<CR>` → `"texto": "aa\nYY"`). Los 31 casos de la prueba coinciden con Vim.
  - La prueba nueva («:s con las opciones tras un espacio es un error…») falla con el `engine.ts` de `dev` (`AssertionError`) y pasa con el cambio; sus casos de `:s z` fallan con el primer commit y pasan con el segundo. `npx vitest run src/vim/`: pasan 4487.
  - Baterías al azar contra Vim, 500 casos cada una: dev 113, 107 y 71 distintos → rama 0, 1 y 4, ninguna regresión (lo que queda también falla en dev: `e` con cuenta 0 y el cursor de `:s/\n//" c`).
  - Puerta: `verificar: VERDE (165 s)` y `verificar: VERDE (164 s)`, con `PUERTA VERDE · sello guardado` en los dos commits. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con unos 8.100 casos contra Vim: un hallazgo (`:s z` borraba las opciones de `:&&`; en Vim es E146 y no guarda nada), arreglado con su prueba. Cuatro menores que ya estaban en dev: `:& 2z` no llega a `runSubstitute`, con `e` una cuenta 0 no es error, un patrón que no compila queda como última búsqueda en Vim, y `:s/\n// ` con un espacio no une como Vim.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la batería sacó el `~` escrito antes de fallar y el patrón de `:g`); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, click-path-audit (sirvió): seguir qué estado escribe cada salida de error de `runSubstitute` encontró el `~` escrito antes del patrón inválido y de la unión con `:s/\n//`.
- Issues: Refs #207
- PR: #491
- Siguiente: VIM (#207): con `e`, una cuenta 0 no es error en `:s` (guarda patrón, búsqueda y `~`, y sigue tras el `|`); un patrón que no compila queda como última búsqueda (`save_re_pat` antes de `vim_regcomp`); `:& 2z` pierde las opciones como en Vim. Después, `:sc|i` como en Vim y `:p\|…`.

## Loop 329 · ISSUE · 2027-01-02
- Qué: como `do_sub` de Vim, cada `e` de `:s` da vuelta el aviso (`ee` vuelve a avisar, `eee` no), y con él una cuenta 0 (también `00`) no es E939: el rango queda vacío, no cambia nada y lo que sigue al `|` corre, pero el patrón, la última búsqueda, el historial y el `~` se guardan. Como `search_regcomp`, el patrón de un `:s` queda en el historial y como última búsqueda antes de compilarlo: tras uno que no compila, `n` lo vuelve a usar y falla.
- Por qué: el «Siguiente» del Loop 328 (VIM, #207), sus dos primeras partes. El parte daba ISSUE por #207. Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7411`.
  - Lo esperado sale de `loop.py vim` (p. ej. `:s/b/X/e 0|s/a/Y/<CR>` sobre «ab», «ab», «ab» → `"texto": "Yb\nab\nab"`; `:s/z/X/ee|s/a/Y/<CR>` → `"texto": "ab\nab"`; `/b<CR>gg:s/\(/X/<CR>n` → `"cursor": [0, 0]`; `:s/b/Q/<CR>u:s/a/Z~/e 0<CR>:3s/a/~/<CR>` → `"texto": "ab\nab\nZQb"`). Los 23 casos de la prueba coinciden con Vim.
  - La prueba nueva («:s con `e` y una cuenta 0 no es error…») falla con el `engine.ts` de `dev` (`AssertionError`) y pasa con el cambio. `npx vitest run src/vim/`: pasan 4488.
  - Baterías al azar contra Vim, 500 casos cada una: coinciden dev 405, 379 y 397 → rama 475, 469 y 477; sus 3 «regresiones» eran aciertos casuales de dev (historial de `/` tras un `:s` dentro de un `:g`).
  - Puerta: `verificar: VERDE (153 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: el cambio no se ve fuera del motor.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): sin hallazgos que arreglar; en 2000 casos al azar, 91 arreglados y ninguno peor. Uno que ya estaba en dev: dentro de una misma línea de comandos (`:g/p/s/q/…` o `:s/…|s/…`) Vim reemplaza en el historial el patrón anterior por el nuevo y el motor guarda los dos (`/a<CR>:s/z/X/e|s/q/Y/e<CR>gg/<Up><Up><CR>` sobre «xy», «z», «a», «q»: Vim [2,0], motor [1,0]).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development; de turno, code-simplification (sirvió poco): mirar el diff no dejó nada que simplificar; saltadas plain-language y motion-foundations (no calzaban).
- Issues: Refs #207
- PR: #502
- Siguiente: VIM (#207): dentro de una misma línea de comandos, un patrón nuevo reemplaza en el historial de búsquedas al anterior de esa línea (¿`last_maptick` de `add_to_history`? comprobarlo); `:& 2z` pierde las opciones como en Vim. Después, `:sc|i` como en Vim y `:p\|…`.

## Loop 330 · ISSUE · 2027-01-02
- Qué: tanda 1 de #492. En Linux y en HTML y CSS, cada nivel normal pasa de 7 a 12 ejercicios y cada jefe de 8 a 10: 68 nuevos, casi todos de producir (input, fix, bug, order, y 6 choice). Van después de los que había y antes de la trampa, así que ningún id ni clave del repaso cambia. README: 8435 ejercicios y 3496 en computación.
- Por qué: el parte daba ISSUE con 9 pedidos; #492 es el primero del orden de la tanda. Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7411`.
  - Linux en bash: `chmod` 644, 744, `u=rwx,go=r`, `o-r` y 750 (grupo `r-x`); `du -h` imprime una línea por carpeta y `du -sh`, `-d 0` y `--max-depth=0` una sola; las formas de `kill` con TERM terminan el proceso (143); `command -v` y `-V`; `chown … -R` con las opciones al final; `set -e` se detiene en el `not found` (127); los siete `ps` aceptados muestran `PPID` y `ps aux` no; `journalctl -n 100`, `-n100`, `--lines 100` y `--lines=100` se aceptan. Los scripts de bug y fix pasan shellcheck 0.12 (en un venv temporal). `ping`, `ufw`, `apk` y `ssh-copy-id` no están en la máquina: sus respuestas son las formas documentadas, sin correrlas (por eso `ping 8.8.8.8 -c 5` no se acepta).
  - HTML y CSS en Chromium con Playwright: el `<em>` sin cerrar vuelve a abrirse en el `<p>` siguiente; `var(marca)` deja el color en negro; `label for` enfoca solo con el `id` igual; anchos 230, 340 y 300 px; `width: 50%` es 300 en 600; flex en columna con `align-items` centra a lo ancho; `display: flex` ignora `grid-template-columns`; `auto-fit` con `minmax(200px, 1fr)` da 3 columnas en 700 px; `240px auto` da 240 y 560; `.menu li a` pinta solo el menú; GET deja `?pan=hallulla` en la dirección y `required` no envía; con `Page.setFontSizes` en 24, `rem` crece y `px` no.
  - Un script revisó que ninguna respuesta completa de un ejercicio nuevo esté en su lección, que cada bug y fix deje una línea no vacía sin lineFeedback y que cada fix nuevo vaya después de un bug.
  - `npx vitest run src/content src/core/budget.test.ts src/ui/Markdown.content.test.tsx`: 264 pasan. Puerta: `verificar: VERDE (168 s)` y, tras la revisión e integrar `origin/dev` (#502), `verificar: VERDE (221 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): dos fix que también se arreglaban cambiando otra línea (deploy.sh, `enable --now`); lineFeedback en todas las líneas menos la respuesta en 17 de 20 bug y fix (la delataba por descarte) y tres que apuntaban a la mala; lecciones con la respuesta exacta (`du -sh /var/log`, `cat /proc/uptime`, `chown -R ana:equipo`, `ping -c 3 1.1.1.1`, `ssh-keygen -t ed25519`, `required`, `label for="correo"`, `charset`, `box-sizing`, `command -v git`); fix sin un bug de su idea antes; antropomorfismo; answers que faltaban y `ufw allow 22`, que abre TCP y UDP. Todo arreglado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, saltadas auth-and-authorization, migration-safety y cazar-bugs (no calzaban con un cambio de semillas).
- Issues: Refs #492
- PR: #503
- Siguiente: ISSUE (#492): tanda 2, PostgreSQL y Node.js, con las reglas de esta revisión desde el principio.

## Loop 331 · ISSUE · 2027-01-02
- Qué: tanda 1 de #493: en Django, los niveles normales de «Primeros pasos» y «Los datos» pasan de 7 a 12 ejercicios y sus jefes de 8 a 10 (34 nuevos, casi todos de producir: input, bug, fix y order, con su feedback o lineFeedback), después de los que había y sin cambiar ningún id. La lección de «Relaciones» dice cómo se llama el camino de vuelta sin `related_name`, y el input de `icontains` dice que `contains` depende de la base. README: 8469 ejercicios.
- Por qué: #493 del dueño, su primera tanda; el parte daba ISSUE y #492 lo tenía la otra corrida (par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 7412, backend: tests: 404`.
  - Cada error de una consigna y cada respuesta de un fix se corrió en Django 6.1.3 (`backend/.venv`, proyecto temporal con `manage.py shell`, `check` y `makemigrations --dry-run`): `No module named 'panesdjango'` sin la coma, `Unknown command: 'createapp'`, `lista() takes 0 positional arguments but 1 was given`, `'str' object has no attribute 'get'`, `Invalid block tag on line 5: 'endblock', expected 'empty' or 'endfor'` y `on line 3: 'end'`, `TemplateDoesNotExist` de un `render` sin `request`, la tabla sin `precio` cuando faltan los paréntesis, `unexpected keyword argument 'max_lenght'`, `'QuerySet' object has no attribute 'nombre'`, `MultipleObjectsReturned`, `Invalid field name(s) given in select_related: 'pedidos'`, `prefetch_related` en 2 consultas, N+1 con 4 consultas y 1 con `select_related`, `ProtectedError`, `db_default=0`, `pedidos.apps.PedidosConfig`, `reverse_lazy`, `contains` que en SQLite encuentra «Queso» con «queso» y `str(query)` con el valor sin comillas.
  - Un script revisó que ninguna respuesta (ni su lado derecho) esté tal cual en la lección, salvo `{% endfor %}` y `def __str__(self):`, que son la sintaxis misma, y que cada bug y fix deje una línea no vacía sin lineFeedback.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 270 pasan. Puerta: `verificar: VERDE (146 s)`, `verificar: VERDE (220 s)` y, tras la revisión e integrar `origin/dev` (#503), `verificar: VERDE (171 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con los 34 ejercicios corridos en Django 6.1.3, todos exactos: respuestas cuyo lado derecho estaba en la lección (`reverse`, `filter(precio__lt=1000)`, `prefetch_related("panes")`, `"panes",`, `panes.query`, `__str__`), cuatro lineFeedback que apuntaban a la línea mala (uno con antropomorfismo), answers que faltaban (`db_default`, la clase de `apps.py`, `models.Count`, `reverse_lazy`, `pk: int`), `pan_set` sin enseñar en la lección, `contains` en SQLite, consignas que daban por hecho `related_name` y «casi SQL» de `query`. Todo arreglado. Sin mover: dos fix (devolver un `str`, `max_lenght`) siguen tras un bug de su nivel pero no de su misma idea exacta.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, teach (sirvió poco): revisar que cada ejercicio nuevo se apoye en lo que la lección ya enseñó encontró `pan_set`. Saltada: design-critique (sin pantalla).
- Issues: Refs #493
- PR: #504
- Siguiente: ISSUE (#493): tanda 2, Django «Formularios y usuarios» y «API, pruebas y producción», con las reglas de esta revisión desde el principio (también el lado derecho de cada respuesta fuera de la lección).

## Loop 332 · ISSUE · 2027-01-02
- Qué: tanda 2 de #492. En PostgreSQL y en Node.js, cada nivel normal pasa de 7 a 12 ejercicios y cada jefe de 8 a 10: 68 nuevos, casi todos de producir (input, bug, fix y order, y 8 choice), cada bug y fix con su lineFeedback y cada choice con su feedback. Van después de los que había y antes de la trampa, así que ningún id ni clave del repaso cambia. Las lecciones de tipos, returning, roles y probar suman una línea para lo que pedían los ejercicios nuevos (sumar días a una fecha, el nombre de la tabla en `do update`, `all` y `psql -f`, `node --test` con un archivo). README: 8537 ejercicios.
- Por qué: el «Siguiente» del Loop 330. El parte daba ISSUE con 9 pedidos, y #493 lo tenía la otra corrida (par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - PostgreSQL 16.16 en un servidor temporal (initdb en `mktemp -d`): `9 / 4` da 2, `'10'::int / 4` da 2, `'2027-03-01'::date + 1` da 2027-03-02, un uuid con una cifra de menos da `invalid input syntax for type uuid`, el upsert de `Pan` y `Té` devuelve 1 fila, `there is no unique or exclusion constraint matching the ON CONFLICT specification` sin `unique`, la suma del stock da 8, `on conflict (id)` da `duplicate key value violates unique constraint`, `check (cantidad > 0)` rechaza el 0, `Talca`, `L`, `operator does not exist: jsonb > integer`, `invalid input syntax for type json` y las 4 formas del fix de `rojo`, el índice B-tree no sirve para `@>` (con `enable_seqscan = off`) y GIN sí, el trigger de la clave foránea tarda 2,6 ms sin índice y 0,2 ms con él, `create unique index concurrently`, `permission denied for table clientes` y `pedidos`, `grant select, update on table`, `revoke all privileges`, las 6 formas de cargar el `.sql` con psql y las 5 de `pg_restore`. psql interactivo (con `script`): `\q` con una consulta sin `;` sale sin correrla, y el indicador pasa a `tienda-#`.
  - Node 22.24: `nadie`, 5, la salida 1 de un `JSON.parse` sin atrapar, `exitCode = 0`, `process.exit(1)` y `throw`, `ERR_MODULE_NOT_FOUND` sin extensión, `Cannot find package 'lib'`, el `ReferenceError` de `require` en ESM, `1 4 2 3`, `lenta`, `TypeError: object is not iterable`, `typeof` de un Buffer es `object`, `2 --rapido`, `PORT=0` da 0, `=== null` deja arrancar, 3001; servidores http reales: POST a `/hola` da 404, `/ping` da 200 y lo demás 404, `statusCode` después de `writeHead` no cambia el 403; `node --test precio.test.js` corre solo ese archivo (7 pruebas, 2 fallan, sale 1).
  - Un script revisó que el orden viejo no cambiara, que ninguna respuesta completa esté en su lección (quedan solo `begin;`, `404`, `all` y líneas de estructura de los order), que cada bug y fix deje una línea no vacía sin lineFeedback, que cada fix vaya después de un bug de su idea y que la correcta no sea la más larga. El script del revisor (`reglas.py`), corrido sobre el árbol arreglado, solo marca los order cuya consigna dicta el orden.
  - `npx vitest run src/content src/core/budget.test.ts src/ui/Markdown.content.test.tsx`: 264 pasan. Puerta: `verificar: VERDE (150 s)` y, tras la revisión e integrar `origin/dev` (#504), `verificar: VERDE (248 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con los errores y las salidas corridos en PG 16.16 y en Node 22 y 24, sin nada bloqueante: faltaban las variantes sin `;` de los fix (`checkFix` no lo ignora), con comillas dobles y con `let`; `node precio.test.js` también corre las pruebas; la consigna de `timestamp` («no se sabe de qué zona») valía también para `timestamptz`; `date + 1`, `revoke all`, `psql -f` y el nombre de la tabla en `do update` no los enseñaba ninguna lección; un lineFeedback apuntaba a la línea mala; a dos ejercicios de async les faltaba el import. Todo arreglado. La variante sin `;` del fix de psql no se sumó: es la línea con el error y `validateTrack` la rechaza. Sin mover (opcional): tres order cuya consigna dicta el orden, y psql#10/#11 y probar#10/#11, que casi se repiten.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, saltadas accessibility-engineering, performance-optimization y security-review (no calzaban con un cambio de semillas).
- Issues: Refs #492
- PR: #505
- Siguiente: ISSUE (#492): tanda 3, Next.js y AWS, con las variantes sin `;` y lo que pide cada ejercicio enseñado en su lección desde el principio.

## Loop 333 · ISSUE · 2027-01-02
- Qué: tanda 2 de #493. En Django, los niveles normales de «Formularios y usuarios» y «API, pruebas y producción» pasan de 7 a 12 ejercicios y sus jefes de 8 a 10: 34 nuevos, casi todos de producir (input, bug, fix, order y un match), después de los que había y sin cambiar ningún id. Cada lección suma una línea con lo que piden los nuevos, sin la respuesta (`safe`, `AllowAny`, `IsAuthenticated` e `IsAdminUser`, los mensajes de error del formulario, `raise_exception`, registrar una vez, correr una app y el prefijo `test`). README: 8571 ejercicios.
- Por qué: el «Siguiente» del Loop 331. El parte daba ISSUE con 9 pedidos y #492 lo tenía la otra corrida (par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - Django 6.1.3, DRF 3.18.3 y Gunicorn en un venv temporal, con un proyecto temporal: `clean_precio` que devuelve `True` guarda 1 y `return len(nombre)` guarda "6"; `permission_required` da 403 con `raise_exception` y 302 a `/cuentas/login/?next=…` sin él; `Pedido.objects.all()` muestra los de todos y los cuatro filtros del fix solo los propios; `cuentas.Usuario` y `cuentas.usuario` pasan `check` y `cuentas.models.Usuario` da `Invalid model reference`; `admin.E124`, `AlreadyRegistered`, `FieldError: Unsupported lookup 'icontains' for ForeignKey or join on the field not permitted` y las seis formas de `cliente__username` con 200; «Please enter the correct username and password for a staff account» sin `is_staff`; `IntegrityError: NOT NULL constraint failed: pedidos_pedido.cliente_id` sin `instance`; logout por GET da 405 (por eso el ejercicio usa un form POST); `safe=False`; `'BasePermissionMetaclass' object is not iterable`; 400 con `A valid integer is required.`; DELETE sin sesión da 403; `AllowAny`, `IsAuthenticated` e `IsAdminUser` (403 a quien no es staff); `Ran 0 tests` sin `test_`; `assertTrue(200, 404)` pasa; `0 != 1 : 0 queries executed`; `DEBUG` de `os.environ.get` con `"False"` y `"0"` da verdadero, y las 8 respuestas del fix dan `True` solo con `"1"`; `gunicorn tienda.wsgi` y `tienda.wsgi:application` responden 200.
  - Un script revisó que en ningún bug ni fix el lineFeedback cubra todas las líneas menos la respuesta ni vaya en la mala, que cada fix vaya después de un bug, que ninguna correcta sea la más larga, que ningún match repita palabra y que ninguna respuesta (ni su lado derecho) esté en su lección, salvo identificadores sueltos (`is_staff`, `list_editable`, `assertRedirects`, `safe`) y los códigos 401 y 403.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 270 pasan. Puerta: `verificar: VERDE (173 s)`, `verificar: VERDE (246 s)` y, tras la revisión e integrar `origin/dev` (#505), `verificar: VERDE (167 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con lo técnico confirmado en Django 6.1.3 y DRF 3.18.3 y nada bloqueante: `AllowAny`, `IsAuthenticated` y `safe=False` sin enseñar en la lección; la respuesta del jefe (`IsAuthenticatedOrReadOnly`) tal cual en la lección de una-api; `values`, `STATIC_ROOT` e `is_staff` regalados; «para el equipo» dejaba defendible `IsAdminUser`; `panes.change_pan` y `cuentas.Usuario` sin `caseSensitive` (Django rechaza las mayúsculas); cosas enseñadas solo en un explain; antropomorfismo; lineFeedback que dejaba sola una línea obvia; y ALLOWED_HOSTS cinco veces en producción, con el explain del bug dando la respuesta del fix. Todo arreglado: en producción quedan el bug de `DEBUG` leído como texto, un fix de la misma idea y un bug de `runserver`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, security-review (sirvió): revisar que ninguna respuesta enseñe una mala práctica cambió el «Salir» por un form POST con `csrf_token`, filtró por `request.user` y dejó `DEBUG` comparado con un valor. Saltada: accessibility-engineering (sin pantalla).
- Issues: Refs #493
- PR: #506
- Siguiente: ISSUE (#493): tanda 3, NumPy y pandas, con lo que pide cada ejercicio enseñado en su lección desde el principio y `caseSensitive` donde la biblioteca distingue mayúsculas.

## Loop 334 · ISSUE · 2027-01-02
- Qué: tanda 3 de #492. En Next.js y en AWS, cada nivel normal pasa de 7 a 12 ejercicios y cada jefe de 8 a 10: 68 nuevos, casi todos de producir (input, bug, fix y order, y 18 choice), cada bug y fix con su lineFeedback y cada choice con su feedback. Van después de los que había y antes de la trampa, así que ningún id ni clave del repaso cambia. Las lecciones suman lo que piden los nuevos: `children` en el layout, `'use client'` antes de los `import`, `FormData` como texto, `Request`/`Response` en `route.ts`, `servicio:Verbo`, `Principal`, `stop-instances`/`terminate-instances`, `index.handler`, esperar con `await` y qué es una pila. README: 8639 ejercicios.
- Por qué: el «Siguiente» del Loop 332. El parte daba ISSUE con 9 pedidos, y #493 lo tenía la otra corrida (par-1, Loop 333). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - Next.js 16.5.3 (en `mktemp`, con `next build`): `The "use client" directive must be placed before other expressions`, `Functions cannot be passed directly to Client Components`, `post` en minúsculas da `has no properties in common with type 'RouteHandlerConfig'`, un GET que devuelve un objeto da `is not assignable to type 'void | Response'`, `To use "use cache", please enable the feature flag cacheComponents`, `You have a Server Component that imports next/router. Use next/navigation instead.`, `proxy.ts` en la raíz sale como `ƒ Proxy (Middleware)` y dentro de `app` no. Con tsc: `Property 'to' does not exist`, `next/navigation` no exporta `Suspense`, `FormDataEntryValue | null` no es `number` (`+` y `parseInt` también fallan). Con `next start` y curl: `{"ok":true}`, 201 con el pedido, 404 en `/blog/no-existe`, título `Hola`, `categoria` = `quesos`, `$350`, y `pk_123` en el JavaScript del navegador y la variable sin prefijo fuera de él.
  - AWS CLI 1.46.3 y moto 5.2.7 (venv temporal, puerto 5692): `sync s3://web-sol ./out --delete` baja el bucket y borra `nuevo.html` de la carpeta; las 16 formas aceptadas (barras finales y `--delete` al principio o al final) suben, y `./out --delete s3://web-sol` sale 2; `cp` con la clave `2027/01-02.dump`; `mb`, `cp` y `ls`; `presign --expires-in 600` en sus 4 formas; `stop-instances` da `stopping` y `terminate-instances` `shutting-down`; `describe-instances --region us-east-1` da 0 reservas con la instancia en `sa-east-1`, y `--region` antes o después de `ec2` funciona; botocore arma `https://ec2.sao-paulo.amazonaws.com` y su error es `Could not connect to the endpoint URL`. IAM: la lógica documentada, sin una cuenta real.
  - Un script revisó que el orden viejo no cambiara, que ninguna respuesta (ni su lado derecho) ni opción correcta ni frase de consigna esté tal cual en su lección (quedan solo `sa-east-1`, `PutObject` y `stop-instances`, enseñados a propósito), que cada bug y fix deje una línea no vacía sin lineFeedback, que cada fix vaya tras un bug y que la correcta no sea la más larga.
  - `npx vitest run src/content src/core/budget.test.ts src/ui/Markdown.content.test.tsx`: 264 pasan. Puerta: `verificar: VERDE (151 s)` y, tras la revisión e integrar `origin/dev` (#506), `verificar: VERDE (152 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con lo técnico corrido en Next 16.5.3, la CLI 1.46 y moto: opciones correctas y una consigna copiadas de la lección; un fix de `next/router` sin un bug de su idea, y el bug de antes mostraba su respuesta; el fix de `Number` del jefe de datos sin bug ni lección; formas equivalentes de la CLI que faltaban (`--region` antes de `ec2`, `sync` con barras y `--delete` al principio); el error de `next/router` lo da Turbopack, no TypeScript; explains que daban la respuesta de un choice del nivel; temas repetidos en regiones, caché y jefe-correr; imports sin declarar en dos order; antropomorfismo; «pila» sin explicar. Todo arreglado. Sin mover, a «Siguiente»: lo que ya estaba en dev (abajo).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, product-lens (sirvió poco): mirar que cada ejercicio nuevo mida lo que enseña su lección sumó siete líneas a las lecciones. Saltadas: postgres-patterns (sin SQL) y error-handling (sin código que falle).
- Issues: Refs #492
- PR: #507
- Siguiente: ISSUE (#492): tanda 4, Asistentes de IA e Ingeniería de agentes. Pendiente que ya estaba en dev: con `cacheComponents: true` (que la lección de caché da por incluido), Next 16.5.3 corta la construcción de una página que hace `await params` fuera de un `<Suspense>` (`blocking-prerender-dynamic`), que es el código de «Rutas por carpetas» y de varios ejercicios de Next.js.
## Loop 335 · ISSUE · 2027-01-02
- Qué: tanda 3 de #493. En NumPy y pandas, los niveles normales pasan de 7 a 12 ejercicios y los jefes de 8 a 10: 68 nuevos, de producir (input, bug, fix y order), después de los que había y sin cambiar ningún id. Siete lecciones suman una línea con lo que piden los nuevos (`float` de 64 bits e `int64` en NumPy 2, índices negativos, `choice` con `size` y `replace`, `isclose` frente a `allclose`, `head(n)`, `to_numeric` sin `coerce`, `value_counts`), y la de limpiar guarda el `fillna`. README: 8639 ejercicios.
- Por qué: el «Siguiente» del Loop 333. El parte daba ISSUE con 9 pedidos y #492 lo tenía la otra corrida (loop/334, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - NumPy 2.6.0 y pandas 3.1.2 en un venv temporal: cada salida, error y respuesta aceptada corrida. Entre ellas: `np.arange(0, 1, 5)` da `[0]` y `np.linspace(0, 2, 0.5)` da `TypeError`; `(6, 1)` por `(6,)` da `(6, 6)`; `(2, 3) + (2,)` da `ValueError`; `uint8` 200 convertido a `int32` más 100 da 300; `np.array([2.5, np.nan, 4.0]).sum()` da `nan` y `(…> 5).sum()` con un `nan` da 2; el MSE da `5.666666666666667` y, con la columna, `145.66666666666666`; la asignación encadenada no cambia la tabla (`ChainedAssignmentError`); `to_numeric` con «s/i» da `ValueError`; `loc[0]` después de ordenar da `pan` e `iloc[0]`, `café`; `KeyError: 1` después de filtrar; `merge(on="sku")` da `KeyError`; `format="%m/%d/%Y"` lee `2026-05-03`; `rolling(7)` en 31 días deja 6 `NaN`; `fillna` sin guardar deja 1 vacío, y las tres formas del fix, 0.
  - `check.py` (propio) y `reglas.py` (del revisor): ningún nivel pasa de 12 ni de 10 en un jefe, ningún lineFeedback en la línea mala ni en todas las demás, cada fix después de un bug de su idea, ningún fix acepta la línea original, y ninguna respuesta ni su lado derecho en la lección, salvo identificadores sueltos (`between`, `duplicated`, `fill_value`, `pct_change`, `size`, `outer`, `mean`, `~`) y números de una cifra.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 270 pasan. Puerta: `verificar: VERDE (168 s)`, `verificar: VERDE (217 s)` y, tras la revisión, `verificar: VERDE (213 s)`; tras integrar `origin/dev` (#507, README a 8707), `verificar: VERDE (235 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con las 68 comprobadas en NumPy 2.6 y pandas 3.1 y nada bloqueante. Encontró tres bugs con dos líneas defendibles (los datos de otra línea también los arreglaban), dos fix que se arreglaban cambiando otra línea, siete respuestas que la lección traía tal cual (`between(500, 1000)`, `duplicated().sum()`, el `pivot_table`, `pct_change`, `resample("W")`, `concat` con `ignore_index`, `float64`), una coma final que sobraba en el fix de `agg`, un `@` y un `uint8` repetidos en errores-silenciosos, 20 fragmentos sin `import` y dos sin `ventas`, un fix de `arange` sin su bug, temas repetidos y copias cercanas a la lección, equivalentes que faltaban, `1.600` (en Python es 1.6), `int64` dicho como absoluto y la línea de `fillna` de la lección de limpiar. Todo arreglado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, product-lens (sirvió): que cada ejercicio mida lo que su lección enseña llevó a sumar siete líneas a las lecciones. Saltadas: postgres-patterns (sin base de datos) y error-handling (sin red ni pantalla).
- Issues: Refs #493
- PR: #508
- Siguiente: ISSUE (#493): tanda 4, Matplotlib y scikit-learn, con los imports y los datos en cada fragmento, y los datos que no se cambian fijados en la consigna de cada bug.

## Loop 336 · ISSUE · 2027-01-02
- Qué: tanda 4, la última, de #492. En Asistentes de IA y en Ingeniería de agentes, cada nivel normal pasa de 7 a 12 ejercicios y cada jefe de 8 a 10: 68 nuevos (input, bug, fix, order y choice), cada bug y fix con su lineFeedback y cada choice con su feedback. Van después de los que había, así que ningún id ni clave del repaso cambia (a dos viejos solo se les tocó lo que no es clave: `caseSensitive` en el input de `AGENTS.md` y el explain del bug de `while True`). Las lecciones suman `git switch -c` (y que `git branch` sola no cambia de rama) y las pruebas saltadas con `skip`. Sin afirmaciones nuevas sobre productos, precios ni versiones: lo que depende del producto se dice así. README: 8775 ejercicios, la suma con la tanda 3 de #493 (#508), que al integrar dejaba 8707 en los dos lados sin conflicto.
- Por qué: el «Siguiente» del Loop 334. El parte daba ISSUE con 9 pedidos, y #493 lo tenía la otra corrida (par-1, Loop 335). Corrida en paralelo (par-2). Con esta tanda, las 8 pistas de #492 quedan en 12/10.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 7412, backend: tests: 404`.
  - Python 3.13 con `python3 -I`: cada uno de los 6 fix nuevos falla con su código y pasa con las 26 respuestas aceptadas (el de la prueba de socio, además, falla sin el descuento); las f-strings con las mismas comillas adentro quedaron fuera (no valen antes de 3.12).
  - git en un repo temporal: `git branch agente/limpieza` deja en `main`; `switch -c`, `switch -C`, `switch --create`, `--create=` y `checkout -b` cambian; `git diff`, `-p`, `--stat` y `--numstat` con `HEAD` antes o después muestran el cambio sin `git add`, y después de `git add` solo `git diff HEAD`; ningún `git diff` muestra un archivo sin seguir, y las consignas lo fijan.
  - Un script revisó que el orden y las claves viejas no cambiaran, que la correcta no fuera la más larga, que cada bug y fix deje una línea no vacía sin lineFeedback, que cada fix vaya tras un bug de su idea y que ninguna respuesta ni frase de consigna esté tal cual en su lección (quedan `autocompletado` y `Falta`, vocabulario que la lección enseña a propósito); los scripts del revisor, otra vez sobre lo arreglado.
  - `npx vitest run src/content src/ui/Markdown.content.test.tsx src/core/budget.test.ts`: 264 pasan. Puerta: `verificar: VERDE (147 s)` y, tras la revisión e integrar `origin/dev` (#508), `verificar: VERDE (156 s)`, con `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), sin nada bloqueante. Encontró:
  - el README tenía que decir 8775 tras integrar;
  - el fix de `intentos` también se arreglaba con `for intentos in range(6)`, y el explain del bug viejo de `while True` daba su respuesta;
  - dos lineFeedback de verificar-y-medir apuntaban a la línea mala;
  - medir salía cinco veces en verificar-y-medir, y su fix de `tasa` pasó a un choice de punta a punta;
  - explains que respondían otro ejercicio (elegir, jefe-contexto, el-arnes);
  - dos order con dos órdenes posibles;
  - `dos` y `Falta` copiados de la lección;
  - opciones correctas casi iguales a la lección, y un input que duplicaba otro;
  - `caseSensitive` en las rutas de `AGENTS.md`, y formas de `git switch` que faltaban;
  - absolutos que envejecen (aceptar ediciones, herramientas del producto, caché de prompts), distractores de relleno y antropomorfismo.
  Todo arreglado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, accessibility (sirvió poco): de SC 3.3.3 salió que cada feedback diga qué falló y hacia dónde ir. Saltadas: make-interfaces-feel-better (no cambia ninguna pantalla) y typescript-patterns (sin TypeScript).
- Issues: Refs #492
- PR: #509

## Loop 337 · ISSUE · 2027-01-02
- Qué: tanda 4 de #493. En Matplotlib y scikit-learn, los niveles normales pasan de 7 a 12 ejercicios y los jefes de 8 a 10: 68 nuevos, de producir sobre todo (input, bug, fix y order), después de los que había y sin cambiar ningún id. Doce lecciones suman una línea con lo que piden los nuevos (`figsize` ancho y alto, `axs[fila, columna]`, el gráfico actual, `ax.text`, el orden de `set_ylim` y `set_xlim`, `set_xscale`, `twinx`, `boxplot` con una lista, el formato por la extensión, la verdad primero en las métricas, `StandardScaler`, `SimpleImputer`, los nombres de `make_pipeline`, `n_estimators`), y un explain viejo del jefe de «Contar la verdad» deja de dar la respuesta del fix nuevo. README: 8843 ejercicios y más de 13 000 explicaciones, con #509 integrado.
- Por qué: el «Siguiente» del Loop 335. El parte daba ISSUE con 9 pedidos y #492 lo tenía la otra corrida (loop/336, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - Matplotlib 3.11.2 (Agg, guardando a archivo), scikit-learn 1.10.0, pandas 3.1.2, NumPy 2.6.0 y seaborn 0.13.2 en un venv temporal: cada salida, error y respuesta aceptada corrida (`verify.py`: `FALLAS: 0`, sin avisos de deprecación). Entre ellas: `plt.title` después de `subplots(1, 2)` va al de la derecha; `color="colores"` da `ValueError`; `bins="25"` da `'25' is not a valid estimator`; `lunes + martes` dibuja una caja; `set_ylim(120, 0)` invierte el eje; `ax.plot` después de `twinx` sigue en el eje izquierdo; `coef` y `coef_` antes de `fit` dan `AttributeError`; desempacar en otro orden da `Number of labels=5 does not match number of samples=15`; `recall_score` al revés da `0.6666666666666666`; `confusion_matrix` al revés cuenta la falsa alarma; `handle_unknown` por omisión da `Found unknown categories`; `["pieza"]` da `Some column names are not columns of the dataframe`. Dos arreglos en otra línea que también servían quedaron descartados en la consigna (reasignar `d` en el `for`, ya comprobado; `fit(X_ent, X_pru)` no alcanza). Se sacaron `C` de `LogisticRegression` (obsoleto en 1.10) y `notch` por posición en `boxplot` (obsoleto en 3.10).
  - `reglas.py`: ninguna respuesta ni lado derecho en la lección salvo líneas genéricas de un order y argumentos con nombre; ningún lineFeedback en la línea mala ni en todas las demás; cada fix después de un bug de su idea; ninguna correcta es la más larga; ningún explain da la respuesta de otro ejercicio del nivel.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 270 pasan. Puerta: `verificar: VERDE (146 s)` y, tras la revisión y con `origin/dev` integrado (#509), `verificar: VERDE (226 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueante: todo lo que corre da lo que dice. Encontró:
  - temas repetidos en un nivel (límites en escalas, color en que-se-entienda, histograma en elegir-el-grafico);
  - un ejercicio de escalas que la lección ya respondía, con un 2,5 % que era 2,56 %;
  - dos explains que daban la respuesta de otro ejercicio;
  - cuatro lineFeedback que apuntaban a la línea mala;
  - equivalentes que faltaban (`random_state`/`stratify`, `ncols=2`, `plt.rc`, `plt.savefig`, `height=`, `Pipeline`);
  - antropomorfismo y un bug repetido de clasificación frente a regresión;
  - cuatro fix sin un bug de su idea antes;
  - casi copias de la lección y un duplicado de `handle_unknown` en el jefe;
  - `boxplot` con una lista enseñado recién en la lección siguiente;
  - el README, que al integrar #509 quedaba en 8775 sin conflicto.
  Todo arreglado.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, make-interfaces-feel-better, saltada con sus dos reservas. Saltadas: make-interfaces-feel-better (no cambia ninguna pantalla), typescript-patterns (sin TypeScript) y accessibility (sin pantalla).
- Issues: Refs #493
- PR: #510
- Siguiente: ISSUE (#493): tanda 5, PyTorch, con cada fragmento corrido en torch y sin temas repetidos en un mismo nivel.

## Loop 338 · ISSUE · 2027-01-02
- Qué: #499. Antes, `Markdown.content.test.tsx` revisaba las cursivas y negritas rotas solo en las semillas. Ahora también revisa:
  - los 12 tipos de puzzle: howTo, enunciados, pistas, explicaciones, tablas de órdenes, comentarios del banco, lo que contesta la terminal de Ramas (a la solución y los mensajes fijos de `run`) y lo que explica cada comando de Tuberías (cada texto una vez);
  - cada taller y lab (intro, pasos, y texto y pista de cada prueba);
  - los 31 retos del código del día.
  `analyzer.ts` exporta `JS_RULES` y `PY_RULES`, y `repo.ts` exporta `ELSEWHERE`, solo para que la prueba los lea. No apareció contenido roto.
- Por qué: el parte daba ISSUE. #493 lo tenía la otra corrida (loop/337, par-1) y #499 era el siguiente de la lista. Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - `npx vitest run src/ui/Markdown.content.test.tsx`: 130 pasan.
  - Errores metidos a mano y deshechos:
    - `a*b*` en el paso 1 de bitacora-de-a-bordo, `7*7 y 8*8` en el tip de primeros-pasos y `*p y *q` en contar-vocales: `Tests 3 failed | 127 passed (130)`, justo esas tres.
    - `a*b*` en `ELSEWHERE.add` y `7*7 y 8*8` en «Escribe un comando de Git»: falla solo `puzzles: ramas`, con esas dos líneas.
  - Textos recorridos: laberinto 8, regex 80, tuberías 246 (antes de deduplicar), ramas 42, invernadero 23, fábrica 15, banco 75, transmisiones 118, misterio 73, autómatas 24 y compuertas 16, más 12 talleres y labs y 31 retos del día.
  - `npx tsc --noEmit` limpio. Puerta: `verificar: VERDE (225 s)`; con la revisión y `origin/dev` integrado (#510), `verificar: VERDE (219 s)`, `PUERTA VERDE · sello guardado`.
  - Sin e2e: no cambia ninguna pantalla.
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`), sin nada bloqueante. Metió 4 errores en campos que la corrida no había probado (tuberías/wc, misterio about, compuertas explain y el hint del lab turnos-de-guardia) y fallaron justo esas 4. Menores:
  - los mensajes fijos de la terminal de Ramas no se recorrían: sumados, con `ELSEWHERE` exportado;
  - Tuberías repetía el mismo error una vez por puzzle: ahora cada texto va una vez;
  - queda anotado, sin cambio: el collector pasa por `parseBlocks` también campos que se dibujan con `Inline`. Los textos fijos de `Ramas.tsx` (Deshacer y los sufijos del grafo) siguen fuera.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development (la prueba vista fallar con errores metidos); de turno, plain-language: la cabecera del test, en frases cortas y en lista. Saltada: auth-and-authorization (no toca cuentas, claves ni permisos).
- Issues: Refs #499
- PR: #511

## Loop 339 · ISSUE · 2027-01-02
- Qué: tanda 5 y última de #493. En PyTorch, los niveles normales pasan de 7 a 12 ejercicios y los jefes de 8 a 10: 34 nuevos, casi todos de producir (input, bug y fix), después de los que había y sin cambiar ningún id. Tres lecciones suman una línea con lo que piden los nuevos: `dim` en `sum` y `reshape`, lo que promedia `MSELoss`, y cómo se toma una capa de un `nn.Sequential` por su posición. README: 8877 ejercicios, recontado con #511 integrado. Con esto, #493 queda completo.
- Por qué: el «Siguiente» del Loop 337. El parte daba ISSUE, y #499 lo tenía la otra corrida (loop/338, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7412`.
  - torch 2.16.0 (CPU) en un venv temporal, de la rueda de PyPI: el proxy niega download.pytorch.org. `verify.py` corre cada fragmento tal cual, cada arreglo y cada respuesta aceptada, con los avisos como errores: `FALLAS: 0`. Entre ellos:
    - `mean` de enteros o de booleanos da `could not infer output dtype`; `std` de enteros, `std and var only support floating point`;
    - sin `requires_grad`, `element 0 of tensors does not require grad`;
    - `modelo.parameters` sin paréntesis, `'method' object is not iterable`, y `Adam(modelo)`, `'Linear' object is not iterable`;
    - `CrossEntropyLoss` con una sola salida deja la pérdida en `-0.0` y los pesos iguales;
    - `unsqueeze(0)` y la falta del eje dan `mat1 and mat2 shapes cannot be multiplied (1x40 and 1x1)`;
    - `super().__init__` sin paréntesis da `cannot assign module before Module.__init__() call`;
    - `TensorDataset(X)` da `expected 2, got 1`, y `DataLoader(X)`, `too many values to unpack`;
    - guardar el modelo entero y cargarlo por omisión da `Weights only load failed`;
    - `weights_only=False` ejecuta el código de un archivo armado para eso, uno inofensivo.
  - `reglas.py`: ninguna respuesta ni lado derecho en la lección, ningún lineFeedback en la respuesta ni en todas las demás líneas, ningún explain con la respuesta de otro ejercicio del nivel.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 270 pasan. Puerta: `verificar: VERDE (176 s)` y, tras la revisión y con `origin/dev` integrado (#511), `verificar: VERDE (234 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueante: todo corre en torch 2.16 y da lo que dice. Encontró:
  - tres consignas que citaban `NotImplementedError`, que hasta PyTorch 2.14 era `RuntimeError` (ahora citan solo el mensaje);
  - «congelar» cuatro veces en guardar-y-reutilizar, con un bug justo después del fix de la misma línea (ese bug ahora trata de guardar y cargar);
  - `torch.softmax` sin todas las formas del eje en el jefe;
  - equivalentes que faltaban: `axis=-1`, `reshape` con lista, `argmax(axis=1)`, `[..., None]`, `shuffle` antes de `batch_size`, `.to(dtype=...)`, `Linear` con nombres, `red[-1]` mezclado con `red[2]`.
  Todo arreglado, con los equivalentes generados por un script y corridos.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, ux-copy: los mensajes de error de las consignas con qué pasa y qué tiene que pasar, y los explain sin antropomorfismo. Saltada: idempotency-and-side-effects (no hay operaciones que cambien estado).
- Issues: Refs #493
- PR: #512

## Loop 340 · ISSUE · 2027-01-02
- Qué: #494. Agregué al final de `kotlin.json` el tercer mundo de Kotlin, «Interfaces, sealed class y object» (`interfaces-sealed-y-object`). Tiene tres niveles de 12 ejercicios, cada uno con su trampa: `interfaces`, `sealed-y-when` y `object-y-companion`. El jefe tiene 9. Kotlin está en `publicado.json`, así que el mundo lleva `since` sin fecha: `null` en `WORLD_SINCE` de `certification.ts` y en el fixture, y `None` en `certification.py`; también cambié la lista de `certification.test.ts`. README: 198 mundos, 779 niveles, 8922 ejercicios y 115 trampas, recontado con `totales.py` después de integrar #512. `docs/DISEÑO.md`: Kotlin ya tiene tres mundos.
- Por qué: el parte daba ISSUE, y #493 lo tenía la otra corrida (loop/339, par-1). #494 era el que seguía en la lista de la tanda. Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7438`.
  - kotlinc 2.1.0, con `build3.py`: `kotlinc: 96 comprobaciones, 0 fallas`. Se corrió cada fragmento, cada respuesta de input y de fix metida en su hueco o en su línea, el original de cada fix, cada opción de las trampas, el código de las lecciones y los «¿Por qué no compila?». En cada bug, todos los errores caen en la línea de la respuesta: `'area' hides member of supertype 'Figura' and needs an 'override' modifier`, `interface 'Moneda' does not have constructors`, `'when' expression must be exhaustive`, `unresolved reference 'minutos'`, `cannot access 'constructor(id: Int): Pedido': it is private`, `const 'val' has type List<String>` y `this type has a constructor, so it must be initialized here`.
  - Las 4 animaciones, compiladas: su salida coincide con sus `out`.
  - `leak.py` buscó cada respuesta y su lado derecho en la lección y la animación. Encontró una (el input de `Gratis`, cambiado a `Cortesia`) y después ninguna.
  - `npx vitest run` de content, certification, budget, search y Markdown.content: 241 pruebas, una roja por la lista de `since`, que ajusté. `manage.py test progress content`: 243, OK.
  - Puerta: `verificar: VERDE (218 s)`, y tras la revisión y con `origin/dev` integrado (#512), `verificar: VERDE`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Nada bloqueante: Kotlin 2.1.0 compila y corre todo lo que el mundo afirma. Encontró:
  - el input de `Cortesia` se resolvía también con `else` (ahora la consigna dice «sin `else`»);
  - dos respuestas que estaban tal cual en el código de otro ejercicio (`class Perro : Animal`, `override val ruedas = 2`);
  - dos correctas que parafraseaban la lección;
  - faltaba aceptar `override var` y las formas nombradas con `Companion`;
  - «sus variantes son las de este archivo», sin el «aquí»;
  - `data object` sin «desde Kotlin 1.9»;
  - exhaustividad repetida en sealed y la función por defecto repetida en interface (cambié un ejercicio de cada uno);
  - que adentro de la clase lo del companion se usa sin el nombre solo lo decía un explain (ahora está en la lección);
  - un paso de la animación de sealed fuera de orden.
  Todo arreglado y vuelto a correr en kotlinc.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, testing-strategy: el plan de pruebas del cambio (kotlinc sobre cada afirmación, las pruebas de `since` de los dos lados y content, budget y search). Queda anotado un hueco: la puerta no compila Kotlin, así que esto se comprueba fuera del repo. Saltadas: cazar-bugs (caza función por función en el código, y este cambio es contenido) y motion-foundations (no toca animaciones de la interfaz).
- Issues: Refs #494
- PR: #513
- Siguiente: ISSUE (#495): cuarto mundo de Kotlin, «Mapas, conjuntos y funciones de alcance», con cada fragmento en kotlinc y el `since` sin fecha.

## Loop 342 · ISSUE · 2027-01-02
- Qué: #497. Un lenguaje de taller nuevo, `html`, con el taller «Ficha de la nave» (8 pasos, se abre con `html-css/formularios`) y el lab «Tablero de la bahía» (con `html-css/jefe-css`).
  - La página del jugador no corre: se lee con `DOMParser` (`workshops/html.ts`), y un lector propio abre su CSS en propiedades largas. Las pruebas miran los elementos y lo que la cascada da a cada propiedad, con cada `@media` a 390, 600 y 1024 px.
  - La vista previa es un `iframe` con `sandbox=""`, `srcdoc` y `PREVIEW_CSP`, y los enlaces pasan a `data-href`. Se elige su ancho entre 390, 600 y 1024 px.
  - Los dos van con `since` sin fecha en `list.ts`, `certification.py` y el fixture. README, portada, CONTENIDO.md, DISEÑO.md y CLAUDE.md (la excepción a «nunca HTML crudo») quedan al día.
- Por qué: el parte daba ISSUE. #496 lo tenía la otra corrida (loop/341, par-1), y #497 era el que seguía en la lista de la tanda. Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7438`.
  - `npx vitest run src/workshops/html.test.ts`: 39 pasan. Cada paso falla con su partida y pasa con su solución. Cada prueba de cada paso tiene un error típico que la hace fallar, y las otras formas correctas pasan (`src/test/html-errores.ts`). Además, el lector (atajos, valores inválidos, selector roto, `not`, rangos, anidado, `@supports`) y que un `<script>` o un `onerror` no corren.
  - `Workshops.test.tsx`: 15 pasan (el ataque no corre, el marco aislado, el selector de ancho y los enlaces sin `href`). `certification.test.ts` y `test_certificates.py`: sin fecha no se pide a nadie; con fecha, solo a quien aprueba después (409 «Faltan 2 taller(es) o lab(s).», y 201 al terminarlos).
  - Chromium, con `flock` sobre e2e.lock: `talleres.e2e.ts` 14 pasan. Cuentan la misma tabla de errores y variantes, que Chrome bloqueó el script y el `onerror` (2 avisos) y que ninguna imagen tuvo respuesta. También que tocar un enlace deja el marco en `about:srcdoc` con la página, que a 1024 px las tres tarjetas quedan a la misma altura y que a 390 px no hay desborde y axe no encuentra faltas.
  - La e2e completa, antes de la revisión: 177 pasan.
  - Puerta: `verificar: VERDE (172 s)` y, tras la revisión, `verificar: VERDE (193 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con capturas en Chromium y el build real. Nada bloqueante en seguridad: ninguna carga probada pidió algo ni corrió. Encontró:
  - un enlace `#id` en la vista previa cargaba la app dentro del marco, y `frame-ancestors 'none'` lo dejaba en `chrome-error://` (ahora los `href` pasan a `data-href`);
  - el marco de 356 a 522 px nunca mostraba la grilla (ahora hay un selector de ancho);
  - formas correctas que fallaban (`minmax(0, 1fr)`, `font:`, `padding-block`, `(600px <= width)`) y una mala que pasaba (`border-style: none`);
  - un valor inválido posterior ganaba, un selector roto no anulaba su regla, y `@supports`, `not print` y el CSS anidado no se leían bien;
  - la excepción a «nunca HTML crudo» no estaba escrita;
  - «Dile a la página»; `/reservas` y «Reservar» casi igual que la lección del jefe de HTML; pistas con la respuesta literal; ```html sin resaltar; y «SQL y HTML y CSS» en la portada.
  Todo arreglado, con sus casos en la tabla.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion, accessibility-review (axe, 390 px, el marco con título); de turno, teach: cada paso es una idea con un ejemplo distinto de la respuesta, la prueba da la retroalimentación al tiro y el lab pide recordar sin guía. Saltada: security-review (reserva; el aislamiento del marco se prueba en la pantalla y en la e2e).
- Issues: Refs #497
- PR: #514

## Loop 341 · ISSUE · 2027-01-02
- Qué: #496. Maquetar, el tipo de puzzle número 13: se acomodan cajas en sus marcas escribiendo CSS. Tiene ocho puzzles:
  - cinco de flexbox, que se abren con `html-css/flexbox-y-grid`;
  - tres de grid, que se abren con `html-css/jefe-css` (`puzzles/gates.ts`).
  - `puzzles/maquetar/css.ts` lee las declaraciones y rechaza con un mensaje lo que el puzzle no acepta. `layout.ts` calcula cada caja sin el navegador. La pantalla lleva una tabla que dice en texto lo que muestra el dibujo, también en Terminal.
  - Backend: `validation.py` («Hay 118»). Prueba de Markdown: 13 tipos. Las lecciones «Flexbox y Grid» y el jefe de CSS suman lo que piden los puzzles, sin la solución. README, backend/README y DISEÑO (con la frontera del modelo) están al día.
- Por qué: el parte daba ISSUE, y #496 era el siguiente de la lista de la tanda. Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 404, frontend: tests: 7438`.
  - `npx vitest run src/puzzles/maquetar`: 83 pasan.
    - `layout.test.ts` tiene un caso por cada valor, con el número medido en Chromium. Con el modelo anterior fallan 3.
    - `puzzles.test.ts` prueba las soluciones, las otras formas correctas y una búsqueda del par. Prueba también que una caja con una línea que no vale pierde solo sus líneas.
    - `Maquetar.test.tsx` prueba la pantalla con el teclado y axe.
  - Chromium con `flock`: `maquetar.e2e.ts` compara el modelo en 600 bodegas flex y 600 grid al azar (tramos de hasta 5, hasta 8 cajas) y cada solución. Aparte, 2000 bodegas grid, 0 diferencias. maquetar, puzzles y temas: 17 pasan. La e2e completa, sobre el SHA integrado con #514: 183 pasan.
  - Puerta: `verificar: VERDE (258 s)` tras la revisión y, con `origin/dev` integrado, `verificar: VERDE (331 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (el de la corrida), con Chromium. Encontró:
  - el comentario de `layout.ts` nombraba un `layout.test.ts` que no existía (ahora existe, con un caso medido por valor);
  - en grid, el modelo dejaba B en la fila 4 y Chromium, en la 5. Midiendo 150 combinaciones se vio que Chromium no baja de a una fila como dice css-grid-1 §8.5: salta a la primera línea en que termina una caja de la fila. Con la batería ampliada quedaron 8 de 6000 distintas, todas con columnas más allá de la plantilla, así que esas columnas ahora se rechazan con un mensaje;
  - si una caja fallaba, todas pasaban al acomodo automático (ahora solo esa);
  - «no entiende» (ahora «no acepta» y «aquí valen»);
  - las lecciones no enseñaban `order`, `align-content`, `flex-start`/`flex-end`, las líneas de grid, `span` ni `grid-template-rows`;
  - `repeat(auto-fit, minmax(…))` del jefe de CSS se rechaza (el mensaje dice qué vale, y tiene su prueba).
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, product-lens. Su auditoría del recorrido hizo que el primer puzzle se resuelva con `center`, el valor que ya enseña la lección.
- Issues: Refs #496
- PR: #515

## Loop 343 · ISSUE · 2027-01-02
- Qué: #498. Permisos, el tipo de puzzle número 14: dejar que cada cuenta de un servidor Linux pueda justo lo que le toca, escribiendo `chmod` (octal y simbólico), `chown` y `chgrp`, con `-R`. Tiene ocho puzzles:
  - cinco se abren con `linux/permisos`;
  - tres se abren con `linux/jefe-el-sistema` (`puzzles/gates.ts`).
  - `puzzles/permisos/perms.ts` es un motor puro. El dueño va primero y no se suma; pasar por una carpeta pide `x`; `ls` pide `r`; crear y borrar piden `w` y `x` en la carpeta; un script pide `r` y `x`. Rechaza con su motivo setuid/setgid, el sticky bit, `X`, `g=u` y un modo sin u/g/o/a (el umask).
  - La pantalla muestra quién es quién, la tabla de archivos (la ruta primero y los permisos en palabras para el lector) y las reglas con «Se cumple» o «Falta» y su porqué.
  - Backend: `validation.py` («Hay 126»). Prueba de Markdown: 14 tipos. La lección «Permisos» de Linux suma la tríada única, la `r` de un script, la `w` y la `x` de la carpeta y `chgrp`. README (126 puzzles, catorce juegos), backend/README y DISEÑO están al día.
- Por qué: el parte daba ISSUE, y #498 era el sugerido de la tanda. Corrida en paralelo (par-2), junto con el Loop 341 (Maquetar).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7484`.
  - Contra Linux 6.18 y GNU coreutils 9.4, con usuarios de verdad (`useradd` y `runuser`, borrados al terminar): 10492 casos al azar de los ocho puzzles (leer con `cat`, escribir con `: >>`, correr con `./`, entrar con `cd`, ver con `ls`, crear con `touch`, borrar con `rm -f`) y 1500 modos de chmod, 0 diferencias. Las soluciones, corridas con los comandos de verdad, dejan los mismos modos y dueños. Con `r` y sin `x`: `ls` sale 0 y `ls -l` sale 1.
  - `npx vitest run src/puzzles/permisos`: 23 pasan.
    - `perms.test.ts` trae los casos medidos en Linux.
    - `puzzles.test.ts` busca todos los caminos con un comando menos que el par y no encuentra ninguno; también corre las trampas de la revisión, que no resuelven.
    - `Permisos.test.tsx` juega con el teclado y pasa axe.
  - Una fuerza bruta aparte (cada comando hasta el par y cada variación de un comando desde la solución) no deja ninguna solución que dé escribir, crear o borrar de más fuera de lo que la historia permite.
  - Chromium con `flock`: `permisos.e2e.ts` recorre los ocho puzzles a 320 y 390 px, en el diseño de siempre y en Terminal, con axe de la página entera antes y después de resolver; 4 pasan. La e2e completa, sobre el SHA integrado con #515: 187 pasan.
  - Puerta: `verificar: VERDE (326 s)` antes de la revisión y, con `origin/dev` integrado, `verificar: VERDE (260 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: producto
- Revisión: subagente (el de la corrida), con Linux y Chromium. Encontró:
  - seis puzzles se resolvían en el par con trampas que dejaban escribir, crear o borrar a quien no debía (`chmod 642`, `746`, `070`, `242`, `chgrp ops; chmod 672`, `chmod o+wx proyectos`). Se sumaron las reglas de quién no escribe, no crea y no borra, con una prueba por trampa;
  - la tabla «Archivos» fallaba `scrollable-region-focusable` a 320 y 390 px y se cortaba en Terminal. Ahora cabe sin desplazarse, con una e2e con axe;
  - la lección no enseñaba `chgrp`, la tríada única, la `r` de un script ni la `w` y la `x` para crear;
  - «listar» pedía `r` y `x`, pero `ls` solo pide `r`;
  - `chmod +t` daba el mensaje del umask;
  - los permisos no se leían en palabras.
  - La búsqueda del par mínimo ya había encontrado antes atajos con «grupos que niegan» en la carpeta compartida, y se cerraron con más reglas.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development (el motor contra Linux), accessibility-review (axe, teclado, 44 px, 320 px, Terminal); de turno, click-path-audit: se recorrieron enviar, ↑/↓, Deshacer, Volver al comienzo y la pista, y ningún manejador deshace a otro.
- Issues: Refs #498
- PR: #516

## Loop 344 · ISSUE · 2027-01-02
- Qué: #500. La e2e del examen ya no adivina la pregunta por su texto: la busca por su clave.
  - `Player.tsx`: la sección de la pregunta lleva `data-ejercicio`, la clave del ejercicio (`exerciseKey`, la del repaso). Sale del contenido público y no revela la respuesta.
  - `examen.e2e.ts` arma el mapa clave → ejercicio desde la semilla de C y responde el de la clave. Espera a que la clave cambie antes de leer la siguiente, para no leer la pregunta que se va. Ya no usa `trozoDeConsigna`, `plano` ni las cuatro reglas de desempate.
  - `Certification.test.tsx`: la clave va en la sección de la consigna, no cambia con la corrección y sí con la pregunta. En el examen de la app es la de un ejercicio de C cuya consigna es la que se ve. Las dos pasan axe.
  - `content.test.ts`: ninguna clave se repite en las semillas.
  - Se quita `frontend/x2.jsonl`, olvidado desde d021d37d8: nada lo nombra.
  - `e2e/paginas/Nivel.ts` no cambia: `responder(ej)` recibe el ejercicio, no lo adivina.
- Por qué: el parte daba ISSUE y #500 era el sugerido de la tanda. Corrida en paralelo (par-1), junto con el Loop 343 (Permisos).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7567`.
  - Las dos pruebas de pantalla fallan sin el atributo («expected null to be 'c/printf-y-tipos/00000001'», «la clave null no es de ningún ejercicio de C»). La de unicidad falla con el primer ejercicio de `c/printf-y-tipos` duplicado: «c/printf-y-tipos #14 = c/printf-y-tipos #1».
  - Chromium con `flock`, `examen.e2e.ts`: una pasada y dos `--repeat-each=10`, «10 passed (1.8m)» y «10 passed (1.9m)» (la e2e de Django aguanta 10). Sobre el SHA integrado con #516: «1 passed».
  - Puerta: `verificar: VERDE (286 s)` antes de la revisión y, con la revisión y `origin/dev` (#516) integrado, `verificar: VERDE (169 s)`, `PUERTA VERDE · sello guardado`.
- Rinde: evidencia
- Revisión: subagente, sin nada que arreglar: la clave no filtra nada y no vio carreras. Dos menores, hechos: axe en la prueba del examen en la app y la prueba de claves únicas (sin ella, un ejercicio repetido colgaría la e2e). De paso, `frontend/x2.jsonl`.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, al primer intento sí; revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development (las pruebas de pantalla vistas fallar); de turno, accessibility-engineering: el atributo no entra al árbol accesible y la prueba nueva pasa axe. Saltada query-discipline: no hay consultas.
- Issues: Refs #500
- PR: #527

## Loop 345 · ISSUE · 2027-01-02
- Qué: #495. Agregué al final de `kotlin.json` el cuarto mundo de Kotlin, «Mapas, conjuntos y funciones de alcance» (`mapas-conjuntos-y-alcance`).
  - Tiene tres niveles de 12 ejercicios, cada uno con su trampa y con un `fix` después de un `bug` de la misma idea: `mapas` (la trampa es contar con `?: 0`), `conjuntos` (comparar como `Set`) y `funciones-de-alcance` (`apply` devuelve el objeto). El jefe tiene 9.
  - El mundo lleva un solo `match`: más de uno por mundo está en «Lo que queda abierto».
  - Kotlin está en `publicado.json`, así que el mundo lleva `since` sin fecha: `null` en `WORLD_SINCE` de `certification.ts` y en el fixture, y `None` en `certification.py`. También cambié la lista de `certification.test.ts`.
  - `gates.ts` no cambia: Kotlin ya tiene un nivel en `COLLECTIONS`.
  - README: 199 mundos, 783 niveles, 8973 ejercicios y 124 trampas, recontado con `totales.py` después de integrar #527 y #528 (el README chocó en los totales y lo rehíce con el recuento). `docs/DISEÑO.md`: Kotlin tiene cuatro mundos y lo abierto son las corrutinas y `Flow`.
- Por qué: el parte daba ISSUE con #495, el «Siguiente» del Loop 340. #500 lo tenía la otra corrida (loop/344, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7591`.
  - kotlinc 2.1.0, instalado de nuevo desde GitHub releases en `scratchpad/kt2/`, con `verif.py`: `kotlinc: 143 comprobaciones, 0 fallas`. Corrí cada fragmento, cada respuesta de input y de fix metida en su hueco o en su línea, el original de cada fix, cada opción de las trampas, los `order`, el `match`, el código de las lecciones (contra sus comentarios) y las 4 animaciones (contra sus `out`).
  - En cada bug, todos los errores caen en la línea de la respuesta: `no 'set' operator method providing array access`, `actual 'kotlin.Int?'`, `no 'get' operator method`, `unresolved reference 'length'`, `actual 'Caja'`, `only safe (?.) … calls are allowed on a nullable receiver` y `List<String>?`.
  - El arnés del revisor (`kh.py`, con sus casos `t1.py` y `t2.py`), repetido después de los arreglos: todo da lo esperado. Lo único distinto son diferencias de forma de su arnés: las `outputs` de las trampas con su porqué, el bug lógico que corre y el `order` sin su clase.
  - `leak.py` buscó cada respuesta y su lado derecho en la lección, en la animación y en los otros ejercicios. Encontró una (`mutableMapOf("pan" to 900)` en el `order`, cambiado) y después ninguna.
  - `npx vitest run` de content, certification, budget, search, Markdown.content, unlocks y demo: 271 pasan. `manage.py test progress content`: OK.
  - Puerta: `verificar: VERDE (199 s)` y, después de la revisión y con `origin/dev` integrado (#527), `verificar: VERDE (240 s)`, `PUERTA VERDE · sello guardado`, y otra vez con #528 integrado. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), con su propio arnés de kotlinc. Pasaron la estructura, el `since`, los totales, la semántica y las trampas. Encontró:
  - en el input de mapas, `mutableMapOf` con las dos claves, `toMutableMap()` y `Pair` con tipos daban la salida y no se aceptaban (ahora la consigna fija el mapa inicial y se aceptan las dos últimas);
  - la lección de conjuntos decía que `-` entre listas da un `Set`, y da una `List`;
  - faltaban formas en los fix de alcance (nombres del parámetro, `let(String::length)`, `count()`), en el del jefe (`getOrElse`, `?.count()`, que ahora pide usar `porNota` sin cambiar el `groupBy`, lo que cierra el arreglo por otra línea) y en el de conjuntos (`filter` con `contains`);
  - «el resultado de la última asignación» (es `Unit`: la asignación no es expresión);
  - dos fix con `lineFeedback` en todas las líneas sanas;
  - `?: 0` en cuatro ejercicios de mapas (el bug de solo lectura pasa a `in`);
  - `keys`, `values` e `in` sin enseñar (ahora están en la lección);
  - `getOrPut` sin acotar en el jefe.
  Todo arreglado y vuelto a correr en kotlinc.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, error-handling: miré el diff con «no tragar errores»; cada respaldo (`?: 0`, `getOrDefault`) está donde la clave que falta es un dato válido, y el `!!` del jefe se descarta con su motivo. Saltada: tech-debt (reserva; el cambio es contenido nuevo).
- Issues: Refs #495
- PR: #529

## Loop 346 · ISSUE · 2027-01-02
- Qué: tanda 1 de #524. Seis trampas, dos por pista, al final de un nivel cuya lección nombra el error (los niveles pasan de 12 a 13): NumPy `broadcasting` (restar `mean(axis=1)` a una matriz cuadrada calza por casualidad) y `errores-silenciosos` (`uint8` que da la vuelta); pandas `elegir-filas` (`loc[0]` después de filtrar da `KeyError`) y `limpiar` (`== np.nan` nunca encuentra un `NaN`); Matplotlib `figura-y-ejes` (`axs` de una dimensión con `subplots(1, 2)`) y `repetir` (`for ax in axs` da filas al pasar de `(1, 4)` a `(2, 2)`). Tres lecciones suman una frase con el error. README: 8928 ejercicios, 121 trampas. Cuatro ideas del issue cambiaron para no repetir lo que el nivel ya practica (el PR explica cada una).
- Por qué: el parte daba ISSUE; #524, en el orden de Falcon, y #495 lo tenía la otra corrida (loop/345, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7593`.
  - `verify.py` (scratchpad `par1/t524`) corre cada opción tal cual, con la escena simulada y los avisos a la vista, en NumPy 2.6.0 / pandas 3.1.2 / Matplotlib 3.11.2 y en NumPy 1.26.4 / pandas 2.3.3 / Matplotlib 3.9.4: cada salida coincide con `outputs`, igual en las dos (p. ej. `KeyError: 0`, `IndexError: too many indices for array: array is 1-dimensional, but 2 were indexed`, `AttributeError: 'numpy.ndarray' object has no attribute 'set_title'`, `uint8(44)`, `[50. 30. 10.]`).
  - Un script: ninguna frase nueva de las lecciones trae una respuesta del nivel; ninguna correcta es la única más larga. `totales.py`: `51 198 779 8928 121 13225`.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 301 pasan. Puerta: `verificar: VERDE (242 s)` y, tras la revisión, `verificar: VERDE (211 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`), nada bloqueante: las seis trampas correctas en NumPy 1.24–2.6, pandas 1.5–3.1 y Matplotlib 3.6–3.11 (también pandas 2.2 con CoW y los avisos como errores). Encontró:
  - la trampa de `elegir-filas` (entonces `sort_values` sin guardar) repetía el choice [2] de la misma ronda: ahora prueba el índice después de filtrar;
  - la de `repetir` quedaba regalada por el explain del input [3] y la frase nueva de la lección: se quitó la frase, el explain ya no adelanta la respuesta y la trampa cuenta el cambio de `(1, 4)` a `(2, 2)`;
  - el explain de `uint8` no decía «que cabe en `uint8`» (con 300, NumPy 2 lanza `OverflowError`);
  - en `limpiar`, la correcta era la única sin `==`: `== "NaN"` pasó a `.eq(np.nan)`.
  Todo arreglado y corrido de nuevo en las dos versiones.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, error-handling: los errores silenciosos como trampa (lo que falla sin avisar se muestra con su valor) y cada `outputs` con el mensaje exacto que dio el intérprete. Saltada: tech-debt (no hay código que se repita en este cambio).
- Issues: Refs #524
- PR: #528
- Siguiente: ISSUE (#524): tanda 2, trampas de scikit-learn, PyTorch, Django y PostgreSQL, cada una corrida de verdad (PyPI, un proyecto Django temporal y un Postgres real), y la de vista contra copia en `elegir-valores` de NumPy.

## Loop 347 · ISSUE · 2027-01-02
- Qué: tanda 2 y última de #524. Ocho trampas, dos por pista, al final de un nivel cuya lección nombra el error (los niveles pasan de 12 a 13): scikit-learn `metricas` (con clases de texto, `classes_` va en orden alfabético y la probabilidad de `"caliente"` es la columna 0) y `pipelines` (`make_column_transformer` descarta sin aviso lo que no nombra); PyTorch `tensores` (`reshape` no traspone) y `el-bucle` (`MSELoss` con `y` de otra forma: el broadcasting solo avisa y el peso queda en 0); Django `consultas` (`first()`/`last()` sin `order_by` van por `id`) y `relaciones` (otro orden, `values_list` o `Laser.objects` sobre lo traído con `prefetch_related` vuelven a consultar); PostgreSQL `tipos` (el decimal entra antes de dividir) y `psql` (un nombre creado con comillas conserva sus mayúsculas). Cada lección suma una frase con el error; el input [7] de `relaciones` pasa de `select_related` al cruce hacia atrás (`panes__precio__lt`). README: 8981 ejercicios, 132 trampas, más de 13 300 explicaciones, recontado con #529 integrado.
- Por qué: el parte daba ISSUE; #524, el «Siguiente» del Loop 346 (tanda 2). #495 lo tenía la otra corrida (loop/345, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 7593, backend: tests: 405`.
  - `verify.py`, `dj/verify_dj.py`, `dj/verify_dj_pg.py` y `verify_pg.py` (scratchpad `par1/t524b`) corren cada opción tal cual, con la escena simulada: scikit-learn 1.10.0 / torch 2.16.0 / numpy 2.6 / pandas 3.1 y scikit-learn 1.5.2 / torch 2.5.1 / numpy 2.1 / pandas 2.2 (PyPI); Django 6.1.3, 5.2.20 y 4.2.30 con SQLite y 5.2.20 con PostgreSQL 16.16 (consultas contadas con `CaptureQueriesContext`: 2 contra 5); el SQL en un PostgreSQL 16.16 real, cada opción en una transacción con rollback. Las 32 salidas coinciden con `outputs`, igual en todas las versiones (p. ej. `UserWarning: Using a target size (torch.Size([20]))…` y peso `3.7e-07`, `IndexError: index 2 is out of bounds for dimension 0 with size 2`, `porcentaje | 66`, `ERROR: relation "laseres" does not exist`).
  - Un script: ninguna frase nueva de las lecciones trae una respuesta del nivel (también su lado derecho), salvo `prefetch_related`, que la lección ya enseñaba; ninguna correcta es la única más larga. `totales.py`: `51 199 783 8981 132 13320`.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx budget search`: 301 pasan. Puerta: `verificar: VERDE (177 s)` y, tras la revisión y con `origin/dev` integrado, `verificar: VERDE (188 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`): las 32 opciones daban su `outputs` en todas las versiones. Encontró:
  - el README chocaba con #529 en la línea de totales (recontado, y «más de 13 300»);
  - tres frases nuevas (tensores, pipelines, relaciones) regalaban la forma de la correcta: ahora nombran el error sin darla;
  - `metricas` era el ejemplo de la lección con otro nombre (`[:, 1]` y 0.2): ahora las clases son textos y la correcta es la columna 0;
  - la trampa de `consultas` (el corte `[:3]` al final) repetía el fix [5], y la lección enumeraba las equivocadas: ahora es `first()`/`last()` sin `order_by`;
  - N+1 salía 6 veces en 13 en `relaciones`: el input [7] pasó a otra idea;
  - en `tipos`, la frase de la lección era la opción 3 con otros números, y la correcta era la única que no empezaba con `usado / capacidad`: frase general y `100 * usado / capacidad` (da 66 entero) como equivocada.
  Todo arreglado y corrido de nuevo en todas las versiones.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion; de turno, plain-language: `medir.py` sobre las consignas, explicaciones y frases nuevas (INFLESZ 76), y dos frases partidas en dos. Saltada: auth-and-authorization (son trampas de contenido: no tocan cuentas, claves ni permisos).
- Issues: Refs #524
- PR: #530

## Loop 348 · ISSUE · 2027-01-02
- Qué: #521. HTML y CSS suma un tercer mundo, `accesible-y-adaptable`, con tres niveles de 12 y un jefe de 10: `adaptable` (`@media` desde el teléfono, `max-width: 100%` y `height: auto`, `clamp()` y el zoom que angosta la ventana), `teclado-y-foco` (el orden del HTML, `tabindex`, un `<div>` con `onclick` que no es un botón, `:focus-visible` y «Saltar al contenido») y `lector-de-pantalla` (regiones, un `alt` que dice lo que aporta, el `<label>` que envuelve, la primera regla de ARIA, `aria-label` frente a `aria-labelledby` y el contraste de WCAG 2.2 AA: 4,5:1 y 3:1). `since: null` en `WORLD_SINCE` (frontend y backend) y en el fixture. README: 200 mundos, 787 niveles y 9027 ejercicios (con las trampas del Loop 347).
- Por qué: el parte daba ISSUE; #521 era el sugerido y #524 lo tenía la otra corrida (loop/347, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7593`.
  - Chromium (Playwright 1.63, Chromium 159), scripts temporales en el scratchpad: cada medida (`@media` en 599/600 y 639/640 con cada respuesta del input, la foto de 1200 px con cada respuesta del fix a 390 y 1400 px, `clamp()` a 300, 400, 600 y 1000 px), el recorrido de Tab (`<div onclick>` y `role=button` fuera, `tabindex` 1 y 2 antes que el resto, `row-reverse` sin cambiar el orden, Enter y Espacio), `:focus-visible` con Tab y no con clic, las 64 formas del contorno (todas dan `solid 4px rgb(26, 95, 180)`), y los nombres del árbol de accesibilidad de Chromium (el gráfico, las 24 formas del `<img>` y las 48 del `<button>` del jefe dan el nombre pedido).
  - WCAG 2.2 y ARIA buscados con WebSearch (sin WebFetch): solo títulos y direcciones de la W3C; las cifras salen de lo sabido y de Chromium.
  - Un script: ninguna lección trae la línea entera de una respuesta; ninguna correcta es la única más larga; ningún `match` repite palabra. `totales.py` tras integrar origin/dev: `51 200 787 9027 132 13393`.
  - `npx vitest run src/content/ src/core/certification.test.ts src/ui/Markdown.content.test.tsx src/core/budget.test.ts`: 328 pasan. Puerta: `verificar: VERDE (231 s)`, tras la revisión `verificar: VERDE (225 s)` y sobre el SHA integrado `verificar: VERDE (263 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, con Chromium 159). Confirmó las medidas, el teclado, los nombres y las cifras. Encontró:
  - el fix de la portada aceptaba `width: 100%` sin `;`, que se pega a `max-width` y Chromium descarta las dos (la foto seguía en 1200): fuera; suma `inline-size: 100%;` y la consigna dice los 1200 px;
  - faltaban formas del contorno (color primero, `#1A5FB4`, `rgb()`), del `@media` (`only screen`, `all and`, `(40rem <= width)`) y comillas mezcladas en los fix de HTML;
  - un `<span class="sr-only">` o un texto daban el mismo nombre: los dos fix de HTML piden «con un atributo»;
  - «el foco sigue al HTML» solo por omisión (`reading-flow: flex-visual`); la animación decía que el foco salta al `<main>` (va a lo primero enfocable dentro) y se saltaba «Tienda» y «Ayuda»;
  - temas repetidos: `@media (min-width…)` en cinco ejercicios, el order que repetía `flexbox-y-grid`, el div a button tres veces y el alt del logo que repetía `enlaces-e-imagenes`: [1] pasa al zoom, [10] a escribir un `clamp()`, el jefe [1] al `<label>` que falta y el bug del lector al `alt` de un gráfico;
  - el explain del `tabindex` del jefe no explicaba el orden: ahora con 1 y 2.
  Todo arreglado y vuelto a correr en Chromium con mis scripts y los del revisor.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, plain-language (reserva): `medir.py` sobre las cuatro lecciones da INFLESZ 85 y 13,1 palabras por frase. Saltada: auth-and-authorization (el cambio es contenido de HTML y CSS, sin cuentas ni claves).
- Issues: Refs #521
- PR: #531

## Loop 350 · ISSUE · 2027-01-02
- Qué: #522. pandas suma un tercer mundo, `remodelar` («Remodelar sin sorpresas»), con 47 ejercicios y 1 trampa: `ancha-y-larga` (12: `melt`, `pivot`, `pivot_table` con `aggfunc`), `cambiar-sin-sorpresas` (13, trampa `esclusa`: Copy-on-Write de pandas 3, asignación encadenada, `inplace` sobre una columna sola, una columna guardada en una variable, `loc` en un paso y `assign`, también con `lambda`), `vectorizar` (12: columnas enteras en vez de `apply` o `for`, `np.where`, `map` frente a `replace`, `.str`, `astype("category")` y `memory_usage(deep=True)`) y `jefe-remodelar` (10). `since` sin fecha de `pandas/remodelar` en `certification.ts`, `certification.py`, el fixture y la lista de `certification.test.ts`; README recontado.
- Por qué: el parte daba ISSUE; #522 era el sugerido y #523 lo tenía la otra corrida (loop/349, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7593`.
  - Un script (`verify.py`, en el scratchpad) corre cada bug, cada respuesta de cada fix, cada opción de la trampa, los inputs y el código de las lecciones en pandas 2.2.3, 3.0.0 (Python 3.14) y 3.1.2 (con y sin pyarrow, Python 3.13 y 3.14): `FALLAS: 0` en los cinco. Lo que cambia entre 2.2 y 3 (`df["c"][filtro] = x`, `s = df["c"]; s.iloc[0] = …`, `df["c"].fillna(…, inplace=True)`, `abierta[:] = False`) lo dice el texto, y cada ejercicio que depende de eso dice «en pandas 3».
  - Documentación de pandas buscada con WebSearch (sin WebFetch): solo títulos (guía «Copy-on-Write (CoW)» 3.0, migration guide, `ChainedAssignmentError`, anuncio de 3.0). La evidencia fuerte son las corridas y los textos de los avisos de 3.1.2.
  - Un script: ninguna lección trae la línea entera de una respuesta; ninguna correcta es la más larga; cada lección de 152 a 247 palabras. `totales.py`: `51 201 791 9074 133 13454` antes de integrar.
  - `npx vitest run src/content/ src/ui/Markdown.content.test.tsx src/core/`: 907 pasan; `manage.py test content`: OK. Chromium a 390 y 320 px: axe sin violaciones propias (`page-has-heading-one` sale igual en `agrupar`) y sin scroll horizontal. `flock … npx playwright test --trace off`: 187 pasan. Puerta: `PUERTA VERDE · sello guardado` en cada commit.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, con pandas 3.0.0 y Python 3.14). Confirmó todo lo técnico, también `ChainedAssignmentError` en 3.14. Encontró:
  - la trampa era el ejemplo de la lección con otros nombres y repetía el contraste del match y del bug de los 8 primeros (y tres ejercicios del mundo 1): ahora es una columna guardada en una variable (`abierta[:]`, `abierta.iloc[1]`), que solo tiene este nivel;
  - los 7 bugs se resolvían por descarte (import, datos, línea mala, print): cada uno lleva una línea de trabajo más (`str.strip`, `str.lower`, `sort_values`, `round`, un filtro);
  - temas repetidos 4 o 5 veces (asignación encadenada; `map`/`replace`; `apply` por fila): a lo más 3 por nivel, con `assign` y `lambda`, devolver una columna a la tabla, `np.where` y `astype` para escribir, y `.str`;
  - el explain de vectorizar #0 daba el fix #11, `astype` no se enseñaba, el fix de humedad rechazaba la forma con `loc` e `isna` que enseña su nivel, y faltaban formas equivalentes (`pd.pivot`, `set_index`/`unstack`, `groupby`/`unstack`, `aggfunc=sum`, `mul`, atributos);
  - «cientos de veces» (midió ~1500): «cientos o miles»; «tarda minutos» sin medir: fuera; el jefe estrenaba `assign` con `lambda`: ahora se enseña en su nivel.
- Modelos: la sesión (Opus 5.5) en todo, al primer intento en la puerta; revisión: subagente `revisor-loop`.
- Skills: design-critique (de turno): las animaciones se partían a 320 px; el código de las tres `table` bajó a 24 caracteres por línea. Saltadas: accessibility (calzó la de turno; axe y 320 px se pasaron igual) y migration-safety (no cambia el progreso).
- Issues: Refs #522
- PR: #532

## Loop 349 · ISSUE · 2027-01-02
- Qué: #523. Linux suma un tercer mundo, `discos-y-tareas` («Discos, búsquedas y tareas»), con 46 ejercicios y 2 trampas: `buscar` (12: `find` por nombre, tipo, tamaño y fecha, `-exec … {} +` y `\;`, `-delete`; trampa `puente`: el patrón sin comillas con dos archivos que calzan), `discos` (12: `lsblk`, `blkid`, `mount`, `umount`, `findmnt`, `/etc/fstab` con `UUID=`, `df` frente a `du`; el único `match` del mundo), `tareas` (12: los cinco campos de cron, su `PATH` corto, `OnCalendar=`, `OnBootSec=`, `Persistent=`, `Unit=` y `list-timers`; trampa `reactor`: el `%` de cron) y `jefe-discos-y-tareas` (10). Cada fix va después de un bug de su misma idea. `since` sin fecha de `linux/discos-y-tareas` en `certification.ts`, `certification.py`, el fixture y la lista de `certification.test.ts` (linux antes que pandas); README recontado con `totales.py` después de integrar #531 y #532: 202 mundos, 795 niveles, 9120 ejercicios, 135 trampas, computación 308 niveles y 3542 ejercicios.
- Por qué: el parte daba ISSUE; #523 era el sugerido y #521 lo tenía la otra corrida (loop/348, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 7593, backend: tests: 405`.
  - `verif.py` (en el scratchpad): `318 comprobaciones, 0 fallas`, contra Linux de verdad. find 4.9.0 en un árbol temporal: cada respuesta de input y de fix, los bugs (solo su línea falla; `set -f` en otra línea no arregla el del jefe), las cuatro opciones de la trampa (sin comillas: `paths must precede expression: `viejo.log'`) y la animación. `mount`/`umount`/`blkid`/`findmnt` sobre una imagen loop ext4; los UUID de la semilla grabados con `tune2fs -U` para que `mount -a --fstab` dé los errores exactos del bug (`UUID=…: mount point does not exist`) y del fix (`mount: ext4: mount point does not exist`); `df` 21 MiB frente a `du` 1 MiB con un archivo borrado abierto, y 1 MiB al cerrarlo.
  - cron: croniter (venv temporal) para cada línea, y el cron de Ubuntu (3.0pl1-184ubuntu2, sacado del .deb) corriendo un minuto: `PATH=/usr/bin:/bin`, `node`-like `not found` sin `PATH=`, las cuatro opciones del `%` (solo `+\%F` y `+\%Y` dejan archivo), y `mon-sat`, `Mon-Sat` y `MON-SAT` corren un sábado.
  - systemd no corre en el contenedor: `systemd-analyze calendar` (255) para cada `OnCalendar`, `systemd-analyze verify` para el timer de la lección y `OnBootSec`/`OnStartupSec` (y `onbootsec` rechazado), y el man de systemd 255 (del .deb) para `Persistent=`, `Unit=`, `OnBootSec=` y `list-timers [PATTERN]`. `systemctl list-timers` y `lsblk -f` con UUID (sin udev) no se pudieron correr.
  - Un test temporal con `checkInput`/`checkFix` de verdad: se rechazan `-size +500m`, `'*.GZ'`, `/VAR/LOG`, `/dev/SDB1`, `-type D`, `onbootsec` y `mon-sun`; se aceptan todas las respuestas, `lsblk -o uuid,fstype`, `MON 06:00` y `SUN`.
  - `npx vitest run src/content src/core/certification.test.ts src/core/budget.test.ts src/ui/Markdown.content.test.tsx`: 328 pasan. Chromium a 390 y 320 px en la guía del mundo: sin scroll horizontal (las líneas de fstab se desplazan dentro de su bloque). Puerta: `verificar: VERDE (220 s)`; con #531 `VERDE (157 s)`; tras la revisión y con #532, un rojo del backend (`caseSensitive` antes de `placeholder`: no daba los mismos bytes que `export_content`), arreglado, y `verificar: VERDE (148 s)`, `PUERTA VERDE · sello guardado`. Sin e2e: no cambia ninguna pantalla.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Confirmó lo técnico en Linux real. Encontró:
  - los input de find y mount aceptaban comandos que fallan (`-size +500m`, `/dev/SDB1`): ahora con `caseSensitive`;
  - faltaban formas en los fix (comillas dobles, `"{}"`, `';'`, `-type f`; `mon-sat`; `-exec rm` en el del jefe, que ahora pide la acción propia de find);
  - el `PATH=` regalado por una explicación y por la línea 0 del bug (ahora `MAILTO=`), y la lección daba el escape `\%`;
  - la trampa de buscar era el ejemplo de la lección con otro nombre: ahora con dos archivos que calzan;
  - tres ejercicios de tareas repetían `servicios` (`enable --now`, el order de `daemon-reload`, `journalctl -u`): ahora `list-timers` con un nombre, `OnBootSec` y qué activa un timer sin `Unit=`; minuto/hora salía 4 veces (23:45 pasa a `*/15`), y la correcta era la más corta en 7 choice;
  - menores: una choice de lsblk pasa a `findmnt`, la lección enseña que `Persistent` corre una vez, «el UUID no cambia salvo que la formatees», y `set -f` arreglaba el bug y el fix del jefe.
  Todo arreglado y vuelto a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, design-critique: miré la guía del mundo en Chromium a 390 y 320 px; los comentarios del bloque de `find` no se veían en el teléfono (pasaron a una lista) y la cabecera del crontab se acortó. Pendiente: a 320 px el código en línea `-iname` se parte en el guion (CSS de toda la app). Saltadas: accessibility (reserva; no cambia ninguna pantalla) y migration-safety (no hay migraciones).
- Issues: Refs #523
- PR: #533

## Loop 351 · ISSUE · 2027-01-02
- Qué: #519. Un tipo de puzzle nuevo, `selectores` («Selectores», el 15.º): el jugador escribe el selector CSS que toma justo los elementos marcados de una bodega, y cada puzzle dice qué no debe tomar. Diez puzzles (`p`, `.fragil`, `#b li`, `.estante>*`, `.fragil+*`, `hr~*`, `[data-destino=marte]`, `li:first-child,li:last-child`, `li:nth-child(3n)`, `.caja:not(.fragil)`), con par en caracteres (los espacios no cuentan, salvo el combinador de descendiente) y estrellas por distancia al par. Motor propio en `selector.ts` (analizador y comparador de derecha a izquierda, sin DOMParser ni CSS real: lo que escribe el jugador queda como texto de React), que rechaza con un mensaje claro lo que no enseña (`[class…]`, `[id…]`, escapes, `::`, `:has`, `of`, flags, números de nth sobre 999, …) y separa lo inválido (Chromium también lanza) de lo no soportado. Se abre con `html-css/selectores` (8) y el jefe `html-css/jefe-css` (2); la lección suma «Más precisos» (`*`, `+`, `~`, atributos, `:first-child`/`:last-child`, `:nth-child`, `:not`) y el repaso del jefe, `:nth-child` y `:not`. `PUZZLE_KINDS` del backend con su test, 136 puzzles en README, backend/README, DISEÑO (sección «Selectores con motor propio»), conteos y Markdown.
- Por qué: el parte daba ISSUE; #519 era el sugerido y #523 lo tenía la otra corrida (loop/349, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7593`.
  - `e2e/estatico/selectores.e2e.ts`: 1500 árboles al azar × 15 selectores al azar y mutados, el motor contra `document.querySelectorAll` de Chromium, 0 diferencias (con umbrales: más de 15 000 aceptados, 4000 que toman algo y 1500 inválidos); el selector de referencia de cada puzzle en Chromium; los diez puzzles en los dos diseños a 320 y 390 px: axe de la página entera, sin scroll horizontal, controles de 44 px y resueltos con el teclado.
  - Vitest: 74 casos fijos medidos en Chromium, uno por forma, más los de la revisión (atributos sin mayúsculas, espacio no separable, `\v`); trampas por fuerza bruta (nada más corto que el par, y un oráculo de 60 bodegas mutadas hasta par+3) que fallan con los árboles viejos: se cerraron `p+* li`, `.fragil,p`, `ul,hr~*`, `[data-destino~=marte]`, `li:last-child,li:nth-child(4n+1)`, `*+*>:nth-child(3n)`, `li+:not(.fragil)`, `.caja:nth-child(2n)` y otras; las del motor (`-->`, NUL, nth cerca de 2^31, `&`) se encontraron en la comparación al azar. `npx vitest run src/puzzles/selectores`: 223 pasan; las 7 nuevas de la revisión fallan sin su arreglo.
  - Puerta: `verificar: VERDE (158 s)` y `VERDE (155 s)`; e2e completa: 189 pasan y 4 rojos en `temas.e2e` (la semilla dejaba Selectores cerrado), arreglado, y 9/9. Con #533 integrado (`e3f07cb8f`): `PUERTA VERDE · sello guardado` (170 s) con un rojo de carga, `src/screens/Workshops.test.tsx`, que pasa aislado (carga 3.7 en 4 núcleos); e2e completa con candado: `193 passed (4.5m)`. README recontado con `totales.py`: 202 mundos, 9120 ejercicios, 135 trampas (sin cambio).
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró:
  - el HTML no mostraba el texto de un elemento con hijos (la llave en «Herramientas»): ahora va tras su etiqueta, con test;
  - la ayuda del tipo daba `[data-destino=marte]`, la solución de un puzzle: ahora `[type=email]`;
  - los atributos que HTML compara sin mayúsculas (`type`, `lang`, …) daban otra cosa que Chromium: ahora se comparan igual, y el generador de la e2e los mezcla;
  - `:nth-child()` recortaba el espacio no separable y `\v`: ahora solo los espacios de CSS, y el mensaje dice «un espacio raro (no separable)»;
  - menores: el «no debe tomar» de «Sueltas en el estante» se repetía, una rama muerta y el orden de un import.
  Todo arreglado y vuelto a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: la sesión (opus) · high, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion, test-driven-development (cada trampa y cada diferencia con Chromium, primero como test rojo) y accessibility-review (axe, 44 px, teclado y lectores en la e2e). De turno, cazar-bugs: la comparación al azar contra Chromium y la fuerza bruta de trampas son su «buscar el caso que rompe».
- Issues: Refs #519
- PR: #534

## Loop 352 · ISSUE · 2027-01-02
- Qué: #525. Un taller de React, «El panel de la tripulación» (8 pasos: componentes, props, valor por omisión, listas con `key`, condiciones, lista vacía, un reductor puro y `useReducer` con botones), y su lab, «Botiquín de a bordo». El componente nunca corre como JavaScript: `parseJsx` (el compilador de TypeScript, en el worker) arma el árbol y `workshops/jsx-reader.ts` lo evalúa sin nada del navegador (ni globales, ni prototipos, ni `constructor`), con topes de pasos, llamadas, anidado, texto, valores recorridos y letras dibujadas, y lo dibuja con las reglas de `react-dom/server`. Cada botón se toca una vez, ya dibujado, y se anota lo que manda a `dispatch`. La vista previa va en el marco de HTML y CSS (`sandbox=""`, `PREVIEW_CSP`, sin `allow-*`). Puertas `react/listas-y-condiciones` y `react/use-reducer`; certificación con `since: null`. DISEÑO («React sin ejecutar el componente»), CLAUDE.md «Seguridad», README, backend/README, CONTENIDO y la portada.
- Por qué: el parte daba ISSUE y #525 era el sugerido; #519 lo tenía la otra corrida (loop/351, par-2). Corrida en paralelo (par-1).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7593`.
  - `npx vitest run src/workshops`: 276 pasan. `jsx-reader.test.ts` (65) compara cada caso y cada forma correcta de cada paso con `renderToStaticMarkup` de verdad (solo sobre el contenido del repo); exige un error típico por prueba; y prueba ataques y topes: globales del navegador, prototipos, un dibujo de 300 M de letras, `String`/`join`/`JSON.stringify` de listas que se repiten, mil botones que dan vueltas, un spread con `onclick"`, `<sCRIPT>`.
  - Pantalla (`Workshops.test.tsx`: onError que no corre, marco aislado con CSP, `window` explicado, pista y Ctrl+Enter) y certificación en los dos lados (`test_certificates`: 27 OK).
  - e2e de React en Chromium: la tabla de errores y variantes, un paso con Esc/Tab/Enter, los ataques (fetch, window.parent, top.location, cookies, localStorage, alert, el constructor de Function, while(true)) sin petición, diálogo ni cambios en título, URL, almacenamiento o cookies; el botón del marco que no hace nada; 390 px con axe.
  - Puerta: `verificar: VERDE (160 s)`; e2e completa `192 passed (4.4m)`. Con #534 integrado (`18ef5511f`): `verificar: VERDE (151 s)` y e2e completa con candado, `199 passed (4.6m)`. README recontado con `totales.py`: 51 pistas, 202 mundos, 795 niveles, 9120 ejercicios y 135 trampas (sin cambio).
- Rinde: producto
- Revisión: subagente (el revisor de la sesión que lanzó la corrida). Encontró:
  - un reductor `const crewReducer = (…) => …` quedaba sin nombre y no se reconocía: ahora toma el de su `const`, con variantes en el paso 8 y en el lab;
  - lo dibujado no tenía tope total, y `str`/`toJson` no contaban pasos ni largo (3^20 ramas, 400 M de letras): ahora hay tope de letras dibujadas, de valores y de largo, con un test de cada caso;
  - los botones solo se revisaban por tener `onClick`: ahora se tocan y se mira la acción con su `id`;
  - menores: `data-on` sin escapar, etiquetas de página con mayúsculas, `<a href="">`, `let` por vuelta en un `for`, `JSON.stringify` con `undefined`, la base de `toString`, el mensaje de una llamada cuando el programa lanza y la e2e sin teclado.
  Todo arreglado y vuelto a correr; los tests de los arreglos se escribieron junto con el arreglo, no antes.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus), no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, cazar-bugs: su tabla de entradas hostiles y de crecimiento sin tope guió los ataques al lector (aun así, tres de los hallazgos de la revisión eran de esa clase).
- Issues: Refs #525. Para el dueño: la llave del taller es del mundo 1, pero los pasos 7 y 8 usan lo de los mundos 2 y 3 (se dejó como pidió el issue).
- PR: #535

## Loop 353 · ISSUE · 2027-01-02
- Qué: #518. Un tipo de puzzle nuevo, `subredes` («Subredes», el 16.º): una red de switches, cables, PCs y routers con campos para llenar (IP, máscara en CIDR o en puntos, puerta de enlace, rutas) y metas de dos clases: «se hablan» (el paquete llega y la respuesta vuelve) y «no le llega nada». Ocho puzzles: cuatro de una red (`redes/subredes`), tres con uno o dos routers (`redes/enrutamiento`) y «Salida a internet» (`redes/jefe-internet`), que dice que en la realidad 10/8 es privada y R1 haría NAT. Sin par: 3 estrellas sin pruebas fallidas, y probar con algo vacío no cuenta. Motor `net.ts`: lee IPv4, prefijos, máscaras y redes de destino estrictas como `ipaddress` de Python (salvo la máscara invertida), entrega directo en la red de la interfaz si alguien en ese switch tiene la dirección, y si no usa la ruta de prefijo más largo hacia un siguiente salto de su red; solo reenvían los routers; TTL de 16; campos de hasta 40 caracteres y lo escrito repetido corto y sin comillas invertidas. `PUZZLE_KINDS` del backend con su test, 144 puzzles en README, backend/README, DISEÑO («Subredes, un modelo que calza con Python»), conteos y Markdown.
- Por qué: el parte daba ISSUE y #518 era el sugerido; #525 lo tenía la otra corrida (loop/352, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 405, frontend: tests: 7817`.
  - `python3 -I frontend/src/puzzles/subredes/casos_ipv4.py` → `ipv4.casos.json: 2525 casos (Python 3.13.18)`; `net.test.ts` los compara (direcciones con la mitad rotas, prefijos y máscaras, red y broadcast, destinos estrictos, 300 tablas de prefijo más largo) y trae una prueba por regla: 0 diferencias con Python.
  - `puzzles.test.ts`: fuerza bruta de trampas (cada cambio de uno y dos campos con sus valores cercanos, los puzzles de uno o dos campos con cada dirección de sus /24, 4000 al azar; hasta 75 000 configuraciones en «Salida a internet»): todo lo que cumple las metas deja igual quién le llega a quién. Control: sin su «no le llega nada», «La máscara que falta» da la trampa `/25` (`A>C:10`). Nueva de la revisión: cada «no le llega nada» falla con alguna configuración bien escrita (con un A→C fijo agregado, falla: `expected [ 'A→C' ]`).
  - `Subredes.test.tsx` (axe, Mayúsculas+Tab y Enter, estrellas por pruebas fallidas, lo escrito como texto) y `subredes.e2e.ts`: los ocho en clásico y Terminal a 320 y 390 px, axe de la página entera sin probar, con una prueba fallida y resuelto, tablas dentro del ancho, campos de 44 px, con el teclado.
  - Puerta: `verificar: VERDE (149 s)`; e2e completa con candado `197 passed (4.5m)`. Con los arreglos y #535 integrado (`d87b3835a`): `verificar: VERDE (298 s)`, `PUERTA VERDE · sello guardado`; e2e completa con candado `203 passed (5.1m)`. `totales.py`: 51 pistas, 202 mundos, 795 niveles, 9120 ejercicios, 135 trampas, 13 516 explicaciones (sin cambio); puzzles 144.
  - Sin `ip` (iproute2) en el contenedor: no se comparó con Linux real; DISEÑO dice que la red es un modelo (sin ARP, rp_filter, cortafuegos ni NAT).
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró:
  - `inputMode="decimal"` en los campos: en iOS es-CL trae coma y no trae `/`; ahora `text`;
  - «Salida a internet» chocaba con el jefe, que enseña NAT para lo privado: la historia lo dice;
  - antropomorfismo («creería», «no conoce», «no sabe llegar»): ahora «la red de A incluye a C» y «no tiene una ruta hacia»;
  - dos «no le llega nada» que no podían fallar (A→D en «La puerta de enlace», A→C en «Dos oficinas»): cambiada a A→E con la máscara de A para llenar, y quitada; test nuevo;
  - menores: la puerta de enlace que es la propia IP ahora lo dice; un destino sin barra avisa en vez de leerse como /32; la prueba de pantalla usa Mayúsculas+Tab; el howTo dice «paquete IP dirigido a C» y que no hay ARP.
  Todo arreglado y vuelto a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-2 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, security-review: su lista de validación de entradas guió el tope de 40 caracteres, la lectura con expresiones ancladas, el eco corto sin comillas invertidas y el dibujo solo como texto de React.
- Issues: Refs #518
- PR: #546

## Loop 354 · ISSUE · 2027-01-02
- Qué: issue #536. El código en línea ya no se corta después de un guion: `Inline` (`ui/Markdown.tsx`, `joinDashes`) junta cada guion, o cada `--`, con la palabra que lo sigue en un tramo `.code-join` (`white-space: nowrap`). El tramo tiene 12 caracteres como mucho; si la palabra es más larga, un solo grafema. U+2010 y U+2011 cuentan como guion. La regla también va en las páginas estáticas y en el `-R` de la ayuda de Permisos, y DISEÑO.md explica el porqué.
- Por qué: a 320 px, `find ~/fotos -iname '*.jpg'` terminaba un renglón en `find ~/fotos -`, y un guion solo al final se lee como otra cosa (octava pasada de Falcon). Corrió en paralelo con par-2 (#518).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 7889` (873e55b4b, `verificar: VERDE (150 s)`).
  - e2e nueva en `lectura.e2e.ts` (a 320 px, letra por letra, con el párrafo corrido de 0 a 39 caracteres; diseños clásico y Terminal, y letra al 200 %): sin el cambio, 3 fallos y 54 cortes en la guía de Linux; con él, `3 passed`.
  - Medida aparte de las 202 guías a 320 px con la letra al 200 %: 891 tramos, el más ancho de 203 px, ninguno se sale y ninguna guía se desplaza de lado.
  - `Markdown.code.test.tsx` y la prueba nueva de Permisos: `77 passed`. La de Permisos, sin el cambio: `1 failed`.
  - Puerta: `verificar: VERDE (172 s)`; e2e completa con candado `202 passed (5.5m)`. Con los arreglos y #546 integrado: `verificar: VERDE (213 s)`, `PUERTA VERDE · sello guardado`; e2e completa con candado `206 passed (5.2m)`. `totales.py`: 51 pistas, 202 mundos, 795 niveles, 9120 ejercicios, 135 trampas, 13 516 explicaciones (sin cambio).
- Rinde: ruta
- Revisión: subagente (`revisor-loop`). Encontró:
  - el tramo tomaba solo una letra: `--now` se leía «--n» y «ow» en el árbol de accesibilidad; ahora toma la palabra entera, con tope de 12;
  - el regex partía grafemas (`-👍🏽`, una tilde combinante): ahora los toma enteros;
  - una fila de guiones armaba un tramo largo: dos guiones como mucho;
  - U+2010 y U+2011 no contaban como guion;
  - el `-R` de Permisos, armado a mano, se podía cortar;
  - el comentario de la prueba no decía que las pruebas por semilla pasan también sin el cambio.
  Todo arreglado, cada punto con su prueba, y vuelto a medir.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion; accessibility-review: se revisaron el lector de pantalla y el zoom al 200 %. En el árbol de accesibilidad de Chromium (`Accessibility.getFullAXTree`, guía de Linux), `enable --now` sale ahora como «enable » y «--now». De turno, performance-optimization: medir antes de cambiar. Se contaron los tramos del DOM (583 en las lecciones, 31 como mucho en una guía) y no hizo falta optimizar.
- Issues: Refs #536
- PR: #547
- Siguiente: que los puzzles que arman su `<code className="inline-code">` a mano (Selectores, Banco, Misterio, Ramas…) pasen por `joinDashes`.

## Loop 355 · ISSUE · 2027-01-02
- Qué: #520. Un tipo de puzzle nuevo, `planificador` («Planificador», el 17.º): armar la línea de tiempo de una CPU de uno o dos núcleos, eligiendo la política (FIFO, SJF, SRTF, round robin con quantum de 1 a 20, prioridad con y sin expropiar) o escribiendo el plan a mano (`C A B`; `A2 B A` donde se puede partir), con metas de espera promedio, espera seguida, cambios de contexto, espera de unos procesos y plazos. Ocho puzzles: el convoy, elegir la política, por turnos y la alarma (`sistemas-operativos/planificar-la-cpu`); SRTF a mano, la inanición, dos núcleos y plazos (`sistemas-operativos/jefe-concurrencia`). Motor `model.ts` (simulación por ms, empates por llegada y lista, round robin con la vuelta detrás de los que llegan, núcleo 1 primero; planes de hasta 60 caracteres, duraciones de 1 ms o más). Pantalla con tabla de procesos, metas con su porqué, diagrama de Gantt y dos tablas. Las lecciones suman cambio de contexto y prioridad expropiativa («Planificar la CPU») y SRTF, plazos y dos núcleos (jefe). `PUZZLE_KINDS` del backend con su test, 152 puzzles en README, backend/README, DISEÑO («Planificador, un motor que calza con otro en Python»), conteos y Markdown.
- Por qué: el parte daba ISSUE y #520 era el sugerido; #536 lo tenía la otra corrida (loop/354, par-1). Corrida en paralelo (par-2).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 7946, backend: tests: 406`.
  - `python3 -I frontend/src/puzzles/planificador/casos_planificador.py` → `600 simulaciones y 600 planes (320 con problema)`; `model.test.ts` los compara (las seis políticas en uno y dos núcleos, y nueve códigos de problema): 0 diferencias. Mutación de control (las llegadas después de la vuelta en round robin): 4 pruebas rojas.
  - Fuerza bruta exhaustiva en TypeScript y en Python (hasta 7560 respuestas en «Nadie se queda atrás»): cuentan lo mismo; resuelven solo `D B C A`, `sjf`, `rr/2` y `rr/3`, `prio-exp`, `A1 B2 C1 B2 A5`, tres planes, `srtf` y ocho repartos; cada meta falla con alguna y hace falta; en los planes con espera promedio el tope es el óptimo (12 y 6 ms en total); las escrituras alternativas y 3000 al azar por puzzle caen en lo contado; las cifras de cada explicación, con su prueba.
  - `Planificador.test.tsx` (axe, flechas entre políticas, Tab y Enter, estrellas, lo escrito como texto) y `planificador.e2e.ts`: los ocho en clásico y Terminal a 320 y 390 px, axe de la página entera sin probar, con una prueba fallida y resuelto, tablas y Gantt dentro del ancho, campos de 44 px. La primera corrida encontró la tabla de plazos en 355 px a 320: arreglada.
  - Puerta: `verificar: VERDE (274 s)`; e2e completa con candado `207 passed (5.3m)`. Con la revisión y #547 integrado: `verificar: VERDE (290 s)`, `PUERTA VERDE · sello guardado`; e2e `210 passed (5.5m)`. Con #548 integrado: `verificar: VERDE (258 s)`, e2e `210 passed (5.0m)`. `totales.py`: 51 pistas, 202 mundos, 795 niveles, 9120 ejercicios, 135 trampas, 13 516 explicaciones (sin cambio); puzzles 152.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, 20 108 casos contra su propio simulador, 0 diferencias). Encontró:
  - cuatro puzzles pedían lo que sus lecciones no enseñaban (prioridad expropiativa, SRTF, plazos, dos núcleos): las dos lecciones lo suman, con pruebas del modelo, y el README lo dice;
  - un proceso de 0 ms colgaba la simulación: se rechaza, con prueba de los datos;
  - el espacio duro no separaba: ahora sí, en TypeScript y Python;
  - «Termina» y «Plazo» salían como duraciones: ahora `t = 8`;
  - faltaba probar que las escrituras alternativas caen en lo contado, y que `split` va con un núcleo: pruebas nuevas.
  Todo arreglado y vuelto a correr.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-2 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, error-handling: los problemas de un plan como códigos (`PlanError`) y un aviso que dice qué pasó y cómo se arregla, sin contarlo como prueba fallida.
- Issues: Refs #520
- PR: #549

## Loop 356 · ISSUE · 2027-01-02
- Qué: issue #537. Las trampas de JavaScript, TypeScript y Python se comprueban solas. `frontend/src/content/traps.test.ts` (con su corredor en `frontend/src/test/traps.ts`) corre cada opción de las 12 trampas de `javascript`, `nodejs`, `typescript` y `python` con el corredor de los programas del jugador (`runCode`: `new Function` en modo estricto, Sucrase y el revisor de tipos para TypeScript, el Pyodide de node_modules para Python; sin red), con la escena como grabadoras. Exige que la correcta corra y cumpla la meta de su trampa (`goal`, escrita a partir del enunciado), que ninguna equivocada la cumpla y que cada una termine distinto. También, que el literal con que empieza la salida sea el valor que hay, que las llamadas que nombra hayan llegado, que nombre un error solo si lo hubo y, en TypeScript, que cada opción compile. Next.js, React, HTML y CSS, Django y las bibliotecas de datos quedan en `UNCHECKED`, con su motivo y su cuenta. CONTENIDO.md dice qué se lee solo y qué sigue a mano.
- Por qué: CONTENIDO pedía correr cada `outputs` a mano y nada lo comprobaba (octava pasada de Falcon). Corrió en paralelo con par-2 (#520).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8000` (304ce7ee7, `verificar: VERDE (206 s)`).
  - Las 12 trampas de hoy pasan todas las reglas: ninguna estaba mal y no se tocó contenido.
  - Rompí a propósito dos semillas reales: en la de `??` puse `espera = 0` en la salida de `||`, y en la de `sorted` puse `[7, 19, 42]` en la salida de `reverse=True`. La prueba falló con `la salida dice espera = 0, y dio 5` y `la salida dice ruta = [7, 19, 42], y dio [42, 19, 7]`, y las dejé como estaban (`git checkout`).
  - Cambié la respuesta marcada a cada una de las otras opciones en las 12 trampas (31 casos): todos fallan (`NOT CAUGHT []`).
  - 13 pruebas del corredor alteran una trampa en memoria: otro valor, otra respuesta, una equivocada igual a la correcta, una llamada que no llegó o que no existe, un error callado, lo que imprime la sonda, comillas en lo impreso, un tipeo en la correcta y una opción que no compila. La de la sonda falla sin su arreglo (`Received []`).
  - Tiempo: el archivo tarda de 2,4 a 3,0 s solo (tres corridas, carga 7). En la puerta corre en paralelo con los demás.
  - Puerta: `verificar: VERDE (279 s)`; con los arreglos de la revisión, `verificar: VERDE (253 s)`, `PUERTA VERDE · sello guardado`. e2e completa con candado: `205 passed, 1 failed (5.8m)`. La que falló es `lectura.e2e.ts:700` (Terminal, un tope de 30 s con carga 6). Sola, con `--repeat-each 3`, dio `72 passed`. `totales.py`: 51 pistas, 202 mundos, 795 niveles, 9120 ejercicios, 135 trampas, 13 516 explicaciones (sin cambio).
- Rinde: evidencia
- Revisión: subagente (`revisor-loop`). Encontró:
  - lo que imprimía la sonda se contaba como del programa («imprime 49» pasaba con `clave(8)`): ahora se descarta, con su prueba;
  - invertir la respuesta en closures, iteradores o nodejs no fallaba: ahora cada trampa lleva su meta y ninguna equivocada puede cumplirla;
  - CONTENIDO no decía qué formas se leen ni dónde se evalúan, ni que html-css queda a mano;
  - menores: una llamada nombrada que no existe se saltaba; «, » no cerraba un literal; «imprime 'hola'» fallaba por las comillas; un tipeo de la correcta entraba como parte de la escena; código muerto y líneas de más de 150.
  Todo arreglado, cada punto con su prueba.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, error-handling: «nunca tragarse un error en silencio». Un literal que no se lee, una llamada nombrada que no existe o una trampa sin meta ahora son un problema que se ve, no algo que se salta.
- Issues: Refs #537
- PR: #548
- Siguiente: las trampas de SQL (`sql` 5, `postgresql` 2) con sql.js, que ya está en node_modules, por el mismo corredor.

## Loop 357 · ISSUE · 2027-01-02
- Qué: issue #538, tanda 1: una trampa de Python en cada mundo que no tenía. Ahora los 7 mundos tienen al menos una (antes, 2). Van en `colecciones-y-bucles` (el índice con `/` o contando desde 1), `clases-y-excepciones` (la lista en la clase o como parámetro por omisión), `metodos-especiales` (`__iter__` que devuelve la lista, `yield` de la lista o `enumerate`), `context-managers` (lo que recibe el `as`) y `archivos-y-json` (`json.dumps` que no escribe, `str()`, `f.write` de un dict). Cada una reemplaza al ejercicio más parecido del banco, nunca uno de los 8 primeros, y cada lección suma una frase que nombra el error sin la forma de la correcta. Antes, una tarea chica: `lectura.e2e.ts:700` mide con 40 diseños de la página y no 40 por párrafo, y solo las letras que deciden.
- Por qué: #538 (las pistas de lenguajes más largas tenían 2 trampas). La e2e se había vencido a los 30 s con carga 6 en el Loop 356. Corrió en paralelo con par-2.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 8025, backend: tests: 406` (`verificar: VERDE (282 s)`).
  - e2e: con la CPU de la página frenada 20 veces por CDP, medir la guía de Git bajó de 7,5–9,4 s a 1,3–1,5 s (26 160 → 3680 rectángulos), y las dos pruebas, de 25,7 s a 12,2 s. Sin `joinDashes`, la vieja y la nueva dan los mismos 345 cortes. `--repeat-each 5` con la puerta del frontend corriendo: `15 passed` dos veces. No pude reproducir el vencimiento de 30 s en sí.
  - Trampas: cada opción corrida con python3 3.13.18 (las salidas van en el PR). `traps.test.ts` pasa las 7 de Python, y con una salida, una respuesta y una llamada cambiadas a mano falla las 3.
  - Puerta: `verificar: VERDE (190 s)`; con la revisión y `origin/dev` integrado, `verificar: VERDE (243 s)`, `PUERTA VERDE · sello guardado`. e2e completa con candado: `206 passed (5.1m)` y, sobre el SHA integrado, `210 passed (5.0m)`. `totales.py` después de integrar: 51 202 795 9120 140 13527.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró:
  - la escena de la esclusa no cuadraba con las equivocadas (una lanzaba AttributeError sin abrir nada), y la correcta era la suma de dos equivocadas: ahora es la compactadora, con `return`, `yield` o una asignación del mismo valor;
  - `Bodega.cajas = []` dentro de `__init__` no es el error clásico y dependía del orden: ahora el hueco va en la clase, con `cajas = []` y `cajas=[]` por omisión;
  - el `% 2` era una adivinanza: ahora se cruzan `/` o `//` con y sin el `+ 1` (`round(len / 2)` no sirve de equivocada: da 2);
  - se había quitado Basket, el único con `__len__`/`__add__`: vuelve, y sale un input de `__eq__`;
  - el PR tenía que traer lo que imprime cada opción.
  Todo arreglado. Confirmó que quitar ejercicios solo deja huérfana su clave, y que la semilla queda idéntica byte a byte.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, plain-language: frases nuevas cortas y sin «siempre» ni «nunca»; `medir.py` dio INFLESZ 70.
- Issues: Refs #538
- PR: #550
- Siguiente: la pestaña Repaso de Práctica (`Dojo.tsx:82-83`) cuenta las claves huérfanas («Hoy toca 1 ejercicio» y después el repaso sale vacío). Para arreglarlo hay que cargar las pistas del repaso, como `ReviewSession`, con su prueba de pantalla.

## Loop 359 · ISSUE · 2027-01-02
- Qué: issue #538, tanda 2: una trampa de Go en cada mundo que no tenía; ahora los 7 tienen al menos una (antes, 2). Van en `hola-go` (convertir a `float64` después de la división entera, `2.0` junto a un `int`, `1 / 2`), `errores-e-interfaces` (el `error` que guarda un `*ErrSensor` nil), `variadicas` (`s...` pasa el mismo slice y un `append` con capacidad escribe en su arreglo), `embedding` (el método promovido llama al `Lado` de adentro) y `select-y-context` (`break` en un `case` sale del `select`; `return` se salta el enfriado). Cada una reemplaza al ejercicio más parecido del banco, nunca uno de los 8 primeros, y cada lección suma una frase que nombra el error. El input que sale de `hola-go` decía que `total / 2.0` no compila, y compila: su caso de `content.test.ts` se va con él. De paso, sin comillas invertidas en las salidas de trampas de `react` y `rattle`, que la consola muestra como texto plano.
- Por qué: #538 (Go tenía 2 trampas en 25 niveles). Corrió en paralelo con par-2 (loop/358, #517).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8066` (`verificar: VERDE (191 s)`).
  - Trampas: cada opción con go 1.27.5 (`go build` y el binario con tope de 5 s, la escena como grabadora): la correcta hace la llamada del enunciado y ninguna equivocada (`MAL: 0`), `go vet` sin avisos en las 19. Lo que imprime cada una va en el PR.
  - Puerta: `verificar: VERDE (241 s)`; con la revisión y `origin/dev` integrado (no había avanzado), `verificar: VERDE (264 s)`, `PUERTA VERDE · sello guardado`. e2e completa con candado sobre ese SHA: `210 passed (7.2m)`. `totales.py`: 51 202 795 9120 145 13534.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró:
  - la de `variadicas` repetía la trampa de `slices-y-maps` (`x`, `x[:]`, `slices.Clone`), y `slices.Clone` no lo enseña ninguna lección: ahora la correcta es `append([]int(nil), ruta...)...`, con la forma de dos equivocadas;
  - en `errores-e-interfaces`, la correcta era la única sin `ErrSensor`: la cuarta pasa a `var falla error = &ErrSensor{}`;
  - en `select-y-context`, el bug [5] de los 8 primeros ya mostraba `case <-ctx.Done: return` donde iba el hueco: ahora `vigilar` enfría después de `for !listo`, la correcta es `listo = true` y `return` se salta el enfriado;
  - «siempre» y «nunca» en salidas y explicaciones; la entrada `go` de `UNCHECKED`, que ninguna prueba usaba; las comillas invertidas de `react` y `rattle`.
  Todo arreglado y vuelto a correr. Confirmó lo que se afirma de Go, los reemplazos y el formato byte a byte.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, click-path-audit: el recorrido de una trampa (elegir, comprobar, consola y escena) mostró que `outputs` se dibuja como texto plano, y por eso salieron las comillas invertidas.
- Issues: Refs #538
- PR: #551
- Siguiente: #538, tanda 3: las trampas de Rust en Propiedad, Structs y enums, Errores, Colecciones e iteradores y Traits y genéricos, comprobadas con `rustc` (compilar aparte y correr el binario con tope, como en `par1-trampas-go/correr.py`).

## Loop 360 · ISSUE · 2027-01-02
- Qué: issue #538, tanda 3 (la última): una trampa de Rust en cada mundo que no tenía; ahora los 7 tienen al menos una (antes, 2). Van en `mover-y-clonar` (la función que cambia un clon y cuyo resultado se pierde), `option` (un `let` dentro del bloque de `if let` declara otra variable en vez de asignar), `panic-y-result` (`parse` no acepta el salto de línea del final: `trim` frente a `trim_end_matches(' ')` y `replace(' ', "")`), `iteradores` (una closure `move` se lleva una copia de un `i32`) y `traits` (`PartialOrd` derivado ordena las variantes sin valor propio por el lugar en que están escritas). Cada una reemplaza al ejercicio más parecido del banco, nunca uno de los 8 primeros, y cada lección suma una frase que nombra el error. Los casos de `option` y `panic-y-result` en `content.test.ts` pasan del índice 12 al 11 (su `fix` subió un lugar). README: 150 trampas.
- Por qué: #538 (Rust tenía 2 trampas en 28 niveles); el «Siguiente» del Loop 359. Corrió en paralelo con par-2 (loop/358, #517).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, frontend: tests: 8066, backend: tests: 406`.
  - Trampas: cada opción con rustc 1.97.0 en las ediciones 2021 y 2024 (la pista no nombra edición), compilada aparte y el binario con `timeout -s KILL 5`, la escena como grabadora: la correcta hace exactamente las llamadas del enunciado y ninguna equivocada (`MAL: 0`), las dos ediciones dan lo mismo y `rustfmt --check` deja igual el código que se ve. Lo que imprime cada una, y los avisos de rustc, van en el PR.
  - Puerta: la primera salió `verificar: ROJO (frontend: tests)` por los índices de `content.test.ts`; arreglados, `PUERTA VERDE · sello guardado`, y otra vez con la revisión y `origin/dev` integrado (no había avanzado). e2e completa con candado sobre ese SHA: `210 passed (6.5m)`. `totales.py`: 51 202 795 9120 150 13544.
- Rinde: producto
- Revisión: subagente (`revisor-loop`). Encontró:
  - en la lección de `traits`, el orden por lugar era falso con discriminantes explícitos (`Alto = 2, Medio = 1` da `Alto > Medio`): la frase y el explain llevan la condición;
  - `panic-y-result` se resolvía por el nombre (`trim` frente a `trim_start`) y ninguna lección enseñaba `trim`: las equivocadas pasan a `parse` sin quitar nada, `trim_end_matches(' ')` y `replace(' ', "")`, y la lección nombra el método;
  - en `traits`, la correcta era la única que comparaba hacia abajo: quedan dos con `>=` y dos con `<=`/`<`, y `Bajo` pasa a `Visita` para que la correcta no sea la más larga;
  - en `iteradores`, la copia a mano dentro de la closure era poco creíble: pasa a `alertas = 1`;
  - en `option`, las salidas decían «la plataforma de partida» y la escena muestra el salto mal hecho: ahora dicen `teletransportar(1), no a la 7`, y el explain parte por asignar frente a declarar.
  Todo arreglado y vuelto a correr. Confirmó lo que se afirma de Rust en las dos ediciones, los reemplazos, los índices y el formato byte a byte.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, teach: variar el lugar de la correcta y emparejar los largos de las opciones.
- Issues: Refs #538
- PR: #552

## Loop 358 · ISSUE · 2027-01-02
- Qué: issue #517: el puzzle Registros, tipo 18 (160 puzzles). Se escribe un programa en un ensamblador tipo RISC-V (`li`, `add`, `sub`, `addi`, `lw`, `sw`, `beq`, `bne`, `blt`, `j` y etiquetas, más `in` y `out` del juguete) para un procesador de juguete, hasta convertir la entrada en la salida pedida. Ocho puzzles: cuatro que abre `arquitectura/ensamblador` y cuatro que abre `arquitectura/jefe-procesador`. Dos pares (instrucciones, y pasos en la entrada que más pide): 3 estrellas dentro de los dos. `machine.ts` es la máquina pura, con topes de pasos, salida, caracteres y líneas, y errores en español con su línea. La pantalla usa un `textarea` sin autocorrector; «Un paso» se anuncia en palabras y marca con `aria-current` la instrucción que sigue. La lección «Ensamblador e ISA» suma etiquetas, ciclos, `add`/`sub` y `li`; la del jefe, la condición al final del ciclo y el puntero que avanza de a 4.
- Por qué: #517 (el mundo «El procesador» no abría ningún puzzle). Corrió en paralelo con par-1 (Loops 359 y 360, #538).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8061`.
  - `casos_registros.py` (referencia aparte en Python): 500 programas al azar, también rotos y con unicode hostil; `machine.test.ts` exige la misma salida, pasos, registros, memoria y el mismo problema en la misma línea, con los 16 códigos. Corrido otra vez, regenera su JSON byte por byte.
  - Búsqueda por fuerza bruta: exhaustiva hasta 4 instrucciones en los cinco primeros, a un cambio de cada referencia (Python) y a dos cambios en El mayor, Multiplicar, Al revés y El máximo (`dos_cambios.mjs`, 17 a 62 millones de programas cada uno, `real 3m1s`). Queda: nada más corto, nada del mismo largo con menos pasos, 0 trampas en 300 entradas al azar. Mejoró dos referencias (El máximo de 8 a 6 instrucciones) y obligó a sumar entradas ocultas.
  - `li` → `addi` desde `x0` (con números de 12 bits) y la sintaxis de etiquetas, comentarios y `lw x5, (x10)`, comprobados con `llvm-mc -triple=riscv32` 18.1.3.
  - Puerta: `PUERTA VERDE · sello guardado`; otra vez con la revisión (`verificar: VERDE (231 s)`) y con `origin/dev` integrado (#551 y #552), `verificar: VERDE (224 s)`. e2e completa con candado sobre ese SHA: `214 passed (5.9m)`. `totales.py`: 51 202 795 9120 150 13544.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, con su propio intérprete: 289 000 corridas, 0 diferencias). Encontró:
  - dos trampas a dos cambios de la referencia, que la búsqueda a uno no veía: en Multiplicar, un programa que termina después del par (0, b), porque ese par iba solo y al final; en Al revés, uno que se salta el `sw` si el valor es igual a su dirección. Sumé `[0, 3, 2, 5]` y `[9, 4, 0]`, la búsqueda a dos cambios y los dos programas como pruebas que tienen que fallar;
  - README y DISEÑO decían más de lo comprobado: ahora dicen a dos cambios, y que tampoco está probado que el par de El mayor sea el mínimo;
  - los enunciados no decían los topes (16 números en Al revés, 64 de salida): ya los dicen;
  - un número con demasiados dígitos daba «no es un número entero»: ahora da el error de rango;
  - el mensaje del tope de salida hablaba del programa como si quisiera algo: reescrito;
  - el `role=status` no se volvía a leer con el mismo resultado: lleva la clave de lo apretado, con su prueba;
  - Probar ahora dice que el par de pasos se cuenta en las entradas de «Enviar».
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-2 (opus) · high, no al primer intento (la revisión); revisión: subagente (opus)
- Skills: iteracion. De turno, idempotency-and-side-effects: con la pregunta «¿qué pasa si Enviar corre dos veces?», `onSolved` va una vez por vuelta y la sección se queda con las mejores estrellas, así que no hizo falta cambio.
- Issues: Refs #517
- PR: #553
- Siguiente: una búsqueda exhaustiva de 5 instrucciones para El mayor (par 6), en JavaScript como `dos_cambios.mjs`, que diga si el par es el mínimo.

## Loop 361 · ISSUE · 2027-01-02
- Qué: #539. PostgreSQL tiene un tercer mundo, `transacciones-y-concurrencia` («Transacciones y concurrencia»), con 3 niveles y su jefe: 47 ejercicios y 3 trampas. `transacciones` (12: begin/commit/rollback, autocommit, la transacción abortada y su `commit` que responde `ROLLBACK`, savepoint y `rollback to`, `UPDATE 0`, el DDL que se deshace y el `identity` que no vuelve atrás; trampa en la esclusa). `aislamiento` (13: read committed por omisión, la foto de repeatable read que se toma en la primera consulta, `could not serialize access`, write skew contra serializable, repetir la transacción entera, la actualización perdida y `set transaction` tarde; trampa en el reactor: subir el nivel sin reintentar pierde una carga). `bloqueos-y-vacuum` (12: for update, skip locked, nowait, deadlock y el orden de los bloqueos, MVCC, «dead but not yet removable», vacuum dentro de un begin, vacuum full; trampa en la compactadora: soltar el bloqueo con el `commit` sin marcar el trabajo). Jefe de 10. `since` sin fecha en `certification.ts`, su test, `certification.py` y el fixture; README recontado.
- Por qué: el parte daba ISSUE y #539 era el sugerido para esta corrida (par-1); #517 lo tenía par-2 (loop/358). Corrida en paralelo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8066`.
  - PostgreSQL 16.16 propio (`initdb` en `/tmp/pg539.*`, puerto 5481). En psql: la lección, cada respuesta aceptada, el código con el error y cada opción de las trampas (`verify_l1.py`). Con psycopg y 2 a 4 sesiones de verdad (`exp*.py`, `verify_conc.py`): lectura no repetible, la foto de RR, `could not serialize access` en RR y serializable (también en el `commit`), write skew con la app que reintenta (con cada respuesta del fix queda uno de turno), read uncommitted igual a RC, el `update` que espera y relee (50), la actualización perdida (80), for update (B recibe 70), skip locked con 3 y 4 procesos, nowait, deadlock tras `deadlock_timeout` = 1s y el orden que lo evita, el bloqueo en autocommit, 10 000 versiones recogidas, la transacción abierta que las retiene (con vacuum full también), `VACUUM cannot run inside a transaction block`, vacuum full que frena un select y vacuum que no, y `FOR UPDATE is not allowed with aggregate functions`.
  - Un script (`static.py`): ninguna correcta es la más larga, ni respuestas ni lados derechos copiados de la lección, match sin palabras repetidas, lineFeedback que no delata por descarte.
  - Puerta: un ROJO de verdad (`backend: tests`, el orden de claves de los `set` del demo no era el de export_content), arreglado pasando la semilla por import/export; después `PUERTA VERDE · sello guardado` (283 s). Con la revisión y `origin/dev` integrado (#553): `verificar: VERDE (231 s)`, sello guardado. e2e completa con candado sobre `830acc383`: `214 passed (5.7m)`. Lecciones vistas a 320 y 390 px, sin scroll horizontal. `totales.py`: 51 203 799 9167 153 13635.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, con todas las respuestas corridas en PG 16.16). Encontró:
  - el jefe estrenaba dos errores (vacuum dentro de un begin y for update con `count(*)`): ahora los enseña la lección de bloqueos-y-vacuum;
  - el explain del match del jefe decía que «current transaction is aborted» se arregla repitiendo: ahora dice el segundo y el del deadlock;
  - un feedback de aislamiento decía que ese `commit` confirmaría datos viejos, y responde `ROLLBACK`: corregido;
  - «al tiro» (dos lugares), antropomorfismos («lo nota», «vigila», «no ve»), la salida de una opción de la trampa de la compactadora, una «: y» y el matiz de qué transacción abierta retiene versiones;
  - las lecciones no enseñaban el `ROLLBACK` del `commit` abortado, el DDL transaccional, el `identity`, `set transaction` ni el orden contra el deadlock: ahora sí, y «Versiones» quedó como repaso de «Permisos y respaldos»;
  - los tres fix que exigen `;` ahora lo dicen en su ayuda (la lección L-2).
  Todo arreglado y vuelto a pasar por la puerta y la e2e.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, cazar-bugs: cada respuesta probada como un contrato contra el PostgreSQL de verdad, con varias sesiones para la concurrencia, y la clase «persistencia» (importar y exportar) encontró el orden de claves.
- Issues: Refs #539
- PR: #554

## Loop 362 · ISSUE · 2027-01-02
- Qué: #544. El JavaScript inicial baja de 366 KB a 191 KB con gzip 6. El catálogo de puzzles usa la lista liviana de cada tipo (14 `list.ts` nuevos). Todas las pantallas menos el inicio se bajan aparte (`ui/lazyScreen.ts`: sin Suspense si el archivo ya llegó, precarga con el navegador libre, reintento sin recargar tras un fallo), y el foco sigue a la pantalla que llega (`ScreenFrame`/`ScreenFocus`) y al aviso de error. `pwa/initial.ts` hace fallar el build si lo que se baja al abrir pasa del tope de 200 KB con gzip 6 o si entran datos de un puzzle. `nginx.conf` usa `gzip_comp_level 6`. DISEÑO dice lo medido, el tope y el ritmo (unos 8 KB al mes). `sinconexion.e2e.ts` y su fixture `publicarOtra` se adaptaron a los trozos aparte.
- Por qué: el parte daba ISSUE; #544 era el sugerido para esta corrida (par-2), entre un puzzle y el siguiente. par-1 tenía #539 (loop/361).
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8146`.
  - Medida con el mapa de fuentes (`atrib.cjs`). Antes, en el inicial: unos 170 KB de datos de puzzles, 129 KB del motor Vim y todas las pantallas. JS inicial con gzip 9: 365,2 → 190,5 KB. Con gzip 6: 366,2 → 191,0 KB (el plugin: `JavaScript inicial: 191.0 KB con gzip (tope 200 KB)`).
  - Chromium con la CPU 4× más lenta y red de 150 ms y 1,6 Mbit/s (mediana de 5): el inicio pasa de 3161 a 2054 ms; un nivel abierto por enlace, de 3556 a 3568 ms.
  - El presupuesto, fallando a mano: con el `catalog.ts` viejo, «pesa 237.8 KB con gzip y el tope es 200 KB» más la lista de módulos; con `Dojo` estático, «294.5 KB». Las dos veces deshice el cambio.
  - `lazyScreen.test.tsx`: 3 pruebas. Cada una falla al quitar lo que prueba: ScreenFocus fuera del Suspense, la promesa ya cumplida, el lazy nuevo tras el fallo, el foco del aviso.
  - `sinconexion.e2e.ts` con el fixture viejo: 1 failed; con el nuevo: 8 passed.
  - Puerta: `PUERTA VERDE · sello guardado` (306 s). Con la revisión y `origin/dev` integrado (#554): `verificar: VERDE (294 s)`, con el sello guardado. e2e completa con candado sobre `6c6921027`: `214 passed (6.3m)`. `totales.py`: 51 203 799 9167 153 13635 (el README ya lo decía).
  - «Cargando…» a 320 px en los diseños Terminal y clásico; el foco queda en el H1 al llegar la pantalla.
- Rinde: ruta
- Revisión: subagente (`revisor-loop`, con la e2e completa y la medida repetida). Encontró:
  - el fixture `publicarOtra` dejaba el nombre viejo a los trozos que cambiaban, así que la prueba sin red no probaba ninguna pantalla aparte de la versión 2: ahora los renombra, y la prueba abre `#perfil` sin red;
  - `lazyScreen.ts` no tenía pruebas propias (test/utils precarga todo): ahora tiene `lazyScreen.test.tsx`, que no precarga;
  - el comentario prometía reintentar tras un fallo, pero React.lazy guarda el rechazo: ahora un fallo crea un lazy nuevo, con su prueba;
  - el margen alcanza para cerca de un mes: el ritmo queda en DISEÑO y el «Siguiente» de abajo, sin subir el tope;
  - menores: nginx comprimía con nivel 1 (ahora 6, y el presupuesto mide igual); la prueba de DISEÑO era literal; el presupuesto recorre los imports además de los modulepreload; el foco del aviso de error quedaba en body.
  Todo arreglado y vuelto a pasar por la puerta y la e2e.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-2 (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, design-critique: miré el «Cargando…» de las pantallas aparte en los dos diseños (primera impresión, consistencia con el de los puzzles, rol de estado). Saltada: security-review (el cambio no toca cuentas, claves ni lo que escribe la persona).
- Issues: Refs #544
- PR: #555
- Siguiente: bajar el índice de pistas (`virtual:poliglota-manifest`, unos 100 KB sin comprimir del inicial) aparte, o dejar en el inicio solo lo que muestra de cada pista, para que el JavaScript inicial deje de crecer unos 8 KB al mes y no haya que tocar el tope de 200 KB.

## Loop 363 · ISSUE · 2027-01-02
- Qué: #540. Node.js tiene un tercer mundo, `eventos-streams-y-senales` («Eventos, streams y señales»), con 3 niveles y su jefe: 46 ejercicios y 2 trampas. `eventos` (12: EventEmitter, on/once/emit/off, emit en el acto y en orden, el `'error'` sin escucha que tumba el proceso, `await once` con sus datos en una lista; trampa en el reactor: la escucha anotada tarde o con otro nombre). `streams` (12: createReadStream por trozos y su highWaterMark, readline, pipeline de `node:stream/promises` contra `.pipe()`, write en `false` y `'drain'`). `apagarse-bien` (12: SIGINT y SIGTERM, el 128 + n, SIGKILL que no se escucha, `server.close()` en vez de `process.exit()`, AbortController y `AbortSignal.timeout`; trampa en la esclusa: `control.abort()` y no `signal.abort()`). Jefe de 10. `since` sin fecha en `certification.ts`, su test, `certification.py` y el fixture; metas de las trampas en `traps.test.ts` (la de eventos usa `require('node:events')`: el corredor de trampas arma el programa con `new Function`, donde un `import` es error de sintaxis; el prelude le da el `require` de Node de verdad con `process.getBuiltinModule`). README recontado.
- Por qué: el parte daba ISSUE y #540 era el sugerido para esta corrida (par-1); #544 lo tenía par-2 (loop/362). Corrida en paralelo.
- Verificación: línea base `LÍNEA BASE VERDE · loop: pruebas: 195, backend: tests: 406, frontend: tests: 8146`.
  - node v22.24.0: `verify.py` da `81 bien, 0 fallas` (cada «¿Qué imprime?», cada choice con código, cada bug con y sin arreglo, cada respuesta de cada fix, los order, cada opción de las dos trampas en `.cjs`/`.mjs`, y que la otra línea que también arreglaría un bug o fix la fija la consigna). Señales de verdad a un hijo con un pedido en curso (`sigtest.sh`, curl): sin escucha 143 y 130; con una escucha que solo imprime sigue vivo y atiende; `exit(0)` corta el pedido (curl 52), `close()` lo responde (200), rechaza el nuevo y sale con 0, igual con las 8 respuestas del fix; `kill -9` da 137 aunque haya escucha; `process.on('SIGKILL')` da EINVAL. `readFile` de un disperso de 3 GB: `ERR_FS_FILE_TOO_LARGE`. AbortError, TimeoutError y `once` con signal contra un servidor local. Docker y systemd no se pudieron correr aquí (sin daemon): la lección dice «suelen».
  - `static.py`: ninguna correcta es la más larga, match sin palabras repetidas, lineFeedback que no delata por descarte. La semilla pasó por import/export en un sqlite temporal hasta salir idéntica.
  - Lecciones a 320 y 390 px en Chrome: el tablero de streams no cabía («ventas.csv.gz» en una pieza de ancho 1), arreglado.
  - Puerta: `PUERTA VERDE · sello guardado` (288 s y 346 s). Con la revisión y `origin/dev` integrado (#555): `verificar: VERDE (306 s)`; e2e completa con candado sobre `13d292033`: `214 passed (6.6m)`. `totales.py`: 51 204 803 9213 155 13705.
- Rinde: producto
- Revisión: subagente (`revisor-loop`, todo corrido en node v22.24.0, sin bloqueantes). Encontró:
  - el jefe se apoyaba en que SIGKILL no se escucha, y eso solo estaba en un feedback: ahora lo enseña la lección de apagarse-bien;
  - «De a líneas» y «chao» (ahora «Línea por línea» y «adiós», vuelto a correr con la señal), «se rinde», «la terminal muestra como código» y «no espera a nadie»: reescritos;
  - la trampa de eventos con `require` mientras el resto usa `import`: se queda, por el corredor (ver Qué).
  Todo arreglado y vuelto a pasar por import/export, la puerta y la e2e.
- Modelos: contexto, puerta y cierre: comando; ISSUE: subagente par-1 (opus) · medium, no al primer intento (la revisión); revisión: subagente (opus) · high
- Skills: iteracion. De turno, testing-strategy: cada ejercicio como un contrato con su caso negativo (la otra línea que también arreglaría, la opción que no debe cumplir la meta) y las señales como prueba de integración con un proceso de verdad. Saltada: query-discipline (el cambio no tiene consultas).
- Issues: Refs #540
- PR: #556
