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
